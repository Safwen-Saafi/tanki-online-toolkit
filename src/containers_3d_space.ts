// The universe the room's containers stand in (build-plan 47e, the owner's idea 2026-12-20), part of js/containers_3d.js. It has two looks,
// picked in the settings (CONTAINERS_LOOKS in container_kinds.ts):
// - "eclipse": the sky all round with its nebula, its milky way, its stars and three far galaxies, and an eclipse behind the container in
//   front, its fire in that container's own colour. The eclipse is a whole black circle at all times (the owner: never a crescent,
//   2026-12-20): it lights up as the camera comes to its container, stays behind it as the camera leaves, and goes dark. The sky is nearly
//   black, its clouds only a breath of colour (the owner, the same day: the first one was too blue). While the lid is open the eclipse
//   blazes. Half of it stands over the floor and its mirror makes it whole.
// - "space" (2026-12-21, a player's idea, tuned by the owner on a test page): the deep sky of containers_3d_deep_sky.ts, and behind each
//   container a planet of its own: a green gas giant with its moon (Common), a blue supergiant (Rare), a lava planet with a surface like the
//   Sun's (Epic), a black hole with its disk (Legendary). They light up and go dark as the eclipses do; their lower half is their own, not a
//   mirror. Their numbers are the owner's (SPACE_TUNE).
// The floor (containers_3d_room.ts) draws the eclipses with ECLIPSES too; the planets are drawn over it. No dust (owner, 2026-12-20).
// What it costs: the eclipse look's clouds are a ready picture of the whole sky (containers_3d_sky_pictures.ts); each frame only looks that
// up, and adds the eclipse and stars. The space look's milky way and nebulae are looked up the same way; each frame the lit planet is drawn
// for every pixel it covers, and the light falling into the black hole is followed step by step.
import {
    AdditiveBlending,
    BackSide,
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    Color,
    CustomBlending,
    Mesh,
    OneFactor,
    OneMinusSrcAlphaFactor,
    Points,
    Scene,
    ShaderMaterial,
    Vector2,
    Vector3,
    Vector4,
} from 'three';
import type { IUniform, PerspectiveCamera, WebGLRenderer } from 'three';
import { buildDeepSky } from './containers_3d_deep_sky';
import { noise } from './containers_3d_quads';
import { planetPicture, skyPicture } from './containers_3d_sky_pictures';
import { CONTAINER_KINDS, OPENS_ON } from './container_kinds';
import type { ContainerKind, ContainersLook } from './container_kinds';

const SKY = 60; // m: the box the sky is painted on, all round the camera
const STARS = 9000;
const BEHIND = 2.5; // m: an eclipse or a planet stands this far behind its container

// The space look's sky, the owner's numbers (2026-12-21): milky way, nebulae, dark dust, far galaxies; how bright the stars are, and how
// many of them show; gas drift, near stars, pulsing stars; how often comets come, their size, how often novae come.
const DEEP = { look: new Vector4(3, 3, 1, 1), starPower: 2.69, stars: 1, life: new Vector4(3, 3, 2, 0), events: { comets: 0.8, cometSize: 0.72, novae: 2.84 } };
// The space look's planets, the owner's numbers (2026-12-21), sixteen per container in the order of CONTAINER_KINDS. The first four of each
// are the same for all: size (m), height of its middle over the floor (m), to the side (m), brightness. The other twelve are its own (the
// b, e and x of its function in PLANETS).
export const SPACE_TUNE: readonly (readonly number[])[] = [
    // gas giant: light's angle, band flow, turbulence, storm size; axis tilt, haze, light from the front, night side; moon size, distance, speed, orbit tilt
    [0.92, 0.33, 0.13, 1, 186, 0.024, 1.57, 0.16, 12.5, 1.1, 0.39, 0.68, 0.06, 1.5, 0.11, 2],
    // blue star: size of the flow, its speed, darker edge, glow; flow contrast, turning speed, glow reach, white in the middle
    [0.73, 0.47, 0, 1.32, 6.7, 1.89, 0.34, 1, 0.35, 0.068, 0.25, 0.39, 0, 0, 0, 0],
    // Sun-like planet: cells, boiling speed, turning speed, fine wisps; active regions, flares, darker edge, dark filaments; prominences, their height, edge spikes, red glow
    [0.92, 0.23, 0, 1, 3.8, 3, 0.02, 1.9, 1.01, 1.72, 0.25, 0.6, 1.87, 0.08, 0.92, 1.63],
    // black hole: view over the disk, spin speed, Doppler, roll; disk inner edge, outer edge, gas grain
    [2.3, 0.3, 0, 1.2, 9, 1.18, 0.54, -8, 2.85, 16.4, 0.71, 0, 0, 0, 0, 0],
];

// the milky way lies across this pole
const POLE = new Vector3(0.42, 0.78, -0.46).normalize();
export const pole = `vec3(${POLE.toArray().map((x) => x.toFixed(4)).join(', ')})`;

export const NOISE = `
    float n2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(n2(i), n2(i + vec2(1., 0.)), f.x), mix(n2(i + vec2(0., 1.)), n2(i + vec2(1., 1.)), f.x), f.y); }
    float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
      return mix(mix(mix(n3(i), n3(i + e.yxx), f.x), mix(n3(i + e.xyx), n3(i + e.yyx), f.x), f.y), mix(mix(n3(i + e.xxy), n3(i + e.yxy), f.x), mix(n3(i + e.xyy), n3(i + e.yyy), f.x), f.y), f.z); }`;
const ROUND_VERTEX = 'varying vec3 vp; void main() { vp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';

// ---------- the sky as it is seen: those clouds in their colours, and two far galaxies ----------
// fire: the colour of the sun that is up, as far as it is up
const SKY_FRAGMENT = `
    varying vec3 vp;
    uniform samplerCube clouds; uniform vec3 eye; uniform vec3 tone; uniform vec3 fire; uniform float blaze;
    ${NOISE}
    vec3 galaxy(vec3 d, vec3 at, float size, float flat_, float turned, vec3 c) {
      vec3 x = normalize(cross(at, vec3(0., 1., 0.))), y = cross(x, at); if (dot(d, at) < .8) return vec3(0.);
      vec2 p = vec2(dot(d, x), dot(d, y)) / size; p = mat2(cos(turned), -sin(turned), sin(turned), cos(turned)) * p; p.y /= flat_;
      float r = length(p), arm = .5 + .5 * cos(2. * atan(p.y, p.x) - 5.5 * log(r + .08)), grain = noise(p * 9.);
      return (mix(vec3(1., .88, .72), c, smoothstep(0., .5, r)) * exp(-r * 3.4) * (.25 + .9 * arm * arm * (.5 + grain)) + vec3(1., .9, .78) * exp(-r * 15.)) * smoothstep(1.4, .7, r);
    }
    void main() {
      vec3 d = normalize(vp - eye); vec4 k = textureCube(clouds, d); k *= k;
      vec3 c = vec3(.0006);
      c += mix(tone, vec3(.6), .5) * k.r * .022 + fire * k.g * (.06 + .12 * blaze) + mix(vec3(1., .86, .74), tone, .1) * k.b * .07;
      c += mix(fire, vec3(1.), .4) * k.g * k.g * k.r * .2;
      c = c * k.a + galaxy(d, normalize(vec3(-.12, .26, .95)), .085, .42, .5, vec3(.55, .7, 1.)) * .55 + galaxy(d, normalize(vec3(-.93, .02, -.10)), .06, .6, -.7, vec3(1., .6, .75)) * .5
        + galaxy(d, normalize(vec3(.75, .20, .45)), .07, .35, -.35, vec3(.6, .8, 1.)) * .5;
      gl_FragColor = vec4(c + (n2(gl_FragCoord.xy) - .5) / 255., 1.);
    }`;

// ---------- the stars ----------
const STAR_VERTEX = `
    attribute vec4 star; varying vec3 light; uniform vec3 eye; uniform vec2 res; uniform float time;
    void main() {
      gl_Position = projectionMatrix * viewMatrix * vec4(eye + position * 50., 1.);
      float px = res.y / 1080., size = (1.25 + 4. * star.x * star.x) * px, twinkle = 1. - .45 * star.w * (.5 + .5 * sin(time * (.7 + 2.5 * star.w) + star.z * 6.28));
      gl_PointSize = max(size, 1.5) * 2.2;
      light = mix(mix(vec3(1., .72, .5), vec3(1., .96, .9), smoothstep(0., .45, star.y)), vec3(.62, .76, 1.), smoothstep(.55, 1., star.y)) * (.40 + 1.1 * star.x) * twinkle;
    }`;
const STAR_FRAGMENT = 'varying vec3 light; void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); gl_FragColor = vec4(light * (exp(-r * 9.) + .16 * exp(-r * 2.5) * (1. - r)) * step(r, 1.), 1.); }';

// ---------- what stands behind each container, laid over the stars and over the floor ----------
// spot: the point of each container the camera looks at. state: how far its eclipse is lit, how much it blazes (the lid is open).
// Each one always faces the eye, BEHIND its container as that eye sees it. An eclipse's middle is at the height of the floor, and what is
// lower is the floor's mirror of the upper half, the deeper the fainter and the softer (the owner's pick, 2026-12-20; a second ring in the
// floor was not). A planet of the space look is whole, its lower half its own (owner 2026-12-21). eclipses() gives the light along
// a ray, and in alpha how much it hides there. The sky and the floor use the same one, so nothing shows where the floor ends.
export const ECLIPSES = `
    uniform vec4 spot[4]; uniform vec4 state[4]; uniform vec3 fires[4]; uniform float time;
    const float BEHIND = ${BEHIND.toFixed(1)}, SUN = 1.12;

    // ----- the eclipse -----
    // at: beside and over its middle (m). lit: how bright its fire is. soft: how blurred it is seen (m). hides: how much of the sky is behind it.
    vec3 eclipse(vec2 at, vec3 c, float lit, float blaze, float soft, out float hides) {
      float r = length(at), w = .007 + soft, fine = 1. - clamp(soft * 5., 0., 1.);
      vec2 to = at / max(r, .001); float o = max(r - SUN, 0.), e = r - SUN;
      float ray = noise(vec3(to * 2.6, time * .10)) * .6 + (noise(vec3(to * 7., time * .16 + 9.)) * .3 + noise(vec3(to * 21., time * .22 + 4.)) * .16) * fine;
      float a = 1.25 + .9 * sin(time * .16); vec2 bead = vec2(cos(a), sin(a)); float hot = exp(-dot(to - bead, to - bead) / .05);
      float edge = w * w / (w * w + e * e) * min(1., .02 / w);
      float outside = exp(-o / (.07 + .05 * blaze + soft * .6)) * .55 + exp(-o / (.13 + (.50 + .40 * blaze) * ray * ray + soft * .5)) * (.16 + .66 * ray) + exp(-o / 1.1) * .09;
      float inside = exp(min(e, 0.) / (.035 + soft * .6)) * .55;
      vec3 corona = mix(c, vec3(1.), .75 * edge * fine) * edge * (1. + 1.3 * hot) + c * mix(outside, inside, smoothstep(w, -w, e)) * (.8 + .7 * hot + .6 * blaze)
        + mix(c, vec3(1.), .6) * exp(-length(at - SUN * bead) / (.05 + soft)) * .75 * fine;
      hides = smoothstep(w, -w, e) * smoothstep(0., .4, lit);
      return corona * lit * lit;
    }

    vec4 eclipses(vec3 ray, vec3 eye) {
      vec3 light = vec3(0.); float clear = 1., shine = mix(.16, .62, pow(1. - min(abs(ray.y), 1.), 4.));
      for (int i = 0; i < 4; i++) {
        if (state[i].x < .004) continue;
        vec2 to = spot[i].xz - eye.xz; float off = length(to); vec2 way = to / max(off, .01); float go = dot(ray.xz, way); if (go < .05) continue;
        float t = (off + BEHIND) / go, y = eye.y + ray.y * t, hides;
        // its lower half is the floor's mirror of its upper half
        float below = max(-y, 0.);
        vec3 s = eclipse(vec2(dot(ray.xz, vec2(-way.y, way.x)) * t, abs(y)), fires[i], state[i].x, state[i].y, .09 * below, hides);
        // from straight above there is none
        float there = smoothstep(1.2, 2.6, off); s *= mix(shine, 1., exp(-below * below * 14.)) * there; hides *= exp(-below * 2.2) * there;
        light = light * (1. - hides) + s * clear; clear *= 1. - hides;
      }
      return vec4(light, 1. - clear);
    }`;

const SUN_FRAGMENT = `
    varying vec3 vp;
    uniform vec3 eye;
    ${NOISE}
    ${ECLIPSES}
    void main() {
      vec4 s = eclipses(normalize(vp - eye), eye);
      gl_FragColor = vec4(s.rgb + (n2(gl_FragCoord.xy) - .5) / 255., s.a);
    }`;

// ---------- the space look's planets: what stands behind each container there ----------
// Each has a program of its own: with all four in one, and a copy of them in the floor's, Windows took 11 s to build it on a first open
// (measured 2026-12-23). So they are drawn over the floor, one mesh a planet, and only while it is lit. spot: the point of its container the
// camera looks at. state: how far it is lit, how much it blazes. tune: its line of SPACE_TUNE.
export const PLANET_PARTS = `
    uniform vec3 eye; uniform vec4 spot; uniform vec4 state; uniform vec3 fire; uniform float time; uniform vec4 tune[4];
    float ofbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s / .9375; }
    vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float bump(float x, float at, float w) { float d = (x - at) / w; return exp(-d * d); }
    // The colour of a black body at T kelvin, its brightest channel 1: Planck's law at 610, 550 and 465 nm, divided by what it gives at
    // 6500 K so that is white. 3600 K comes out orange (Betelgeuse), 21000 K pale blue (Rigel), as real stars look.
    vec3 blackbody(float T) {
      vec3 l = vec3(610., 550., 465.);
      vec3 k = 1. / (pow(l / 550., vec3(5.)) * (exp(1.4388e7 / (l * clamp(T, 1000., 40000.))) - 1.)) / vec3(.01626, .01820, .01997);
      return k / max(max(k.r, k.g), k.b);
    }`;
// reach: how far its light goes from its middle, in its own size, and with it how much its ready picture shows
export const PLANETS: Readonly<Record<ContainerKind, { readonly reach: number; readonly code: string; readonly light: string }>> = {
    common: {
        reach: 1.6,
        light: 'gasGiant(p, c, b, e, x, sf, blaze)',
        code: `
    // ----- Common: a green gas giant -----
    // Built like Jupiter in Hubble's and Juno's pictures: bands of uneven width (pale zones, darker belts, the two widest just off the
    // equator, narrower ones toward the poles), wind a few percent faster or slower than the planet from band to band, folded white clouds
    // boiling up inside the belts, blue-grey holes along the equator, one big storm in a bay of the southern belt with a pale hollow round it,
    // a string of small white ovals further south, small dark barges in the northern belt, and mottled poles with no bands. Its colours are
    // the container's green, muted the way real clouds are. The edge gets darker, not brighter (Minnaert's law), under a thin haze.
    // b: light's angle (degrees, on the screen), band flow speed, turbulence, storm size. e: axis tilt (degrees), haze, light from the front, night side.
    // x: its moon (owner 2026-12-21, "more alive"): size, distance (planet radii), speed, orbit tilt (degrees). A sulphur-yellow moon like Io
    // goes round in the planet's equator plane, crosses in front of it with its sharp black shadow on the clouds, and goes behind it.
    float belts(float f) {
      return bump(f, .22, .07) + 1.05 * bump(f, -.28, .075) + .6 * bump(f, .48, .035) + .65 * bump(f, -.5, .04)
        + .4 * bump(f, .66, .03) + .4 * bump(f, -.7, .03) + .3 * bump(f, .8, .025) + .3 * bump(f, -.83, .025);
    }
    // how far a point is from an oval storm's middle: 0 there, 1 at its edge. along, across: its half widths (radians).
    float oval(float f, float lon, float lat, float at, float along, float across) {
      vec2 v = vec2((mod(lon - at + 3.14159, 6.28318) - 3.14159) * cos(lat) / along, (f - lat) / across); return length(v);
    }
    vec4 gasGiant(vec2 p, vec3 c, vec4 b, vec4 e, vec4 x, float sf, float blaze) {
      float r = length(p);
      float la = radians(b.x); vec3 L = normalize(vec3(cos(la), sin(la), e.z * 2.));
      // the moon's place: in the planet's frame on its orbit, then turned back by the axis tilt to the screen's
      float tl = radians(e.x), ma = time * x.z + 1.3, mi = radians(x.w);
      vec3 om = x.y * vec3(sin(ma), sin(mi) * cos(ma), cos(mi) * cos(ma));
      vec3 M = vec3(cos(tl) * om.x - sin(tl) * om.y, sin(tl) * om.x + cos(tl) * om.y, om.z);
      float mr = max(x.x, .0001), md = length(p - M.xy) / mr, moonEdge = .02 + sf / mr;
      float moonBody = x.x > .001 ? smoothstep(1. + moonEdge, 1. - moonEdge, md) : 0.;
      if (r > 1.04 && moonBody <= 0.) return vec4(0.);
      float edge = .003 + sf, body = smoothstep(1. + edge, 1. - edge, r);
      vec3 g = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .4);
      vec3 zone = mix(g, vec3(.95, .93, .84), .7), belt = mix(g, vec3(.52, .40, .28), .55) * .6, core = belt * .6;
      vec3 hole = vec3(.42, .5, .55) * dot(g, vec3(.4)), storm = mix(g, vec3(.78, .46, .24), .65) * .85;
      vec3 col = vec3(0.);
      if (r < 1. + edge) {
        float mu = sqrt(max(1. - r * r, 0.)); vec3 n = vec3(p, mu);
        vec3 m = vec3(cos(tl) * n.x + sin(tl) * n.y, -sin(tl) * n.x + cos(tl) * n.y, n.z);
        float f = asin(clamp(m.y, -1., 1.)), cl = cos(f);
        // each band goes round a few percent faster or slower than the planet (Jupiter's jets are about 1 % of its turning)
        float lon = atan(m.x, m.z) + time * b.y * (1. + .04 * sin(f * 14.) + .05 * bump(f, 0., .12));
        vec3 s = vec3(cl * sin(lon), m.y, cl * cos(lon));
        // turbulence is strongest where the wind changes: inside the belts and at their edges
        float bt = belts(f), shear = clamp(abs(belts(f + .02) - belts(f - .02)) * 8., 0., 1.);
        vec2 w = vec2(ofbm(s * vec3(2.5, 9., 2.5) + 1.7), ofbm(s * vec3(2.5, 9., 2.5) + 8.3)) - .5;
        float fw = f + w.x * .05 * b.z * (.35 + shear + bt * .5);
        float bw = belts(fw) + (noise(vec3(0., fw * 30., 3.)) - .5) * .35;
        // fine streaks drawn out along the bands by the wind
        float streak = ofbm(vec3(s.x * 3., fw * 26., s.z * 3.) + vec3(w.y, 0., w.x) * 2. * b.z);
        vec3 alb = mix(zone, belt, clamp(bw + (streak - .5) * .7, 0., 1.));
        alb = mix(alb, core, smoothstep(.75, 1.1, bw) * streak);
        // folded white clouds where storms boil up inside the belts
        float fold = 1. - abs(ofbm(s * vec3(5., 14., 5.) + vec3(w.x, 0., w.y) * 3. + 20.) * 2. - 1.);
        alb = mix(alb, zone * 1.05, pow(fold, 5.) * smoothstep(.3, .8, bt) * min(b.z / 1.5, 1.) * .8);
        // blue-grey holes in the top clouds along the equator's northern edge
        float cell = sin(lon * 11. + noise(vec3(lon * 2., 0., 5.)) * 2.);
        alb = mix(alb, hole, bump(fw, .12, .022) * smoothstep(.55, .95, cell) * .85);
        // the big storm in a bay of the southern belt: a pale hollow round it, a darker collar, its own clouds turning inside
        float sd = oval(f, lon, -.42, 1., max(b.w, .01), max(b.w, .01) * .62);
        if (sd < 1.5) {
          vec2 sv = vec2((mod(lon - 1. + 3.14159, 6.28318) - 3.14159) * cos(-.42), f + .42) / max(b.w, .01);
          float sp = atan(sv.y, sv.x) - (1. - sd) * 3.5 + time * .12, inner = ofbm(vec3(cos(sp) * sd * 3., sin(sp) * sd * 3., 3.));
          alb = mix(alb, zone * 1.02, smoothstep(1.45, 1.1, sd) * .7);
          alb = mix(alb, storm * (.8 + .45 * inner), smoothstep(1.02, .8, sd));
          alb *= 1. - .25 * bump(sd, 1., .1);
        }
        // a string of small white ovals further south, and small dark barges in the northern belt
        for (int k = 0; k < 4; k++) {
          float od = oval(f, lon, -.6 + .015 * float(k - 2 * (k / 2)), 2.3 + float(k) * .55, .05, .032);
          alb = mix(alb, mix(zone, vec3(1.), .3), smoothstep(1., .5, od)); alb *= 1. - .25 * bump(od, 1.05, .15);
        }
        for (int k = 0; k < 2; k++) alb = mix(alb, core * .8, smoothstep(1., .55, oval(f, lon, .27, 4.2 + float(k) * 1.6, .07, .018)));
        // the poles: no bands, a dim mottled haze (Juno)
        alb = mix(alb, mix(belt, g * .55, .5) * (.75 + .5 * ofbm(s * 9. + 4.)), smoothstep(.95, 1.2, abs(f)));
        float nl = dot(n, L);
        // Minnaert's law: lit straight on it is brightest, toward the edge it darkens
        float day = pow(max(nl, 0.), .92) * pow(max(mu, .02), -.08);
        // the moon's shadow: where the line from this point toward the light passes the moon, sharp with a thin soft edge
        vec3 tm = M - n; float ahead = dot(tm, L);
        if (x.x > .001 && ahead > 0.) day *= 1. - .96 * smoothstep(mr * 1.06, mr * .92, length(tm - ahead * L));
        // the haze over the clouds: seen through more of it toward the edge, it greys and softens them
        float veil = 1. - exp(-.07 * e.y / max(mu, .03));
        col = mix(alb * day, vec3(.6, .66, .7) * dot(g, vec3(.33)) * pow(max(nl + .05, 0.), .6), veil * .8) * (1. + .25 * blaze) + alb * e.w * .02;
      }
      // past the edge only the haze, a hair-thin line where the light grazes it
      float haze = exp(-max(r - 1., 0.) / .005) * (1. - body) * smoothstep(-.2, .6, dot(p / max(r, .001), L.xy)) * e.y * .25;
      vec4 planet = vec4(col * body + vec3(.62, .7, .72) * dot(g, vec3(.33)) * haze, body);
      if (moonBody <= 0.) return planet;
      // the moon: sulphur yellow with orange and white patches (no dark spots: the owner removed them, 2026-12-21), lit by the same light, always the same face to the planet
      vec2 mq = (p - M.xy) / mr; vec3 mn = vec3(mq, sqrt(max(1. - dot(mq, mq), 0.)));
      vec3 mt = vec3(cos(ma) * mn.x + sin(ma) * mn.z, mn.y, -sin(ma) * mn.x + cos(ma) * mn.z) * 3.;
      vec3 rock = mix(vec3(.93, .86, .52), vec3(.86, .55, .26), smoothstep(.4, .75, ofbm(mt + 3.)));
      rock = mix(rock, vec3(.97, .95, .88), smoothstep(.62, .8, ofbm(mt * 1.7 + 9.)) * .7);
      float mlit = pow(max(dot(mn, L), 0.), .9);
      // in the planet's own shadow it goes dark
      vec3 back = M + mn * mr; float bl = dot(back, L), past = dot(back, back) - bl * bl;
      if (bl < 0. && past < 1.) mlit *= smoothstep(.96, 1.04, past);
      vec4 moon = vec4(rock * mlit * (1. + .25 * blaze) + rock * e.w * .02, 1.) * moonBody;
      // in front of the planet it covers it; behind, the planet covers it
      return M.z > 0. ? moon + planet * (1. - moon.a) : planet + moon * (1. - planet.a);
    }`,
    },
    rare: {
        reach: 3.05,
        light: 'blueStar(p, c, b, e, sf, blaze)',
        code: `
    // ----- Rare: a blue supergiant seen close -----
    // Its colour is a black body's at 21000 K, like Rigel, a fifth of the container's colour mixed in. Each point's own temperature moves with
    // the flowing gas (the light goes as T^4); toward the edge we see higher, cooler gas, so it is darker and redder (quadratic limb
    // darkening). The glow is a camera's glare, smooth and round.
    // b: size of the flow, its speed, darker edge, glow. e: flow contrast, turn speed, glow reach, white (how much the camera burns the middle out).
    // Its surface is fluid (owner 2026-12-21: cells looked like the lava planet's): hot gas flowing and folding over itself (its places
    // pushed twice by slow currents), with thin bright streams where it runs fast. s: the place, tt: the time.
    float flowing(vec3 s, float tt) {
      vec3 w1 = vec3(ofbm(s + vec3(0., 0., tt)), ofbm(s + vec3(5.2, 1.3, -tt)), ofbm(s + vec3(2.1, 7.7, tt))) - .5;
      vec3 s2 = s * 1.7 + w1 * 2.5;
      vec3 w2 = vec3(ofbm(s2 + vec3(tt, 3., 0.)), ofbm(s2 + vec3(8., -tt, 1.)), ofbm(s2 + vec3(4., 1., tt))) - .5;
      float flow = ofbm(s * 2. + w2 * 3. + vec3(0., tt * 1.5, 0.)), stream = 1. - abs(2. * ofbm(s * 3. + w2 * 4. + 9.) - 1.);
      return .5 + (flow - .5) * 1.7 + stream * stream * stream * stream * .35;
    }
    vec4 blueStar(vec2 p, vec3 c, vec4 b, vec4 e, float sf, float blaze) {
      const float T = 21000.;
      float r = length(p), reach = max(e.z * (1. + .5 * blaze), .001);
      if (r > 1. + reach * 8.) return vec4(0.);
      float edge = .003 + sf, body = smoothstep(1. + edge, 1. - edge, r);
      vec3 theme = mix(vec3(1.), c / max(max(c.r, c.g), max(c.b, .01)), .2);
      vec3 col = vec3(0.);
      if (r < 1. + edge) {
        float q = min(r, 1.), mu = sqrt(max(1. - q * q, 0.));
        vec3 n = vec3(p, mu);
        float tn = time * e.y; vec3 m = vec3(cos(tn) * n.x + sin(tn) * n.z, n.y, -sin(tn) * n.x + cos(tn) * n.z);
        float conv = flowing(m * b.x * .5, time * b.y * .08);
        float u = 1. - mu, heat = max(1. - b.z * 1.3 * u - b.z * .5 * u * u, .05) * (1. + e.x * .8 * (conv - .5));
        col = blackbody(T * pow(max(heat, .02), .25)) * theme * heat * 1.15;
        col = mix(col, vec3(max(col.r, max(col.g, col.b))), e.w * smoothstep(.5, 1.2, heat));
      }
      float o = max(r - 1., 0.);
      vec3 halo = blackbody(T) * theme * (exp(-o / (reach * .5)) * .5 + exp(-o / (reach * 2.)) * .3) * b.w * smoothstep(reach * 8., reach * 3., o);
      return vec4((col * body + halo * (1. - body)) * (1. + .5 * blaze), body);
    }`,
    },
    epic: {
        reach: 1.55,
        light: 'sunPlanet(p, c, b, e, x, sf, blaze)',
        code: `
    // ----- Epic: a lava planet with a surface like the Sun's -----
    // The owner (2026-12-21): "make the surface similar to the Sun". Built on NASA SDO's 304 Å pictures of the Sun (the orange Sun most
    // people know), checked against them in preview pictures: a boiling network of soft cells with darker lanes between them, fine wispy
    // fibres, a few bright active regions, thin dark filaments, flares that flash up in two bright ribbons and fade, a fringe of tiny spikes
    // along the edge (spicules), a dark red glow round it, and prominences: arches and hedges of glowing gas standing on the edge, some of
    // them rising and flying off. Its colours come from a dark red, orange, yellow, white ramp, as in those pictures.
    // b: cells (how many across), boiling speed, turning speed, fine wisps. e: active regions, flares (how often), darker edge, dark
    // filaments. x: prominences, prominence height, edge spikes, red glow round it.
    // the network: 0 on a lane between two cells, growing inside them; each cell's middle wanders with t
    float cellLanes(vec3 x, float t) {
      vec3 i = floor(x), f = fract(x); float d1 = 8., d2 = 8.;
      for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) {
        vec3 g = vec3(float(k), float(y), float(z)), h = h33(i + g);
        vec3 d = g + .5 + .35 * sin(t * (.5 + .5 * h.zxy) + 6.2831 * h) - f; float dd = dot(d, d);
        if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
      }
      return sqrt(d2) - sqrt(d1);
    }
    float wisp(vec3 x) { float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * (1. - abs(noise(x) * 2. - 1.)); x = x * 2.13 + 3.7; a *= .5; } return s / .875; }
    vec3 sunRamp(float v) {
      vec3 c = mix(vec3(.30, .04, 0.), vec3(.80, .22, .02), smoothstep(0., .35, v));
      c = mix(c, vec3(1., .48, .07), smoothstep(.3, .6, v));
      c = mix(c, vec3(1., .74, .34), smoothstep(.6, .9, v));
      return mix(c, vec3(1., .97, .86), smoothstep(.9, 1.3, v));
    }
    vec4 sunPlanet(vec2 p, vec3 c, vec4 b, vec4 e, vec4 x, float sf, float blaze) {
      float r = length(p);
      if (r > 1.15 + max(x.y, .02) * 4.5) return vec4(0.);
      float edge = .004 + sf, body = smoothstep(1. + edge, 1. - edge, r);
      float tb = time * b.y, tn = time * b.z;
      vec3 col = vec3(0.);
      if (r < 1. + edge) {
        float mu = sqrt(max(1. - r * r, 0.)); vec3 n = vec3(p / max(r, 1.), mu);
        vec3 m = vec3(cos(tn) * n.x + sin(tn) * n.z, n.y, -sin(tn) * n.x + cos(tn) * n.z);
        vec3 w = vec3(ofbm(m * 2.5 + 1.), ofbm(m * 2.5 + 5.), ofbm(m * 2.5 + 9.)) - .5;
        vec3 q = m * b.x + w * 2.2 + vec3(0., 0., tb * .04);
        // soft bright and dark blotches of many sizes, a soft network with wide blurred lanes, fine wispy fibres
        float blot = ofbm(q * 1.3 + vec3(0., tb * .03, 0.));
        float lanes = smoothstep(0., .55, cellLanes(q * 1.7, tb * .25));
        float fib = wisp(q * 3.4 + w * 5. + vec3(tb * .06, 0., 0.));
        float act = smoothstep(.6, .78, ofbm(m * 1.3 + 20. + vec3(0., tb * .01, 0.))) * e.x;
        float v = .56 + (blot - .5) * .95 + (lanes - .6) * .25 + (fib - .5) * .4 * b.w + act * (.3 + .5 * fib);
        // small bright points among the fibres
        v += smoothstep(.8, .97, noise(q * 6. + 3.)) * .3 * fib;
        // thin dark filaments lying across the disk
        float fl = abs(ofbm(m * 2.2 + 40.) - .5);
        v -= smoothstep(.025, 0., fl) * smoothstep(.45, .65, ofbm(m * 1.6 + 60.)) * .35 * e.w;
        // flares: two bright ribbons flash up within half a second and fade over a few
        for (int k = 0; k < 3; k++) {
          float fk = float(k), P = (13. + 9. * h33(vec3(fk, 4., 2.)).x) / max(e.y, .05), at = time + P * h33(vec3(fk, 1., 8.)).y;
          float age = mod(at, P), turn = floor(at / P);
          if (e.y <= 0. || age > 7.) continue;
          vec3 V = normalize(h33(vec3(turn, fk, 6.)) - .5), dv = m - V;
          if (dot(dv, dv) > .04) continue;
          vec3 t1 = normalize(cross(V, vec3(.3, 1., .2))), t2 = cross(V, t1);
          float a1 = dot(dv, t1), a2 = dot(dv, t2), g = smoothstep(0., .4, age) * exp(-max(age - .4, 0.) / 1.8), rb = (abs(a2) - .016) / .006;
          v += g * (exp(-rb * rb) * exp(-a1 * a1 / .0025) + exp(-(a1 * a1 + a2 * a2) / .0012) * .6) * (1.4 + fib);
        }
        // a little darker toward the edge, then a thin brighter rim
        v = v * (1. - e.z * (1. - mu) * (1. - mu)) + .12 * smoothstep(.2, 0., mu);
        col = sunRamp(v) * (1. + .5 * blaze);
      }
      float o = max(r - 1., 0.), ang = atan(p.y, p.x);
      // spicules: a fringe of tiny spikes along the edge, always moving
      float hair = pow(noise(vec2(ang * 90., o * 25. - tb * .8)), 4.) * exp(-o / .008) * x.z;
      // the dark red glow round it
      float halo = (exp(-o / .03) * .5 + exp(-o / .1) * .5) * (.6 + .5 * noise(vec2(ang * 5., tb * .05))) * x.w;
      // prominences: arches or hedges of glowing gas standing on the edge, some rising and flying off before they fade
      float prom = 0.;
      for (int k = 0; k < 4; k++) {
        float fk = float(k), P = 24. + 14. * h33(vec3(fk, 7., 3.)).x, at = time + P * h33(vec3(fk, 2., 5.)).y;
        float age = mod(at, P), turn = floor(at / P); vec3 h = h33(vec3(turn, fk, 11.));
        float da = mod(ang - h.x * 6.28318 + 3.14159, 6.28318) - 3.14159, W = .04 + .05 * h.y;
        if (abs(da) > W * 1.6) continue;
        float rise = step(.6, fract(h.z * 13.7)) * max(age - P * .55, 0.);
        float Hp = max(x.y, .001) * (.6 + .8 * h.z) * (1. + min(rise * .25, 1.5)), fade = smoothstep(0., 3., age) * smoothstep(P, P - 4., age);
        float u = da / W;
        float arch = Hp * sqrt(max(1. - u * u, 0.)), th = .01 + .3 * Hp, dy = (o - arch) / th;
        float wl = noise(vec2(u * 5., o * 30. - time * .2)) * .6 + noise(vec2(u * 14., o * 80. + 7.)) * .4;
        float loop = exp(-dy * dy) * smoothstep(1.15, .7, abs(u)) * smoothstep(-.01, .01, o) * (.2 + 1.2 * wl * wl);
        float n1 = noise(vec2(da * 70., o * 12. - time * .15)) * .6 + noise(vec2(da * 200., o * 30.)) * .4;
        float hedge = smoothstep(Hp, Hp * .2, o) * exp(-u * u * 1.5) * (.15 + n1 * n1 * 1.4);
        prom += (h.y > .5 ? loop : hedge) * fade * x.x;
      }
      vec3 around = (sunRamp(.45) * hair * 1.2 + vec3(.65, .12, 0.) * halo * 1.2 + sunRamp(.35 + .45 * (1. - exp(-prom * 1.2))) * (1. - exp(-prom * 1.5))) * (1. - body);
      return vec4(col * body + around, body);
    }`,
    },
    legendary: {
        reach: 1.32,
        light: 'blackHole(p, c, b, e, blaze)',
        code: `
    // ----- Legendary: a black hole with its disk of hot gas -----
    // Light is followed step by step as the hole bends it (the hole's size is 1); where it crosses the disk it picks up the disk's light,
    // where it falls in it is black, and where it gets away it shows the sky it then points at.
    // b: view tilt over the disk (degrees), spin speed, Doppler, roll (degrees). e: disk inner edge, outer edge (hole sizes), gas grain, bent sky brightness.
    // the gas lies in thin streaks along its orbits, slowly winding into a trailing spiral (as in NASA's 2019 black hole simulation)
    float streaks(float a, float lr) {
      a += 1.2 * lr;
      return noise(vec3(cos(a) * 1.3, sin(a) * 1.3, lr * 9.)) * .45 + noise(vec3(cos(a) * 3., sin(a) * 3., lr * 26. + 5.)) * .3
        + noise(vec3(cos(a) * 7., sin(a) * 7., lr * 70. + 9.)) * .25;
    }
    vec4 disk(vec3 x, float rr, vec3 way, vec3 c, vec4 b, vec4 e, float blaze) {
      float rin = e.x, rout = e.y, phi = atan(x.z, x.x), lr = log(rr);
      // the inside goes round fastest (Kepler); two layers take turns so the gas never winds up into lines
      const float P = 16.;
      float t1 = mod(time, P), t2 = mod(time + P * .5, P), w1 = 1. - abs(t1 / P * 2. - 1.);
      float spin = b.y * 2.2 * pow(rr / rin, -1.5);
      float grain = mix(1., .15 + 1.7 * mix(streaks(phi + spin * t2 + 2., lr + .37), streaks(phi + spin * t1, lr), w1), e.z);
      float dens = smoothstep(rin * .85, rin * 1.15, rr) * (1. - smoothstep(rout * .5, rout, rr));
      // a thin disk's heat: hottest just outside its inner edge, cooling outward (Shakura and Sunyaev)
      float T = 1.8 * pow(rin / rr, .75) * pow(max(1. - sqrt(rin * .85 / rr), 0.), .25);
      // the side coming toward the eye is brighter and bluer, the side going away dimmer and redder; deep in, the hole reddens it too
      float vo = sqrt(.5 / rr); vec3 tang = normalize(vec3(-x.z, 0., x.x));
      float shift = mix(1., sqrt(1. - vo * vo) / (1. - vo * dot(tang, -way)) * sqrt(max(1. - 1. / rr, 0.)), b.z);
      float Ts = T * shift;
      vec3 tint = blackbody(6500. * Ts) * mix(vec3(1.), c / max(max(c.r, c.g), max(c.b, .01)), .35);
      float a = clamp(dens * grain * 1.4, 0., 1.);
      return vec4(tint * pow(Ts, 4.) * 1.6 * dens * grain * (1. + .6 * blaze), a);
    }
    vec4 blackHole(vec2 p, vec3 c, vec4 b, vec4 e, float blaze) {
      const float EXT = 1.3, D = 40.;
      float pr = length(p);
      if (pr > EXT) return vec4(0.);
      float rl = radians(b.w); p = mat2(cos(rl), sin(rl), -sin(rl), cos(rl)) * p;
      vec2 q = p * e.y;
      float th = radians(b.x);
      vec3 pos = vec3(0., sin(th), cos(th)) * D, up = vec3(0., cos(th), -sin(th));
      vec3 v = normalize(vec3(q.x, 0., 0.) + up * q.y - pos);
      vec3 hh = cross(pos, v); float h2 = dot(hh, hh);
      vec3 col = vec3(0.); float alpha = 0., gone = 1., inner = 0.;
      for (int k = 0; k < 150; k++) {
        float r = length(pos), dt = clamp(.07 * r, .015, 2.);
        v += -1.5 * h2 * pos / pow(r, 5.) * dt;
        vec3 np = pos + v * dt;
        if (pos.y * np.y < 0.) {
          vec3 hit = mix(pos, np, pos.y / (pos.y - np.y)); float rr = length(hit.xz);
          inner = max(inner, smoothstep(e.x * 1.15, e.x * .85, rr));
          if (rr > e.x * .85 && rr < e.y) { vec4 g = disk(hit, rr, normalize(v), c, b, e, blaze); col += (1. - alpha) * g.rgb; alpha += (1. - alpha) * g.a; }
        }
        pos = np;
        float nr = length(pos);
        if (nr < 1.) break;
        if (nr > D * 1.05 && dot(pos, v) > 0.) { gone = 0.; break; }
        if (alpha > .985) { gone = 0.; break; }
      }
      // Round the hole is the same sky as behind the other containers, not bent (owner 2026-12-21: a wide bent sky, then stars falling in,
      // then the bent nebulae showing red inside the ring, none of them wanted). Light that falls in is black, and so is light that passed
      // through the empty gap inside the disk's inner edge: inside the ring there is only black.
      return vec4(col, alpha + (1. - alpha) * max(gone, inner));
    }`,
    },
};
// light: its light and how much it hides at p, its middle at 0 and its edge at 1. code: what light needs
const planetFragment = (code: string, light: string): string => `
    varying vec3 vp;
    ${NOISE}
    ${PLANET_PARTS}
    ${code}
    void main() {
      vec3 ray = normalize(vp - eye), c = fire;
      vec2 to = spot.xz - eye.xz; float off = length(to); vec2 way = to / max(off, .01); float go = dot(ray.xz, way); if (go < .05) discard;
      float t = (off + ${BEHIND.toFixed(1)}) / go, lit = state.x, blaze = state.y, sf = 0.;
      vec4 a = tune[0], b = tune[1], e = tune[2], x = tune[3];
      vec2 p = (vec2(dot(ray.xz, vec2(-way.y, way.x)) * t, eye.y + ray.y * t) - vec2(a.z, a.y)) / max(a.x, .01);
      vec4 o = ${light};
      // from straight above there is none
      float there = smoothstep(1.2, 2.6, off);
      gl_FragColor = vec4(o.rgb * a.w * lit * lit * there + (n2(gl_FragCoord.xy) - .5) / 255., o.a * smoothstep(0., .4, lit) * there);
    }`;

// the planet's ready picture in its place: a short program, built in a moment
const stillFragment = (): string => {
    const reach = PLANETS[OPENS_ON].reach.toFixed(2);
    return planetFragment('uniform sampler2D still;', `max(abs(p.x), abs(p.y)) > ${reach} ? vec4(0.) : texture2D(still, p / (2. * ${reach}) + .5)`);
};

// how the stage tells the universe what one container is doing
export interface Sun {
    readonly fire: Vector3;
    // the point of the container the camera looks at
    readonly at: Vector3;
    up: number; // 1: its eclipse is fully lit
    blaze: number;
}

export interface Space {
    // behind the containers
    readonly back: Scene;
    // what the eclipses need, for the floor
    readonly eclipses: Readonly<Record<string, IUniform>>;
    // the space look's planets, for the stage to draw over its floor; none in the eclipse look
    readonly planets: readonly Mesh[];
    // the ready picture of the first planet (OPENS_ON), in its place until the planets are built; none when the screen opens on another
    // container, whose planet comes once it is built
    readonly still: Mesh | null;
    // the planets are built: the real one takes over from its picture, in the same moment of its turning
    readonly built: () => void;
    // its programs, built beside the page's work, and its ready pictures; the planets' programs are the stage's to build
    readonly ready: Promise<unknown>;
    readonly move: (dt: number) => void;
    readonly free: () => void;
}

function starField(): BufferGeometry {
    const places: number[] = [];
    const looks: number[] = [];
    const at = new Vector3();
    for (let i = 0, tried = 0; i < STARS; tried++) {
        at.set(noise(tried, 1) * 2 - 1, noise(tried, 2) * 2 - 1, noise(tried, 3) * 2 - 1);
        const long = at.length();
        if (long > 1 || long < 0.05) continue;
        at.divideScalar(long);
        // half of them only where the milky way is
        if (i % 2 === 0 && noise(tried, 4) > Math.exp(-(at.dot(POLE) ** 2) / 0.05)) continue;
        places.push(...at);
        looks.push(noise(tried, 5) ** 5, noise(tried, 6), noise(tried, 7), noise(tried, 8));
        i++;
    }
    return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(places), 3)).setAttribute('star', new BufferAttribute(new Float32Array(looks), 4));
}

// base: the address of the extension's containers/ folder. suns: what each container's eclipse or planet does now; this file only reads it.
// look: which of the two looks. first: the kind the screen opens on.
export function buildSpace(renderer: WebGLRenderer, base: string, camera: PerspectiveCamera, tone: Color, res: Vector2, suns: readonly Sun[], look: ContainersLook, first: ContainerKind): Space {
    const space = look === 'space';
    const time = { value: 0 };
    const eye = { value: camera.position };
    const states = suns.map(() => new Vector4());
    const fire = { value: new Vector3() };
    const blaze = { value: 0 };
    const shared = { time, eye, res: { value: res }, tone: { value: tone }, fire, blaze };
    const eclipsing = { time, spot: { value: suns.map((one) => new Vector4(...one.at, 0)) }, state: { value: states }, fires: { value: suns.map((one) => one.fire) } };
    const none = { depthTest: false, depthWrite: false, toneMapped: false } as const;

    const round = new BoxGeometry(SKY, SKY, SKY);
    // laid over what is behind it by its own light and how much it hides
    const over = (uniforms: Record<string, IUniform>, fragmentShader: string): Mesh => {
        const mesh = new Mesh(
            round,
            new ShaderMaterial({ ...none, side: BackSide, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms, vertexShader: ROUND_VERTEX, fragmentShader }),
        );
        mesh.frustumCulled = false;
        return mesh;
    };
    // the planets' own time: it stands still until they are built, so the real one goes on where its picture stands
    const turning = { value: 0 };
    let built = false;
    const planet = (kind: ContainerKind, i: number, more: Record<string, IUniform>, fragment: string): Mesh => {
        const [spot, state, sun, tune] = [eclipsing.spot.value[i], states[i], suns[i], SPACE_TUNE[i]];
        if (spot === undefined || state === undefined || sun === undefined || tune === undefined) throw new Error(`no planet for ${kind}`);
        const four = [0, 4, 8, 12].map((at) => new Vector4().fromArray(tune, at));
        return over({ eye, time: turning, spot: { value: spot }, state: { value: state }, fire: { value: sun.fire }, tune: { value: four }, ...more }, fragment);
    };
    const planets = !space ? [] : CONTAINER_KINDS.map((kind, i) => planet(kind, i, {}, planetFragment(PLANETS[kind].code, PLANETS[kind].light)));
    const picture = space && first === OPENS_ON ? planetPicture(renderer, base) : null;
    const firstAt = CONTAINER_KINDS.indexOf(OPENS_ON);
    const still = picture === null ? null : planet(OPENS_ON, firstAt, { still: { value: picture.texture } }, stillFragment());
    const back = new Scene();
    // the space look's deep sky, or the eclipse look's sky, its clouds a ready picture of the whole sky
    const deep = space ? buildDeepSky(renderer, base, eye, res, { value: DEEP.look }, { value: DEEP.starPower }, { value: DEEP.life }) : null;
    const clouds = space ? null : skyPicture(renderer, base, 'clouds');
    const parts: (Mesh | Points)[] = [];
    if (deep !== null) parts.push(deep.sky, deep.stars, deep.near);
    if (clouds !== null) {
        parts.push(new Mesh(round, new ShaderMaterial({ ...none, side: BackSide, uniforms: { ...shared, clouds: { value: clouds.texture } }, vertexShader: ROUND_VERTEX, fragmentShader: SKY_FRAGMENT })));
        parts.push(new Points(starField(), new ShaderMaterial({ ...none, blending: AdditiveBlending, transparent: true, uniforms: shared, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT })));
        // the eclipses last, over the stars
        parts.push(over({ ...shared, ...eclipsing }, SUN_FRAGMENT));
    }
    parts.forEach((part, i) => {
        part.renderOrder = i;
        part.frustumCulled = false;
        back.add(part);
    });
    deep?.move(DEEP.stars, 0, camera, DEEP.events);
    return {
        back,
        eclipses: eclipsing,
        planets,
        still,
        built() {
            built = true;
            picture?.free();
        },
        ready: Promise.all([deep?.ready, clouds?.ready, picture?.ready, renderer.compileAsync(back, camera)]),
        move(dt) {
            time.value += dt;
            if (built) turning.value += dt;
            if (still !== null) still.visible = !built && (suns[firstAt]?.up ?? 0) >= 0.004;
            deep?.move(DEEP.stars, dt, camera, DEEP.events);
            const total = suns.reduce((sum, one) => sum + one.up, 0);
            fire.value.set(0, 0, 0);
            blaze.value = 0;
            let most = 0.01;
            suns.forEach((one, i) => {
                states[i]?.set(one.up, one.blaze, 0, 0);
                const its = planets[i];
                if (its !== undefined) its.visible = built && one.up >= 0.004;
                // never brighter than one of them, while one takes over from another
                fire.value.addScaledVector(one.fire, one.up / Math.max(1, total));
                if (one.up <= most) return;
                most = one.up;
                blaze.value = one.blaze;
            });
        },
        free() {
            clouds?.free();
            picture?.free();
            deep?.free();
        },
    };
}
