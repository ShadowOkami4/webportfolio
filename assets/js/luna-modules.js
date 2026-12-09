// LunaEcho module panel: the switches on the modules section are a small demo of the
// dashboard. Clicking one turns its module "off" on the page only (nothing is sent anywhere):
// the row dims and the "modules on" count in the panel's top bar goes down.
(() => {
    const panel = document.querySelector('[data-modules]');
    if (!panel) return;

    const toggles = [...panel.querySelectorAll('[data-module-toggle]')];
    const count = panel.querySelector('[data-modules-on]');

    // Counts the switches that are still pressed and writes the number into the top bar.
    const updateCount = () => {
        if (count) count.textContent = String(toggles.filter((toggle) => toggle.getAttribute('aria-pressed') === 'true').length);
    };

    toggles.forEach((toggle) => {
        toggle.addEventListener('click', () => {
            const on = toggle.getAttribute('aria-pressed') !== 'true';
            toggle.setAttribute('aria-pressed', String(on));
            // The row itself carries the "off" look (dimmed text, grey icon).
            toggle.closest('.le-switch')?.classList.toggle('is-off', !on);
            updateCount();
        });
    });

    updateCount();
})();
