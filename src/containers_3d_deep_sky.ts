// The deep sky of the Containers screen's space look (containers_3d_space.ts), part of js/containers_3d.js, built from what the real sky is
// made of (the owner, 2026-12-21: "make a research, see what the sky is made from, what phenomena happen, reproduce that"). What it follows:
// - Stars: many faint and few bright (each step fainter holds about 2.5 times more of them); far thicker along the milky way's plane; some
//   in clusters; their colour is their temperature (blue-white hot, white, yellow, orange cool); in space they do not twinkle. A bright star
//   is a wider glow, as in any photograph; no spikes.
// - The milky way: a thin band seen from inside the disk, an old, yellow bulge at its middle, mottled star clouds, and dark dust lanes (the
//   Great Rift) along it; light coming through thin dust is dimmer and redder; small pink star-forming spots along it.
// - An emission nebula: hydrogen's red-pink glow, oxygen's teal near the hot middle, dark dust pillars pointing at the young hot stars in its
//   heart, and bright edges where their light eats into the pillars (ionisation fronts).
// - A reflection nebula: blue wisps lit by a cluster of young blue stars.
// - A dark cloud on the milky way, which hides the stars behind it.
// - A big spiral galaxy seen at a slant (yellow middle, bluer arms, a dust lane, two small companions), and two small irregular galaxies.
// Where things are: the milky way crosses every one of the four views, and each view has its own thing beside the object in front.
// Alive (owner 2026-12-21, "more alive, more breathing"), each as a time-lapse of something real: the gas drifts and billows and its glow
// swells and fades; a layer of nearer stars slides past the far sky as the camera moves (depth); a few stars pulse like Cepheids (fast rise,
// slow fall); now and then a comet crosses the view (green coma, straight blue ion tail streaming away from the sun, curved yellow-white
// dust tail); now and then a nova flares up and fades, turning from blue-white to the red of its hydrogen.
import {
    AdditiveBlending,
    BackSide,
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    Color,
    CubeCamera,
    Mesh,
    Points,
    Scene,
    ShaderMaterial,
    Vector2,
    Vector3,
    Vector4,
    WebGLCubeRenderTarget,
} from 'three';
import type { PerspectiveCamera, WebGLRenderer } from 'three';

// the comets' sun: the blue star's way (Rare), so every tail points away from it
const SUN_WAY_AZ = -110;
const SUN_WAY_EL = 8;

const BOX = 60;
const DETAIL = 1024;

// ---------- where things are: azimuth (degrees, 0 is +z, 90 is +x, as the camera's "way") and elevation (degrees) ----------
const rad = Math.PI / 180;
const dir = (az: number, el: number): Vector3 => new Vector3(Math.cos(el * rad) * Math.sin(az * rad), Math.sin(el * rad), Math.cos(el * rad) * Math.cos(az * rad));
const azOf = (v: Vector3): number => Math.atan2(v.x, v.z) / rad;
// The views look at -110 (Rare), -33 (Common), -26 (Epic), 34 (Legendary), down to about 28 degrees below the level line. The milky way's
// plane goes through two points 6 degrees down, at -110 and 34, so it crosses all four views.
const A = dir(-110, -6);
const B = dir(34, -6);
const POLE = new Vector3().crossVectors(A, B).normalize();
if (POLE.y < 0) POLE.negate();
const onBand = (az: number, lat = 0): Vector3 => {
    const u = A.clone(), v = new Vector3().crossVectors(POLE, A).normalize();
    let best = u.clone(), gap = 1e9;
    for (let t = 0; t < Math.PI * 2; t += 0.002) {
        const p = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
        const g = Math.abs(((azOf(p) - az + 540) % 360) - 180);
        if (g < gap && p.y < 0.2) {
            gap = g;
            best = p;
        }
    }
    return best.addScaledVector(POLE, Math.sin(lat * rad)).normalize();
};
const CORE = onBand(-13); // the milky way's middle, on the right of Common and Epic
const SIDE = new Vector3().crossVectors(POLE, CORE).normalize();
const EMISSION = onBand(-46, 2); // left of Common and Epic
const REFLECTION = onBand(-95, -5); // right of Rare
const DARK = onBand(17, 1); // left of Legendary
const ANDROMEDA = dir(52, -14); // right of Legendary
const LMC = dir(-128, -20); // lower left of Rare
const SMC = dir(-118, -25);
// a frame round a point of the sky: its two sideways directions
function frame(c: Vector3, turn = 0): [Vector3, Vector3] {
    const a = new Vector3().crossVectors(new Vector3(0, 1, 0), c).normalize();
    const b = new Vector3().crossVectors(c, a).normalize();
    return [a.clone().multiplyScalar(Math.cos(turn)).addScaledVector(b, Math.sin(turn)), b.clone().multiplyScalar(Math.cos(turn)).addScaledVector(a, -Math.sin(turn))];
}
// More nebulae all round the sky, so a turned view always has some (owner 2026-12-21): spread evenly, away from the ones placed by hand.
// kind 0 glowing gas with pillars, 1 blue reflection, 2 dark cloud.
const PLACED = [EMISSION, REFLECTION, DARK, ANDROMEDA, LMC, SMC];
const EXTRA: { at: Vector3; kind: number; size: number; turn: number }[] = [];
{
    const n = 30;
    for (let i = 0; i < n; i++) {
        const y = 1 - ((i + 0.5) / n) * 2, ring = Math.sqrt(1 - y * y), a = i * 2.39996 + 0.7;
        const c = new Vector3(Math.cos(a) * ring + Math.sin(i * 12.9) * 0.12, y + Math.sin(i * 7.3) * 0.1, Math.sin(a) * ring + Math.cos(i * 5.1) * 0.12).normalize();
        if (PLACED.some((p) => p.angleTo(c) < 0.42)) continue;
        const kind = [0, 1, 0, 2, 0, 1][EXTRA.length % 6] ?? 0;
        const size = kind === 0 ? 0.13 + 0.12 * ((i * 0.618) % 1) : kind === 1 ? 0.08 + 0.05 * ((i * 0.618) % 1) : 0.06 + 0.04 * ((i * 0.618) % 1);
        EXTRA.push({ at: c, kind, size, turn: i * 1.7 });
    }
}
const v3 = (v: Vector3): string => `vec3(${v.toArray().map((x) => x.toFixed(5)).join(', ')})`;
const at = (name: string, c: Vector3, turn = 0): string => {
    const [a, b] = frame(c, turn);
    return `const vec3 ${name} = ${v3(c)}, ${name}1 = ${v3(a)}, ${name}2 = ${v3(b)};`;
};

const NOISE = `
    float n2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(n2(i), n2(i + vec2(1., 0.)), f.x), mix(n2(i + vec2(0., 1.)), n2(i + vec2(1., 1.)), f.x), f.y); }
    float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
      return mix(mix(mix(n3(i), n3(i + e.yxx), f.x), mix(n3(i + e.xyx), n3(i + e.yyx), f.x), f.y), mix(mix(n3(i + e.xxy), n3(i + e.yxy), f.x), mix(n3(i + e.xyy), n3(i + e.yyy), f.x), f.y), f.z); }
    float fbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
    float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
    float ridge(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * (1. - abs(noise(p) * 2. - 1.)); p = p * 2.07 + 5.3; a *= .5; } return s; }
    float ridge(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * (1. - abs(noise(p) * 2. - 1.)); p = p * 2.07 + 5.3; a *= .5; } return s; }
    // a point's place round a point of the sky (radians across), far away when it is behind
    vec2 local(vec3 d, vec3 c, vec3 a, vec3 b) { float z = dot(d, c); return z < .3 ? vec2(99.) : vec2(dot(d, a), dot(d, b)) / z; }`;
const VERTEX = 'varying vec3 vp; void main() { vp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';

// ---------- the milky way, painted once: its starlight, how yellow (bulge), its pink spots, and how much its dust lets through ----------
const MILKY = `
    varying vec3 vp;
    ${NOISE}
    void main() {
      vec3 d = normalize(vp), q = d * 3.;
      float lat = asin(clamp(dot(d, ${v3(POLE)}), -1., 1.)), lon = atan(dot(d, ${v3(SIDE)}), dot(d, ${v3(CORE)}));
      vec3 w = vec3(fbm(q + 1.), fbm(q + 5.), fbm(q + 9.)) - .5;
      float thick = .11 * (.75 + .6 * fbm(q * .9 + 2.)) * (1. + 1.3 * exp(-lon * lon / .3));
      float band = exp(-lat * lat / (2. * thick * thick));
      float bulge = exp(-(lon * lon / (2. * .3 * .3) + lat * lat / (2. * .13 * .13)));
      float clouds = .45 + 1.1 * pow(fbm(q * 7. + w * 2.5), 1.7);
      float light = (band * .7 + band * band * .5) * clouds + bulge * 1.4 + exp(-lat * lat / (2. * .3 * .3)) * .07;
      // galactic cirrus: thin dust clouds all over the sky, lit by the milky way's own light (the real "integrated flux nebula")
      float cirrus = pow(smoothstep(.35, .8, fbm(q * 1.6 + w * 2.2 + 31.)), 1.6) * (.45 + .9 * pow(ridge(q * 3.5 + w * 3. + 13.), 2.5));
      light += cirrus * .16 + (.035 + .03 * fbm(q * 2. + 50.));
      float lanes = smoothstep(.45, .75, ridge(q * 6. + w * 3.));
      float off = (lat - .02 * sin(lon * 2.3 + 1.) - .01) / (thick * .5), rift = exp(-off * off) * smoothstep(1.8, .2, abs(lon));
      float dust = rift * (.5 + .6 * lanes) + band * lanes * .5 + exp(-lat * lat / (2. * .2 * .2)) * smoothstep(.62, .8, ridge(q * 4. + w * 2. + 11.)) * .45;
      float spots = pow(smoothstep(.66, .9, fbm(q * 9. + w * 3. + 21.)), 2.) * exp(-lat * lat / (2. * thick * thick * .36));
      dust += cirrus * .35;
      gl_FragColor = sqrt(clamp(vec4(light * .55, bulge * 1.2 + band * .12 + cirrus * .6, spots, 1. - .9 * clamp(dust, 0., 1.)), 0., 1.));
    }`;

// ---------- the nebulae, painted once: hydrogen's red, oxygen's teal, the reflection's blue, how much dark dust hides ----------
const NEBULAE = `
    varying vec3 vp;
    ${NOISE}
    ${at('E', EMISSION, 0.4)}
    ${at('R', REFLECTION, -0.5)}
    ${at('K', DARK, 0.9)}
    const int EXTRA = ${EXTRA.length};
    const vec3 XC[EXTRA] = vec3[EXTRA](${EXTRA.map((e) => v3(e.at)).join(', ')});
    const vec3 XA[EXTRA] = vec3[EXTRA](${EXTRA.map((e) => v3(frame(e.at, e.turn)[0])).join(', ')});
    const vec3 XB[EXTRA] = vec3[EXTRA](${EXTRA.map((e) => v3(frame(e.at, e.turn)[1])).join(', ')});
    const vec2 XK[EXTRA] = vec2[EXTRA](${EXTRA.map((e) => `vec2(${e.kind.toFixed(1)}, ${e.size.toFixed(4)})`).join(', ')});
    // the pillars' pattern: stretched along the way to the middle, so they point at it
    float pillars(float ang, float r, vec2 w, float seed) { return fbm(vec3(cos(ang) * 2.2, sin(ang) * 2.2, r * 2.6) + vec3(w * 1.4, seed)); }
    // glowing gas: hydrogen (x), oxygen (y), its dark pillars (w)
    vec4 glowing(vec2 p, float seed) {
      float rr = length(p);
      if (rr > 1.7) return vec4(0.);
      vec2 w = vec2(fbm(p * 2.5 + 1. + seed), fbm(p * 2.5 + 7. + seed)) - .5;
      float shape = smoothstep(1.25, .3, rr + w.x * 1.1);
      float gas = shape * (.3 + 1.1 * pow(fbm(p * 6. + w * 3. + seed), 1.5));
      float ang = atan(p.y, p.x), now = pillars(ang, rr, w, seed), inner = pillars(ang, rr - .035, w, seed);
      float zone = smoothstep(.2, .42, rr) * smoothstep(1.1, .65, rr);
      float pillar = smoothstep(.55, .63, now) * zone;
      float rim = clamp((now - inner) * 9., 0., 1.) * smoothstep(.5, .57, now) * zone * shape;
      return vec4(gas * (1. - .85 * pillar) + rim * 1.3, shape * exp(-rr * rr / .1) * (.5 + .7 * fbm(p * 5. + 3. + seed)) * (1. - pillar), 0., pillar * .92 * shape);
    }
    float reflecting(vec2 p, float seed) {
      float rr = length(p);
      if (rr > 1.8) return 0.;
      vec2 w = vec2(fbm(p * 2. + 4. + seed), fbm(p * 2. + 8. + seed)) - .5;
      float wisps = pow(ridge(vec2(p.x * 1.6, p.y * 8.) + w * 2.5 + seed), 3.);
      return (exp(-rr * rr / .3) * .35 + wisps * exp(-rr * rr / .55) * .9) * smoothstep(1.7, .6, rr);
    }
    float darkCloud(vec2 p, float seed) {
      float rr = length(p);
      if (rr > 1.8) return 0.;
      vec2 w = vec2(fbm(p * 1.5 + 2. + seed), fbm(p * 1.5 + 6. + seed)) - .5;
      return smoothstep(.48, .7, fbm(p * 2.2 + w * 1.5 + seed)) * exp(-rr * rr / .55);
    }
    void main() {
      vec3 d = normalize(vp);
      vec4 g = glowing(local(d, E, E1, E2) / .17, 0.);
      float ha = g.x, o3 = g.y, dark = g.w, blue = reflecting(local(d, R, R1, R2) / .09, 0.);
      vec2 p = local(d, K, K1, K2) / .075;
      dark = max(dark, darkCloud(p, 0.));
      dark = max(dark, exp(-dot(p - vec2(1.05, .35), p - vec2(1.05, .35)) / .012) * .95 + exp(-dot(p - vec2(-.9, -.55), p - vec2(-.9, -.55)) / .006) * .9);
      for (int i = 0; i < EXTRA; i++) {
        if (dot(d, XC[i]) < cos(XK[i].y * 2.)) continue;
        vec2 q = local(d, XC[i], XA[i], XB[i]) / XK[i].y;
        float seed = float(i) * 13.1;
        if (XK[i].x < .5) { vec4 e = glowing(q, seed); ha += e.x * .8; o3 += e.y * .8; dark = max(dark, e.w); }
        else if (XK[i].x < 1.5) blue += reflecting(q, seed);
        else dark = max(dark, darkCloud(q, seed));
      }
      gl_FragColor = sqrt(clamp(vec4(ha, o3, blue, dark), 0., 1.));
    }`;

// ---------- the sky as it is seen ----------
// look: milky way, nebulae, dark dust, galaxies
const SKY_FRAGMENT = `
    varying vec3 vp;
    uniform samplerCube milky; uniform samplerCube nebulae; uniform vec3 eye; uniform vec4 look;
    uniform float time; uniform vec4 life; uniform vec3 cometAt, cometTail, cometSide; uniform vec4 comet; uniform vec3 novaAt; uniform vec2 nova;
    ${NOISE}
    ${at('M', ANDROMEDA, 0.7)}
    ${at('L', LMC, 0.3)}
    ${at('S', SMC, -0.4)}
    float ridge3(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * (1. - abs(noise(p) * 2. - 1.)); p = p * 2.1 + 5.3; a *= .5; } return s; }
    // a big spiral seen at a slant, with two small companions
    vec3 andromeda(vec3 d) {
      vec2 p = local(d, M, M1, M2) / .065;
      if (dot(p, p) > 9.) return vec3(0.);
      vec3 c = vec3(1., .8, .58) * exp(-length(p - vec2(.18, .62)) / .025) * .5 + vec3(1., .85, .7) * exp(-length((p - vec2(-.55, -1.15)) * vec2(1., 1.6)) / .13) * .12;
      p.y /= .32;
      float r = length(p), ang = atan(p.y, p.x);
      float arm = .5 + .5 * cos(2. * ang - 7. * log(r + .06));
      float bulge = exp(-r / .06) * 1.3 + exp(-r / .22) * .4, disk = exp(-r / .36) * smoothstep(1.5, .9, r);
      c += vec3(1., .84, .6) * bulge + mix(vec3(.72, .8, 1.), vec3(1., .9, .75), exp(-r / .35)) * disk * (.45 + .7 * arm);
      c += vec3(1., .4, .5) * pow(arm, 8.) * smoothstep(.3, .9, r) * smoothstep(.65, .8, noise(p * 18.)) * disk * 2.;
      // its dust lane, on the side nearer to us
      c *= 1. - .65 * smoothstep(.55, .85, arm) * smoothstep(.0, .25, p.y) * smoothstep(.12, .35, r) * smoothstep(1.3, .8, r);
      return c * .16;
    }
    // a small irregular galaxy: a lumpy cloud of stars, a bar, a pink star-forming spot
    vec3 cloudGalaxy(vec3 d, vec3 c0, vec3 a, vec3 b, float size, float seed) {
      vec2 p = local(d, c0, a, b) / size;
      if (dot(p, p) > 4.) return vec3(0.);
      float body = exp(-dot(p * vec2(1., 1.4), p * vec2(1., 1.4)) * 1.6) * (.45 + .9 * fbm(p * 4. + seed));
      float bar = exp(-dot(p * vec2(1.3, 4.), p * vec2(1.3, 4.)));
      float grain = .6 + .8 * noise(p * 60. + seed);
      vec3 c = vec3(.82, .86, 1.) * (body + bar * .6) * grain;
      c += vec3(1., .3, .45) * exp(-dot(p - vec2(-.45, .3), p - vec2(-.45, .3)) / .008) * 1.2;
      return c * .07;
    }
    // the gas is never still: it drifts and billows slowly (life.x: how fast)
    vec3 drift(vec3 d) {
      float t = time * .035 * life.x;
      vec3 a = vec3(noise(d * 3. + vec3(t, 0., 0.)), noise(d * 3. + vec3(0., t, 17.)), noise(d * 3. + vec3(31., 0., t))) - .5;
      vec3 b = vec3(noise(d * 9. + vec3(0., t * 1.7, 5.)), noise(d * 9. + vec3(t * 1.7, 11., 0.)), noise(d * 9. + vec3(23., t * 1.7, 0.))) - .5;
      return normalize(d + (a * .016 + b * .005) * min(life.x, 1.));
    }
    // a comet (comet: how far it shows, its size, which way its dust tail bends): a green coma round a bright nucleus (real comas glow green,
    // from carbon gas), a straight blue ion tail pointing away from the sun with thin rays streaming out along it, and a wider, smooth,
    // yellow-white dust tail bending back from the way it goes. Both tails thin out to nothing well inside the circle drawn round the head
    // (about 110 of p's units), so no tail ends in a cut (owner 2026-12-21: "the trail is chopped and rectangular").
    vec3 cometLight(vec3 d) {
      if (comet.x <= 0. || dot(d, cometAt) < cos(.45 * comet.y)) return vec3(0.);
      vec2 p = local(d, cometAt, cometTail, cometSide) / (.004 * comet.y);
      float x = p.x, y = p.y, r = length(p);
      vec3 c = vec3(.55, 1., .7) * (exp(-r * r * .5) * .9 + exp(-r / 2.5) * .25) + vec3(1.) * exp(-r * r * 12.) * 2.;
      if (x > 0.) {
        float wi = .35 + x * .025, ion = exp(-y * y / (wi * wi)) * exp(-x / 55.) * smoothstep(0., 2., x) * smoothstep(100., 35., x);
        c += vec3(.35, .55, 1.) * ion * (.5 + .9 * noise(vec2(y / wi * 2.2, x * .04 - time * .25))) * .55;
        float yc = y - comet.z * x * x * .006, wd = .7 + x * .12;
        c += vec3(1., .92, .75) * exp(-yc * yc / (wd * wd)) * exp(-x / 30.) * smoothstep(85., 25., x) * (.75 + .35 * noise(vec2(yc / wd * 3., x * .02))) * .4;
      }
      return c * comet.x;
    }
    // a nova (nova: how bright now, how young): a star flaring up and fading, blue-white at first, then red with its hydrogen's glow
    vec3 novaLight(vec3 d) {
      if (nova.x <= 0. || dot(d, novaAt) < .999) return vec3(0.);
      float r = length(cross(d, novaAt)) / .0005;
      return mix(vec3(1., .42, .38), vec3(.8, .88, 1.), clamp(nova.y, 0., 1.)) * nova.x * (exp(-r * r / 2.) * 3. + exp(-r / 6.) * .25 + exp(-r / 25.) * .04);
    }
    void main() {
      vec3 d = normalize(vp - eye), g = drift(d);
      vec4 m = textureCube(milky, g); m *= m;
      vec4 n = textureCube(nebulae, g); n *= n;
      // the gas's glow swells and fades a little, here and there
      n.rgb *= .8 + .4 * noise(d * 2.5 + vec3(time * .02 * life.x, 0., 3.));
      // fine dust threads, sharper than the painted picture, only where the milky way is
      float lat = dot(d, ${v3(POLE)}), inBand = exp(-lat * lat / .02);
      float fine = inBand > .02 ? smoothstep(.5, .78, ridge3(d * 55.)) * inBand : 0.;
      float through = mix(1., m.a * (1. - .5 * fine), clamp(look.z, 0., 1.));
      vec3 light = mix(vec3(.78, .84, 1.), vec3(1., .82, .58), clamp(m.g, 0., 1.)) * m.r * .16 * look.x + vec3(1., .32, .45) * m.b * .09 * look.x;
      // thin dust lets through a dimmer, redder light
      light *= mix(vec3(.9, .5, .28), vec3(1.), through) * through;
      vec3 gas = (vec3(1., .2, .3) * n.r * .2 + vec3(.2, .75, .8) * n.g * .13 + vec3(.35, .55, 1.) * n.b * .16) * look.y;
      vec3 far = (andromeda(d) + cloudGalaxy(d, L, L1, L2, .07, 3.) + cloudGalaxy(d, S, S1, S2, .04, 9.) * .8) * look.w;
      vec3 c = (light + gas + far) * (1. - n.a * clamp(look.z, 0., 1.)) + vec3(.0004) + cometLight(d) + novaLight(d);
      gl_FragColor = vec4(c + (n2(gl_FragCoord.xy) - .5) / 255., 1.);
    }`;

// ---------- the stars ----------
// flux: how bright (1 is a clear, bright star); tint: its colour. Behind dust it is dimmer and redder; a bright one is a wider glow.
const STAR_VERTEX = `
    attribute float flux; attribute vec3 tint; attribute vec3 beat;
    uniform samplerCube milky; uniform samplerCube nebulae; uniform vec3 eye; uniform vec2 res; uniform float power; uniform vec4 look;
    uniform float time; uniform vec4 life;
    varying vec3 light; varying float bright; varying float size;
    void main() {
      gl_Position = projectionMatrix * viewMatrix * vec4(eye + position * 50., 1.);
      vec4 m = texture(milky, position); m *= m;
      float dark = texture(nebulae, position).a; dark *= dark;
      float through = mix(1., m.a, clamp(look.z, 0., 1.)) * (1. - .95 * dark * clamp(look.z, 0., 1.));
      bright = flux * power * through;
      // a pulsing star (beat: period in s, phase, how much): fast up, slow down, like a Cepheid (life.z: how much)
      if (beat.z > 0.) { float x = fract(time / beat.x + beat.y); bright *= pow(2., beat.z * life.z * ((x < .15 ? x / .15 : 1. - (x - .15) / .85) - .5) * 2.); }
      light = tint * mix(vec3(1., .6, .38), vec3(1.), through);
      float px = res.y / 1080.;
      size = (1.6 + 2.1 * log2(1. + bright * 2.5)) * px;
      gl_PointSize = max(size * 2., 2.);
    }`;
// the nearer stars: at their own place in the room's world (18 to 45 m), so they slide past the far sky as the camera moves (life.y: how many and how bright)
const NEAR_VERTEX = `
    attribute float flux; attribute vec3 tint;
    uniform vec2 res; uniform vec4 life;
    varying vec3 light; varying float bright; varying float size;
    void main() {
      gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
      bright = flux * min(life.y, 1.) * (1. + max(life.y - 1., 0.) * .5);
      light = tint;
      float px = res.y / 1080.;
      size = (1.6 + 2.1 * log2(1. + bright * 2.5)) * px;
      gl_PointSize = max(size * 2., 2.);
    }`;
const STAR_FRAGMENT = `
    varying vec3 light; varying float bright; varying float size;
    void main() {
      vec2 p = gl_PointCoord * 2. - 1.; float e = length(p); if (e > 1.) discard;
      float r = e * size;
      float core = exp(-r * r / .8), wing = exp(-r / max(size * .3, .5)) * .07 * log(1. + bright);
      gl_FragColor = vec4(light * (min(bright, 1.4) * core + wing) * (1. - smoothstep(.75, 1., e)), 1.);
    }`;

// ---------- making the stars: where, how bright, what colour ----------
function random(seed: number): () => number {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
// a star's colour from its temperature (K), as a camera sees it: a little paler than the pure colour
function colourOf(kelvin: number): Color {
    const t = kelvin / 100;
    const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
    const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * (t - 60) ** -0.0755;
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    const c = new Color(Math.min(255, Math.max(0, r)) / 255, Math.min(255, Math.max(0, g)) / 255, Math.min(255, Math.max(0, b)) / 255);
    const most = Math.max(c.r, c.g, c.b);
    return c.multiplyScalar(1 / most).lerp(new Color(1, 1, 1), 0.3);
}
function starField(): BufferGeometry {
    const r = random(5);
    const gauss = (): number => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r());
    // magnitude 0 (brightest) to 10 (faintest), each step fainter about 2.4 times as many
    const magnitude = (from = 0): number => {
        const k = 0.38, top = 10 ** (k * 10), low = 10 ** (k * from);
        return Math.log10(low + r() * (top - low)) / k;
    };
    const fluxOf = (m: number): number => 0.012 * 10 ** (-0.4 * (m - 10));
    const kelvin = (young: boolean, old: boolean): number => {
        if (young) return 11000 + r() * 19000;
        if (old) return 4000 + r() * 2000;
        const x = r();
        return x < 0.08 ? 10000 + r() * 15000 : x < 0.35 ? 7000 + r() * 3000 : x < 0.7 ? 5300 + r() * 1700 : x < 0.92 ? 4200 + r() * 1100 : 3200 + r() * 1000;
    };
    const places: number[] = [];
    const fluxes: number[] = [];
    const tints: number[] = [];
    const beats: number[] = [];
    const add = (v: Vector3, m: number, young = false, old = false): void => {
        v.normalize();
        places.push(v.x, v.y, v.z);
        fluxes.push(fluxOf(m));
        // one in 25 of the brighter stars pulses, each with its own beat
        if (m < 7 && r() < 0.04) beats.push(3 + r() * 14, r(), 0.35 + r() * 0.5);
        else beats.push(1, 0, 0);
        const c = colourOf(kelvin(young, old));
        tints.push(c.r, c.g, c.b);
    };
    const around = (c: Vector3, spread: number): Vector3 => {
        const [a, b] = frame(c);
        return c.clone().addScaledVector(a, gauss() * spread).addScaledVector(b, gauss() * spread);
    };
    // all over the sky
    for (let i = 0; i < 40000; i++) add(new Vector3(gauss(), gauss(), gauss()), magnitude());
    // along the milky way: close to its plane, more toward its middle
    for (let i = 0; i < 30000; i++) {
        const lon = r() < 0.3 ? gauss() * 0.5 : (r() - 0.5) * Math.PI * 2;
        const lat = (r() < 0.5 ? 1 : -1) * -Math.log(r() + 1e-9) * 0.075 * (1 + 1.2 * Math.exp(-lon * lon / 0.3));
        add(CORE.clone().multiplyScalar(Math.cos(lon)).addScaledVector(SIDE, Math.sin(lon)).multiplyScalar(Math.cos(lat)).addScaledVector(POLE, Math.sin(lat)), magnitude());
    }
    // young open clusters along the milky way
    for (let k = 0; k < 14; k++) {
        const lon = (r() - 0.5) * Math.PI * 2, lat = gauss() * 0.04;
        const c = CORE.clone().multiplyScalar(Math.cos(lon)).addScaledVector(SIDE, Math.sin(lon)).addScaledVector(POLE, lat).normalize();
        const n = 50 + Math.floor(r() * 180), spread = 0.004 + r() * 0.009;
        for (let i = 0; i < n; i++) add(around(c, spread), magnitude(4.5), r() < 0.6);
    }
    // the hot young stars in the emission nebula's heart, and the blue cluster of the reflection nebula
    for (let i = 0; i < 45; i++) add(around(EMISSION, 0.02), i < 7 ? 2.5 + r() * 2 : magnitude(5), true);
    for (let i = 0; i < 70; i++) add(around(REFLECTION, 0.022), i < 9 ? 2 + r() * 1.8 : magnitude(5.5), true);
    // two old globular clusters, a ball of thousands of yellow stars each
    for (const c of [dir(-70, -22), dir(8, -24)]) {
        for (let i = 0; i < 1600; i++) {
            const s = 0.0025 / Math.sqrt(Math.max(1e-4, r() ** -0.66 - 1));
            add(around(c, Math.min(s, 0.03)), magnitude(7), false, true);
        }
    }
    for (const e of EXTRA) if (e.kind === 0) for (let i = 0; i < 30; i++) add(around(e.at, e.size * 0.12), i < 5 ? 2.8 + r() * 2 : magnitude(5), true);
    for (const e of EXTRA) if (e.kind === 1) for (let i = 0; i < 40; i++) add(around(e.at, e.size * 0.2), i < 6 ? 2.3 + r() * 2 : magnitude(5.5), true);
    // the bigger irregular galaxy's own brightest stars
    for (let i = 0; i < 500; i++) add(around(LMC, 0.035), magnitude(8));
    // mixed, so showing fewer stars takes some of every kind
    const count = fluxes.length, order = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [order[i], order[j]] = [order[j] ?? 0, order[i] ?? 0];
    }
    const pick = (from: number[], size: number): Float32Array => {
        const out = new Float32Array(count * size);
        order.forEach((o, i) => {
            for (let k = 0; k < size; k++) out[i * size + k] = from[o * size + k] ?? 0;
        });
        return out;
    };
    return new BufferGeometry()
        .setAttribute('position', new BufferAttribute(pick(places, 3), 3))
        .setAttribute('flux', new BufferAttribute(pick(fluxes, 1), 1))
        .setAttribute('tint', new BufferAttribute(pick(tints, 3), 3))
        .setAttribute('beat', new BufferAttribute(pick(beats, 3), 3));
}
// the nearer stars, all round the room, 18 to 45 m away
function nearField(): BufferGeometry {
    const r = random(11);
    const places: number[] = [];
    const fluxes: number[] = [];
    const tints: number[] = [];
    for (let i = 0; i < 2600; i++) {
        const v = new Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
        if (v.lengthSq() > 1 || v.lengthSq() < 0.01) { i--; continue; }
        v.normalize().multiplyScalar(18 + 27 * r() ** 0.7);
        places.push(v.x, v.y, v.z);
        const m = Math.log10(1 + r() * (10 ** (0.38 * 9) - 1)) / 0.38;
        fluxes.push(0.012 * 10 ** (-0.4 * (m - 10)) * 0.6);
        const c = colourOf(r() < 0.1 ? 10000 + r() * 15000 : 3500 + r() * 4500);
        tints.push(c.r, c.g, c.b);
    }
    return new BufferGeometry()
        .setAttribute('position', new BufferAttribute(new Float32Array(places), 3))
        .setAttribute('flux', new BufferAttribute(new Float32Array(fluxes), 1))
        .setAttribute('tint', new BufferAttribute(new Float32Array(tints), 3));
}

export interface DeepSky {
    readonly sky: Mesh;
    readonly stars: Points;
    readonly near: Points;
    readonly ready: (camera: PerspectiveCamera) => Promise<void>;
    // shown: how many stars. events: how often comets and novae come (0 never, 1 now and then, 3 often), and the comets' size.
    readonly move: (shown: number, dt: number, camera: PerspectiveCamera, events: { comets: number; cometSize: number; novae: number }) => void;
    readonly free: () => void;
}
// look, power and life are the page's numbers (life: gas flow, near stars, pulsing stars); eye is the camera's place
export function buildDeepSky(renderer: WebGLRenderer, eye: { value: Vector3 }, res: Vector2, look: { value: Vector4 }, power: { value: number }, life: { value: Vector4 }): DeepSky {
    const time = { value: 0 };
    const cometAt = { value: new Vector3(0, 0, 1) }, cometTail = { value: new Vector3(1, 0, 0) }, cometSide = { value: new Vector3(0, 1, 0) };
    const comet = { value: new Vector4() };
    const novaAt = { value: new Vector3(0, 0, 1) };
    const nova = { value: new Vector2() };
    const alive = { time, life, cometAt, cometTail, cometSide, comet, novaAt, nova };
    const none = { depthTest: false, depthWrite: false, toneMapped: false } as const;
    // nothing in a sky hides anything, so no depth buffer (24 MB each)
    const milky = new WebGLCubeRenderTarget(DETAIL, { generateMipmaps: false, depthBuffer: false });
    const nebulae = new WebGLCubeRenderTarget(DETAIL, { generateMipmaps: false, depthBuffer: false });
    const round = new BoxGeometry(BOX, BOX, BOX);
    const pictures = { milky: { value: milky.texture }, nebulae: { value: nebulae.texture } };
    const sky = new Mesh(round, new ShaderMaterial({ ...none, side: BackSide, uniforms: { ...pictures, eye, look, ...alive }, vertexShader: VERTEX, fragmentShader: SKY_FRAGMENT }));
    const field = starField();
    const stars = new Points(
        field,
        new ShaderMaterial({ ...none, blending: AdditiveBlending, transparent: true, uniforms: { ...pictures, eye, look, power, time, life, res: { value: res } }, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT }),
    );
    const nearStars = nearField();
    const near = new Points(nearStars, new ShaderMaterial({ ...none, blending: AdditiveBlending, transparent: true, uniforms: { life, res: { value: res } }, vertexShader: NEAR_VERTEX, fragmentShader: STAR_FRAGMENT }));
    // what comes and goes: one comet and one nova at a time, each placed in the view the camera has when it starts
    const SUN = dir(SUN_WAY_AZ, SUN_WAY_EL);
    const flying = { on: false, age: 0, long: 40, from: new Vector3(), to: new Vector3(), wait: 8 };
    const flaring = { on: false, age: 0, wait: 14 };
    const ahead = new Vector3();
    const viewOf = (camera: PerspectiveCamera): [number, number] => {
        camera.getWorldDirection(ahead);
        return [azOf(ahead), Math.asin(Math.max(-1, Math.min(1, ahead.y))) / rad];
    };
    const makers = [MILKY, NEBULAE].map((fragmentShader) => {
        const scene = new Scene();
        scene.add(new Mesh(round, new ShaderMaterial({ ...none, side: BackSide, vertexShader: VERTEX, fragmentShader })));
        return scene;
    });
    const total = field.attributes['position']?.count ?? 0;
    const nearTotal = nearStars.attributes['position']?.count ?? 0;
    let freed = false;
    return {
        sky,
        stars,
        near,
        async ready(camera) {
            const built = [milky, nebulae].map((target, i) => {
                renderer.setRenderTarget(target);
                const done = renderer.compileAsync(makers[i] as Scene, camera);
                renderer.setRenderTarget(null);
                return done;
            });
            await Promise.all(built);
            if (freed) return;
            new CubeCamera(0.1, 2 * BOX, milky).update(renderer, makers[0] as Scene);
            new CubeCamera(0.1, 2 * BOX, nebulae).update(renderer, makers[1] as Scene);
        },
        move(shown, dt, camera, events) {
            field.setDrawRange(0, Math.round(total * shown));
            nearStars.setDrawRange(0, Math.round(nearTotal * Math.min(1, life.value.y)));
            time.value += dt;
            // a comet: it starts beside the middle of the view, a little high, and crosses about 18 degrees in 40 s
            if (flying.on) {
                flying.age += dt;
                const s = flying.age / flying.long;
                if (s >= 1 || events.comets <= 0) {
                    flying.on = false;
                    flying.wait = (25 + Math.random() * 30) / Math.max(events.comets, 0.05);
                }
                const head = flying.from.clone().lerp(flying.to, Math.min(s, 1)).normalize();
                const tail = head.clone().multiplyScalar(head.dot(SUN)).sub(SUN);
                if (tail.lengthSq() < 1e-4) tail.set(0, 1, 0);
                tail.addScaledVector(head, -tail.dot(head)).normalize();
                const side = new Vector3().crossVectors(head, tail).normalize();
                const way = flying.to.clone().sub(flying.from);
                cometAt.value.copy(head);
                cometTail.value.copy(tail);
                cometSide.value.copy(side);
                comet.value.set(flying.on ? Math.min(1, flying.age / 4, (flying.long - flying.age) / 4) : 0, events.cometSize, way.dot(side) > 0 ? -1 : 1, 0);
            } else if (events.comets > 0 && (flying.wait -= dt) <= 0) {
                const [az, el] = viewOf(camera);
                const side = Math.random() < 0.5 ? -1 : 1, across = Math.random() < 0.5 ? -1 : 1, drop = (Math.random() - 0.5) * 6;
                const az0 = az + side * (9 + Math.random() * 8), el0 = el + 5 + Math.random() * 6;
                flying.from.copy(dir(az0 - across * 9, el0 + drop));
                flying.to.copy(dir(az0 + across * 9, el0 - drop));
                flying.on = true;
                flying.age = 0;
            } else comet.value.x = 0;
            // a nova: somewhere in the view, never right behind the object in the middle
            if (flaring.on) {
                flaring.age += dt;
                const a = flaring.age;
                nova.value.set(Math.min(1, a / 0.6) * Math.exp(-Math.max(0, a - 0.6) / 4), Math.exp(-a / 5));
                if (a > 24 || events.novae <= 0) {
                    flaring.on = false;
                    nova.value.x = 0;
                    flaring.wait = (20 + Math.random() * 30) / Math.max(events.novae, 0.05);
                }
            } else if (events.novae > 0 && (flaring.wait -= dt) <= 0) {
                const [az, el] = viewOf(camera);
                const side = Math.random() < 0.5 ? -1 : 1;
                novaAt.value.copy(dir(az + side * (8 + Math.random() * 14), el + (Math.random() - 0.3) * 12));
                flaring.on = true;
                flaring.age = 0;
            }
        },
        free() {
            freed = true;
            milky.dispose();
            nebulae.dispose();
            for (const scene of makers)
                scene.traverse((o) => {
                    if (o instanceof Mesh) (o.material as ShaderMaterial).dispose();
                });
            field.dispose();
            nearStars.dispose();
            (near.material as ShaderMaterial).dispose();
        },
    };
}
