// The 3D containers in the universe (build-plan 47e, the owner's idea 2026-12-20), part of js/containers_3d.js: one container at a time
// stands on a dark polished floor before an eclipse in space (containers_3d_space.ts draws the sky and the eclipse). Each container has a
// fixed spot and is seen from another side; the camera (containers_3d_camera.ts) flies from spot to spot and is turned by the player. Only
// the container in front is ever seen: the one left behind stays where it is and is put away once the flight is over, when it is long out
// of sight (a fade was ugly to the owner).
// The owner's no's: the garage's floor picture, a wall with gates of light, any line between the floor and the sky (so the floor is only a
// round pool under the container that melts into the stars), the other containers in view, dust (all 2026-12-20).
// The look "fluid" (type 3, the room as it first was on 2026-12-20, which the owner asked back for on 2026-12-21) has no universe: a dark
// showroom with a polished tiled floor and a wall that curves up from its foot, a line of light round that foot in the game colour, which
// climbs over a doorway behind each container; each doorway is full of the marbled fluid he picked on the paint test page (2026-12-21), in
// its container's colour, melting softly into its line (his asks), with the numbers he set on its tuning panel (FLUID). Each container
// stands in the middle of a side of the room of its own (ROOM_SPOTS, his ask). The floor mirrors that light. Its falls, keys and lids are
// the others'. (A fluid wall, a void painted on the wall and a void gate came between; the fluid wall and the void gate are parked in
// blueprint/history/research.)
// With the light containers (build-plan 50, a switch for slow PCs) every look keeps its background and its floor (owner 2026-12-24: the 3D
// background, not a still picture), but there is no mirror in the floor and there are no shadow maps: each container in sight is drawn once
// a frame, over a painted shadow (containers_3d_spot.ts). The camera, the falls, the keys and the lids are the same.
// How it is drawn (owner's speed review 2026-12-20: the first page kept an RTX 5060 at 95%): the universe and the floor have scenes of their
// own, and so has each container, in its own place's frame, with only its own two lamps and its shadow on the floor. Only the containers in
// sight are drawn; the floor's faint mirror of them is a pass of its own; a container's shadow is drawn again only while something of it
// moves.
import {
    Box3,
    BufferGeometry,
    Color,
    DepthTexture,
    DoubleSide,
    Float32BufferAttribute,
    Frustum,
    Group,
    HalfFloatType,
    HemisphereLight,
    MathUtils,
    Matrix4,
    Mesh,
    NearestFilter,
    PerspectiveCamera,
    Plane,
    PlaneGeometry,
    Raycaster,
    Scene,
    ShaderMaterial,
    ShadowMaterial,
    Sphere,
    SpotLight,
    Vector2,
    Vector3,
    Vector4,
    WebGLRenderTarget,
} from 'three';
import type { Object3D, WebGLRenderer } from 'three';
import { BLUE_HUE, CONTAINER_KINDS } from './container_kinds';
import type { ContainerKind, ContainersLook } from './container_kinds';
import { buildFlyer, LENS, NEAR, ROOM_SPOTS, shortWay, SPOTS, UP } from './containers_3d_camera';
import type { Spots } from './containers_3d_camera';
import { buildShow } from './containers_3d_show';
import { buildSpace, ECLIPSES, NOISE } from './containers_3d_space';
import type { Sun } from './containers_3d_space';
import { AIM, atScreen, buildFacing, CAM_YAW, facing, KEY_AT, KEY_DOWN, KEY_RIGHT, MIDDLE, RIM_AT } from './containers_3d_stage';
import type { Stage } from './containers_3d_stage';
import { buildSpot } from './containers_3d_spot';

const rad = MathUtils.degToRad;
const UP_AXIS = new Vector3(0, 1, 0);

const FALL_FROM = 0.82; // a container falls, and a key comes, once this much of the flight to it is done
const MIRROR = 0.24;
const FLOW_S = 1; // what is behind the containers comes to its full speed this long once everything is loaded (my number)
// The fluid doorways, the owner's numbers from his tuning panel (fluid-doorway-numbers.json, 2026-12-21; the panel removed 2026-12-22),
// in the shader's order (F(n)).
const FLUID: readonly number[] = [
    1.7, // 0 the doorway's half width at its top (m)
    1.2, // 1 how high it reaches (m)
    0.5, // 2 how much wider it is at its foot, each side (m)
    1.4, // 3 swirl size
    0.145, // 4 flow speed
    1.2, // 5 brightness
    1, // 6 swirl strength
    0.6, // 7 dark veins
    0.4, // 8 light lace
    0.5, // 9 brighter with the lid open
    2, // 10 faster with the lid open
    0.12, // 11 edge softness: how far in from the doorway's line of light the fluid melts into it (m)
];
const SHADOW = 0.42;
const SHADOW_DETAIL = 2048;
const FOLLOW = 0.7; // how much the lamps go round with a turned view, so a back is lit as well as a front
const FINE = 3; // m: nearer than this a container shows its fine shapes
// a container's box, round its spot (m), for the mouse
const BOX = { half: 0.55, high: 0.78 };

const FLOOR = 14; // m: the floor reaches this far across
// m: the floor round a container is whole this far from its spot, and gone into the stars this far
const POOL = { whole: 0.9, gone: 3.3 };

// The room's colour: the game colour's hue (degrees), null for the game's own blue. look: the eclipse, the room with its fluid doorways or
// the space look. light: the light containers, for slow PCs.
export interface RoomPick {
    readonly hue: number | null;
    readonly look: ContainersLook;
    readonly light: boolean;
}
// the fire of each container's sun, as the screen shows it
const FIRES: Readonly<Record<ContainerKind, readonly [number, number, number]>> = { common: [0.46, 1, 0.2], rare: [0, 0.83, 1], epic: [1, 0.42, 0.06], legendary: [1, 0.8, 0] };

const RIM = 1.5;
// the point of a container the camera looks at
const sunOf = (spots: Spots, kind: ContainerKind): Sun => ({ fire: new Vector3(...FIRES[kind]), at: new Vector3(spots[kind].at[0], AIM, spots[kind].at[1]), up: 0, blaze: 0 });

// ---------- the floor ----------
// pools: each container's x and z, how much of its floor is there, how much of its soft shadow. ways: the sine and cosine of the way the
// camera looks at it. Away from a container the floor lets the stars through, a little more with each step, so it has no edge.
const FLOOR_VERTEX = 'uniform mat4 at4; varying vec4 at; varying vec3 wp; void main() { vec4 w = modelMatrix * vec4(position, 1.0); wp = w.xyz; at = at4 * w; gl_Position = projectionMatrix * viewMatrix * w; }';
const POOLS = `
    uniform vec4 pools[4];
    float pool(vec2 p) {
      float most = 0.;
      for (int i = 0; i < 4; i++) { float f = 1. - smoothstep(${POOL.whole.toFixed(2)}, ${POOL.gone.toFixed(2)}, length(p - pools[i].xy)); most = max(most, pools[i].z * f * f); }
      return most;
    }`;
// tone: the room's colour. mirrored: the eclipses in it; the space look's planets are drawn over the floor instead, so their code, the slowest
// for Windows to build, is not in here a second time.
const floorFragment = (mirrored: boolean): string => `
    varying vec3 wp;
    uniform vec2 ways[4]; uniform vec3 tone; uniform vec3 eye;
    ${NOISE}
    ${mirrored ? ECLIPSES : 'uniform vec4 state[4]; uniform vec3 fires[4];'}
    ${POOLS}
    void main() {
      vec2 p = wp.xz; float much = pool(p);
      if (much < .002) discard;
      float dark = 1.; vec3 glow = vec3(0.);
      for (int i = 0; i < 4; i++) {
        vec2 rel = p - pools[i].xy, at = vec2(dot(rel, vec2(-ways[i].y, ways[i].x)), -dot(rel, ways[i])); float r2 = dot(rel, rel), here = pools[i].z;
        glow += (mix(tone, vec3(.8), .75) * .05 * exp(-r2 / 1.5) + fires[i] * .012 * exp(-r2 / 7.)) * (.4 + .6 * state[i].x) * here;
        vec2 hf = vec2(${Math.cos(CAM_YAW).toFixed(5)}, ${Math.sin(CAM_YAW).toFixed(5)}), hq = abs(vec2(dot(at, hf), dot(at, vec2(-hf.y, hf.x)))) - vec2(.45, .30); float hd = length(max(hq, 0.)) + min(max(hq.x, hq.y), 0.) - .04, ho = max(hd, 0.);
        dark *= 1. - pools[i].w * (.66 * (1. - smoothstep(-.1, .16, hd)) + .25 * exp(-ho * ho / .16));
      }
      float rough = noise(p * 3.) * .6 + noise(p * 9.) * .4;
      vec3 c = (vec3(.004) + glow * (.94 + .12 * rough)) * dark;
      ${mirrored ? 'vec4 sun = eclipses(normalize(wp - eye), eye); c = c * (1. - sun.a) + sun.rgb;' : ''}
      gl_FragColor = vec4(c + (n2(gl_FragCoord.xy) - .5) / 255., much);
    }`;
// the floor's faint mirror of the containers (the game draws its garage tank mirrored at 0.2)
const MIRROR_FRAGMENT = `
    uniform sampler2D seen; uniform float strength; varying vec4 at; varying vec3 wp;
    ${POOLS}
    void main() {
      vec2 uv = at.xy / at.w; vec4 sum = vec4(0.);
      for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i - (i / 3) * 3) - 1., float(i / 3) - 1.); sum += texture2D(seen, uv + o * vec2(.0007, .0016)); }
      sum /= 9.; if (sum.a < .003) discard;
      gl_FragColor = vec4(min(sum.rgb / sum.a, vec3(4.)), sum.a * strength * pool(wp.xz));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
// ---------- the look "fluid": the room ----------
// a rounded floor (half its sides and its corners' radius, m) and a wall that curves up from its foot
const HALF = { x: 5.6, z: 4.7 };
const CORNER = 3;
// the wall's cross-section: how far past its foot, how high (m)
const WALL: readonly (readonly [number, number])[] = [
    [0, 0],
    [0.364, 0.036],
    [0.727, 0.108],
    [1.076, 0.214],
    [1.332, 0.32],
    [1.749, 0.599],
    [2.075, 0.924],
    [2.192, 1.1],
    [2.352, 1.4],
    [2.488, 1.727],
    [2.587, 2.053],
    [2.627, 2.371],
    [2.651, 2.616],
    [2.674, 3.075],
    [2.674, 5.312],
];
// between those points it is a smooth curve, or the lines of light on it would have elbows
function smoothWall(): [number, number][] {
    const steps = 5;
    const at = (i: number): readonly [number, number] => WALL[MathUtils.clamp(i, 0, WALL.length - 1)] ?? [0, 0];
    const curve = (a: number, b: number, c: number, d: number, t: number): number => b + (t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) / 2;
    return WALL.slice(1).flatMap((_, i) =>
        Array.from({ length: steps }, (_unused, n): [number, number] => {
            const t = (n + 1) / steps;
            const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
            return [curve(a[0], b[0], c[0], d[0], t), curve(a[1], b[1], c[1], d[1], t)];
        }),
    );
}
// the wall's panels: as many whole ones as go round it, about 1.1 m each
const ROUND = 4 * (HALF.x + HALF.z - 2 * CORNER) + 2 * Math.PI * CORNER;
const PANEL = ROUND / Math.round(ROUND / 1.1);
// The floor and the wall round it, walked once along the wall's foot. along: the way walked there (m).
function roomShape(): BufferGeometry {
    const feet: [number, number, number, number, number][] = []; // x, z, the way out of the room there, and the way walked
    const step = 0.2;
    let walked = 0;
    const line = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number): void => {
        const long = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.ceil(long / step);
        for (let i = 0; i < n; i++) feet.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, nx, nz, walked + (long * i) / n]);
        walked += long;
    };
    const arc = (cx: number, cz: number, from: number): void => {
        const long = (CORNER * Math.PI) / 2;
        const n = Math.ceil(long / step);
        for (let i = 0; i < n; i++) {
            const t = from + ((Math.PI / 2) * i) / n;
            feet.push([cx + CORNER * Math.cos(t), cz + CORNER * Math.sin(t), Math.cos(t), Math.sin(t), walked + (long * i) / n]);
        }
        walked += long;
    };
    const [x, z, c] = [HALF.x, HALF.z, CORNER];
    line(-x + c, -z, x - c, -z, 0, -1);
    arc(x - c, -z + c, -Math.PI / 2);
    line(x, -z + c, x, z - c, 1, 0);
    arc(x - c, z - c, 0);
    line(x - c, z, -x + c, z, 0, 1);
    arc(-x + c, z - c, Math.PI / 2);
    line(-x, z - c, -x, -z + c, -1, 0);
    arc(-x + c, -z + c, Math.PI);
    const [x0, z0, nx0, nz0] = feet[0] ?? [0, 0, 0, 0];
    feet.push([x0, z0, nx0, nz0, walked]);
    const p: number[] = [];
    const along: number[] = [];
    const floor = [0, 0.25, 0.5, 0.7, 0.85, 1];
    for (const f of floor) {
        for (const [fx, fz, , , way] of feet) {
            p.push(fx * f, 0, fz * f);
            along.push(way);
        }
    }
    const wall = smoothWall();
    for (const [d, y] of wall) {
        for (const [fx, fz, nx, nz, way] of feet) {
            p.push(fx + nx * d, y, fz + nz * d);
            along.push(way);
        }
    }
    const cols = feet.length;
    const index: number[] = [];
    for (let i = 0; i < floor.length + wall.length - 1; i++) {
        for (let j = 0; j < cols - 1; j++) {
            const a = i * cols + j;
            index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
        }
    }
    return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(p, 3)).setAttribute('way', new Float32BufferAttribute(along, 1)).setIndex(index);
}
// spot: each container's x and z, and the sine and cosine of the way the camera looks at it. state: how much its lights are up, how much
// of its shadow shows, how open its lid is and how far its fluid has swirled. kinds: their colours. fluid: the FLUID numbers. tone: the
// room's colour. The floor shows the wall's light where a straight look from the eye by
// way of the floor meets the wall, the softer the further away.
// pivot and swing: the room turns round the opened container as the camera does (the cosine and sine of the turn), so it stays behind it
// as it was; vp is the room's own place, unturned.
const ROOM_VERTEX = `
    attribute float way; varying float along; varying vec3 vp; uniform vec3 pivot; uniform vec2 swing;
    void main() {
      along = way; vp = position; vec3 d = position - pivot;
      gl_Position = projectionMatrix * viewMatrix * vec4(pivot + vec3(swing.x * d.x + swing.y * d.z, d.y, swing.x * d.z - swing.y * d.x), 1.0);
    }`;
const ROOM_FRAGMENT = `
    varying float along; varying vec3 vp;
    uniform vec4 spot[4]; uniform vec2 door[4]; uniform vec4 state[4]; uniform vec3 kinds[4]; uniform vec4 fluid[3]; uniform vec3 tone; uniform vec3 eye; uniform vec2 res;
    const vec2 HALFROOM = vec2(${HALF.x.toFixed(2)}, ${HALF.z.toFixed(2)}); const float CORNER = ${CORNER.toFixed(2)}, PANEL = ${PANEL.toFixed(5)};
    const float LOW = .13;
    float noise1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float foot(vec2 p) { vec2 b = abs(p) - (HALFROOM - CORNER); return length(max(b, 0.)) + min(max(b.x, b.y), 0.) - CORNER; }
    float stretch(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
    // the FLUID numbers, in their order
    float F(int n) { return fluid[n / 4][n - (n / 4) * 4]; }
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(noise1(i), noise1(i + vec2(1., 0.)), f.x), mix(noise1(i + vec2(0., 1.)), noise1(i + vec2(1., 1.)), f.x), f.y); }
    // keep: how much of the fine detail stays (none where the floor's mirror blurs it, and then its steps are skipped)
    float fbm(vec2 p, float keep) {
      float s = 0., a = .5, sum = 0.;
      for (int k = 0; k < 5; k++) { if (k > 1 && keep <= 0.) break; float w = k < 2 ? 1. : keep; s += a * w * vn(p); sum += a * w; p = p * 2.03 + vec2(1.7, 9.2); a *= .5; }
      return s / sum;
    }
    // The fluid in the doorway behind container i at q (m: across from its middle, up from the floor), seen this blurred (soft, m): shades
    // of the container's colour swirling slowly into each other, dark veins and light lace. state.w: how far it has swirled (counted in the
    // code, faster with the lid open). Its brightness is set by the caller.
    vec3 paint(int i, vec2 q, float soft) {
      float keep = clamp(1. - soft * 12., 0., 1.), t = state[i].w;
      vec2 p = q * F(3) + float(i) * 13.7;
      vec2 a = vec2(fbm(p + vec2(0., t), keep), fbm(p + vec2(5.2, 1.3 - t), keep)), b = a;
      if (soft < .05) b = vec2(fbm(p + 3.5 * a * F(6) + vec2(1.7, 9.2) + t * .5, keep), fbm(p + 3.5 * a * F(6) + vec2(8.3, 2.8), keep));
      float f = fbm(p + 3.5 * b * F(6), keep);
      vec3 g = kinds[i], col = mix(g * .10, g * .85, smoothstep(.28, .62, f));
      col = mix(col, mix(g, vec3(1.), .55), smoothstep(.62, .78, f) * F(8));
      return col * (1. - F(7) * .7 * (1. - smoothstep(0., .035 + soft, abs(b.x - .5))));
    }
    // The colour of the container in front (two blended while the camera flies), the game colour before any is lit (his ask: the room's
    // lines take it).
    vec3 inFront() {
      float sum = 0.; vec3 g = vec3(0.);
      for (int i = 0; i < 4; i++) { g += kinds[i] * state[i].x; sum += state[i].x; }
      return mix(tone, g / max(sum, .001), min(sum, 1.));
    }
    // The light on the wall over this point of the floor plan, at this height: a line along the room's foot in the colour of the container in
    // front, which climbs over a doorway behind each container, the doorway full of its fluid, which melts softly into the line. door: the
    // way each doorway stands from its container (its spot's way, or for the container opened, the camera's, so it is right behind it). soft:
    // how blurred it is seen (m). gate: how much of a doorway's own panel this is.
    vec3 wall(vec2 p, float y, float soft, out float gate) {
      float GATE = F(0), TALL = F(1), SLOPE = F(2);
      float base = abs(y - LOW), near = 9., lit = 0.; vec3 c = inFront(), poured = vec3(0.); gate = 0.;
      for (int i = 0; i < 4; i++) {
        vec2 rel = p - spot[i].xy; float front = dot(rel, door[i]), across = dot(rel, vec2(-door[i].y, door[i].x)), side = abs(across);
        if (front < .4) continue;
        if (side < GATE + SLOPE) base = 9.;
        vec2 at = vec2(side, y);
        float a = min(stretch(at, vec2(GATE + SLOPE, LOW), vec2(GATE, TALL)), stretch(at, vec2(GATE, TALL), vec2(0., TALL)));
        near = min(near, a);
        float past = max((side - GATE - SLOPE * (TALL - y) / max(TALL - LOW, .01)) * .93, y - TALL);
        float within = smoothstep(soft + .004, -soft - .004, past);
        float w = exp(-pow(max(side - GATE, 0.), 2.) / .55); w *= w > .02 ? 1. : 0.;
        lit = max(lit, w * state[i].x); gate = max(gate, within);
        float inside = smoothstep(0., F(11) + soft, -past) * smoothstep(0., F(11) + soft, y) * state[i].x;
        if (inside > .002) poured += paint(i, vec2(across, y), soft) * inside * F(5) * (1. + F(9) * state[i].z);
      }
      float a = min(base, near), w = .011 + soft;
      float core = w * w / (w * w + a * a) * min(1., .03 / w), halo = .24 * exp(-a / (.09 + soft)) + .10 * exp(-a / .5);
      vec3 hot = mix(c, vec3(1.), .45 * exp(-a * a / .00010) * step(soft, .001));
      return (hot * core * 1.35 + c * halo) * (.42 + .58 * lit) + poured;
    }
    void main() {
      vec3 ray = normalize(vp - eye); bool ground = vp.y < .004; float gate;
      vec3 deep = tone * .045 + vec3(.008, .009, .012), c;
      if (!ground) {
        float y = vp.y, cell = along / PANEL, panel = (.5 - abs(fract(cell) - .5)) * PANEL, tint = noise1(vec2(floor(cell), 3.)), px = fwidth(along);
        vec3 glow = wall(vp.xz, y, 0., gate);
        float plain = 1. - gate, gap = (1. - smoothstep(.005, .006 + px, panel)) * plain, lip = smoothstep(.03 + px, .006, panel) * (1. - gap) * plain;
        c = deep * (1. + .4 * tint * plain) * mix(1.7, .45, smoothstep(0., 2.4, y));
        c += glow * (.9 + .2 * tint * plain) * (1. - .7 * gap) + lip * (glow * .25 + deep * .35);
        c *= 1. - .5 * gap;
        c += inFront() * (.16 * exp(-abs(y - 2.7) / .025) + .04 * exp(-abs(y - 2.7) / .4));
      } else {
        vec2 tile = vp.xz / 1.4, g = .5 - abs(fract(tile) - .5); float e = min(g.x, g.y) * 1.4, px = fwidth(vp.x) + fwidth(vp.z), rough = noise1(floor(tile));
        float seam = (1. - smoothstep(.002, .003 + px, e)) * min(1., .006 / px), lip = smoothstep(.012 + px, .003, e) * (1. - seam) * min(1., .01 / px);
        vec2 dir = normalize(ray.xz); float level = max(length(ray.xz), .05), t = 0.; for (int i = 0; i < 14; i++) t += max(-foot(vp.xz + dir * t), 0.);
        t += t * -ray.y / level * .9; // the wall leans outwards, so the light is met a little further on
        float fres = mix(.10, .62, pow(1. - abs(ray.y), 3.));
        vec3 seen = wall(vp.xz + dir * t, t * -ray.y / level, .10 + .05 * t * (.7 + .6 * rough), gate);
        float dark = 1.; vec3 pool = vec3(0.);
        for (int i = 0; i < 4; i++) {
          vec2 rel = vp.xz - spot[i].xy, at = vec2(dot(rel, vec2(-spot[i].w, spot[i].z)), -dot(rel, spot[i].zw)); float r2 = dot(rel, rel);
          pool += mix(tone, vec3(.75, .82, 1.), .45) * (.15 * exp(-r2 / 1.6) + .075 * exp(-r2 / 8.)) * state[i].x;
          vec2 hf = vec2(${Math.cos(CAM_YAW).toFixed(5)}, ${Math.sin(CAM_YAW).toFixed(5)}), hq = abs(vec2(dot(at, hf), dot(at, vec2(-hf.y, hf.x)))) - vec2(.45, .30); float hd = length(max(hq, 0.)) + min(max(hq.x, hq.y), 0.) - .04, ho = max(hd, 0.);
          dark *= 1. - state[i].y * (.66 * (1. - smoothstep(-.1, .16, hd)) + .25 * exp(-ho * ho / .16));
        }
        c = (deep * (1.15 + .25 * rough) + pool * (.92 + .16 * rough) + seen * fres) * dark;
        c *= 1. - .6 * seam; c += lip * (pool * .3 + seen * fres * .3 + deep * .4) * dark;
      }
      vec2 sc = gl_FragCoord.xy / res - .5; c *= 1. - .6 * dot(sc, sc);
      c += (noise1(gl_FragCoord.xy) - .5) / 255.;
      gl_FragColor = vec4(c, 1.);
    }`;

// from the screen's -1 to 1 to a picture's 0 to 1
const HALVES = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

// base: the address of the extension's containers/ folder
export function buildRoom(renderer: WebGLRenderer, base: string, pick: RoomPick): Stage {
    renderer.autoClear = false;
    const camera = new PerspectiveCamera(LENS, 1, 0.1, 80);

    const buffer = new Vector2(1, 1);
    const tone = new Color().setHSL((pick.hue ?? BLUE_HUE) / 360, 0.95, 0.62);
    const room = pick.look === 'fluid';
    const planets = pick.look === 'space';
    const { light } = pick;
    // where the containers stand: in the room each on a side of its own
    const spots = room ? ROOM_SPOTS : SPOTS;
    const suns: Readonly<Record<ContainerKind, Sun>> = { common: sunOf(spots, 'common'), rare: sunOf(spots, 'rare'), epic: sunOf(spots, 'epic'), legendary: sunOf(spots, 'legendary') };
    // the universe, in every look but the room
    const space = room ? null : buildSpace(renderer, base, camera, tone, buffer, CONTAINER_KINDS.map((kind) => suns[kind]), pick.look);
    const states = CONTAINER_KINDS.map(() => new Vector4());
    // the room's fluid: the FLUID numbers, and how far each container's has swirled
    const fluid = [0, 1, 2].map((n) => new Vector4().fromArray(FLUID, n * 4));
    // every container, key and planet is there
    let complete = false;
    // How fast everything behind the containers moves: the sky, the eclipse, the planets, the fluid. Nothing there moves until every container
    // is loaded (owner 2026-12-23): the page stops for moments while they load, and anything moving showed each one.
    let flowing = 0;
    const swirled = CONTAINER_KINDS.map(() => 0);
    // the way each doorway stands from its container, in the room's own frame
    const doors = CONTAINER_KINDS.map((kind) => new Vector2(Math.sin(rad(spots[kind].way)), Math.cos(rad(spots[kind].way))));
    // As a container comes to face the player to be opened, the camera goes round it, and the room goes round it with the camera (his ask:
    // its doorway stays right behind it, facing the camera): the room's turn round the container in front, the camera in the room's frame,
    // and each container's spot there.
    const pivot = new Vector3();
    const swing = new Vector2(1, 0);
    const roomEye = new Vector3();
    const roomSpots = CONTAINER_KINDS.map((kind) => new Vector4(...spots[kind].at, Math.sin(rad(spots[kind].way)), Math.cos(rad(spots[kind].way))));

    const pools = CONTAINER_KINDS.map((kind) => new Vector4(...spots[kind].at, 0, 0));
    const ground = new PlaneGeometry(FLOOR, FLOOR).rotateX(-Math.PI / 2);
    // the containers' mirror in the floor, which draws each of them a second time: not the light ones
    const mirrored = light ? null : new WebGLRenderTarget(1280, 720, { type: HalfFloatType, samples: 2 });
    const mirrorCamera = new PerspectiveCamera();
    const inMirror = new Matrix4();
    const onFloor = { at4: { value: inMirror }, pools: { value: pools } };
    const floorTop = space === null
        ? new Mesh(
              roomShape(),
              new ShaderMaterial({
                  side: DoubleSide,
                  depthWrite: false,
                  toneMapped: false,
                  uniforms: {
                      spot: { value: roomSpots },
                      door: { value: doors },
                      pivot: { value: pivot },
                      swing: { value: swing },
                      state: { value: states },
                      kinds: { value: CONTAINER_KINDS.map((kind) => new Vector3(...FIRES[kind])) },
                      fluid: { value: fluid },
                      tone: { value: tone },
                      eye: { value: roomEye },
                      res: { value: buffer },
                  },
                  vertexShader: ROOM_VERTEX,
                  fragmentShader: ROOM_FRAGMENT,
              }),
          )
        : new Mesh(
        ground,
        new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            toneMapped: false,
            uniforms: {
                ...space.eclipses,
                ...onFloor,
                ways: { value: CONTAINER_KINDS.map((kind) => new Vector2(Math.sin(rad(spots[kind].way)), Math.cos(rad(spots[kind].way)))) },
                tone: { value: tone },
                eye: { value: camera.position },
            },
            vertexShader: FLOOR_VERTEX,
            fragmentShader: floorFragment(space.planets.length === 0),
        }),
    );
    const mirror = mirrored === null ? null : new Mesh(
        ground,
        new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: { ...onFloor, seen: { value: mirrored.texture }, strength: { value: MIRROR } },
            vertexShader: FLOOR_VERTEX,
            fragmentShader: MIRROR_FRAGMENT,
        }),
    );
    const floor = new Scene();
    [floorTop, ...(mirror === null ? [] : [mirror])].forEach((part, i) => {
        part.renderOrder = i;
        part.frustumCulled = false;
        part.position.y = 0.001;
        floor.add(part);
    });

    // The four shadows are drawn one after another and each clears it first, so one depth buffer does for all (16 MB, not 64).
    const shadowDepth = light ? null : new DepthTexture(SHADOW_DETAIL, SHADOW_DETAIL);

    // A container's own scene, in the frame of its own place, where the camera at rest stands the same way for each: so its key, its
    // keyhole and its rewards need to know nothing of the room. into: from the room into that frame.
    function place(kind: ContainerKind) {
        const spot = spots[kind];
        const turn = rad(spot.way) + Math.PI - CAM_YAW;
        const own = new Scene();
        own.environmentRotation.y = -turn; // the surroundings stay with the room
        const slot = new Group();
        const key = new SpotLight(0xfff1dc, 1.2, 0, 0.5, 0.35, 0);
        const rim = new SpotLight(0xffffff, RIM, 0, 0.5, 0.35, 0);
        key.position.copy(KEY_AT);
        rim.position.copy(RIM_AT);
        // the eclipse behind it lights its edges in its colour
        rim.color.setRGB(...FIRES[kind]).lerp(new Color(0xffffff), 0.35);
        const ground = new Mesh(new PlaneGeometry(5, 5), new ShadowMaterial({ opacity: SHADOW, depthWrite: false }));
        if (shadowDepth !== null) {
            key.castShadow = true;
            key.shadow.bias = -0.0004;
            key.shadow.mapSize.set(SHADOW_DETAIL, SHADOW_DETAIL);
            // as three.js makes it, but for the depth buffer
            key.shadow.map = new WebGLRenderTarget(SHADOW_DETAIL, SHADOW_DETAIL, { minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: shadowDepth });
            Object.assign(key.shadow.camera, { near: 1, far: 9 });
            key.shadow.autoUpdate = false;
            key.shadow.needsUpdate = true;
            ground.rotation.x = -Math.PI / 2;
            ground.receiveShadow = true;
            own.add(ground);
        }
        const painted = light ? buildSpot() : null;
        if (painted !== null) own.add(painted.mesh);
        const show = buildShow();
        const lamps = new Group();
        lamps.add(key, key.target, rim, rim.target);
        own.add(new HemisphereLight(0xdfe6ff, 0x2a1f35, 0.1), lamps, slot, show.group);
        return {
            kind,
            at: new Vector3(spot.at[0], 0, spot.at[1]),
            pool: pools[CONTAINER_KINDS.indexOf(kind)] ?? new Vector4(),
            sun: suns[kind],
            into: new Matrix4().makeRotationY(turn).setPosition(spot.at[0], 0, spot.at[1]).invert(),
            scene: own,
            slot,
            lamps,
            key,
            rim,
            ground,
            painted,
            show,
            camera: new PerspectiveCamera(),
            box: new Box3(new Vector3(spot.at[0] - BOX.half, 0, spot.at[1] - BOX.half), new Vector3(spot.at[0] + BOX.half, BOX.high, spot.at[1] + BOX.half)),
            home: new Vector3(),
            keyFace: facing(rad(UP)),
            shown: true,
            lively: 0, // how much longer something of it may move (s)
        };
    }
    type Place = ReturnType<typeof place>;
    const places: Readonly<Record<ContainerKind, Place>> = { common: place('common'), rare: place('rare'), epic: place('epic'), legendary: place('legendary') };
    const all = Object.values(places);

    // sets a container's own camera to the universe's camera, or to the mirror's
    function seenFrom(place: Place, from: PerspectiveCamera): PerspectiveCamera {
        const to = place.camera;
        to.matrix.multiplyMatrices(place.into, from.matrixWorld).decompose(to.position, to.quaternion, to.scale);
        to.projectionMatrix.copy(from.projectionMatrix);
        to.projectionMatrixInverse.copy(from.projectionMatrixInverse);
        to.aspect = camera.aspect;
        to.updateMatrixWorld();
        return to;
    }

    const flyer = buildFlyer('common', spots);
    const straight = buildFacing();
    let front: ContainerKind = 'common';
    let width = 1;
    let height = 1;
    let down = 0;
    const mouse = { x: 0, y: 0, atX: 0, atY: 0 };

    // the place this far from the point looked at, looking this way from this height (radians)
    const standAt = (x: number, y: number, z: number, way: number, up: number, d: number): [number, number, number] => [
        x - Math.sin(way) * Math.cos(up) * d,
        y + Math.sin(up) * d,
        z - Math.cos(way) * Math.cos(up) * d,
    ];
    // the camera at its pose, drifting a little with the mouse
    function aim(dt: number): void {
        const k = 1 - 0.95 ** (dt * 60); // the garage's drift: 5% of the way to the mouse each frame
        mouse.atX += (mouse.x - mouse.atX) * k;
        mouse.atY += (mouse.y - mouse.atY) * k;
        const { x, y, z, way, up, far, lens } = flyer.pose;
        const drift = Math.min(1, far / NEAR) * (1 - 0.75 * straight.done()); // less of it close up, and while the container faces the player
        const a = way + straight.turn() - mouse.atX * 0.3 * drift;
        const u = Math.min(rad(85), Math.max(rad(3), up + mouse.atY * 0.16 * drift));
        camera.fov = lens;
        camera.position.set(...standAt(x, y, z, a, u, far));
        camera.lookAt(x, y, z);
        camera.setViewOffset(width, height, (straight.left() + 0.5 - MIDDLE) * width, -down * height, width, height);
        camera.updateMatrixWorld();
        for (const one of all) seenFrom(one, camera);
    }

    // Where a key floats: at its place on the screen for the camera without its drift and its zoom, so it stands in the room while the
    // camera drifts and goes round with a turned view.
    const rest = new PerspectiveCamera(LENS, 1, 0.1, 80);
    function placeKey(one: Place, turn: number, tilt: number): void {
        const up = rad(UP + spots[one.kind].tilt) + tilt;
        const yaw = CAM_YAW + turn;
        rest.position.set(Math.cos(up) * Math.sin(yaw), Math.sin(up), Math.cos(up) * Math.cos(yaw)).multiplyScalar(NEAR);
        rest.position.y += AIM;
        rest.lookAt(0, AIM, 0);
        rest.aspect = width / height;
        rest.setViewOffset(width, height, -(MIDDLE - 0.5) * width, 0, width, height);
        one.home.copy(atScreen(rest, KEY_RIGHT, KEY_DOWN));
        one.keyFace = facing(rad(UP) + tilt, yaw);
    }

    // Only the one in front is shown, and on the way to it the one left behind.
    function choose(one: Place): void {
        one.shown = one.kind === front || (one.shown && flyer.done() < 1);
        one.slot.visible = one.shown;
    }

    // the lamps of the one in front go round with a turned view, the others' back to their places
    function turnLamps(one: Place, dt: number): void {
        const turn = one.kind === front ? flyer.away().turn + straight.turn() : 0;
        one.lamps.rotation.y += shortWay(turn - (1 - FOLLOW) * Math.sin(turn) - one.lamps.rotation.y) * (1 - Math.exp(-dt * 9));
    }

    const mouseRay = new Raycaster();
    const sight = new Frustum();
    const ball = new Sphere();
    // the fallen containers the camera sees, or (below) sees in the floor
    function inSight(since: ReadonlyMap<ContainerKind, number>, below: boolean): Place[] {
        return all.filter((one) => {
            const time = since.get(one.kind);
            if (time === undefined || !one.shown) return false;
            const falling = time < 2;
            ball.center.copy(one.at).setY(below ? -0.4 : falling ? 1.4 : 0.45);
            ball.radius = falling ? 3 : 1.15;
            return sight.intersectsSphere(ball);
        });
    }

    function drawMirror(seen: readonly Place[]): void {
        if (mirror === null) return;
        mirror.visible = seen.length > 0;
        if (!mirror.visible) return;
        const at = camera.position;
        const way = new Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
        const up = new Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
        mirrorCamera.position.set(at.x, -at.y, at.z);
        mirrorCamera.up.set(-up.x, up.y, -up.z); // the mirrored up, turned round, as a camera cannot be left-handed
        mirrorCamera.lookAt(at.x + way.x, -(at.y + way.y), at.z + way.z);
        mirrorCamera.updateMatrixWorld();
        mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
        mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
        inMirror.copy(HALVES).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
        renderer.shadowMap.autoUpdate = false; // the shadows are drawn once, with the main picture
        renderer.setRenderTarget(mirrored);
        renderer.clear();
        for (const one of seen) {
            one.ground.visible = false;
            renderer.render(one.scene, seenFrom(one, mirrorCamera));
            one.ground.visible = true;
            seenFrom(one, camera);
        }
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = true;
    }

    // The space look's planets, over the floor and under the containers' mirror. Their programs take the longest by far, so nothing but the
    // first container's fall waits for them (owner 2026-12-23). Then each is drawn once: its first drawing would hold up that fall, and the
    // next frame, never left out (containers_3d.ts), clears it before it is seen.
    async function buildPlanets(): Promise<readonly ContainerKind[]> {
        const ones = space?.planets ?? [];
        if (ones.length === 0) return [];
        for (const planet of ones) {
            planet.visible = false;
            planet.renderOrder = 0.5;
            floor.add(planet);
        }
        await renderer.compileAsync(floor, camera);
        const gl = renderer.getContext();
        const failed = CONTAINER_KINDS.filter((_, i) => {
            const planet = ones[i];
            if (planet === undefined) return false;
            const { currentProgram } = renderer.properties.get(planet.material) as { currentProgram?: { program: WebGLProgram } };
            if (currentProgram !== undefined && gl.getProgramParameter(currentProgram.program, gl.LINK_STATUS) === true) return false;
            floor.remove(planet);
            (planet.material as ShaderMaterial).dispose();
            return true;
        });
        for (const planet of ones) planet.visible = true;
        renderer.render(floor, camera);
        for (const planet of ones) planet.visible = false;
        return failed;
    }

    const here = (kind: ContainerKind): boolean => kind === front && flyer.done() >= FALL_FROM;

    // three.js learns that a plane cuts a material only as it draws it, and builds programs ahead for what it drew last: the key's were never
    // the right ones, and the page stood still while its first drawing built them (126 ms for a light one, 2026-12-24). So before it is
    // asked it draws nothing, with a plane over everything or with none.
    const nothing = new Scene();
    function buildAhead(cut: boolean, model: Object3D, from: PerspectiveCamera, own: Scene): Promise<unknown> {
        const draw = (planes: Plane[]): void => {
            renderer.clippingPlanes = planes;
            renderer.render(nothing, camera);
        };
        draw(cut ? [new Plane()] : []);
        const built = renderer.compileAsync(model, from, own);
        if (cut) draw([]);
        return built;
    }

    return {
        slots: { common: places.common.slot, rare: places.rare.slot, epic: places.epic.slot, legendary: places.legendary.slot },
        scene: (kind) => places[kind].scene,
        camera: (kind) => places[kind].camera,
        show: (kind) => places[kind].show,
        scenes: [...(space === null ? [] : [space.back]), floor, ...all.map((one) => one.scene)],
        keyFace: (kind) => places[kind].keyFace,
        view: {
            hold: flyer.hold,
            turn: flyer.turn,
            letGo: flyer.letGo,
            zoom: flyer.zoom,
            closer: flyer.closer,
            back: flyer.back,
            zoomed: flyer.zoomed,
            turned: flyer.turned,
            under(right, below, standing) {
                mouseRay.setFromCamera(new Vector2(right * 2 - 1, 1 - below * 2), camera);
                const hit = new Vector3();
                const far = (one: Place): number => (mouseRay.ray.intersectBox(one.box, hit) === null ? Infinity : hit.distanceTo(camera.position));
                const [nearest] = all
                    .filter((one) => one.shown && standing(one.kind))
                    .map((one) => ({ kind: one.kind, far: far(one) }))
                    .sort((a, b) => a.far - b.far);
                return nearest === undefined || nearest.far === Infinity ? null : nearest.kind;
            },
        },
        close: (kind) => kind === front && (flyer.zoomed() || flyer.pose.far < 0.85 * NEAR),
        fine: (kind) => Math.hypot(places[kind].at.x - camera.position.x, AIM - camera.position.y, places[kind].at.z - camera.position.z) < FINE,
        // the universe's and the floor's own programs, built beside the page's work, and the light containers' shadow (one for all four)
        ready: Promise.all([
            space?.ready,
            renderer.compileAsync(floor, camera),
            places.common.painted === null ? null : renderer.compileAsync(places.common.painted.mesh, camera, places.common.scene),
        ]),
        planets: buildPlanets,
        surround(light) {
            for (const one of all) one.scene.environment = light;
        },
        arrive(kind) {
            front = kind;
            flyer.arrive(kind);
            straight.reset();
            for (const one of all) {
                // the eclipse and the fluid are lit from the first picture on (owner 2026-12-23: dark at first, they looked black); a planet
                // of the space look is not there before the containers are
                one.sun.up = one.kind === kind && (complete || !planets) ? 1 : 0;
                one.shown = one.kind === kind;
                one.pool.z = one.shown ? 1 : 0;
            }
        },
        size(w, h) {
            width = w;
            height = h;
            camera.aspect = w / h;
            renderer.getDrawingBufferSize(buffer);
            for (const one of all) placeKey(one, 0, 0);
            aim(0);
        },
        mouse(right, below) {
            if (light) return; // it would move the camera all the time, and at rest only 30 frames a second are drawn (containers_3d_pace.ts)
            mouse.x = right;
            mouse.y = below;
        },
        shift(by) {
            down = by;
        },
        move(dt, to, opening) {
            if (to !== front) {
                front = to;
                flyer.go(to);
            }
            flyer.move(dt);
            straight.move(dt, opening);
            const { turn, tilt } = flyer.away();
            placeKey(places[front], turn + straight.turn(), tilt);
            aim(dt);
        },
        away: (kind) => (kind === front ? 0 : 1),
        moving: () => !flyer.resting() || straight.done() > 0.001,
        here,
        home: (kind) => places[kind].home.clone(),
        // a material has one program for the screen and another for the mirror's picture
        async warm(kind, model, cut) {
            const { scene: own, camera: from } = places[kind];
            if (mirrored !== null) {
                renderer.setRenderTarget(mirrored);
                const reflected = buildAhead(cut, model, from, own);
                renderer.setRenderTarget(null);
                await reflected;
            }
            await buildAhead(cut, model, from, own);
        },
        first(kind) {
            const one = places[kind];
            one.slot.visible = true;
            if (mirrored === null) {
                // drawn with not one pixel of the screen to draw on; it empties the canvas all the same, so the next frame is never left out
                // (containers_3d.ts)
                renderer.setScissor(0, 0, 0, 0);
                renderer.setScissorTest(true);
                renderer.render(one.scene, one.camera);
                renderer.setScissorTest(false);
            } else {
                // drawn into the mirror's picture, which the next drawing clears
                renderer.setRenderTarget(mirrored);
                renderer.render(one.scene, one.camera);
                renderer.setRenderTarget(null);
            }
            one.slot.visible = one.shown;
        },
        render(dt, since, open) {
            const near = (speed: number): number => 1 - Math.exp(-dt * speed);
            for (const one of all) {
                const fallen = since.get(one.kind);
                // an eclipse lights up as the camera comes to it; the one left behind stays lit until it is nearly out of sight, then goes dark
                if (one.kind !== front) one.sun.up = Math.min(one.sun.up, 1 - MathUtils.smoothstep(flyer.done(), 0.5, 0.95));
                else if (flyer.done() > 0.35 && (complete || !planets)) one.sun.up += (1 - one.sun.up) * near(3.5);
                one.sun.blaze += ((open(one.kind) ? 1 : 0) - one.sun.blaze) * near(4);
                one.rim.intensity = RIM * (1 + one.sun.blaze);
                choose(one);
                turnLamps(one, dt);
                // its floor softly comes and goes; its soft shadow closes as it comes down
                one.pool.z += ((one.shown ? 1 : 0) - one.pool.z) * near(5);
                one.pool.w = !one.shown ? 0 : Math.min(1, Math.max(0, ((fallen ?? 0) - 0.2) / 0.21)) ** 2;
                one.painted?.show(one.pool.w);
                // its key and its lid come to rest a little after the camera has left
                one.lively = one.kind === front || (fallen !== undefined && fallen < 2) ? 2.5 : Math.max(0, one.lively - dt);
                if (one.lively > 0) one.key.shadow.needsUpdate = true;
            }
            sight.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
            if (complete) flowing = Math.min(1, flowing + dt / FLOW_S);
            space?.move(dt * flowing);
            // the room's doorways: lit as the eclipses are, their fluid brighter and swirling faster with the lid open; the soft shadow under
            // each container. The room goes round the container being opened with the camera (not with the mouse's drift).
            const turned = straight.turn() + flyer.away().turn * MathUtils.clamp(straight.done(), 0, 1);
            pivot.set(spots[front].at[0], 0, spots[front].at[1]);
            swing.set(Math.cos(turned), Math.sin(turned));
            roomEye.copy(camera.position).sub(pivot).applyAxisAngle(UP_AXIS, -turned).add(pivot);
            CONTAINER_KINDS.forEach((kind, i) => {
                const { sun, pool } = places[kind];
                const way = rad(spots[kind].way) - (kind === front ? turned : 0);
                roomSpots[i]?.set(...spots[kind].at, Math.sin(way), Math.cos(way));
                swirled[i] = ((swirled[i] ?? 0) + dt * flowing * (FLUID[4] ?? 0) * (1 + (FLUID[10] ?? 0) * sun.blaze)) % 1000;
                states[i]?.set(sun.up, pool.w, sun.blaze, swirled[i] ?? 0);
            });
            drawMirror(inSight(since, true));
            renderer.clear();
            if (space !== null) renderer.render(space.back, camera);
            renderer.render(floor, camera);
            const far = (one: Place): number => one.at.distanceTo(camera.position);
            for (const one of inSight(since, false).sort((a, b) => far(b) - far(a))) renderer.render(one.scene, one.camera);
        },
        loaded(done) {
            complete ||= done;
        },
        free() {
            space?.free();
            mirrored?.dispose();
            for (const one of all) one.key.dispose();
        },
    };
}
