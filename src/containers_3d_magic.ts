// The entrance of a container's key (build-plan 47c, owner 2026-12-20), part of js/containers_3d.js: the container's keyhole lights up, a
// stream of sparks comes out of it and flies over to the key's place, and the key is made out of them from its tip to its head: its
// edge white hot, the part behind it cooling down to its own metal. When it is whole it flashes once, throws its last sparks off and
// turns slower and slower into its floating; its light falls on the container. It plays on every visit,
// once for each key. No drawn rings, stars or halos: the owner finds them made by an AI. Every
// number here is mine, not yet the owner's.
import { BackSide, CanvasTexture, Color, DoubleSide, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { Object3D, Quaternion } from 'three';
import { KEY_MAGIC_S } from './container_kinds';
import { buildQuads, noise } from './containers_3d_quads';

const MAKE_S = 0.6; // the first sparks arrive and the key begins
const WHOLE_S = 1.45; // the key is whole: the flash
const STANDS_S = 1.65; // it can be taken from here on
const SPIN_S = 1.9; // its extra turns slow down, from MAKE_S on
const TURNS = 2;
const EDGE = 0.1; // the front starts under the tip and ends over the head by this much of the key's height (its edge is uneven)

const part = (time: number, from: number, to: number): number => MathUtils.clamp((time - from) / (to - from), 0, 1);

// The entrance at this time (s). front: how much of the key is made (a share of its height; goes on rising when it is whole, so it cools
// down). flash: the whole key's own light. turn: its extra turn (radians). hole: the keyhole's light. light: what falls on the container.
export function magicAt(time: number): {
    readonly front: number;
    readonly flash: number;
    readonly turn: number;
    readonly hole: number;
    readonly light: number;
    readonly begun: boolean;
    readonly whole: boolean;
    readonly stands: boolean;
    readonly over: boolean;
} {
    const making = part(time, MAKE_S, WHOLE_S);
    const flash = time < WHOLE_S ? 0 : Math.exp(-(time - WHOLE_S) * 5.5);
    const flicker = 1 + 0.12 * Math.sin(time * 37) + 0.08 * Math.sin(time * 61 + 1);
    return {
        front: -EDGE + making * (1 + 2 * EDGE) + Math.max(0, time - WHOLE_S) * 2,
        flash,
        turn: -TURNS * Math.PI * 2 * (1 - part(time, MAKE_S, MAKE_S + SPIN_S)) ** 3,
        hole: 0.75 * part(time, 0, 0.25) * (1 - part(time, WHOLE_S - 0.5, WHOLE_S)),
        light: (time < WHOLE_S ? 0.55 * making * flicker : 0) + 1.5 * flash,
        begun: time >= MAKE_S,
        whole: time >= WHOLE_S,
        stands: time >= STANDS_S,
        over: time >= KEY_MAGIC_S,
    };
}

// The key's own material with the front in it: what is over the front is not drawn, what is just behind it glows. Each text takes the
// place of one of three.js's own lines; a test checks that the lines are there.
export const FORGE_VERTEX = [
    ['#include <common>', '#include <common>\nuniform mat4 forgeInto;\nvarying vec3 vForge;'],
    ['#include <project_vertex>', '#include <project_vertex>\nvForge = ( forgeInto * modelMatrix * vec4( transformed, 1.0 ) ).xyz;'],
] as const;
export const FORGE_FRAGMENT = [
    [
        '#include <common>',
        `#include <common>
uniform float forgeFront;
uniform float forgeFlash;
uniform float forgeStop;
uniform float forgeTall;
uniform vec3 forgeTint;
varying vec3 vForge;
float forgeHash( vec3 p ) {
	p = fract( p * 0.3183099 + 0.1 );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float forgeNoise( vec3 x ) {
	vec3 i = floor( x );
	vec3 f = fract( x );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix(
		mix( mix( forgeHash( i ), forgeHash( i + vec3( 1.0, 0.0, 0.0 ) ), f.x ), mix( forgeHash( i + vec3( 0.0, 1.0, 0.0 ) ), forgeHash( i + vec3( 1.0, 1.0, 0.0 ) ), f.x ), f.y ),
		mix( mix( forgeHash( i + vec3( 0.0, 0.0, 1.0 ) ), forgeHash( i + vec3( 1.0, 0.0, 1.0 ) ), f.x ), mix( forgeHash( i + vec3( 0.0, 1.0, 1.0 ) ), forgeHash( i + vec3( 1.0, 1.0, 1.0 ) ), f.x ), f.y ),
		f.z );
}`,
    ],
    [
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
	vec3 forgeAt = vForge / forgeTall;
	float forgeRough = 0.65 * forgeNoise( forgeAt * 15.0 ) + 0.35 * forgeNoise( forgeAt * 41.0 );
	float forgeBehind = forgeFront + ( forgeRough - 0.5 ) * 0.16 - forgeAt.y - forgeStop / forgeTall;
	if ( forgeBehind < 0.0 ) discard;`,
    ],
    [
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
	float forgeRim = 1.0 - abs( dot( normalize( vViewPosition ), normal ) );
	totalEmissiveRadiance += forgeTint * 1.5 * exp( - forgeBehind * 6.0 );
	totalEmissiveRadiance += mix( forgeTint, vec3( 1.0 ), 0.6 ) * 5.0 * exp( - forgeBehind * 42.0 );
	totalEmissiveRadiance += forgeTint * forgeFlash * ( 0.5 + 2.2 * forgeRim * forgeRim );
	if ( ! gl_FrontFacing ) totalEmissiveRadiance += forgeTint * 2.5 * exp( - forgeBehind * 4.0 );`,
    ],
] as const;

export function swapLines(shader: string, swaps: readonly (readonly [string, string])[]): string {
    return swaps.reduce((text, [line, own]) => {
        if (!text.includes(line)) throw new Error(`three.js has no line ${line}`);
        return text.replace(line, () => own);
    }, shader);
}

// A soft round spot of light; stretched along its way it is a spark.
function spot(): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d');
    if (g !== null) {
        const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        light.addColorStop(0, '#ffffffff');
        light.addColorStop(0.2, '#ffffffcc');
        light.addColorStop(0.5, '#ffffff33');
        light.addColorStop(1, '#ffffff00');
        g.fillStyle = light;
        g.fillRect(0, 0, 64, 64);
    }
    return new CanvasTexture(canvas);
}

const STREAM = 150; // the sparks from the keyhole
const SHED = 46; // thrown off while the key is made
const BURST = 54; // thrown off at the flash
const TRAIL_S = 0.03; // a spark is as long as its way in this time

export interface KeyMagic {
    readonly group: Group;
    // holder: the key in its place, its middle line its own y axis
    readonly set: (time: number, holder: Object3D, face: Quaternion) => void;
    // the key as it always is
    readonly done: () => void;
}

// model: the key in its holder. stop: the holder's height on the key, tall: the key's height (both in the key's file). hole and out: the
// keyhole and the way out of it, in the container's place, where the group belongs.
export function buildMagic(model: Object3D, colour: string, stop: number, tall: number, hole: Vector3, out: Vector3): KeyMagic {
    const tint = new Color(colour);
    const white = new Color('#ffffff');
    const front = { value: -EDGE };
    const flash = { value: 0 };
    const into = { value: new Matrix4() };
    const metals: Mesh[] = [];
    model.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const material: unknown = o.material;
        if (!(material instanceof MeshStandardMaterial)) return;
        metals.push(o);
        o.castShadow = false; // its shadow would be whole before it is
        material.side = DoubleSide; // the glow inside the half-made key
        material.shadowSide = BackSide;
        material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, { forgeFront: front, forgeFlash: flash, forgeInto: into, forgeStop: { value: stop }, forgeTall: { value: tall }, forgeTint: { value: tint } });
            shader.vertexShader = swapLines(shader.vertexShader, FORGE_VERTEX);
            shader.fragmentShader = swapLines(shader.fragmentShader, FORGE_FRAGMENT);
        };
    });

    const group = new Group();
    const map = spot();
    const GLOW = STREAM + SHED + BURST; // the last one: the light round the hot edge
    const quads = buildQuads(GLOW + 1, map, true);
    quads.mesh.renderOrder = 5;
    group.add(quads.mesh);

    // few large sparks, many small ones; the larger the hotter
    const seeds = Array.from({ length: GLOW }, (_, i) => {
        const big = noise(i, 1) ** 4;
        return {
            wide: 0.0016 + 0.0042 * big,
            tone: tint.clone().lerp(white, 0.15 + 0.65 * noise(i, 2) * (0.4 + 0.6 * big)),
            way: new Vector3(noise(i, 3) - 0.5, noise(i, 4) - 0.5, noise(i, 5) - 0.5).multiplyScalar(2),
            side: new Vector3(noise(i, 6) - 0.5, noise(i, 7) - 0.5, noise(i, 8) - 0.5).multiplyScalar(2),
            late: noise(i, 9),
            long: noise(i, 10),
            quick: noise(i, 11),
        };
    });

    const foot = new Vector3();
    const axis = new Vector3(); // from its tip to its head
    const toCamera = new Vector3();
    const [head, tail, along, across] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const onKey = (share: number, to: Vector3): Vector3 => to.copy(axis).multiplyScalar(MathUtils.clamp(share, 0, 1)).add(foot);

    // a spark from tail to head, at least as long as it is wide
    function spark(i: number, wide: number, tone: Color, light: number): void {
        along.copy(head).sub(tail);
        across.crossVectors(toCamera, along);
        if (across.lengthSq() < 1e-14) {
            quads.hide(i);
            return;
        }
        across.setLength(wide);
        along.setLength(along.length() / 2 + wide);
        quads.set(i, head.clone().add(tail).multiplyScalar(0.5), along, across, tone, light);
    }

    // out of the keyhole in a bow, over to the place of the key that is being made as it arrives
    const target = new Vector3();
    const [bowA, bowB] = [new Vector3(), new Vector3()];
    function onStream(k: number, to: Vector3): void {
        const e = k * (0.45 + 0.55 * k); // slow out of the hole, faster and faster
        const u = 1 - e;
        to.copy(hole)
            .multiplyScalar(u * u * u)
            .addScaledVector(bowA, 3 * u * u * e)
            .addScaledVector(bowB, 3 * u * e * e)
            .addScaledVector(target, e * e * e);
    }

    function stream(time: number): void {
        seeds.slice(0, STREAM).forEach((seed, i) => {
            const share = (i + seed.late) / STREAM;
            const arrives = MathUtils.lerp(MAKE_S - 0.08, WHOLE_S - 0.06, share);
            const travel = 0.48 + 0.2 * seed.long;
            const k = (time - (arrives - travel)) / travel;
            if (k <= 0 || k >= 1) {
                quads.hide(i);
                return;
            }
            onKey(share, target).addScaledVector(seed.way, 0.012);
            bowA.copy(hole).addScaledVector(out, 0.24).addScaledVector(seed.side, 0.07);
            bowA.y += 0.06;
            bowB.copy(target).lerp(hole, 0.22).addScaledVector(seed.side, 0.09);
            bowB.y += 0.2;
            onStream(k, head);
            onStream(Math.max(0, k - TRAIL_S / travel), tail);
            spark(i, seed.wide, seed.tone, Math.min(1, k * 7) * Math.min(1, (1 - k) * 9) * 0.9);
        });
    }

    // thrown off the key: fast, held back by the air, then falling, flickering out
    const start = new Vector3();
    function thrown(way: Vector3, speed: number, since: number, to: Vector3): void {
        const far = (speed * (1 - Math.exp(-3.2 * since))) / 3.2;
        to.copy(way).setLength(far).add(start);
        to.y += 0.1 * far - 0.75 * since * since;
    }
    function shed(time: number): void {
        seeds.slice(STREAM).forEach((seed, n) => {
            const i = STREAM + n;
            const early = n < SHED;
            const born = early ? MathUtils.lerp(MAKE_S, WHOLE_S, seed.late) : WHOLE_S + 0.03 * seed.late;
            const life = (early ? 0.35 : 0.5) + 0.65 * seed.long * seed.long;
            const since = time - born;
            if (since <= 0 || since >= life) {
                quads.hide(i);
                return;
            }
            onKey(early ? seed.late : seed.side.x * 0.5 + 0.5, start);
            const speed = (early ? 0.35 : 0.8) * (0.4 + seed.quick);
            thrown(seed.way, speed, since, head);
            thrown(seed.way, speed, Math.max(0, since - TRAIL_S), tail);
            const beat = 0.7 + 0.3 * Math.sin(time * 50 + i * 2.4);
            spark(i, seed.wide * 0.8, seed.tone, (1 - since / life) * beat);
        });
    }

    return {
        group,
        set(time, holder, face) {
            const now = magicAt(time);
            holder.updateWorldMatrix(true, false);
            into.value.copy(holder.matrixWorld).invert();
            front.value = now.front;
            flash.value = now.flash;
            toCamera.set(0, 0, 1).applyQuaternion(face);
            axis.set(0, tall * holder.scale.y, 0).applyQuaternion(holder.quaternion);
            foot.copy(axis).multiplyScalar(-stop / tall).add(holder.position);
            for (const metal of metals) metal.castShadow = now.whole;

            stream(time);
            shed(time);
            const making = Math.sin(Math.PI * part(time, MAKE_S - 0.05, WHOLE_S + 0.15));
            const size = 0.075 + 0.07 * now.flash;
            onKey(now.whole ? 0.6 : now.front, start);
            along.set(size, 0, 0).applyQuaternion(face);
            across.set(0, size, 0).applyQuaternion(face);
            quads.set(GLOW, start, along, across, tint, Math.min(0.5, 0.32 * making + 0.35 * now.flash));
            quads.done();
        },
        done() {
            front.value = 1000;
            flash.value = 0;
            for (const metal of metals) metal.castShadow = true;
            group.removeFromParent();
            quads.free();
            map.dispose();
        },
    };
}
