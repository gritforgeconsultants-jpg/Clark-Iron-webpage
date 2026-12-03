const launch = document.querySelector('#site-chat-launch');
const localPreview = ['127.0.0.1', 'localhost'].includes(window.location.hostname);
const endpoint = localPreview ? '/api/chat' : launch?.dataset.endpoint;

if (endpoint && typeof document.querySelector('#site-chat')?.showModal === 'function') {
    const chat = document.querySelector('#site-chat');
    const close = document.querySelector('#site-chat-close');
    const messageList = document.querySelector('#site-chat-messages');
    const scrollArea = document.querySelector('#site-chat-scroll');
    const suggestions = document.querySelector('#site-chat-suggestions');
    const form = document.querySelector('#site-chat-form');
    const input = document.querySelector('#site-chat-question');
    const send = form.querySelector('button[type="submit"]');
    const status = document.querySelector('#site-chat-status');
    const contacts = new Map([...document.querySelectorAll('[data-chat-contact]')].map(link => [
        link.dataset.chatContact,
        link.href,
    ]));
    const contactLabels = {
        bid: 'Email Arron about a bid',
        partnership: 'Email Sean',
        field: 'Email Troy',
        jobsite: 'Email Oso',
        phone: 'Call Clark Iron',
    };
    let messages = [];
    let sending = false;

    document.querySelector('#site-chat-email').href = contacts.get('bid');
    document.querySelector('#site-chat-phone').href = contacts.get('phone');
    launch.hidden = false;

    launch.addEventListener('click', () => chat.showModal());
    close.addEventListener('click', () => chat.close());
    chat.addEventListener('close', () => launch.focus());

    function appendMessage(text, fromVisitor = false, route) {
        const message = document.createElement('p');
        message.className = fromVisitor ? 'site-chat-message site-chat-message--visitor' : 'site-chat-message';
        message.textContent = text;
        if (contacts.has(route)) {
            const link = document.createElement('a');
            link.href = contacts.get(route);
            link.textContent = contactLabels[route];
            message.append(link);
        }
        messageList.append(message);
        scrollArea.scrollTop = scrollArea.scrollHeight;
    }

    async function ask(question) {
        const text = question.trim();
        if (!text || sending) return;
        const next = [...messages.slice(-6), { role: 'user', text }];
        const timeout = new AbortController();
        const timer = window.setTimeout(() => timeout.abort(), 36000);
        sending = true;
        send.disabled = true;
        suggestions.hidden = true;
        input.value = '';
        status.textContent = 'Waiting for an answer…';
        appendMessage(text, true);
        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: next }),
                signal: timeout.signal,
            });
            const result = await response.json();
            if (!response.ok || typeof result.answer !== 'string') throw new Error(result.error);
            appendMessage(result.answer, false, result.route);
            messages = [...next, { role: 'assistant', text: result.answer }];
        } catch (error) {
            const unavailable = 'Chat is temporarily unavailable. You can still email or call the team below.';
            appendMessage(error instanceof Error && error.message.startsWith('Chat is ') ? error.message : unavailable);
            if (!input.value) input.value = text;
        } finally {
            window.clearTimeout(timer);
            send.disabled = false;
            status.textContent = '';
            sending = false;
        }
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        void ask(input.value);
    });
    suggestions.addEventListener('click', event => {
        if (event.target instanceof HTMLButtonElement) void ask(event.target.textContent);
    });
}
