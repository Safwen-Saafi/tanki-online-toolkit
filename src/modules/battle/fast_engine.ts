// Isolated-world content script: the live switch of the battle speed-ups (build-plan 36, one switch since 37g, record in
// blueprint/context/battle-performance.md). The injector adds faster effect tails, a faster scene walk and shot marks in one go to
// the game's code and picks them while window.__kaspTrailFast, window.__kaspSceneFast and window.__kaspDecalsFast are on
// (patchTrails, patchScene and patchDecals in src/injector.ts); those flags live in the page's world, out of this world's reach.
// The injector reads the switch once at start; this script tells it each change the settings tab makes, so the switch works at
// once, in the middle of a battle. (The same switch's shaders built ahead and graphics call filter are read when a screen makes its
// drawing context, in shader_warm.ts and gl_filter.ts, so they need no message.)
import { startBox } from '../core/box';
import { kaspSwitches } from '../core/switches';

const SWITCH_KEY = 'kasp_battlespeed';

// The injector reads messages as plain records, so the shape is written here, beside the one place that posts it.
interface KaspFastEngineMessage {
    readonly type: 'kasp:fast-engine';
    readonly key: typeof SWITCH_KEY;
    readonly on: boolean;
}

startBox('fast-engine', (box) => {
    'use strict';

    kaspSwitches.onChange(SWITCH_KEY, box.guard((on: boolean) => {
        const message: KaspFastEngineMessage = { type: 'kasp:fast-engine', key: SWITCH_KEY, on };
        window.postMessage(message, window.location.origin);
    }));
});
