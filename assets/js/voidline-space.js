// Voidline "Starlight" backdrop: a starfield and a black hole with its accretion
// disk rising behind the hero laptop.
// One WebGL fragment shader on a fixed canvas, no library (the CSP allows only
// our own scripts). Everything is drawn analytically; the black hole bends
// the stars around it.
// Phones and tablets get a light version, because drawing the whole screen again for every
// frame is too much for them: the sky is drawn once as a still picture, and only the hole
// moves, on its own small canvas that scrolls with the page and rests when it is out of view.
// Without WebGL the page keeps its plain dark background. With reduced motion
// the scene is drawn still and only redrawn on scroll and resize.
(() => {
    const canvas = document.querySelector('[data-voidline-space]');
    if (!canvas) return;
    // Touch devices and narrow windows use the light version. Decided once, when the page loads.
    const light = window.matchMedia('(pointer: coarse), (max-width: 899px)').matches;
    // In the light version WebGL lives on the hole's own canvas; the page's canvas only holds the sky.
    const stage = light ? document.createElement('canvas') : canvas;
    const gl = stage.getContext('webgl', { alpha: light, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return;

    const vert = `attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;
    const frag = `
precision highp float;
uniform vec2 uRes;      // canvas size in device pixels
uniform float uK;       // device pixels per CSS pixel
uniform float uTime;
uniform float uScroll;
uniform vec3 uBH;       // black hole: centre (CSS px) and shadow radius

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return v;
}

// The sky behind everything: deep violet, a faint nebula and three layers of stars.
vec3 sky(vec2 p) {
    vec2 n = p / 700.0 + vec2(0.0, uScroll / 2600.0);
    float neb = fbm(n + vec2(uTime * 0.004, 0.0));
    float neb2 = fbm(n * 1.7 + 8.0);
    vec3 col = vec3(0.022, 0.016, 0.040);
    col += vec3(0.33, 0.20, 0.62) * pow(neb, 3.0) * 0.32;
    col += vec3(0.12, 0.45, 0.50) * pow(neb2, 4.0) * 0.20;
    for (int l = 0; l < 3; l++) {
        float fl = float(l);
        float s = 70.0 + fl * 34.0;
        vec2 q = (p + vec2(0.0, uScroll * (0.04 + 0.05 * fl))) / s;
        vec2 id = floor(q), f = fract(q) - 0.5;
        float h = hash(id + fl * 31.7);
        if (h > 0.78) {
            vec2 o = vec2(hash(id + 7.1), hash(id + 13.3)) - 0.5;
            float d = length(f - o * 0.7) * s;          // distance in CSS px
            float tw = 0.65 + 0.35 * sin(uTime * (0.8 + h * 2.5) + h * 40.0);
            float size = 0.7 + (h - 0.78) * 6.0;
            float b = (smoothstep(size + 0.9, 0.0, d) + exp(-d * 0.45) * 0.25) * tw;
            vec3 tint = mix(vec3(0.78, 0.74, 1.0), vec3(1.0, 0.86, 0.62), hash(id + 3.0));
            col += tint * b * (0.55 + 0.45 * fl);
        }
    }
    return col;
}

// fbm for the disk. "px" is how far one canvas pixel reaches in noise space: detail finer
// than a pixel fades to its average instead of flickering as grain or ripple patterns.
float fbmSoft(vec2 p, float px) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < OCTAVES; i++) {
        v += a * mix(noise(p), 0.5, smoothstep(0.25, 0.75, px));
        p = p * 2.03 + 17.1; px *= 2.03; a *= 0.5;
    }
    return v + (a - 0.015625) * (OCTAVES < 5 ? 1.0 : 0.0);   // octaves left out count with their average
}

// One layer of streaks, wound up for "t" seconds (can be negative). The inner rings turn
// faster, so the pattern gets tighter the further t is from 0: keep t small.
// grad: how much radius (x) and angle (y) change from one canvas pixel to the next.
float streaks(float a, float r, float t, float seed, vec2 grad) {
    float spin = a + t * 0.9 / (r * r);
    float wind = abs(t) * 1.8 / (r * r * r);             // extra turn per step outwards
    float px = 2.6 * grad.x + 2.2 * (grad.y + wind * grad.x);
    return fbmSoft(vec2(cos(spin), sin(spin)) * 2.2 + vec2(r * 2.6 + seed, seed * 0.7), px);
}

// The accretion disk in its own tilted plane: hot gold inside, violet at the edge,
// streaks that turn faster close to the hole, the side coming towards us brighter.
vec4 disk(vec2 d, float R) {
    float c = cos(-0.16), s = sin(-0.16);
    vec2 q = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
    q.y /= 0.24;
    float r = length(q) / R;
    float a = atan(q.y, q.x);
    float m = smoothstep(1.45, 1.75, r) * smoothstep(4.6, 2.2, r);
    if (m <= 0.0) return vec4(0.0);
    // Pixel footprint in the disk's plane, which is squashed to 0.24 vertically.
    vec2 n = abs(q) / (r * R);
    vec2 grad = vec2(length(vec2(n.x, n.y / 0.24)), length(vec2(n.y, n.x / 0.24)) / r) / (R * uK);
    // Two layers take turns, half a cycle apart. Each one starts over with a new pattern while
    // it is invisible, so the disk keeps turning for hours without ever winding up.
    const float CYCLE = 14.0;                            // seconds per layer
    float t0 = uTime / CYCLE, t1 = t0 + 0.5;
    float s0 = streaks(a, r, (fract(t0) - 0.5) * CYCLE, mod(floor(t0), 64.0) * 5.3, grad);
    float s1 = streaks(a, r, (fract(t1) - 0.5) * CYCLE, mod(floor(t1), 64.0) * 5.3 + 2.9, grad);
    float w1 = abs(fract(t0) - 0.5) * 2.0, w0 = 1.0 - w1; // 0 exactly when that layer restarts
    // Blending two patterns flattens them; dividing by the weights' length keeps the contrast even.
    float streak = 0.48 + ((s0 - 0.48) * w0 + (s1 - 0.48) * w1) / length(vec2(w0, w1));
    float heat = smoothstep(4.4, 1.6, r);
    vec3 col = mix(vec3(0.55, 0.36, 1.0), vec3(1.0, 0.72, 0.38), heat);
    col = mix(col, vec3(1.0, 0.96, 0.88), pow(heat, 3.0));
    float dopp = 1.0 + 0.75 * cos(a + 3.14159);
    float b = m * (0.35 + 1.25 * streak * streak) * dopp;
    return vec4(col * b, m);
}

// The black hole itself: its light (rgb) and how much of the sky it hides (a).
vec4 hole(vec2 d, float r, float R) {
    vec4 dk = disk(d, R);
    float behind = step(d.y, 0.0);
    // the far half of the disk, and its image bent over the top of the shadow
    vec3 c = dk.rgb * behind;
    float arcR = r / R;
    if (abs(arcR - 1.28) < 0.55) {
        float arc = exp(-pow((arcR - 1.28) / 0.16, 2.0)) * (0.55 + 0.45 * smoothstep(0.2, -0.9, d.y / r));
        float arcSpin = atan(d.y, d.x) - uTime * 0.6;
        arc *= 0.6 + 0.8 * fbm(vec2(cos(arcSpin), sin(arcSpin)) * 2.0 + 4.0);
        c += vec3(1.0, 0.80, 0.52) * arc * 0.9;
    }
    // the shadow and the thin photon ring at its edge
    float open = smoothstep(R * 0.98, R * 1.04, r);
    c *= open;
    c += vec3(1.0, 0.88, 0.70) * exp(-pow((arcR - 1.05) / 0.035, 2.0)) * 1.1;
    // the near half of the disk passes in front of the shadow
    c += dk.rgb * (1.0 - behind);
    // a soft glow around it all
    c += vec3(0.50, 0.32, 0.95) * exp(-max(r - R, 0.0) / (R * 1.6)) * 0.10 * GLOW_END;
    return vec4(c, 1.0 - open);
}

vec3 blackHole(vec2 p, vec3 col) {
    vec2 d = p - uBH.xy;
    float R = uBH.z;
    float r = length(d);
    if (r > R * 7.0) return col;
    // the stars behind are pulled into a ring around the shadow
    vec2 lensed = p - d / max(r, 0.001) * (R * R * 1.6 / max(r, R * 0.6));
    vec3 c = mix(col, sky(lensed), smoothstep(R * 7.0, R * 3.0, r));
    vec4 h = hole(d, r, R);
    return c * (1.0 - h.a) + h.rgb;
}

void main() {
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uK;
    // keep the text readable: darken a little towards the centre column
    float cx = abs(p.x / (uRes.x / uK) - 0.5);
    float shade = 0.62 + 0.38 * smoothstep(0.12, 0.42, cx);
#if PART == 2
    // light version, moving part: only the hole, see-through everywhere else
    vec2 d = p - uBH.xy;
    float r = length(d);
    vec4 h = hole(d, r, uBH.z);
    vec3 col = min(h.rgb * shade, 1.0);
    gl_FragColor = vec4(col, max(h.a, max(col.r, max(col.g, col.b))));
#else
    vec3 col = sky(p);
#if PART == 0
    col = blackHole(p, col);
#endif
    gl_FragColor = vec4(col * shade, 1.0);
#endif
}`;

    const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
        return s;
    };
    // Builds one version of the shader and makes it the active one.
    // part 0: sky and hole together (desktop), 1: only the sky, 2: only the hole.
    // Returns the places of its uniforms, or null if the device refuses it.
    const use = (part) => {
        const head = `#define PART ${part}\n#define OCTAVES ${part === 2 ? 3 : 5}\n`
            // the hole's own canvas is ${HALF} radii high on each side, so its glow has to end there
            + `#define GLOW_END ${part === 2 ? `smoothstep(R * ${HALF}.0, R * 2.0, r)` : '1.0'}\n`;
        const vs = compile(gl.VERTEX_SHADER, vert);
        const fs = compile(gl.FRAGMENT_SHADER, head + frag);
        if (!vs || !fs) return null;
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null; }
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'a');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const u = (n) => gl.getUniformLocation(prog, n);
        return { res: u('uRes'), k: u('uK'), time: u('uTime'), scroll: u('uScroll'), bh: u('uBH') };
    };
    const HALF = 4;

    // The black hole rises behind the laptop's lid.
    const shot = document.querySelector('.voidline-hero-shot');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    let k = 1, w = 0, h = 0, running = false, frame = 0;

    // ─── Light version: phones and tablets ───────────────────────────────────
    if (light) {
        const FRAME = 1000 / 30;                         // the disk turns slowly: 30 pictures a second are enough
        const paper = canvas.getContext('2d');
        let u = null, visible = false, last = 0, bh = [0, 0, 0];

        // The sky: drawn once with WebGL, then kept as a plain picture.
        const drawSky = () => {
            w = document.documentElement.clientWidth;
            h = canvas.clientHeight;                     // 100vh, so the address bar sliding away changes nothing
            k = Math.min(window.devicePixelRatio || 1, 2) * 0.75;
            stage.width = canvas.width = Math.round(w * k);
            stage.height = canvas.height = Math.round(h * k);
            const s = use(1);
            if (!s) return;
            gl.viewport(0, 0, stage.width, stage.height);
            gl.uniform2f(s.res, stage.width, stage.height);
            gl.uniform1f(s.k, k);
            gl.uniform1f(s.time, 40);
            gl.uniform1f(s.scroll, 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            paper.drawImage(stage, 0, 0);
            canvas.classList.add('is-ready');
        };

        // One picture of the hole.
        const drawHole = (now) => {
            if (!u) return;
            gl.uniform2f(u.res, stage.width, stage.height);
            gl.uniform1f(u.k, k);
            gl.uniform3f(u.bh, bh[0], bh[1], bh[2]);
            gl.uniform1f(u.time, reduce.matches ? 40 : (now - start) / 1000);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        };

        // Puts the hole's canvas behind the lid. Offsets instead of getBoundingClientRect,
        // because the laptop is still moving while it fades in.
        const place = () => {
            let x = 0, y = 0;
            for (let e = shot; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
            const R = shot.offsetWidth * 0.12, half = Math.ceil(R * HALF);
            bh = [x + shot.offsetWidth * 0.5, half, R];
            stage.style.top = `${Math.round(y + shot.offsetWidth * 0.035) - half}px`;
            stage.style.height = `${half * 2}px`;
            const cw = Math.round(w * k), ch = Math.round(half * 2 * k);
            if (stage.width !== cw || stage.height !== ch) {
                stage.width = cw;
                stage.height = ch;
                gl.viewport(0, 0, cw, ch);
            }
            drawHole(performance.now());
        };

        const tick = (now) => {
            frame = requestAnimationFrame(tick);
            if (now - last < FRAME - 4) return;          // 4 ms of slack, so a 60 Hz screen hits every second frame
            last = now;
            drawHole(now);
        };
        // Runs only while the hole is on screen, the tab is open and motion is wanted.
        const update = () => {
            cancelAnimationFrame(frame);
            if (visible && !document.hidden && !reduce.matches) frame = requestAnimationFrame(tick);
            else drawHole(performance.now());
        };
        const build = () => {
            drawSky();
            if (!shot) return;
            u = use(2);
            if (!u) return;
            gl.viewport(0, 0, stage.width, stage.height);
            place();
        };

        build();
        if (!shot || !u) return;
        stage.className = 'voidline-hole';
        stage.setAttribute('aria-hidden', 'true');
        canvas.after(stage);
        new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(stage);
        // Text above the laptop can change height (language, fonts): keep the hole behind the lid.
        new ResizeObserver(() => (document.documentElement.clientWidth === w ? place() : build())).observe(document.body);
        document.addEventListener('visibilitychange', update);
        reduce.addEventListener('change', update);
        // Phones may take the graphics memory away in the background: build everything again afterwards.
        stage.addEventListener('webglcontextlost', (e) => { e.preventDefault(); u = null; });
        stage.addEventListener('webglcontextrestored', () => { build(); update(); });
        return;
    }

    // ─── Full version: desktop ───────────────────────────────────────────────
    const u = use(0);
    if (!u) return;

    const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        k = dpr * (window.innerWidth > 1600 ? 0.6 : 0.75);
        w = window.innerWidth;
        h = window.innerHeight;
        canvas.width = Math.round(w * k);
        canvas.height = Math.round(h * k);
        gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (now) => {
        const narrow = w < 900;
        if (shot) {
            const r = shot.getBoundingClientRect();
            gl.uniform3f(u.bh, r.left + r.width * 0.5, r.top + r.width * 0.035, r.width * (narrow ? 0.12 : 0.14));
        } else {
            gl.uniform3f(u.bh, w * 0.8, -400, 0);
        }
        gl.uniform2f(u.res, canvas.width, canvas.height);
        gl.uniform1f(u.k, k);
        gl.uniform1f(u.time, reduce.matches ? 40 : (now - start) / 1000);
        gl.uniform1f(u.scroll, window.scrollY);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // Full speed only while the hole is on screen or the page is moving. Further down there are
    // just slowly twinkling stars, and 12 pictures a second are plenty for those.
    let drawn = 0, drawnAt = -1;
    const loop = (now) => {
        frame = running ? requestAnimationFrame(loop) : 0;
        const moved = window.scrollY !== drawnAt;
        const box = shot?.getBoundingClientRect();
        const near = box && box.bottom > 0 && box.top - box.width * 0.35 < h;
        if (!moved && now - drawn < (near ? 14 : 80)) return;   // 14 ms: never more than about 60 a second
        drawn = now;
        drawnAt = window.scrollY;
        draw(now);
    };
    const play = () => {
        if (running || reduce.matches || document.hidden) return;
        running = true;
        frame = requestAnimationFrame(loop);
    };
    const pause = () => { running = false; if (frame) cancelAnimationFrame(frame); frame = 0; };
    const still = () => { if (!running) requestAnimationFrame(draw); };

    resize();
    canvas.classList.add('is-ready');
    draw(performance.now());
    play();
    window.addEventListener('resize', () => { resize(); still(); });
    window.addEventListener('scroll', still, { passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? pause() : play()));
    reduce.addEventListener('change', () => (reduce.matches ? (pause(), still()) : play()));
})();
