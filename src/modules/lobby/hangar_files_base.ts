// Isolated-world half of the lobby's hangar files (build-plan 26e). Only this world can ask Chrome for the extension's own address, so
// while the lobby look is on (kasp_lobby) it puts the address of the bundled hangar files on the page's root element
// (data-kasp-hangar-base), where src/modules/lobby/hangar_files.ts (MAIN world) and the later lobby parts read it. It loads right after
// switches.js and reads the switch through it (audit 2026-11-30, F-77).
import { kaspSwitches } from '../core/switches';

(function () {
    'use strict';

    try {
        // the battle search sounds (26d step 9, lobby_search.ts) whatever the lobby look
        document.documentElement.setAttribute('data-kasp-sounds-base', chrome.runtime.getURL('sounds/'));
        // the Containers screen's 3D (47b, containers_3d_loader.ts) whatever the lobby look
        document.documentElement.setAttribute('data-kasp-containers-base', chrome.runtime.getURL('containers/'));
        // the pictures of the battle screen's theme (52h, src/hud_theme.ts) whatever the lobby look
        document.documentElement.setAttribute('data-kasp-hud-theme', chrome.runtime.getURL('hud_editor/demonic/'));
        if (!kaspSwitches.isOn('kasp_lobby')) return;
        document.documentElement.setAttribute('data-kasp-hangar-base', chrome.runtime.getURL('hangars/'));
        // the lobby's own pictures (the Tanki logo on the waiting room's walls, lobby.ts)
        document.documentElement.setAttribute('data-kasp-lobby-base', chrome.runtime.getURL('lobby/'));
    } catch {
        // no address: the bundled files are not read
    }
})();
