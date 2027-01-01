// LunaEcho module panel: three columns of modules.
// 1. The switches are a small demo of the dashboard. Clicking one turns its module "off" on the
//    page only (nothing is sent anywhere): the row dims and the "modules on" count goes down.
// 2. Clicking a module's name opens its description. Each column shows one at a time, so the
//    three columns stay about the same height.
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
            toggle.closest('.le-mod')?.classList.toggle('is-off', !on);
            updateCount();
        });
    });

    // Opens or closes one row; aria-expanded tells screen readers about it.
    const setOpen = (row, open) => {
        row.classList.toggle('is-open', open);
        row.querySelector('[data-module-open]')?.setAttribute('aria-expanded', String(open));
    };

    panel.querySelectorAll('[data-module-open]').forEach((button) => {
        button.addEventListener('click', () => {
            const row = button.closest('.le-mod');
            const open = !row.classList.contains('is-open');
            row.parentElement.querySelectorAll('.le-mod.is-open').forEach((other) => setOpen(other, false));
            setOpen(row, open);
        });
    });

    updateCount();
})();
