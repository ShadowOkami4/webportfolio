// LunaEcho Custom price estimate. The rates come from the rate list on the page, so the list
// and the calculator can never disagree. Members are priced in graduated steps of 100 across
// all of the customer's bots, the first step free; each bot adds the base price.
(() => {
    const list = document.querySelector('[data-pricing]');
    const calculator = document.querySelector('[data-calculator]');
    if (!list || !calculator) return;

    const base = Number(list.dataset.base);
    // Members per step; the same number as the billing service's membersPerUnit.
    const unit = Number(list.dataset.unit) || 100;
    const rows = [...list.querySelectorAll('[data-rate]')];
    const tiers = rows.map((row) => ({
        from: Number(row.dataset.from),
        to: row.dataset.to === '' ? Infinity : Number(row.dataset.to),
        rate: Number(row.dataset.rate)
    }));

    const botsInput = calculator.querySelector('[data-bots]');
    const botSteps = [...calculator.querySelectorAll('[data-bot-step]')];
    const membersInput = calculator.querySelector('[data-members]');
    const slider = calculator.querySelector('[data-members-slider]');
    const examples = [...calculator.querySelectorAll('[data-example]')];
    const lineBots = calculator.querySelector('[data-line-bots]');
    const lineMembers = calculator.querySelector('[data-line-members]');
    const total = calculator.querySelector('[data-total]');

    const clamp = (value, min, max) => Math.min(Math.max(Number.isFinite(value) ? value : min, min), max);

    // The slider runs from 0 to its max in equal steps, but the member count grows by a factor:
    // the left half covers small servers finely, the right end reaches 50,000.
    const SLIDER_FROM = 100;
    const SLIDER_TO = 50000;
    const sliderMax = Number(slider.max);
    const toMembers = (position) => Math.round(SLIDER_FROM * (SLIDER_TO / SLIDER_FROM) ** (position / sliderMax) / unit) * unit;
    const toPosition = (members) => sliderMax * Math.log(clamp(members, SLIDER_FROM, SLIDER_TO) / SLIDER_FROM) / Math.log(SLIDER_TO / SLIDER_FROM);

    // Whole steps, rounded up, at least one: the same rule as the billing service.
    const memberPrice = (members) => {
        const units = Math.max(1, Math.ceil(members / unit));
        return tiers.reduce((sum, tier) => {
            const inTier = Math.max(0, Math.min(units, tier.to) - tier.from + 1);
            return sum + inTier * tier.rate;
        }, 0);
    };

    const locale = () => (document.documentElement.dataset.language === 'de' ? 'de-DE' : 'en-IE');
    const format = (value) => new Intl.NumberFormat(locale(), { currency: 'EUR', style: 'currency' }).format(value);
    const readBots = () => Math.round(clamp(Number(botsInput.value), 1, 10));

    const update = () => {
        const bots = readBots();
        const members = clamp(Number(membersInput.value), 0, 10000000);
        const forBots = bots * base;
        const forMembers = memberPrice(members);
        lineBots.textContent = format(forBots);
        lineMembers.textContent = format(forMembers);
        total.textContent = format(forBots + forMembers);

        // Light up the tiers this member count reaches.
        const units = Math.max(1, Math.ceil(members / unit));
        rows.forEach((row, index) => row.classList.toggle('is-used', units >= tiers[index].from));
        // The example that matches the member count looks selected.
        examples.forEach((example) => example.setAttribute('aria-pressed', String(Number(example.dataset.example) === members)));
        // Minus stops at one bot, plus at ten.
        botSteps.forEach((button) => { button.disabled = bots + Number(button.dataset.botStep) < 1 || bots + Number(button.dataset.botStep) > 10; });
        // Screen readers hear the members, not the slider's position; --fill colours the track.
        slider.setAttribute('aria-valuetext', new Intl.NumberFormat(locale()).format(members));
        slider.style.setProperty('--fill', `${(Number(slider.value) / sliderMax) * 100}%`);
    };

    // Typing or picking an example moves the slider along.
    const followMembers = () => {
        slider.value = String(toPosition(Number(membersInput.value)));
        update();
    };

    botsInput.addEventListener('input', update);
    membersInput.addEventListener('input', followMembers);
    slider.addEventListener('input', () => {
        membersInput.value = String(toMembers(Number(slider.value)));
        update();
    });
    botSteps.forEach((button) => button.addEventListener('click', () => {
        botsInput.value = String(clamp(readBots() + Number(button.dataset.botStep), 1, 10));
        update();
    }));
    examples.forEach((example) => example.addEventListener('click', () => {
        membersInput.value = example.dataset.example;
        followMembers();
    }));
    // The language switch changes number formatting (3.30 € vs €3.30).
    new MutationObserver(update).observe(document.documentElement, { attributeFilter: ['data-language'] });
    followMembers();
})();
