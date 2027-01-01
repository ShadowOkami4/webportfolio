'use strict';

document.documentElement.classList.add('js');

try {
    const savedLanguage = window.localStorage.getItem('okami-language');
    document.documentElement.dataset.language = savedLanguage === 'de' ? 'de' : 'en';
    document.documentElement.lang = document.documentElement.dataset.language;
} catch {
    document.documentElement.dataset.language = 'en';
}

// Arriving through a page transition: the top bar is already there, so it must not drop in again (base.css).
window.addEventListener('pagereveal', (event) => {
    if (event.viewTransition) document.documentElement.classList.add('came-by-link');
});

// Tell the CSS how big one real screen pixel is. It changes with the browser zoom (at 80% it is
// 1.25 CSS px); the background grid uses it so no line falls between two pixels (base.css).
const setDevicePixel = () => {
    document.documentElement.style.setProperty('--device-px', `${1 / (window.devicePixelRatio || 1)}px`);
};
setDevicePixel();
window.addEventListener('resize', setDevicePixel); // zooming also fires "resize"

if (document.documentElement.hasAttribute('data-home')) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

    if (window.location.hash) {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }

    window.scrollTo(0, 0);
}
