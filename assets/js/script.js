(() => {
    const isHomePage = document.body.classList.contains('home-page');
    const isLegalPage = document.body.classList.contains('legal-page');

    if (isHomePage || isLegalPage) {
        if ('scrollRestoration' in history) {
            history.scrollRestoration = 'manual';
        }

        // Keep entry pages at the top while preserving intentional legal-document anchors.
        const resetInitialScroll = () => {
            if (isHomePage && window.location.hash) {
                history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
            }

            if (isLegalPage && window.location.hash) return;

            const root = document.documentElement;
            const previousScrollBehavior = root.style.scrollBehavior;
            root.style.scrollBehavior = 'auto';
            window.scrollTo(0, 0);
            root.scrollTop = 0;
            document.body.scrollTop = 0;

            window.requestAnimationFrame(() => {
                root.style.scrollBehavior = previousScrollBehavior;
            });
        };

        const alignInitialLegalAnchor = () => {
            if (!isLegalPage || !window.location.hash) return;

            const target = document.getElementById(window.location.hash.slice(1));
            if (!target) return;

            const root = document.documentElement;
            const previousScrollBehavior = root.style.scrollBehavior;
            const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
            const targetTop = target.getBoundingClientRect().top + window.scrollY - headerHeight - 18;

            root.style.scrollBehavior = 'auto';
            window.scrollTo(0, Math.max(0, targetTop));
            window.requestAnimationFrame(() => {
                root.style.scrollBehavior = previousScrollBehavior;
            });
        };

        const settleInitialPosition = () => {
            resetInitialScroll();
            alignInitialLegalAnchor();
            window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
                resetInitialScroll();
                alignInitialLegalAnchor();
            }));
        };

        settleInitialPosition();
        window.addEventListener('load', () => {
            settleInitialPosition();
            window.setTimeout(alignInitialLegalAnchor, 300);
        }, { once: true });
        window.addEventListener('pageshow', settleInitialPosition);

        if (isLegalPage && document.fonts?.ready) {
            document.fonts.ready.then(alignInitialLegalAnchor).catch(() => {});
        }
    }

    const menuButton = document.querySelector('.menu-toggle');
    const siteNav = document.querySelector('.site-nav');

    const closeMenu = () => {
        if (!menuButton || !siteNav) return;
        menuButton.setAttribute('aria-expanded', 'false');
        siteNav.classList.remove('open');
    };

    if (menuButton && siteNav) {
        menuButton.addEventListener('click', () => {
            const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
            menuButton.setAttribute('aria-expanded', String(!isOpen));
            siteNav.classList.toggle('open', !isOpen);
        });

        siteNav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') closeMenu();
        });
    }

    const reveals = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
        const revealObserver = new IntersectionObserver((entries, observer) => {
            // Elements entering together (a row of cards) arrive one after another.
            entries.filter((entry) => entry.isIntersecting).forEach((entry, index) => {
                observer.unobserve(entry.target);
                window.setTimeout(() => entry.target.classList.add('is-visible'), Math.min(index, 6) * 50);
            });
        }, { rootMargin: '0px 0px -7% 0px', threshold: 0.08 });

        reveals.forEach((element) => revealObserver.observe(element));
    } else {
        reveals.forEach((element) => element.classList.add('is-visible'));
    }

    const sectionLinks = [...document.querySelectorAll('.site-nav a[href^="#"]')];
    const linkedSections = sectionLinks
        .map((link) => document.querySelector(link.getAttribute('href')))
        .filter(Boolean);

    if ('IntersectionObserver' in window && linkedSections.length) {
        const sectionObserver = new IntersectionObserver((entries) => {
            const visible = entries.find((entry) => entry.isIntersecting);
            if (!visible) return;
            sectionLinks.forEach((link) => {
                link.classList.toggle('active', link.getAttribute('href') === `#${visible.target.id}`);
            });
        }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });

        linkedSections.forEach((section) => sectionObserver.observe(section));
    }

    const root = document.documentElement;
    const header = document.querySelector('.site-header');
    let scrollFrame = 0;

    // Scroll progress outline: a rounded rectangle traced around the top bar (styled in base.css).
    // The stroke is one long dash; pathLength="100" lets the dash offset be a plain percentage.
    // The rectangle is re-measured whenever the bar changes size (window width, mobile layout).
    const svgNS = 'http://www.w3.org/2000/svg';
    let progressOutline = null;
    let progressRect = null;
    if (header) {
        progressOutline = document.createElementNS(svgNS, 'svg');
        progressOutline.setAttribute('class', 'bar-progress is-empty');
        progressOutline.setAttribute('aria-hidden', 'true');
        const defs = document.createElementNS(svgNS, 'defs');
        const gradient = document.createElementNS(svgNS, 'linearGradient');
        gradient.id = 'bar-progress-gradient';
        // The gradient runs left → right across the bar; its colours are set in base.css.
        ['0', '0.55', '1'].forEach((offset) => {
            const stop = document.createElementNS(svgNS, 'stop');
            stop.setAttribute('offset', offset);
            gradient.append(stop);
        });
        defs.append(gradient);
        progressRect = document.createElementNS(svgNS, 'rect');
        progressRect.setAttribute('pathLength', '100');
        progressRect.setAttribute('stroke-dasharray', '100 100');
        progressRect.setAttribute('stroke-dashoffset', '100');
        progressOutline.append(defs, progressRect);
        header.prepend(progressOutline);

        const fitOutline = () => {
            const { width, height } = header.getBoundingClientRect();
            const inset = 1; // half the stroke width, so the line sits exactly on the bar's edge
            const radius = Math.min(parseFloat(getComputedStyle(header).borderTopLeftRadius) || 0, height / 2);
            progressRect.setAttribute('x', inset);
            progressRect.setAttribute('y', inset);
            progressRect.setAttribute('width', Math.max(0, width - inset * 2));
            progressRect.setAttribute('height', Math.max(0, height - inset * 2));
            progressRect.setAttribute('rx', Math.max(0, radius - inset));
        };
        fitOutline();
        if ('ResizeObserver' in window) new ResizeObserver(fitOutline).observe(header);
        else window.addEventListener('resize', fitOutline);
    }

    const updateScrollState = () => {
        scrollFrame = 0;
        const scrollRange = Math.max(1, root.scrollHeight - window.innerHeight);
        const progress = Math.min(1, window.scrollY / scrollRange);
        header?.classList.toggle('is-scrolled', window.scrollY > 40);
        if (progressRect) {
            progressRect.setAttribute('stroke-dashoffset', String(100 - progress * 100));
            progressOutline.classList.toggle('is-empty', progress < 0.002);
        }
    };

    window.addEventListener('scroll', () => {
        if (scrollFrame) return;
        scrollFrame = window.requestAnimationFrame(updateScrollState);
    }, { passive: true });
    updateScrollState();

    const canTrackPointer = window.matchMedia('(pointer: fine)').matches;
    // Only the lights that follow the pointer get its position, at most once per frame. Setting it
    // on <html> made the browser recheck the style of the whole page for every pointer move.
    const pointerLights = document.querySelectorAll('.cursor-glow, .realm-lantern');
    if (canTrackPointer && pointerLights.length) {
        let pointer = null;
        window.addEventListener('pointermove', (event) => {
            if (!pointer) window.requestAnimationFrame(() => {
                pointerLights.forEach((light) => {
                    light.style.setProperty('--pointer-x', `${pointer.x}px`);
                    light.style.setProperty('--pointer-y', `${pointer.y}px`);
                });
                pointer = null;
            });
            pointer = { x: event.clientX, y: event.clientY };
        }, { passive: true });
    }

    document.querySelectorAll('[data-realm-map]').forEach((map) => {
        const frame = map.querySelector('.realm-map-frame');
        const options = map.querySelectorAll('.realm-map-option');
        options.forEach((option) => option.addEventListener('click', () => {
            const view = option.dataset.map;
            options.forEach((other) => other.setAttribute('aria-pressed', String(other === option)));
            map.querySelectorAll('.realm-map-image').forEach((image) => {
                const shown = image.dataset.map === view;
                image.classList.toggle('is-shown', shown);
                if (shown && frame) frame.href = image.getAttribute('src');
            });
        }));
    });

    // Contact: the current time in Germany and whether Okami is likely to answer now.
    // Texts are written here in both languages; the clock's nodes are skipped by translations.js.
    document.querySelectorAll('[data-clock]').forEach((clock) => {
        const from = Number(clock.dataset.replyFrom ?? 10);
        const until = Number(clock.dataset.replyUntil ?? 22);
        const timeOutput = clock.querySelector('[data-clock-time]');
        const stateOutput = clock.querySelector('[data-clock-state]');
        const noteOutput = clock.querySelector('[data-clock-note]');
        const pad = (hour) => `${String(hour).padStart(2, '0')}:00`;
        // The dial: one mark per hour, placed by --h (home.css). 0, 6, 12 and 18 carry their number,
        // the hours in which Okami usually answers are coloured.
        const hours = Array.from({ length: 24 }, (_, hour) => {
            const mark = document.createElement('i');
            mark.className = 'contact-dial-hour';
            mark.setAttribute('aria-hidden', 'true');
            mark.setAttribute('data-no-translate', '');
            mark.style.setProperty('--h', String(hour));
            mark.classList.toggle('is-reply', hour >= from && hour < until);
            if (hour % 6 === 0) {
                mark.classList.add('is-number');
                mark.append(Object.assign(document.createElement('b'), { textContent: String(hour) }));
            }
            return mark;
        });
        clock.querySelector('[data-clock-dial]').append(...hours);
        const berlinParts = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Europe/Berlin', hourCycle: 'h23',
            year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
        });

        const render = () => {
            const now = new Date();
            const part = Object.fromEntries(berlinParts.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
            const de = document.documentElement.lang === 'de';
            const available = part.hour >= from && part.hour < until;

            timeOutput.textContent = `${String(part.hour).padStart(2, '0')}:${String(part.minute).padStart(2, '0')}`;
            hours.forEach((mark, hour) => mark.classList.toggle('is-now', hour === part.hour));
            // Turns the shape behind the time. Counted over the whole day, so it never spins back.
            clock.style.setProperty('--clock-minute', String(part.hour * 60 + part.minute));
            clock.classList.toggle('is-available', available);

            if (available) {
                stateOutput.textContent = de ? 'Gerade bin ich meistens erreichbar.' : 'I’m usually around right now.';
            } else if (part.hour < from) {
                stateOutput.textContent = de ? 'In Deutschland ist gerade Nacht.' : 'It’s night-time in Germany.';
            } else {
                stateOutput.textContent = de ? 'Für heute bin ich wahrscheinlich offline.' : 'I’m probably offline for today.';
            }

            // Reply hours in German time, plus the visitor's own time when their clock differs.
            const berlinOffset = Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute) - Math.floor(now.getTime() / 60000) * 60000;
            const local = (hour) => new Date(Date.UTC(part.year, part.month - 1, part.day, hour) - berlinOffset)
                .toLocaleTimeString(de ? 'de-DE' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
            const sameClock = Math.abs(berlinOffset + now.getTimezoneOffset() * 60000) < 60000;
            noteOutput.textContent = de
                ? `Ich antworte meist zwischen ${pad(from)} und ${pad(until)} Uhr deutscher Zeit${sameClock ? '' : ` (bei dir ${local(from)}–${local(until)})`}.`
                : `I usually answer between ${pad(from)} and ${pad(until)} German time${sameClock ? '' : ` (${local(from)}–${local(until)} for you)`}.`;
        };

        render();
        // Re-render on the next full minute, then every minute.
        window.setTimeout(() => {
            render();
            window.setInterval(render, 60000);
        }, 60000 - (Date.now() % 60000) + 50);
        window.addEventListener('site-language-change', render);
    });

    // Error pages: show the address the visitor asked for in the terminal (textContent, so it is never run as HTML).
    document.querySelectorAll('[data-error-path]').forEach((element) => {
        element.textContent = decodeURI(window.location.pathname + window.location.search);
    });

    document.querySelectorAll('[data-year]').forEach((element) => {
        element.textContent = new Date().getFullYear();
    });

    document.querySelectorAll('.copy-code').forEach((button) => {
        button.addEventListener('click', async () => {
            const code = button.closest('.code-box')?.querySelector('code')?.textContent;
            if (!code || !navigator.clipboard) return;

            try {
                await navigator.clipboard.writeText(code.trim());
                button.dataset.copyState = 'copied';
                window.siteLanguage?.updateDynamicControls();
                window.setTimeout(() => {
                    button.dataset.copyState = 'copy';
                    window.siteLanguage?.updateDynamicControls();
                }, 1400);
            } catch {
                button.dataset.copyState = 'select';
                window.siteLanguage?.updateDynamicControls();
            }
        });
    });
})();
