// Isolated-world content script: the live switches of the battle speed-ups (build-plan 36, record in
// blueprint/context/battle-performance.md). The injector adds faster effect tails, a faster scene walk and shot marks in one go to
// the game's code and picks them while window.__kaspTrailFast, window.__kaspSceneFast and window.__kaspDecalsFast are on
// (patchTrails, patchScene and patchDecals in src/injector.ts); those flags live in the page's world, out of this world's reach.
// The injector reads the switches once at start; this script tells it each change the settings tab makes, so a switch works at
// once, in the middle of a battle. (The fourth speed-up, shaders built ahead, is read when a screen makes its drawing context, in
// shader_warm.ts, so it needs no message.)
import { startBox } from '../core/box';
import { kaspSwitches } from '../core/switches';

const SWITCH_KEYS = ['kasp_trailspeed', 'kasp_scenespeed', 'kasp_decalspeed'] as const;

// The injector reads messages as plain records, so the shape is written here, beside the one place that posts it.
interface KaspFastEngineMessage {
    readonly type: 'kasp:fast-engine';
    readonly key: typeof SWITCH_KEYS[number];
    readonly on: boolean;
}

startBox('fast-engine', (box) => {
    'use strict';

    for (const key of SWITCH_KEYS) {
        kaspSwitches.onChange(key, box.guard((on: boolean) => {
            const message: KaspFastEngineMessage = { type: 'kasp:fast-engine', key, on };
            window.postMessage(message, window.location.origin);
        }));
    }
});
