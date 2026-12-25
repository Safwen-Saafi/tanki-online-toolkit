// The painted shadow under a light container (build-plan 50, for slow PCs), part of js/containers_3d.js: it stands for the lamp's shadow,
// whose maps are not drawn then.
import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';

// The soft shadow under a container, in its own place's frame, where its foot is a box along the axes: the same shape and strength as the one
// the floor of every look has of its own (floorFragment and the room's, containers_3d_room.ts), laid over that floor and the light on it. much: how much of it is there.
export interface Spot {
    readonly mesh: Mesh;
    readonly show: (much: number) => void;
}
export function buildSpot(): Spot {
    const much = { value: 0 };
    // so wide that nothing of it is left at its edge
    const mesh = new Mesh(
        new PlaneGeometry(2.9, 2.6).rotateX(-Math.PI / 2),
        new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            toneMapped: false,
            uniforms: { much },
            vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader: `
                uniform float much; varying vec2 at;
                void main() {
                  vec2 q = abs(at) - vec2(.45, .30); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .04, o = max(d, 0.);
                  gl_FragColor = vec4(0., 0., 0., much * (.66 * (1. - smoothstep(-.1, .16, d)) + .25 * exp(-o * o / .16)));
                }`,
        }),
    );
    mesh.renderOrder = -1; // under the lights that are added: key, lid, sparks
    return {
        mesh,
        show(to) {
            much.value = to;
        },
    };
}
