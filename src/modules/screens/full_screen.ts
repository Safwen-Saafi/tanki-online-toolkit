// Page-world script: full screen as in the game without the extension, but an Esc does not leave it (owner 2026-12-23). F11 is the
// browser's own full screen (patchBrowserFullscreenKey in src/injector.ts), which a pressed Esc does not end. But there the browser
// shows its "press Esc" message again each time the game frees the mouse, so on every Tab, and Edge slides its bars in at the top
// edge, which takes the mouse from the game. In the page's own full screen, the one the game uses, it does neither (seen live the
// same day). So with F11 on, the page's own is put on top of it: the page's rules then apply, and an Esc ends only this top layer.
// The browser shows its message each time the layer goes on or falls, and nothing can stop that. So the layer goes on with F11, where
// a message shows anyway, and stays on in the lobby and in battles: none when a battle starts. After an Esc it goes back on while
// that Esc's message still shows, so the player sees one message, not a second one on the way back to the battle.
// Without F11 it does nothing, and F11 ends both at once. No timer that runs on and nothing per frame.
// navigator.keyboard.lock is not a way: with Esc locked the browser shows its message on each freed mouse again (Chromium 159,
// exclusive_access_manager.cc and pointer_lock_controller.cc).
import { startBox } from '../core/box';

// The game empties the page's console functions when it runs, so the real one is kept.
const warn = console.warn.bind(console);

startBox('full-screen', (box) => {
    'use strict';

    const LOG = '[KI-test][full-screen]';
    const root = document.documentElement;
    // on in both kinds of full screen, the browser's and the page's
    const anyFullScreen = window.matchMedia('(display-mode: fullscreen)');
    // F11 and the browser's X end both kinds, one just after the other
    const SETTLE_MS = 100;
    // The request uses the click up, and the game needs a fresh one to open its payment page, once its server has answered: by then
    // that page is open and has the focus, so nothing is asked.
    const CLICK_USED_MS = 2000;
    // The browser ends the page's full screen on Esc's press and on its release, and tells the page of neither (Chromium 159,
    // render_widget_host_impl.cc), so the layer waits until a tapped key is up again.
    const ESC_UP_MS = 600;
    let waiting = 0;

    // document.fullscreenElement is the page's full screen only: empty with F11 alone
    const layerMissing = (): boolean => anyFullScreen.matches && document.fullscreenElement === null;

    function addLayer(): void {
        if (!layerMissing() || document.hidden || !document.hasFocus()) return;
        // The browser allows it only within 5 seconds of a click or a key press, and uses that press up. With none it is not asked:
        // the next click in the lobby, or the mouse taken in a battle, tries again.
        if (!navigator.userActivation.isActive) return;
        root.requestFullscreen().catch((error: unknown) => {
            warn(`${LOG} the browser refused the page's full screen, tried again later:`, error instanceof Error ? error.message : error);
        });
    }

    function addLayerIn(ms: number): void {
        if (!layerMissing()) return;
        box.clear(waiting);
        waiting = box.timeout(addLayer, ms);
    }

    // The page never hears the Esc that ends the layer, so with the mouse free (the chat, the garage, the lobby) the player had to
    // press it twice. The game is handed that Esc when the layer is gone, F11 is still on and nothing else explains it: the mouse
    // taken or freed just then (an Esc while driving: the game opens its menu by itself), a click (the game's own full screen
    // button), another browser tab, or the layer put on a moment before (the release of an Esc held longer than ESC_UP_MS).
    const OTHER_CAUSE_MS = 500;
    let otherCauseAt = -Infinity;
    const otherCause = (): void => {
        otherCauseAt = performance.now();
    };

    function handEscape(): void {
        if (!layerMissing() || document.pointerLockElement !== null) return;
        if (document.hidden || performance.now() - otherCauseAt < OTHER_CAUSE_MS) return;
        const target = document.activeElement ?? root;
        for (const type of ['keydown', 'keyup']) {
            target.dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true, composed: true }));
        }
    }

    box.listen(anyFullScreen, 'change', () => addLayerIn(SETTLE_MS));
    box.listen(document, 'fullscreenchange', () => {
        if (document.fullscreenElement !== null) {
            otherCause();
            return;
        }
        box.timeout(handEscape, SETTLE_MS);
        addLayerIn(ESC_UP_MS);
    });
    box.listen(document, 'pointerlockchange', () => {
        otherCause();
        if (document.pointerLockElement !== null) addLayerIn(SETTLE_MS);
    });
    box.listen(
        window,
        'click',
        () => {
            otherCause();
            // not in a battle: the game needs that click to take the mouse
            if (!root.hasAttribute('data-kasp-at-battle')) addLayerIn(CLICK_USED_MS);
        },
        true,
    );
    box.listen(document, 'visibilitychange', otherCause);
});
