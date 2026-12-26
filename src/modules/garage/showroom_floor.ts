// Isolated-world content script for the showroom garage's floor (build-plan 25). The floor picture is bundled in the extension, and
// only this world can ask Chrome for its address, so while the switch is on this puts that address on the page's root element,
// where src/modules/garage/showroom.ts (MAIN world) reads it. It does not turn the showroom's stylesheets on: the injector does that
// (data-kasp-showroom-floor) only once its garage edits went in, so a game build they miss keeps the game's own garage. In a
// battle the floor is hidden (styles/showroom.css, by page_marks.ts's data-kasp-at-battle) and showroom.ts lets its memory go. The
// switch applies after a reload.
import { kaspSwitches } from '../core/switches';

(function () {
    'use strict';

    const SWITCH_KEY = 'kasp_showroom';
    const PICTURE_ATTRIBUTE = 'data-kasp-showroom-picture';
    const FLOOR_PICTURE = 'showroom/floor.png';

    if (!kaspSwitches.isOn(SWITCH_KEY)) return;
    try {
        document.documentElement.setAttribute(PICTURE_ATTRIBUTE, chrome.runtime.getURL(FLOOR_PICTURE));
    } catch {
        // no address: showroom.ts draws no floor and the game's background stays
    }
})();
