import { instructions, parseAnswer, replyFormat } from './reply.mjs';

const messagesUrl = 'https://api.anthropic.com/v1/messages';

export function createClaudeResponder({ apiKey, model = 'claude-haiku-5-5', fetchApi = fetch }) {
    return async function answerQuestion(messages) {
        const response = await fetchApi(messagesUrl, {
            method: 'POST',
            headers: {
                'x-api-key': apiKey,
                'anthropic-version': '2026-10-21',
                'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(22000),
            body: JSON.stringify({
                model,
                max_tokens: 768,
                system: instructions,
                messages: messages.map(({ role, text }) => ({ role, content: text })),
                output_config: { effort: 'low', format: replyFormat },
                service_tier: 'standard_only',
            }),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
            const details = typeof data?.error?.message === 'string' ? data.error.message : '';
            const type = data?.error?.type;
            const reason = /credit balance|billing|payment method|out of credits/i.test(details) ? 'billing_limit'
                : typeof type === 'string' && /^[a-z0-9_]{1,60}$/.test(type) ? type : 'http_' + response.status;
            const detail = response.status === 401 ? undefined : details.replace(/sk-ant-[A-Za-z0-9_.-]+/g, '[redacted]').slice(0, 280);
            throw new Error('claude_' + reason, { cause: { status: response.status, detail } });
        }
        if (data?.stop_reason === 'max_tokens') throw new Error('claude_output_limit');
        const text = Array.isArray(data?.content) && data.content
            .filter(block => block.type === 'text')
            .map(block => block.text)
            .join('\n');
        if (!text) throw new Error('claude_response_missing');
        return parseAnswer(text);
    };
}
