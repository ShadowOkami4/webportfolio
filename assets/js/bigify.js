// Bigify page: the "Screens" gallery. The buttons on the rail work like the app's own nav
// rail: picking one shows that screen on the TV. The image fades out, swaps, and fades in.
(() => {
    const gallery = document.querySelector('[data-gallery]');
    if (!gallery) return;

    const image = gallery.querySelector('[data-gallery-image]');
    const buttons = [...gallery.querySelectorAll('[data-shot]')];
    if (!image || !buttons.length) return;

    // The alt text in the page's current language (translations.js), English as fallback.
    const altFor = (button) => window.siteLanguage?.translate?.(button.dataset.alt) || button.dataset.alt;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const show = (button) => {
        buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
        const swap = () => {
            image.src = `../assets/images/${button.dataset.shot}`;
            image.alt = altFor(button);
            image.classList.remove('is-swapping');
        };
        // With reduced motion the screen changes at once; otherwise it fades (bigify.css).
        if (reduceMotion.matches) return swap();
        image.classList.add('is-swapping');
        window.setTimeout(swap, 180);
    };

    buttons.forEach((button) => {
        button.addEventListener('click', () => {
            if (button.getAttribute('aria-pressed') !== 'true') show(button);
        });
    });

    // The rail can also be driven with the arrow keys, like a D-pad.
    gallery.querySelector('.bf-rail')?.addEventListener('keydown', (event) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        const index = buttons.indexOf(document.activeElement);
        if (index < 0) return;
        event.preventDefault();
        buttons[(index + step + buttons.length) % buttons.length].focus();
    });

    // A language switch rewrites attributes from their original text; restore the current alt.
    window.addEventListener('site-language-change', () => {
        const current = buttons.find((button) => button.getAttribute('aria-pressed') === 'true');
        if (current) image.alt = altFor(current);
    });
})();
