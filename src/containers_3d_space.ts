// The universe the room's containers stand in (build-plan 47e, the owner's idea 2026-12-20), part of js/containers_3d.js: the sky all round
// with its nebula, its milky way, its stars and three far galaxies, and an eclipse behind the container in front, its fire in that container's
// own colour. The eclipse is a whole black circle at all times (the owner: never a crescent, 2026-12-20): it lights up as the camera comes to
// its container, stays behind it as the camera leaves, and goes dark. The sky is nearly black, its clouds only a breath of colour (the owner,
// the same day: the first one was too blue).
// While the lid is open the eclipse blazes. Half of the eclipse stands over the floor and its mirror makes it whole; the floor (containers_3d_room.ts) draws it with ECLIPSES too. No dust (owner, 2026-12-20).
// What it costs: the clouds are painted once into a picture of the whole sky; each frame only looks that up, and adds the eclipse and stars.
import {
    AdditiveBlending,
    BackSide,
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    Color,
    CubeCamera,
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
    WebGLCubeRenderTarget,
} from 'three';
import type { IUniform, PerspectiveCamera, WebGLRenderer } from 'three';
import { noise } from './containers_3d_quads';

const SKY = 60; // m: the box the sky is painted on, all round the camera
const SKY_DETAIL = 1024; // px: one side of the sky's picture
const STARS = 9000;

// the milky way lies across this pole
const POLE = new Vector3(0.42, 0.78, -0.46).normalize();
const pole = `vec3(${POLE.toArray().map((x) => x.toFixed(4)).join(', ')})`;

export const NOISE = `
    float n2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(n2(i), n2(i + vec2(1., 0.)), f.x), mix(n2(i + vec2(0., 1.)), n2(i + vec2(1., 1.)), f.x), f.y); }
    float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
      return mix(mix(mix(n3(i), n3(i + e.yxx), f.x), mix(n3(i + e.xyx), n3(i + e.yyx), f.x), f.y), mix(mix(n3(i + e.xxy), n3(i + e.yxy), f.x), mix(n3(i + e.xyy), n3(i + e.yyy), f.x), f.y), f.z); }`;
const ROUND_VERTEX = 'varying vec3 vp; void main() { vp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';

// ---------- the sky's clouds, painted once: the room's colour's, the container's colour's, the milky way's light, and how thick its dark dust is ----------
const CLOUDS_FRAGMENT = `
    varying vec3 vp;
    ${NOISE}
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

// ---------- the eclipses, laid over the stars and over the floor ----------
// spot: the point of each container the camera looks at. state: how far its eclipse is lit, how much it blazes. An eclipse always faces the
// eye, BEHIND its container as that eye sees it, its middle at the height of the floor. What is lower is the floor's mirror of the upper half,
// the deeper the fainter and the softer (the owner's pick, 2026-12-20; a second ring in the floor was not). eclipses() gives its light along a
// ray, and in alpha how much it hides there. The sky and the floor use the same one, so nothing shows where the floor ends.
export const ECLIPSES = `
    uniform vec4 spot[4]; uniform vec4 state[4]; uniform vec3 fires[4]; uniform float time;
    const float BEHIND = 2.5, SUN = 1.12;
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
        float t = (off + BEHIND) / go, y = eye.y + ray.y * t, below = max(-y, 0.), hides;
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
    // its programs, built beside the page's work, and then the sky's picture
    readonly ready: Promise<void>;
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

// suns: what each container's eclipse does now; this file only reads it.
export function buildSpace(renderer: WebGLRenderer, camera: PerspectiveCamera, tone: Color, res: Vector2, suns: readonly Sun[]): Space {
    const time = { value: 0 };
    const eye = { value: camera.position };
    const states = suns.map(() => new Vector4());
    const fire = { value: new Vector3() };
    const blaze = { value: 0 };
    const painted = new WebGLCubeRenderTarget(SKY_DETAIL, { generateMipmaps: false });
    const shared = { time, eye, res: { value: res }, tone: { value: tone }, fire, blaze };
    const eclipsing = { time, spot: { value: suns.map((one) => new Vector4(...one.at, 0)) }, state: { value: states }, fires: { value: suns.map((one) => one.fire) } };
    const none = { depthTest: false, depthWrite: false, toneMapped: false } as const;

    const round = new BoxGeometry(SKY, SKY, SKY);
    const sky = new Mesh(round, new ShaderMaterial({ ...none, side: BackSide, uniforms: { ...shared, clouds: { value: painted.texture } }, vertexShader: ROUND_VERTEX, fragmentShader: SKY_FRAGMENT }));
    const stars = new Points(starField(), new ShaderMaterial({ ...none, blending: AdditiveBlending, transparent: true, uniforms: shared, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT }));
    const eclipses = new Mesh(
        round,
        new ShaderMaterial({
            ...none,
            side: BackSide,
            transparent: true,
            blending: CustomBlending,
            blendSrc: OneFactor,
            blendDst: OneMinusSrcAlphaFactor,
            uniforms: { ...shared, ...eclipsing },
            vertexShader: ROUND_VERTEX,
            fragmentShader: SUN_FRAGMENT,
        }),
    );
    const back = new Scene();
    [sky, stars, eclipses].forEach((part, i) => {
        part.renderOrder = i;
        part.frustumCulled = false;
        back.add(part);
    });
    // the whole sky's clouds, once
    const maker = new Scene();
    maker.add(new Mesh(round, new ShaderMaterial({ ...none, side: BackSide, vertexShader: ROUND_VERTEX, fragmentShader: CLOUDS_FRAGMENT })));
    const all = new CubeCamera(0.1, 2 * SKY, painted);
    let freed = false;
    async function make(): Promise<void> {
        // for the picture it is drawn into, or it would be built again for that
        renderer.setRenderTarget(painted);
        const clouds = renderer.compileAsync(maker, camera);
        renderer.setRenderTarget(null);
        await Promise.all([clouds, renderer.compileAsync(back, camera)]);
        if (!freed) all.update(renderer, maker);
    }

    return {
        back,
        eclipses: eclipsing,
        ready: make(),
        move(dt) {
            time.value += dt;
            const total = suns.reduce((sum, one) => sum + one.up, 0);
            fire.value.set(0, 0, 0);
            blaze.value = 0;
            let most = 0.01;
            suns.forEach((one, i) => {
                states[i]?.set(one.up, one.blaze, 0, 0);
                // never brighter than one of them, while one takes over from another
                fire.value.addScaledVector(one.fire, one.up / Math.max(1, total));
                if (one.up <= most) return;
                most = one.up;
                blaze.value = one.blaze;
            });
        },
        free() {
            freed = true;
            painted.dispose();
            maker.traverse((o) => {
                if (o instanceof Mesh) (o.material as ShaderMaterial).dispose();
            });
        },
    };
}
