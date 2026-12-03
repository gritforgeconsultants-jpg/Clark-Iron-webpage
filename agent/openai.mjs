import { setTimeout as delay } from 'node:timers/promises';
import { instructions, parseAnswer, replyFormat } from './reply.mjs';

const sessionsUrl = 'https://api.openai.com/v1/agents/sessions';

function parseEvent(frame) {
    const payload = frame.split(/\r?\n/)
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trimStart())
        .join('\n');
    return payload && payload !== '[DONE]' ? JSON.parse(payload) : null;
}

async function* readEvents(body) {
    const decoder = new TextDecoder();
    let pending = '';
    for await (const chunk of body) {
        pending += decoder.decode(chunk, { stream: true });
        let delimiter = /\r?\n\r?\n/.exec(pending);
        while (delimiter) {
            const event = parseEvent(pending.slice(0, delimiter.index));
            pending = pending.slice(delimiter.index + delimiter[0].length);
            if (event) yield event;
            delimiter = /\r?\n\r?\n/.exec(pending);
        }
    }
    const event = parseEvent(pending + decoder.decode());
    if (event) yield event;
}

export function createAgentResponder({ apiKey, model = 'gpt-6-luna', fetchApi = fetch }) {
    const headers = {
        Authorization: 'Bearer ' + apiKey,
        'OpenAI-Beta': 'agents=v1',
        'Content-Type': 'application/json',
    };

    function request(path = '', options = {}) {
        return fetchApi(sessionsUrl + path, { headers, signal: AbortSignal.timeout(4500), ...options });
    }

    async function recoverAnswer(path, turnId) {
        if (!turnId) return '';
        const turnPath = path + '/turns/' + encodeURIComponent(turnId);
        const turn = await request(turnPath);
        if (!turn.ok || (await turn.json()).status !== 'completed') return '';
        const items = await request(turnPath + '/items?order=asc&limit=30');
        if (!items.ok) return '';
        return (await items.json()).data
            .filter(item => item.type === 'message' && item.role === 'assistant')
            .flatMap(item => item.content)
            .filter(part => part.type === 'output_text')
            .map(part => part.text)
            .join('\n');
    }

    async function closeSession(path) {
        let result = await request(path, { method: 'DELETE' });
        if (result.status === 409) {
            await result.body?.cancel();
            const cancel = await request(path + '/events', {
                method: 'POST',
                body: JSON.stringify({ events: [{ type: 'agent.session.input.cancel' }] }),
            });
            await cancel.body?.cancel();
            await delay(400);
            result = await request(path, { method: 'DELETE' });
        }
        await result.body?.cancel();
        if (!result.ok && result.status !== 404) console.warn('Agent session cleanup status', result.status);
    }

    return async function answerQuestion(messages) {
        if (!apiKey) throw new Error('agent_key_missing');
        let sessionPath;
        let turnId;
        let completed = false;
        let terminalFailure = false;
        let failure;
        const parts = new Map();
        try {
            const response = await request('', {
                method: 'POST',
                signal: AbortSignal.timeout(22000),
                body: JSON.stringify({
                    agent: { model, instructions, reasoning: { effort: 'low' }, text: { format: replyFormat, verbosity: 'low' } },
                    environment: { type: 'none' },
                    input: JSON.stringify(messages),
                    stream: true,
                }),
            });
            if (!response.ok || !response.body) {
                const error = await response.json().catch(() => ({}));
                throw new Error(error.error?.code || 'agent_http_' + response.status);
            }
            for await (const event of readEvents(response.body)) {
                const sessionId = event.session?.id || event.session_id;
                if (sessionId) sessionPath = '/' + encodeURIComponent(sessionId);
                if (event.turn_id) turnId = event.turn_id;
                if (event.type === 'agent.session.turn.output_text.done') {
                    parts.set(event.output_index + ':' + event.content_index, event.text);
                }
                if (event.type === 'agent.session.turn.completed') completed = true;
                if (event.type === 'error' || event.type === 'agent.session.turn.failed') {
                    terminalFailure = true;
                    failure = event.error?.code || event.turn?.error?.code || 'agent_turn_failed';
                }
                if (event.type === 'agent.session.turn.cancelled') {
                    terminalFailure = true;
                    failure = 'agent_turn_cancelled';
                }
                if (event.type === 'agent.session.idle' && (completed || failure)) break;
            }
        } catch (error) {
            failure ||= error.message;
        }

        try {
            const streamed = completed ? [...parts.values()].join('\n').trim() : '';
            const text = streamed || (!terminalFailure && sessionPath && await recoverAnswer(sessionPath, turnId));
            if (!text) throw new Error(failure || 'agent_response_missing');
            return parseAnswer(text);
        } finally {
            if (sessionPath) {
                await closeSession(sessionPath).catch(() => console.warn('Agent session cleanup request failed'));
            }
        }
    };
}
