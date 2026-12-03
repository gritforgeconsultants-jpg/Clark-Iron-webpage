import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { extname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createClaudeResponder } from './claude.mjs';
import { createAgentResponder } from './openai.mjs';

const siteDirectory = fileURLToPath(new URL('../', import.meta.url));
const publicOrigins = ['https://clarkironerectors.com', 'https://www.clarkironerectors.com'];
const mediaTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
};

function json(response, status, data) {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(data));
}

async function readMessages(request) {
    let length = 0;
    const chunks = [];
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        length += chunk.length;
        if (length > 22000) {
            request.resume();
            throw new RangeError('Chat request too large');
        }
        chunks.push(chunk);
    }
    const { messages } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!Array.isArray(messages) || !messages.length || messages.length > 7 || messages.length % 2 === 0 ||
        messages.some((message, index) => message?.role !== (index % 2 === 0 ? 'user' : 'assistant') ||
            typeof message.text !== 'string' || !message.text.trim() || message.text.length > 900)) {
        throw new TypeError('Invalid chat messages');
    }
    return messages.map(({ role, text }) => ({ role, text: text.trim() }));
}

export function createChatServer({
    answer,
    previewPort,
    dailyLimit = 300,
    clientIpHeader,
}) {
    const origins = new Set(publicOrigins);
    if (previewPort) {
        origins.add('http://127.0.0.1:' + previewPort);
        origins.add('http://localhost:' + previewPort);
    }
    const minute = 60000;
    let minuteStart = 0;
    let minuteCount = 0;
    let utcDate = '';
    let dailyCount = 0;
    let requestsInFlight = 0;
    const clientCounts = new Map();

    return createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (request.method === 'GET' && pathname === '/health') return json(response, 200, { status: 'ok' });
            if (pathname !== '/api/chat') {
                const localPath = pathname === '/' ? '/index.html' : pathname;
                const isPublicAsset = localPath === '/index.html' ||
                    /^\/(?:css|js|images)\/(?:[\w-]+\/)*[\w.-]+$/.test(localPath);
                const contentType = mediaTypes[extname(localPath)];
                if (!previewPort || request.method !== 'GET' || !isPublicAsset || !contentType) {
                    return json(response, 404, { error: 'Not found.' });
                }
                const content = await readFile(resolve(siteDirectory, '.' + localPath)).catch(() => null);
                if (!content) return json(response, 404, { error: 'Not found.' });
                response.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
                return response.end(content);
            }

            const origin = request.headers.origin;
            response.setHeader('Vary', 'Origin');
            if (!origins.has(origin)) return json(response, 403, { error: 'This origin cannot use the chat.' });
            response.setHeader('Access-Control-Allow-Origin', origin);
            if (request.method === 'OPTIONS') {
                response.writeHead(204, {
                    'Access-Control-Allow-Methods': 'POST',
                    'Access-Control-Allow-Headers': 'Content-Type',
                });
                return response.end();
            }
            if (request.method !== 'POST') return json(response, 405, { error: 'Use POST for chat.' });
            if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
                return json(response, 415, { error: 'Use JSON for chat.' });
            }

            let messages;
            try {
                messages = await readMessages(request);
            } catch (error) {
                return error instanceof RangeError
                    ? json(response, 413, { error: 'Please shorten your question.' })
                    : json(response, 400, { error: 'Enter a question to get started.' });
            }

            const now = Date.now();
            if (now >= minuteStart + minute) {
                minuteStart = now;
                minuteCount = 0;
                clientCounts.clear();
            }
            const date = new Date(now).toISOString().slice(0, 10);
            if (date !== utcDate) {
                utcDate = date;
                dailyCount = 0;
            }
            const proxyIp = clientIpHeader && request.headers[clientIpHeader];
            const client = typeof proxyIp === 'string' && isIP(proxyIp) ? proxyIp : request.socket.remoteAddress;
            const count = clientCounts.get(client) || 0;
            if (count >= 8 || minuteCount >= 45 || dailyCount >= dailyLimit || requestsInFlight >= 4) {
                return json(response, 429, { error: 'Chat is busy. Try again shortly or contact the team below.' });
            }
            clientCounts.set(client, count + 1);
            minuteCount++;
            dailyCount++;
            requestsInFlight++;
            try {
                const result = await answer(messages);
                return json(response, 200, result);
            } catch (error) {
                const code = typeof error.message === 'string' && /^[a-z0-9_]{1,80}$/.test(error.message)
                    ? error.message : 'upstream_error';
                console.warn('Chat response unavailable', code);
                return json(response, 503, { error: 'Chat is temporarily unavailable. You can still email or call the team below.' });
            } finally {
                requestsInFlight--;
            }
        } catch {
            if (!response.headersSent) json(response, 500, { error: 'Chat is temporarily unavailable.' });
        }
    });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
    const preview = !process.env.PORT && process.env.NODE_ENV !== 'production';
    const port = Number(process.env.PORT || 8080);
    const host = preview ? '127.0.0.1' : '0.0.0.0';
    const { ANTHROPIC_API_KEY: claudeKey, OPENAI_API_KEY: openAiKey } = process.env;
    if (!preview && !claudeKey && !openAiKey) throw new Error('An API key is required in production.');
    const answer = claudeKey
        ? createClaudeResponder({ apiKey: claudeKey, model: process.env.CLAUDE_MODEL || undefined })
        : createAgentResponder({ apiKey: openAiKey, model: process.env.OPENAI_AGENT_MODEL || undefined });
    const dailyLimit = Number(process.env.CHAT_DAILY_LIMIT || 300);
    if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 1) throw new Error('CHAT_DAILY_LIMIT must be a positive integer.');
    const server = createChatServer({
        answer,
        previewPort: preview ? port : undefined,
        dailyLimit,
        clientIpHeader: process.env.CHAT_CLIENT_IP_HEADER?.toLowerCase(),
    });
    server.listen(port, host, () => {
        console.log(preview ? 'Open the site preview at http://127.0.0.1:' + port : 'Chat API listening on port ' + port);
    });
}
