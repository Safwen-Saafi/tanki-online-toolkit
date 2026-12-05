// Isolated-world content script for the game's debug info line (UID, TYPE, VER, UPD, SRV and the battery, in the screen corner).
// The line is hidden by a stylesheet (extension/styles/debug_line.css), which the manifest always loads, so this script only
// switches it: while its switch is off, it puts the attribute data-kasp-show-debug-line on the page's root element, and the
// stylesheet's rule applies only without it. It runs at document_start, before the game draws anything, so the line never shows first.
// It runs in a feature box (core/box.ts): switched off, it takes its attribute away, as if it never ran (the line hidden).
import { startBox } from '../core/box';
import { kaspSwitches } from '../core/switches';

startBox('debug-line', (box) => {
    'use strict';

    const SWITCH_KEY = 'kasp_debugline';
    const SHOW_ATTRIBUTE = 'data-kasp-show-debug-line';

    function apply(on: boolean): void {
        document.documentElement.toggleAttribute(SHOW_ATTRIBUTE, !on);
    }

    // The user's switch, set in the extension's settings tab: read at start, and the switch service (src/modules/core/switches.ts)
    // calls back with every change, so it applies at once. Without the service the switch counts as on.
    box.onOff(() => document.documentElement.removeAttribute(SHOW_ATTRIBUTE));
    apply(kaspSwitches.isOn(SWITCH_KEY));
    kaspSwitches.onChange(SWITCH_KEY, box.guard(apply));
});
