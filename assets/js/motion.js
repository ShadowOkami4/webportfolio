// Material 3 Expressive motion: ripples, the travelling navigation indicator,
// and staggered list entrances.
// Pure decoration – the site works the same without this file.
(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    // ─── Ripple ──────────────────────────────────────────────────────────
    const RIPPLE_TARGETS = [
        '.button', '.round-link', '.button-ghost', '.site-nav a', '.language-option',
        '.menu-toggle', '.contact-channel', '.contact-compose', '.project-open',
        '.footer-links a', '.footer-actions a', '.site-footer > a:last-child', '.copy-code', '.detail-breadcrumb'
    ].join(',');

    document.addEventListener('pointerdown', (event) => {
        if (reducedMotion.matches || event.button !== 0) return;
        const host = event.target.closest(RIPPLE_TARGETS);
        if (!host) return;

        if (!host.classList.contains('has-ripple')) {
            host.classList.add('has-ripple');
            if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
        }

        const rect = host.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        // Large enough to reach the farthest corner from the touch point.
        const size = 2 * Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
        const ripple = document.createElement('span');
        ripple.className = 'ripple';
        ripple.setAttribute('aria-hidden', 'true');
        ripple.style.setProperty('--ripple-x', `${x}px`);
        ripple.style.setProperty('--ripple-y', `${y}px`);
        ripple.style.setProperty('--ripple-size', `${size}px`);
        host.append(ripple);

        const release = () => {
            ripple.classList.add('is-released');
            window.setTimeout(() => ripple.remove(), 400);
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
        };
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
    });

    // ─── Staggered lists ─────────────────────────────────────────────────
    const STAGGER_LISTS = [
        '.hero-actions', '.tag-list', '.detail-tags', '.process-steps', '.contact-channels',
        '.detail-actions', '.detail-stats', '.check-list', '.install-list', '.vault-steps', '.deletion-steps'
    ].join(',');

    document.querySelectorAll(STAGGER_LISTS).forEach((list) => {
        const items = [...list.children];
        // Lists whose items reveal themselves are staggered by the reveal observer instead.
        if (!list.closest('.reveal') || items.some((item) => item.classList.contains('reveal'))) return;
        list.dataset.stagger = '';
        items.forEach((item, index) => item.style.setProperty('--i', String(index)));
    });

    // ─── Resting ─────────────────────────────────────────────────────────
    // Parts of the page that are far out of view pause their animations (.is-resting, motion.css).
    // The margin wakes them up a quarter of a screen before they can be seen.
    if ('IntersectionObserver' in window) {
        const restObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => entry.target.classList.toggle('is-resting', !entry.isIntersecting));
        }, { rootMargin: '25% 0px' });
        document.querySelectorAll('main > *, main .project, main .reveal, .site-footer').forEach((part) => restObserver.observe(part));
    }

    // ─── Navigation indicator ────────────────────────────────────────────
    const nav = document.querySelector('.site-nav');
    const sectionLinks = nav ? [...nav.querySelectorAll('a[href^="#"]')] : [];

    if (nav && sectionLinks.length) {
        const indicator = document.createElement('span');
        indicator.className = 'nav-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        nav.prepend(indicator);
        nav.classList.add('has-indicator');

        let current = null;

        const place = (x, width) => {
            indicator.style.setProperty('--indicator-x', `${x}px`);
            indicator.style.setProperty('--indicator-width', `${width}px`);
        };

        const moveTo = (link, animate = true) => {
            if (!link) {
                indicator.classList.remove('is-shown');
                current = null;
                return;
            }

            const target = { x: link.offsetLeft, width: link.offsetWidth };
            if (!current || !animate || reducedMotion.matches) {
                // First placement (or a resize): jump there without animating.
                indicator.style.transition = 'none';
                place(target.x, target.width);
                indicator.getBoundingClientRect();
                indicator.style.transition = '';
            } else {
                place(target.x, target.width);
            }

            indicator.classList.add('is-shown');
            current = link;
        };

        const sync = (animate) => moveTo(sectionLinks.find((link) => link.classList.contains('active')), animate);

        // script.js marks the active section link; follow it.
        // Only the links are watched – the indicator's own class changes must not feed back.
        const activeObserver = new MutationObserver(() => sync(true));
        sectionLinks.forEach((link) => activeObserver.observe(link, { attributes: true, attributeFilter: ['class'] }));
        window.addEventListener('resize', () => sync(false));
        window.addEventListener('site-language-change', () => window.requestAnimationFrame(() => sync(false)));
        document.fonts?.ready.then(() => sync(false)).catch(() => {});
    }
})();
