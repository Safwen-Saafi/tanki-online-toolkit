// The game's main file, in Chrome's hands (build-plan 34h). A network rule (extension/rules/game_file.json) sends the page's request
// for the game's main file to this small file, so this runs in the game file's place, in the page's world, before any game code.
// It hands the game file's real address (its tag's own src, which the rule does not change) to the injector, window.__kaspGameFile,
// which downloads, edits and runs it. With no injector (it failed to start) it loads the game's original file itself, with ORIGINAL
// added to the address, which the rule lets through. It edits nothing and holds nothing.
// Built alone into js/game_file.js (scripts/build.mjs); not a content script, so the manifest names it only as a resource.
(function () {
    'use strict';

    // The address suffix the network rule lets through: src/injector.ts and the game update check's stand-in write the same text
    // (a rule test checks all three).
    const ORIGINAL = '?kasp-original';
    const BUNDLE_PATH = '/static/js/main.';

    const own = document.currentScript;
    const src =
        own instanceof HTMLScriptElement && own.src.includes(BUNDLE_PATH)
            ? own.src
            : [...document.scripts].find((script) => script.src.includes(BUNDLE_PATH))?.src;
    if (src === undefined) {
        console.error("[KI-test][game file] the game file's address was not found, the game cannot start");
        return;
    }
    if (typeof window.__kaspGameFile === 'function') {
        window.__kaspGameFile(src);
        return;
    }
    const original = document.createElement('script');
    original.src = src + ORIGINAL;
    (document.head || document.documentElement).appendChild(original);
})();
