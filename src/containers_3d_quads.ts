// Many small flat pictures drawn as one part of the 3D containers' scene (part of js/containers_3d.js): the sparks of the key's entrance
// and the dust of a landing. Each one is set every frame by its middle and its two half sides, so it can be stretched along its way.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, NormalBlending, Sphere, Vector3 } from 'three';
import type { Color, Texture } from 'three';

const CORNERS = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
] as const;

export interface Quads {
    readonly mesh: Mesh;
    // along, across: from its middle to the middle of its right and its top side (m). light: 0 unseen to 1
    readonly set: (index: number, middle: Vector3, along: Vector3, across: Vector3, colour: Color, light: number) => void;
    readonly hide: (index: number) => void;
    // after the sets of one frame
    readonly done: () => void;
    readonly free: () => void;
}

// glowing: it adds its light to what is behind it; otherwise it covers it, as dust does
export function buildQuads(count: number, map: Texture, glowing: boolean): Quads {
    const at = new BufferAttribute(new Float32Array(count * 12), 3);
    // four numbers a corner: a picture fades by its last one, as a dark one would darken the see-through canvas
    const light = new BufferAttribute(new Float32Array(count * 16), 4);
    const each = Array.from({ length: count }, (_, i) => i);
    const shape = new BufferGeometry();
    shape.setAttribute('position', at);
    shape.setAttribute('color', light);
    shape.setAttribute('uv', new BufferAttribute(new Float32Array(each.flatMap(() => CORNERS.flatMap(([x, y]) => [(x + 1) / 2, (y + 1) / 2]))), 2));
    shape.setIndex(each.flatMap((i) => [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner)));
    // they move everywhere: never left out of the drawing
    shape.boundingSphere = new Sphere(new Vector3(), Infinity);
    const material = new MeshBasicMaterial({
        map,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
        blending: glowing ? AdditiveBlending : NormalBlending,
    });
    return {
        mesh: new Mesh(shape, material),
        set(index, middle, along, across, colour, alpha) {
            CORNERS.forEach(([x, y], corner) => {
                const i = index * 4 + corner;
                at.setXYZ(i, middle.x + along.x * x + across.x * y, middle.y + along.y * x + across.y * y, middle.z + along.z * x + across.z * y);
                light.setXYZW(i, colour.r, colour.g, colour.b, alpha);
            });
        },
        hide(index) {
            for (let corner = 0; corner < 4; corner++) light.setW(index * 4 + corner, 0);
        },
        done() {
            at.needsUpdate = light.needsUpdate = true;
        },
        free() {
            shape.dispose();
            material.dispose();
        },
    };
}

// The same made-up number, 0 to 1, for the same two numbers every time.
export const noise = (index: number, which: number): number => Math.abs(Math.sin((index + 1) * 12.9898 + which * 78.233) * 43758.5453) % 1;
