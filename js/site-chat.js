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
    const header = document.querySelector('.site-header');
    const actionLinks = new Map([...document.querySelectorAll('[data-chat-contact], [data-chat-action]')].map(link => [
        link.dataset.chatAction ?? link.dataset.chatContact,
        link,
    ]));
    let messages = [];
    let sending = false;

    document.querySelector('#site-chat-email').href = actionLinks.get('bid').href;
    document.querySelector('#site-chat-phone').href = actionLinks.get('phone').href;
    launch.hidden = false;

    launch.addEventListener('click', () => {
        launch.focus({ preventScroll: true });
        chat.showModal();
    });
    close.addEventListener('click', () => chat.close());

    messageList.addEventListener('click', event => {
        const link = event.target.closest('a[href^="#"]');
        if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const target = document.getElementById(link.hash.slice(1));
        if (target) {
            target.style.scrollMarginTop = `${header.offsetHeight + 12}px`;
            chat.close();
        }
    });

    function appendMessage(text, fromVisitor = false, actions = []) {
        const message = document.createElement('p');
        message.className = fromVisitor ? 'site-chat-message site-chat-message--visitor' : 'site-chat-message';
        message.textContent = text;
        const sources = actions.map(action => actionLinks.get(action)).filter(Boolean);
        if (sources.length) {
            const links = document.createElement('span');
            links.className = 'site-chat-actions';
            for (const source of sources) {
                const link = document.createElement('a');
                link.setAttribute('href', source.getAttribute('href'));
                link.textContent = source.dataset.chatLabel ?? source.textContent.trim();
                links.append(link);
            }
            message.append(links);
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
            const actions = Array.isArray(result.actions) ? result.actions : [result.route];
            appendMessage(result.answer, false, actions);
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
