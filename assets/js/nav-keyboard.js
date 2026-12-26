;(() => {
    'use strict';

    // Gokarna renders the theme and menu toggles as links without an href, so
    // keyboards skip them. Make them focusable and describe their state. The
    // theme's own click handlers (registered first) still do the actual work.
    function makeFocusable(control, role, label) {
        control.tabIndex = 0;
        control.setAttribute('role', role);
        control.setAttribute('aria-label', label);
        control.removeAttribute('aria-labelledby');
        control.removeAttribute('aria-hidden');
        control.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!event.repeat) control.click();
        });
    }

    function enhanceThemeToggles() {
        const darkCss = document.getElementById('dark-theme');
        const toggles = document.querySelectorAll('.dark-theme-toggle');
        const sync = () => toggles.forEach(toggle => {
            toggle.querySelector('a').setAttribute('aria-checked', String(!darkCss.disabled));
        });

        toggles.forEach(toggle => {
            makeFocusable(toggle.querySelector('a'), 'switch', 'Dark mode');
            toggle.querySelector('.sr-only')?.setAttribute('aria-hidden', 'true');
            toggle.addEventListener('click', sync);
        });
        sync();
    }

    function enhanceMenuToggle() {
        const wrapper = document.getElementById('hamburger-menu-toggle');
        const control = document.getElementById('hamburger-menu-toggle-target');
        const menu = document.querySelector('.nav-hamburger-list');
        if (!wrapper || !control || !menu) return;

        const sync = () => {
            control.removeAttribute('aria-checked');
            control.setAttribute('aria-expanded', String(!menu.classList.contains('visibility-hidden')));
        };

        makeFocusable(control, 'button', 'Menu');
        wrapper.querySelector('.sr-only')?.setAttribute('aria-hidden', 'true');
        wrapper.addEventListener('click', sync);
        // Opening search also closes the menu.
        new MutationObserver(sync).observe(menu, { attributeFilter: ['class'] });
        sync();
    }

    document.addEventListener('DOMContentLoaded', () => {
        enhanceThemeToggles();
        enhanceMenuToggle();
    });
})();
