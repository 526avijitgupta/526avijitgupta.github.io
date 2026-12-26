;(() => {
    'use strict';

    function addCopyButtons() {
        if (!navigator.clipboard || !navigator.clipboard.writeText) return;

        document.querySelectorAll('.enhanced-post .post-content pre > code').forEach(code => {
            const pre = code.parentElement;
            const wrapper = document.createElement('div');
            wrapper.className = 'copy-code';
            const toolbar = document.createElement('div');
            toolbar.className = 'copy-code-toolbar';
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'copy-code-button';
            button.textContent = 'Copy';
            button.setAttribute('aria-label', 'Copy code to clipboard');
            const status = document.createElement('span');
            status.className = 'copy-code-status';
            status.setAttribute('role', 'status');
            toolbar.append(status, button);

            pre.parentNode.insertBefore(wrapper, pre);
            wrapper.append(toolbar, pre);
            let reset;
            button.addEventListener('click', async () => {
                clearTimeout(reset);
                try {
                    await navigator.clipboard.writeText(code.textContent);
                    button.textContent = 'Copied';
                    status.textContent = 'Code copied to clipboard.';
                    status.classList.add('sr-only');
                } catch {
                    button.textContent = 'Retry';
                    status.classList.remove('sr-only');
                    status.textContent = 'Unable to copy.';
                }
                reset = setTimeout(() => {
                    button.textContent = 'Copy';
                    status.textContent = '';
                }, 2200);
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', addCopyButtons, { once: true });
    } else {
        addCopyButtons();
    }
})();
