// Bigify page: the parts that make the page behave like a Bigify screen.
//   1. Greeting   – "Good morning / afternoon / evening" from the visitor's clock, like the app's Home.
//   2. Screens    – the shelf of tiles swaps the screen above it (fade out, swap, fade in).
//   3. Rail       – the side rail's gradient pill follows the section you are reading.
//   4. Mini player – the section on screen is the "track", scrolling is the progress,
//                    previous / next jump between sections, the cookie button pauses the animations.
(() => {
    const translate = (text) => window.siteLanguage?.translate?.(text) || text;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    // ─── 1. Greeting ────────────────────────────────────────────────────────
    const greeting = document.querySelector('[data-greeting]');
    const greetingText = () => {
        const hour = new Date().getHours();
        if (hour < 5) return 'Good night';
        if (hour < 12) return 'Good morning';
        if (hour < 18) return 'Good afternoon';
        return 'Good evening';
    };
    const setGreeting = () => { if (greeting) greeting.textContent = translate(greetingText()); };
    setGreeting();

    // ─── 2. Screens shelf ───────────────────────────────────────────────────
    const gallery = document.querySelector('[data-gallery]');
    const image = gallery?.querySelector('[data-gallery-image]');
    const tiles = gallery ? [...gallery.querySelectorAll('[data-shot]')] : [];
    const altFor = (tile) => translate(tile.dataset.alt);

    const show = (tile) => {
        tiles.forEach((other) => other.setAttribute('aria-pressed', String(other === tile)));
        const swap = () => {
            image.src = `../assets/images/${tile.dataset.shot}?v=2`;
            image.alt = altFor(tile);
            image.classList.remove('is-swapping');
        };
        // With reduced motion the screen changes at once; otherwise it fades (bigify.css).
        if (reduceMotion.matches) return swap();
        image.classList.add('is-swapping');
        window.setTimeout(swap, 180);
    };
    if (image) {
        tiles.forEach((tile) => tile.addEventListener('click', () => {
            if (tile.getAttribute('aria-pressed') !== 'true') show(tile);
        }));
        // The shelf can be driven with the arrow keys, like a D-pad.
        gallery.querySelector('.bf-shelf')?.addEventListener('keydown', (event) => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
            const index = tiles.indexOf(document.activeElement);
            if (!step || index < 0) return;
            event.preventDefault();
            tiles[(index + step + tiles.length) % tiles.length].focus();
        });
    }

    // ─── 3 + 4. Sections, rail and mini player ──────────────────────────────
    const sections = [...document.querySelectorAll('main section[data-title]')];
    const railLinks = [...document.querySelectorAll('[data-rail-link]')];
    const mini = document.querySelector('[data-mini]');
    const miniTitle = mini?.querySelector('[data-mini-title]');
    const miniCount = mini?.querySelector('[data-mini-count]');
    const miniTime = mini?.querySelector('[data-mini-time]');
    const motionButton = mini?.querySelector('[data-mini-motion]');
    const TRACK_SECONDS = 214; // 3:34, the sample track's length in the app's design preview
    let current = 0;

    const setCurrent = (index) => {
        current = index;
        const id = sections[index]?.id;
        railLinks.forEach((link) => link.setAttribute('aria-current', String(link.hash === `#${id}`)));
        if (miniTitle) miniTitle.textContent = translate(sections[index].dataset.title);
        if (miniCount) miniCount.textContent = `${index + 1} / ${sections.length}`;
    };

    // The current section is the last one whose top has passed the middle of the screen.
    const findCurrent = () => {
        const middle = window.innerHeight * 0.45;
        let index = 0;
        sections.forEach((section, i) => { if (section.getBoundingClientRect().top <= middle) index = i; });
        return index;
    };

    const hero = document.getElementById('overview');
    const footer = document.querySelector('.site-footer');
    const update = () => {
        const index = findCurrent();
        if (index !== current || !miniTitle?.textContent) setCurrent(index);
        // Scroll progress as the "track position".
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        mini?.style.setProperty('--bf-progress', progress.toFixed(4));
        if (miniTime) {
            const seconds = Math.round(progress * TRACK_SECONDS);
            miniTime.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        }
        // Shown once the hero card is gone, hidden again when the footer comes up.
        if (mini && hero && footer) {
            const heroGone = hero.getBoundingClientRect().bottom < window.innerHeight * 0.35;
            const footerHere = footer.getBoundingClientRect().top < window.innerHeight - 40;
            mini.classList.toggle('is-shown', heroGone && !footerHere);
        }
    };

    let queued = false;
    const onScroll = () => {
        if (queued) return;
        queued = true;
        window.requestAnimationFrame(() => { queued = false; update(); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    setCurrent(0);
    update();

    // Previous / next: jump to the neighbouring section, like skipping a track.
    const jump = (step) => {
        const target = sections[Math.min(sections.length - 1, Math.max(0, current + step))];
        target?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    };
    mini?.querySelector('[data-mini-prev]')?.addEventListener('click', () => jump(-1));
    mini?.querySelector('[data-mini-next]')?.addEventListener('click', () => jump(1));

    // The cookie button: pause or play every animation on the page (bigify.css, .bf-still).
    const motionLabel = (playing) => translate(playing ? 'Pause the page animations' : 'Play the page animations');
    if (motionButton) {
        motionButton.setAttribute('aria-label', motionLabel(true));
        motionButton.addEventListener('click', () => {
            const playing = motionButton.getAttribute('aria-pressed') !== 'true';
            motionButton.setAttribute('aria-pressed', String(playing));
            motionButton.setAttribute('aria-label', motionLabel(playing));
            document.body.classList.toggle('bf-still', !playing);
        });
    }

    // A language switch rewrites texts and attributes from their English source; put ours back.
    window.addEventListener('site-language-change', () => {
        setGreeting();
        setCurrent(current);
        const shown = tiles.find((tile) => tile.getAttribute('aria-pressed') === 'true');
        if (image && shown) image.alt = altFor(shown);
        if (motionButton) motionButton.setAttribute('aria-label', motionLabel(motionButton.getAttribute('aria-pressed') === 'true'));
    });
})();
