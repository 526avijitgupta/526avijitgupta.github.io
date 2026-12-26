;(() => {
    'use strict';

    const withSlash = path => path.replace(/\/*$/, '/');

    document.addEventListener('DOMContentLoaded', () => {
        const here = withSlash(location.pathname);
        // Tag pages are part of the blog but don't live under its path.
        const section = here.startsWith('/tags/') ? '/posts/' : here;

        document.querySelectorAll('.nav-title a, .nav-link a[href], .nav-item a[href]').forEach(link => {
            if (link.getAttribute('href').startsWith('#')) return;
            const target = withSlash(new URL(link.href).pathname);
            if (target === here) link.setAttribute('aria-current', 'page');
            else if (target !== '/' && section.startsWith(target)) link.setAttribute('aria-current', 'true');
        });
    });
})();
