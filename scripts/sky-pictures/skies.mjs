// The painted skies of the Containers screen (build-plan 47e): the shader texts of the three pictures that make.mjs draws into
// extension/containers/ (sky-milky-*, sky-nebulae-*, sky-clouds-*). Until 2026-12-23 the extension painted them itself on every visit, and
// on a first open Windows took seconds to build these programs while the screen stayed black. Where the things in the sky are is in the
// extension's own files, as the stars and the sky's shader need it too: a change there, or here, needs new pictures (README.md).
import { at, CORE, DARK, EMISSION, EXTRA, frame, NOISE as DEEP_NOISE, POLE, REFLECTION, SIDE, v3, VERTEX } from '../../src/containers_3d_deep_sky.ts';
import { CONTAINER_KINDS, OPENS_ON } from '../../src/container_kinds.ts';
import { FIRES } from '../../src/containers_3d_room.ts';
import { NOISE as CLOUD_NOISE, PLANET_PARTS, PLANETS, pole, SPACE_TUNE } from '../../src/containers_3d_space.ts';

// ---------- the milky way, painted once: its starlight, how yellow (bulge), its pink spots, and how much its dust lets through ----------
const MILKY = `
    varying vec3 vp;
    ${DEEP_NOISE}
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
    ${DEEP_NOISE}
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

// ---------- the sky's clouds, painted once: the room's colour's, the container's colour's, the milky way's light, and how thick its dark dust is ----------
const CLOUDS_FRAGMENT = `
    varying vec3 vp;
    ${CLOUD_NOISE}
    float fbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
    void main() {
      vec3 d = normalize(vp), q = d * 2.1;
      vec3 w = vec3(fbm(q + 3.1), fbm(q + 11.7), fbm(q + 23.3)) - .5;
      float one = fbm(q * 1.2 + w * 2.6), two = fbm(q * 1.5 + w.zxy * 3. + 40.), fine = fbm(q * 4.5 + w * 4. + 70.);
      float across = dot(d, ${pole}) + (one - .5) * .22, band = exp(-across * across / .045), heart = exp(-across * across / .006);
      float lanes = smoothstep(.46, .66, fbm(q * 2.6 + w * 3.5 + 90.)) * band;
      vec4 c;
      c.r = pow(smoothstep(.36, .80, one), 1.6) * (.35 + .9 * fine);
      c.g = pow(smoothstep(.38, .78, two), 1.5) * (.3 + fine);
      c.b = (band * .35 + heart * .5) * (.45 + .8 * fine) * (1. - .75 * lanes);
      c.a = 1. - .6 * lanes;
      gl_FragColor = sqrt(clamp(c, 0., 1.));
    }`;

export const SKIES = { milky: MILKY, nebulae: NEBULAE, clouds: CLOUDS_FRAGMENT };

// ---------- the space look's planet the screen opens on, at its first moment, fully lit, its middle in the picture's middle ----------
export const PLANET_PICTURES = Object.fromEntries([OPENS_ON].map((kind) => [kind, {
    tune: SPACE_TUNE[CONTAINER_KINDS.indexOf(kind)],
    fire: FIRES[kind],
    fragment: `
    ${CLOUD_NOISE}
    ${PLANET_PARTS}
    ${PLANETS[kind].code}
    uniform float size;
    void main() {
      vec4 a = tune[0], b = tune[1], e = tune[2], x = tune[3]; vec3 c = fire; float blaze = 0., sf = 0.;
      vec2 p = (gl_FragCoord.xy / size * 2. - 1.) * ${PLANETS[kind].reach.toFixed(2)};
      gl_FragColor = clamp(${PLANETS[kind].light}, 0., 1.);
    }`,
}]));
export { VERTEX };
