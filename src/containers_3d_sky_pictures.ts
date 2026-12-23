// The ready pictures of the Containers screen, part of js/containers_3d.js, all made by scripts/sky-pictures/ (extension/containers/): the
// milky way and the nebulae of the space look, the clouds of the eclipse look (sky-*.webp), and each planet of the space look as it stands
// at its first moment (planet-*.webp). The programs that draw them take Windows seconds to build on a first open, and the screen stayed
// black for that long (owner, 2026-12-23).
import { CubeTexture, LinearFilter, Texture } from 'three';
import type { WebGLRenderer } from 'three';
import type { ContainerKind } from './container_kinds';

export interface ReadyPicture<T extends Texture> {
    readonly texture: T;
    // done once it is on the graphics card; a file that cannot be read throws
    readonly ready: Promise<void>;
    readonly free: () => void;
}

// address: the file without its ending
async function read(address: string): Promise<ImageBitmap> {
    const answer = await fetch(`${address}.webp`);
    if (!answer.ok) throw new Error(`a ready picture could not be read (${address.slice(address.lastIndexOf('/') + 1)}: ${answer.status})`);
    const packed = await answer.blob();
    // the numbers as they are in the file: a sky's fourth channel is dust, not how clear a point is
    return createImageBitmap(packed, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

// give: puts the read files into the texture
function ready<T extends Texture>(renderer: WebGLRenderer, texture: T, addresses: readonly string[], give: (pictures: ImageBitmap[]) => void): ReadyPicture<T> {
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    let freed = false;

    async function load(): Promise<void> {
        const all = await Promise.allSettled(addresses.map(read));
        const pictures = all.flatMap((one) => (one.status === 'fulfilled' ? [one.value] : []));
        try {
            const failed = all.find((one) => one.status === 'rejected');
            if (failed !== undefined) throw failed.reason;
            if (freed) return;
            give(pictures);
            texture.needsUpdate = true;
            renderer.initTexture(texture);
        } finally {
            // out of RAM at once: 24 MB a sky
            for (const one of pictures) one.close();
        }
    }

    return {
        texture,
        ready: load(),
        free() {
            freed = true;
            texture.dispose();
        },
    };
}

// base: the address of the extension's containers/ folder
export function skyPicture(renderer: WebGLRenderer, base: string, name: 'milky' | 'nebulae' | 'clouds'): ReadyPicture<CubeTexture> {
    const texture = new CubeTexture();
    return ready(renderer, texture, [0, 1, 2, 3, 4, 5].map((i) => `${base}sky-${name}-${i}`), (sides) => (texture.images = sides));
}

export function planetPicture(renderer: WebGLRenderer, base: string, kind: ContainerKind): ReadyPicture<Texture> {
    const texture = new Texture();
    texture.flipY = false; // the file's first row is the lowest one
    return ready(renderer, texture, [`${base}planet-${kind}`], ([picture]) => (texture.image = picture));
}
