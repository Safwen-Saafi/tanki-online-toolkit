// The 3D of the rewards that rise out of the open container (build-plan 47d), part of js/containers_3d.js: the light inside the box, the
// column of light and the sparks over it and the glow behind the reward, all in the colour of its rarity, and the reward's own picture
// coming up from inside, behind the box's front. When and which one comes is src/container_show.ts's.
import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    Color,
    Group,
    MathUtils,
    Mesh,
    MeshBasicMaterial,
    PlaneGeometry,
    PointLight,
    Points,
    PointsMaterial,
    Sprite,
    SpriteMaterial,
    SRGBColorSpace,
    Vector3,
} from 'three';
import type { Camera, Texture } from 'three';
import type { ContainerKind } from './container_kinds';
import type { Rank, ShowStep } from './container_show';

// the game's colours of the glow, and how strong each rarity's show is
const LOOK: Readonly<Record<Rank, { readonly colour: string; readonly power: number; readonly sparks: number }>> = {
    COMMON: { colour: '#d9d9d9', power: 0.35, sparks: 0 },
    UNCOMMON: { colour: '#76ff33', power: 0.5, sparks: 0 },
    RARE: { colour: '#00d4ff', power: 0.7, sparks: 14 },
    EPIC: { colour: '#aa80ff', power: 0.9, sparks: 28 },
    LEGENDARY: { colour: '#ffcc00', power: 1.1, sparks: 44 },
    EXOTIC: { colour: '#ff3333', power: 1.3, sparks: 60 },
};
const MOST_SPARKS = 60;

const BOTTOM = 0.26; // where the light and the reward come from, inside the box (m)
// How high the reward stands (m): in the middle of the open lid, seen from the front (measured on the models with their lids open). Sideways it
// is always in the middle of the screen, in one column with its number and the Skip button (owner 2026-12-20).
const STAND: Readonly<Record<ContainerKind, number>> = { common: 0.7, rare: 0.71, epic: 0.82, legendary: 0.82 };
const NEARER = 0.15; // this much towards the camera, clear of the open lid
const SIZE = 0.38;
const LIGHT = 2.4;

const soft = (x: number): number => x * x * (3 - 2 * x);
// comes up fast, goes a little too far and settles
const spring = (x: number): number => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

function painted(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d');
    if (g !== null) paint(g);
    return new CanvasTexture(canvas);
}

const softDot = (): CanvasTexture =>
    painted(128, 128, (g) => {
        const light = g.createRadialGradient(64, 64, 2, 64, 64, 64);
        light.addColorStop(0, '#ffffffee');
        light.addColorStop(0.3, '#ffffff66');
        light.addColorStop(1, '#ffffff00');
        g.fillStyle = light;
        g.fillRect(0, 0, 128, 128);
    });

// strongest at the bottom, gone at the top and at the sides
const lightColumn = (): CanvasTexture =>
    painted(128, 256, (g) => {
        const up = g.createLinearGradient(0, 256, 0, 0);
        up.addColorStop(0, '#ffffffcc');
        up.addColorStop(0.35, '#ffffff66');
        up.addColorStop(1, '#ffffff00');
        g.fillStyle = up;
        g.fillRect(0, 0, 128, 256);
        g.globalCompositeOperation = 'destination-in';
        const across = g.createLinearGradient(0, 0, 128, 0);
        across.addColorStop(0, '#ffffff00');
        across.addColorStop(0.5, '#ffffffff');
        across.addColorStop(1, '#ffffff00');
        g.fillStyle = across;
        g.fillRect(0, 0, 128, 256);
    });

export interface RewardShow {
    readonly group: Group;
    // the middle of the standing reward's lower edge, in the group's place: its number goes under it. tall: ShowStep's
    readonly foot: (kind: ContainerKind, camera: Camera, tall: number) => Vector3;
    // out of this kind's box; null: nothing of it shows
    readonly set: (step: ShowStep | null, kind: ContainerKind, time: number, camera: Camera) => void;
    // the light lent to something else in the scene while no reward shows, as a second light would cost every part a little more: where
    // it is (in the group's place), its colour and strength (1 a common reward's); null: dark again
    readonly lend: (to: { readonly at: Vector3; readonly colour: string; readonly strength: number } | null) => void;
}

export function buildShow(): RewardShow {
    const group = new Group();
    // from the box's middle to the camera, level
    function towards(camera: Camera): Vector3 {
        group.updateWorldMatrix(true, false);
        return group.worldToLocal(camera.position.clone()).setY(0).normalize();
    }
    // the point at this height, this much nearer to the camera than the box's middle, moved sideways to the middle of the screen
    function inMiddle(height: number, nearer: number, camera: Camera): Vector3 {
        const at = group.localToWorld(towards(camera).multiplyScalar(nearer).setY(height)).applyMatrix4(camera.matrixWorldInverse);
        const lens = camera.projectionMatrix.elements;
        at.x = (-at.z * (lens[8] ?? 0)) / (lens[0] ?? 1);
        return group.worldToLocal(at.applyMatrix4(camera.matrixWorld));
    }
    // always in the scene, dark when nothing is shown: a light that comes and goes would make every part's graphics program anew
    const light = new PointLight(0xffffff, 0, 2.6, 1.6);
    light.position.set(0, BOTTOM + 0.12, 0);

    const glowing = { transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, toneMapped: false } as const;
    const dot = softDot();
    const column = new Mesh(new PlaneGeometry(0.95, 1.15), new MeshBasicMaterial({ ...glowing, map: lightColumn() }));
    const halo = new Sprite(new SpriteMaterial({ ...glowing, map: dot }));
    const sparkAt = new Float32Array(MOST_SPARKS * 3);
    const sparkShape = new BufferGeometry();
    sparkShape.setAttribute('position', new BufferAttribute(sparkAt, 3));
    const sparks = new Points(sparkShape, new PointsMaterial({ ...glowing, map: dot, size: 0.035 }));
    sparks.frustumCulled = false;
    // it starts with a picture, so its graphics program is built for one and the first reward does not wait for that
    const picture = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: dot, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    // the light first, the picture over it
    column.renderOrder = 1;
    halo.renderOrder = 2;
    picture.renderOrder = 3;
    sparks.renderOrder = 4;
    const seen = [column, halo, sparks, picture];
    for (const part of seen) part.visible = false;
    group.add(light, ...seen);

    // each spark its own place, speed and start, always the same ones
    const seeds = Array.from({ length: MOST_SPARKS }, (_, i) => {
        const noise = (n: number): number => Math.abs(Math.sin((i + 1) * n) * 43758.5453) % 1;
        return { x: (noise(12.98) - 0.5) * 0.62, z: (noise(78.23) - 0.5) * 0.34, speed: 0.22 + noise(39.34) * 0.4, start: noise(93.98), sway: noise(27.17) * 6 };
    });

    const textures = new Map<HTMLCanvasElement, Texture>();
    function textureOf(canvas: HTMLCanvasElement): Texture {
        const known = textures.get(canvas);
        if (known !== undefined) return known;
        const made = new CanvasTexture(canvas);
        made.colorSpace = SRGBColorSpace;
        textures.set(canvas, made);
        return made;
    }

    function clear(): void {
        light.intensity = 0;
        for (const part of seen) part.visible = false;
        picture.material.map = dot;
        for (const texture of textures.values()) texture.dispose();
        textures.clear();
    }

    return {
        group,
        foot: (kind, camera, tall) => inMiddle(STAND[kind] - (SIZE / 2) * tall, NEARER, camera),
        lend(to) {
            light.intensity = to === null ? 0 : LIGHT * to.strength;
            if (to === null) return;
            light.position.copy(to.at);
            light.color.set(to.colour);
        },
        set(step, kind, time, camera) {
            if (step === null) {
                if (column.visible) clear();
                return;
            }
            const look = LOOK[step.rank];
            const colour = new Color(look.colour);
            const there = 1 - soft(step.away);
            // the glow grows through the wait, beating faster towards the end, and bursts as the reward comes
            const beat = 1 + 0.14 * Math.sin(time * (4 + 10 * step.charge));
            const burst = 1 + 0.9 * Math.sin(Math.PI * Math.min(1, step.rise * 1.2));
            const power = look.power * soft(step.charge) * there * (step.rise > 0 ? burst : beat);
            light.color.copy(colour);
            light.intensity = LIGHT * power;
            light.position.set(0, BOTTOM + 0.12, 0);

            column.visible = halo.visible = true;
            column.material.color.copy(colour);
            column.material.opacity = Math.min(1, 0.5 * power);
            column.position.copy(inMiddle(BOTTOM + 0.5, 0, camera));
            const way = towards(camera);
            column.rotation.y = Math.atan2(way.x, way.z);

            const up = spring(step.rise);
            const y = MathUtils.lerp(BOTTOM, STAND[kind], up) + 0.05 * soft(step.away) + (step.rise === 1 ? 0.008 * Math.sin(time * 2.2) : 0);
            halo.material.color.copy(colour);
            halo.material.opacity = Math.min(1, 0.75 * power);
            halo.position.copy(inMiddle(step.rise > 0 ? y : BOTTOM + 0.2, NEARER - 0.05, camera));
            halo.scale.setScalar(0.7 + 0.5 * step.rise);

            sparks.visible = look.sparks > 0;
            sparks.geometry.setDrawRange(0, look.sparks);
            sparks.material.color.copy(colour);
            sparks.material.opacity = Math.min(1, power);
            seeds.forEach((seed, i) => {
                const way = (seed.start + time * seed.speed) % 1;
                sparkAt[i * 3] = seed.x * (0.6 + 0.6 * way) + 0.02 * Math.sin(time * 2 + seed.sway);
                sparkAt[i * 3 + 1] = BOTTOM + 0.1 + way * 0.95;
                sparkAt[i * 3 + 2] = seed.z;
            });
            (sparks.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;

            picture.visible = step.picture !== null && step.rise > 0;
            if (step.picture !== null && picture.visible) {
                picture.material.map = textureOf(step.picture);
                picture.material.opacity = Math.min(1, step.rise * 3) * there;
                picture.position.copy(inMiddle(y, NEARER, camera));
                picture.quaternion.copy(camera.quaternion);
                picture.scale.setScalar(SIZE * MathUtils.lerp(0.35, 1, up));
            }
        },
    };
}
