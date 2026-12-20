// The moving light round the Legendary and Exotic cards at the end of an opening (build-plan 47d): five effects, one picked by the player
// in the settings ("Legendary and Exotic cards", kasp_cardeffect). The owner chose them in a prototype on 2026-12-20, Lightning first. Each
// one is a small WebGL2 drawing round its card, on one clear canvas that stands over those cards and behind the others: gold for a
// Legendary, red and a little stronger for an Exotic. container_show.ts makes it when an opening that has such a reward starts (the
// graphics card then builds the program while the rewards come), draws it with the scene's own frames, and frees it when the show ends.
// The settings tab imports the names from here too, so the list is written once.

export const CARD_EFFECT_IDS = ['lightning', 'fire', 'eclipse', 'edge', 'sparks', 'none'] as const;
export type CardEffectId = (typeof CARD_EFFECT_IDS)[number];
export const CARD_EFFECT_KEY = 'kasp_cardeffect';
export const CARD_EFFECT_FALLBACK: CardEffectId = 'lightning';
export const cardEffectOf = (saved: string | null): CardEffectId => CARD_EFFECT_IDS.find((id) => id === saved) ?? CARD_EFFECT_FALLBACK;

// The drawing's numbers are in px of a 1920x1080 screen, where a card is this wide; UNIT_ROUND is its corner (glass_containers.css) and REACH
// how far round the card an effect may go.
const UNIT_CARD = 135;
const UNIT_ROUND = 8;
const REACH = 135;
// the effect starts this long after its card begins to land (s)
const HIT_S = 0.18;

const VERTEX = `#version 300 es
in vec2 v; uniform vec2 far, mid, view; out vec2 p;
void main() { p = v * far; gl_Position = vec4((mid + p) / view, 0., 1.); }`;

// p: the place from the card's middle. d: how far outside the card's edge. come: the burst as the card lands, 3.2 down to 1.
const BEFORE = `#version 300 es
precision highp float;
uniform vec2 half_, far; uniform float radius, time, age, power, seed; uniform vec3 hue;
in vec2 p; out vec4 color;
float hash(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float noise(vec2 q) {
  vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 q) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(q); q = mat2(1.6, 1.2, -1.2, 1.6) * q; a *= .5; } return s; }
float box(vec2 q) { vec2 d = abs(q) - half_ + radius; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - radius; }
// from dark to the hottest: gold burns to pale yellow, red to orange
vec3 heat(float h) {
  vec3 deep = hue * vec3(.8, .22, .1), hot = mix(vec3(1., .5, .16), vec3(1., .9, .58), smoothstep(.2, .5, hue.g));
  vec3 c = mix(deep * smoothstep(0., .3, h), hue * vec3(1.1, 1., 1.), smoothstep(.25, .6, h));
  return mix(c, hot, smoothstep(.6, 1.05, h)) * smoothstep(0., .25, h) * (1. + .5 * h);
}
float sparks(float many, float rise, float spread) {
  float s = 0.;
  for (int i = 0; i < 26; i++) {
    float n = float(i) + seed * 31.; if (float(i) >= many) break;
    float life = fract(hash(vec2(n, 3.1)) + time * (.22 + .3 * hash(vec2(n, 7.7))));
    vec2 at = vec2((hash(vec2(n, 1.3)) * 2. - 1.) * half_.x * spread, -half_.y * .6 + life * (half_.y * 1.6 + rise));
    at.x += sin(time * 2.2 + n * 4.) * 7. * life + (noise(vec2(n, time * .8)) - .5) * 26. * life;
    float size = mix(2.1, .7, life), l = length((p - at) * vec2(1., .72));
    s += (exp(-l * l / (size * size)) + .16 * exp(-l / (size * 3.2))) * smoothstep(0., .12, life) * smoothstep(1., .55, life) * (.6 + .4 * sin(time * 17. + n * 9.));
  }
  return s;
}
void main() {
  float d = box(p), t = time + seed * 13.7, come = 1. + 2.2 * exp(-3.2 * age), outside = smoothstep(-1.5, 1.5, d);
  vec3 c = vec3(0.);
`;

const AFTER = `
  c *= power * mix(1., come, .35); c = 1. - exp(-c * 1.35);
  c *= smoothstep(1., .72, max(abs(p.x) / far.x, abs(p.y) / far.y));
  color = vec4(c, max(c.r, max(c.g, c.b)) * .35);
}`;

const EFFECTS: Readonly<Record<Exclude<CardEffectId, 'none'>, string>> = {
    // three bolts run round the card and jump to a new way about ten times a second
    lightning: `
  for (int i = 0; i < 3; i++) {
    float k = float(i), b = floor(t * (9. + k * 2.)), off = (fbm(p * .034 + k * 17. + b * 3.17) - .5) * 52. + (noise(p * .16 + b * 5.) - .5) * 9.;
    float on = step(.28, hash(vec2(b, k + seed))), l = abs(d - 5. - off * .55);
    c += on * (vec3(.9) * exp(-l / 1.1) + hue * (.75 * exp(-l / 4.5) + .16 * exp(-l / 16.)));
  }
  c *= smoothstep(46., 12., abs(d)) * smoothstep(-16., -3., d);
  c += hue * .3 * exp(-max(d, 0.) / 22.) * outside * (.7 + .3 * noise(vec2(floor(t * 11.), 1.)));`,
    // it climbs round the card and stands highest over it
    fire: `
  float high = max(p.y - half_.y, 0.) / (92. * (.85 + .15 * come)), low = max(-half_.y - p.y, 0.);
  vec2 q = vec2(p.x + (noise(vec2(p.y * .022 - t * 1.5, seed * 9.)) - .5) * 34. * min(high * 1.6, 1.), p.y);
  float aside = max(abs(q.x) - half_.x + high * 30., 0.) / (13. + 9. * smoothstep(-half_.y, half_.y, p.y));
  float n = smoothstep(.22, .78, fbm(vec2(q.x * .04 + seed * 7., q.y * .0155 - t * 1.55))), m = fbm(vec2(q.x * .085 + 9., q.y * .035 - t * 2.7));
  float h = (n * 1.15 + m * .5 + .12 - high * 1.75 - aside * 1.05 - low / 9.) * smoothstep(-7., 3., d);
  c = heat(clamp(h, 0., 1.05)) + hue * vec3(1., .5, .3) * .3 * exp(-max(d, 0.) / 26.) * outside + heat(.75) * sparks(16., 95., 1.1);`,
    // the scene's own eclipse, round the card
    eclipse: `
  vec2 a = normalize(p / half_); float ray = fbm(a * 2.6 + vec2(t * .07, seed * 5.)), fine = fbm(a * 8. - vec2(t * .11, 2.));
  float reach = 12. + 78. * pow(ray, 2.1) + 22. * fine * fine;
  c = hue * .95 * exp(-max(d, 0.) / reach) * outside * (.45 + .9 * fine) + hue * 1.2 * exp(-abs(d) / 1.6)
    + vec3(1., .9, .75) * .8 * exp(-abs(d - .5) / .9) * (.35 + .65 * smoothstep(.35, .7, ray));
  c *= .8 + .2 * come;`,
    // the rim glows like hot metal and eats into the card
    edge: `
  float n = fbm(p * .028 + vec2(t * .16, -t * .3)), v = fbm(p * .075 - vec2(0., t * .6)), bite = 2. + 7. * smoothstep(.4, .72, n);
  float rim = exp(min(d, 0.) / bite) * smoothstep(2., -1., d);
  c = heat(rim * (.4 + .85 * smoothstep(.3, .75, n * .6 + v * .5))) + hue * vec3(1., .55, .35) * .5 * exp(-max(d, 0.) / (7. + 16. * n)) * outside
    + heat(.7) * sparks(9., 45., 1.);`,
    // a calm light behind, and sparks that rise
    sparks: `
  c = hue * .62 * exp(-max(d, 0.) / 30.) * outside * (.85 + .15 * sin(t * 2.)) + hue * .9 * exp(-abs(d) / 1.8) + heat(.8) * sparks(26., 120., 1.15);`,
};

export const effectShader = (id: Exclude<CardEffectId, 'none'>): string => BEFORE + EFFECTS[id] + AFTER;

const LIGHTS = {
    LEGENDARY: { hue: [1, 0.56, 0.05], power: 1, seed: 6.8 },
    EXOTIC: { hue: [1, 0.13, 0.09], power: 1.15, seed: 8.5 },
} as const;
export type ValuableRank = keyof typeof LIGHTS;
export const isValuable = (rank: string): rank is ValuableRank => rank in LIGHTS;

export interface ValuableCard {
    readonly card: HTMLElement;
    readonly rank: ValuableRank;
    readonly delay: number; // when it comes (ms from now)
}

export interface CardEffects {
    // puts the canvas in the cards' box, which the cards are placed in
    readonly stand: (box: HTMLElement, cards: readonly ValuableCard[]) => void;
    readonly draw: () => void;
    readonly free: () => void;
}

// null with no effect picked, or when the browser gives no WebGL2: the cards then stand without one.
export function cardEffects(id: CardEffectId): CardEffects | null {
    if (id === 'none') return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'kasp-cns-effects';
    const context = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
    if (context === null) return null;
    const gl = context;
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, effectShader(id)]] as const) {
        const shader = gl.createShader(type);
        if (shader === null) return null;
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'v');
    gl.linkProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let cards: readonly ValuableCard[] = [];
    let since = 0;
    let places: readonly { readonly x: number; readonly y: number }[] = [];
    let uniform: ((name: string) => WebGLUniformLocation | null) | null = null;
    let broken = false;

    // asked for only at the first drawing: asking earlier would hold the page until the program is built
    function ready(): boolean {
        if (broken || gl.isContextLost()) return false;
        if (uniform !== null) return true;
        if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
            broken = true;
            console.warn('[KI-test][containers-3d] the cards stand without their effect:', gl.getProgramInfoLog(program));
            return false;
        }
        gl.useProgram(program);
        const found = new Map<string, WebGLUniformLocation | null>();
        uniform = (name) => {
            let at = found.get(name);
            if (at === undefined) found.set(name, (at = gl.getUniformLocation(program, name)));
            return at;
        };
        return true;
    }

    // Where the cards stand, read again only when the canvas has another size (offset*: without the landing's own movement).
    function fit(): void {
        const dense = Math.min(window.devicePixelRatio, 2);
        const [w, h] = [Math.round(canvas.clientWidth * dense), Math.round(canvas.clientHeight * dense)];
        const card = cards[0]?.card.offsetWidth ?? 0;
        if (w === 0 || h === 0 || card === 0 || (places.length > 0 && canvas.width === w && canvas.height === h)) return;
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        const unit = UNIT_CARD / card;
        const view = [(canvas.clientWidth * unit) / 2, (canvas.clientHeight * unit) / 2] as const;
        places = cards.map(({ card: one }) => ({
            x: (one.offsetLeft + one.offsetWidth / 2) * unit - view[0],
            y: view[1] - (one.offsetTop + one.offsetHeight / 2) * unit,
        }));
        if (uniform !== null) gl.uniform2f(uniform('view'), ...view);
    }

    return {
        stand(box, given) {
            cards = given;
            since = performance.now();
            box.append(canvas);
        },
        draw() {
            if (cards.length === 0 || !ready() || uniform === null) return;
            fit();
            const now = (performance.now() - since) / 1000;
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            const half = UNIT_CARD / 2;
            gl.uniform2f(uniform('far'), half + REACH, half + REACH);
            gl.uniform2f(uniform('half_'), half, half);
            gl.uniform1f(uniform('radius'), UNIT_ROUND);
            gl.uniform1f(uniform('time'), now + 3);
            cards.forEach(({ rank, delay }, i) => {
                const age = now - delay / 1000 - HIT_S;
                const at = places[i];
                if (age < 0 || at === undefined || uniform === null) return;
                const { hue, power, seed } = LIGHTS[rank];
                gl.uniform2f(uniform('mid'), at.x, at.y);
                gl.uniform1f(uniform('age'), age);
                gl.uniform1f(uniform('power'), power);
                gl.uniform1f(uniform('seed'), (seed + i * 1.37) % 7);
                gl.uniform3f(uniform('hue'), hue[0], hue[1], hue[2]);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            });
        },
        free() {
            canvas.remove();
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        },
    };
}
