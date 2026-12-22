// RAM handed back the moment it is not needed (part of js/containers_3d.js). three.js keeps every shape and packed picture in RAM after the
// graphics card has them: about 540 MB for the four containers and their keys. Only forgetting them is not enough: Chrome may leave
// that much garbage lying for minutes (seen 2026-12-22, over 1 GB in the lobby). A block that is handed over (ArrayBuffer.transfer) is
// free at once.
import { InterleavedBuffer, InterleavedBufferAttribute, Material, Mesh, Texture } from 'three';
import type { BufferAttribute, BufferGeometry, Object3D } from 'three';

// Frees a block now: whatever still looks at it sees nothing.
export function release(block: ArrayBufferLike): void {
    if (block.byteLength > 0) (block as unknown as { transfer(length: number): ArrayBuffer }).transfer(0);
}

// three.js calls onUploadCallback once the graphics card has the list
type List = (BufferAttribute | InterleavedBuffer) & { onUploadCallback: () => void };
type Level = { data: ArrayBufferView | null };

// Every shape and packed picture of this model leaves RAM once it is on the graphics card. Called before the first drawing, with the lighter
// shapes still in the model. Several lists of a file share one block: it goes when the last of them is uploaded, so one that is never drawn
// keeps its own. Gives back a function that frees what is still there, for a model that is not drawn any more.
export function keepOnCardOnly(model: Object3D): () => void {
    const waiting = new Map<ArrayBufferLike, Set<object>>();
    const wait = (block: ArrayBufferLike, one: object): void => {
        const all = waiting.get(block);
        if (all === undefined) waiting.set(block, new Set([one]));
        else all.add(one);
    };
    const uploaded = (block: ArrayBufferLike, one: object): void => {
        const all = waiting.get(block);
        if (all === undefined || !all.delete(one) || all.size > 0) return;
        waiting.delete(block);
        release(block);
    };

    const seen = new Set<object>();
    const isNew = (one: object): boolean => !seen.has(one) && seen.add(one).has(one);

    function list(one: List): void {
        if (!isNew(one)) return;
        const own = one.array;
        wait(own.buffer, one);
        one.onUploadCallback = () => {
            // three.js asks for the kind of its numbers later on, never for the numbers
            one.array = new (own.constructor as new (length: number) => typeof own)(0);
            uploaded(own.buffer, one);
        };
    }

    function shape(geometry: BufferGeometry): void {
        if (!isNew(geometry)) return;
        // else read from the points when first asked for, which is after the points are gone
        if (geometry.boundingBox === null) geometry.computeBoundingBox();
        if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
        for (const one of [...Object.values(geometry.attributes), geometry.index]) {
            if (one !== null) list((one instanceof InterleavedBufferAttribute ? one.data : one) as List);
        }
    }

    function picture(texture: Texture): void {
        const levels = texture.mipmaps as unknown as Level[] | null | undefined;
        if (!isNew(texture) || !Array.isArray(levels)) return;
        for (const { data } of levels) if (data !== null) wait(data.buffer, texture);
        texture.onUpdate = () => {
            for (const level of levels) {
                const { data } = level;
                level.data = null;
                if (data !== null) uploaded(data.buffer, texture);
            }
        };
    }

    model.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        shape(o.geometry as BufferGeometry);
        const made: unknown = o.material;
        for (const material of Array.isArray(made) ? made : [made]) {
            if (!(material instanceof Material)) continue;
            for (const value of Object.values(material)) if (value instanceof Texture) picture(value);
        }
    });
    return () => {
        for (const block of waiting.keys()) release(block);
        waiting.clear();
    };
}
