// A stand-in for the browser's drawing, for the 3D Containers screen in Node: a drawing context that takes every call and draws nothing.
// extra: answers of its own.
function fakeContext(canvas, extra) {
    const answers = {
        canvas,
        drawingBufferWidth: 100,
        drawingBufferHeight: 100,
        getContextAttributes: () => ({ alpha: true }),
        getExtension: () => null,
        getSupportedExtensions: () => [],
        isContextLost: () => false,
        getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
        getParameter: (name) => (name === 'VERSION' ? 'WebGL 2.0' : name === 'SCISSOR_BOX' || name === 'VIEWPORT' ? [0, 0, 100, 100] : 16),
        getProgramParameter: (_program, name) => (name === 'ACTIVE_UNIFORMS' || name === 'ACTIVE_ATTRIBUTES' ? 0 : true),
        getShaderParameter: () => true,
        getProgramInfoLog: () => '',
        getShaderInfoLog: () => '',
        getError: () => 0,
        checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE',
        measureText: () => ({ width: 10 }),
        ...extra,
    };
    const brush = () => ({ addColorStop() {}, data: new Uint8ClampedArray(4) });
    return new Proxy(answers, {
        get: (own, key) => (key in own ? own[key] : typeof key !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(key) ? key : brush),
        set: () => true,
    });
}

// asked: what the drawing context was asked for
export function fakeCanvas(extra) {
    const canvas = new EventTarget();
    let context = null;
    const getContext = (_name, asked) => {
        canvas.asked ??= asked;
        return (context ??= fakeContext(canvas, extra));
    };
    return Object.assign(canvas, { width: 100, height: 100, clientWidth: 100, clientHeight: 100, style: {}, setAttribute() {}, getContext });
}

// Puts the browser parts three.js asks for on the global object, for one test. own: more of them, or others.
export function standInBrowser(t, extra = {}, own = {}) {
    const stand = {
        self: globalThis,
        window: globalThis,
        document: { createElement: () => fakeCanvas(extra), createElementNS: () => fakeCanvas(extra) },
        requestAnimationFrame: () => 0,
        cancelAnimationFrame: () => {},
        WebGL2RenderingContext: class {},
        devicePixelRatio: 1,
        ...own,
    };
    const before = {};
    for (const [name, value] of Object.entries(stand)) {
        before[name] = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    }
    t.after(() => {
        for (const [name, was] of Object.entries(before)) was === undefined ? delete globalThis[name] : Object.defineProperty(globalThis, name, was);
    });
}
