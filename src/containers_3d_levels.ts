// The two shapes of a 3D container (build-plan 47e), part of js/containers_3d.js: a container's file holds each part twice, the fine shape
// for close up (within 0.15 mm of the owner's own model) and a lighter one for the usual distance (within 0.4 mm, about a quarter of a
// pixel there). Both use the same points, so the second one costs almost no memory. The lighter one is a child of its part with "lod" in
// its extras. The owner's own models are not changed: they are kept outside this folder and in the git history (2026-12-19).
import { Mesh } from 'three';
import type { BufferGeometry, Object3D } from 'three';

export interface Levels {
    // the fine shapes, or the lighter ones
    readonly show: (fine: boolean) => void;
    // takes every shape off the graphics card
    readonly free: () => void;
}

// the drawn pieces of one part: the part itself, or one for each of its materials
function pieces(part: Object3D): Mesh[] {
    if (part instanceof Mesh) return [part];
    return part.children.filter((o): o is Mesh => o instanceof Mesh && o.userData['lod'] === undefined);
}

// Takes the lighter shapes out of the model and shows them in their parts; a part without one keeps its own.
export function takeLevels(model: Object3D): Levels {
    const lighter: Object3D[] = [];
    model.traverse((o) => {
        if (o.userData['lod'] !== undefined) lighter.push(o);
    });
    const parts: { readonly mesh: Mesh; readonly fine: BufferGeometry; readonly light: BufferGeometry }[] = [];
    for (const twin of lighter) {
        if (twin.parent === null) continue;
        const own = pieces(twin.parent);
        pieces(twin).forEach((piece, i) => {
            const mesh = own[i];
            if (mesh !== undefined) parts.push({ mesh, fine: mesh.geometry, light: piece.geometry });
        });
    }
    for (const twin of lighter) twin.removeFromParent();
    let shown: boolean | null = null;
    function show(fine: boolean): void {
        if (fine === shown) return;
        shown = fine;
        for (const part of parts) part.mesh.geometry = fine ? part.fine : part.light;
    }
    show(false);
    return {
        show,
        free() {
            for (const part of parts) {
                part.fine.dispose();
                part.light.dispose();
            }
        },
    };
}
