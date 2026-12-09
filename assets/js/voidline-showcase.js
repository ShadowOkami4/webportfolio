// Voidline showcase playlist: picking an entry in the list beside the video loads that
// showcase into the player, renames the window's title bar and points the
// "Open on YouTube" button at the same video.
(() => {
    const showcase = document.querySelector('[data-showcase]');
    if (!showcase) return;

    const frame = showcase.querySelector('[data-showcase-frame]');
    const title = showcase.querySelector('[data-showcase-title]');
    const link = showcase.querySelector('[data-showcase-link]');
    const entries = [...showcase.querySelectorAll('[data-video]')];
    if (!frame || !entries.length) return;

    // The iframe's accessible name, in the page's current language (translations.js).
    const labelFor = (entry) => window.siteLanguage?.translate?.(entry.dataset.label) || entry.dataset.label;

    const select = (entry) => {
        entries.forEach((other) => other.setAttribute('aria-pressed', String(other === entry)));
        frame.src = `https://www.youtube-nocookie.com/embed/${entry.dataset.video}`;
        frame.title = labelFor(entry);
        if (title) title.textContent = `voidline · ${entry.dataset.slug}`;
        if (link) link.href = `https://www.youtube.com/watch?v=${entry.dataset.video}`;
    };

    entries.forEach((entry) => {
        entry.addEventListener('click', () => {
            // Clicking the entry that is already playing does nothing, so the video is not reloaded.
            if (entry.getAttribute('aria-pressed') !== 'true') select(entry);
        });
    });

    // A language switch rewrites attributes from their original text; put the current
    // video's name back afterwards.
    window.addEventListener('site-language-change', () => {
        const current = entries.find((entry) => entry.getAttribute('aria-pressed') === 'true');
        if (current) frame.title = labelFor(current);
    });
})();
