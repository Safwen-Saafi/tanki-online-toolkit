// Isolated-world content script: the screen service. page_marks.ts (the page's world) works out every frame which of the game's
// screens is on and writes it on <html> as marks (data-kasp-at-*); this follows the three marks this world needs with one watcher
// on <html>'s own marks, so it wakes only when one of them changes, with no clock (audit 2026-11-30, F-76: a 500 ms clock here
// looked for the battle canvas on every screen, and the augments and garage skins modules each looked for the garage on their own
// clocks). It exports, for the other modules, which share this isolated world:
// - kaspBattle: a battle is on screen (data-kasp-at-battle: the game's battle canvas, .BattleComponentStyle-canvasContainer);
// - kaspGarage: one of the garage's screens or the Containers screen is on screen (data-kasp-at-garage or
//   data-kasp-at-containers), in a battle too, where the garage can be opened over it;
// each with isOn(), and onChange(action), which is called with the new value only when it changes. It loads right after
// switches.js, so every module finds it when it starts.

// Exported by src/modules/core/battle.ts, which follows the screen marks page_marks.ts writes on <html>: kaspBattle (a
// battle on screen) and kaspGarage (a garage screen or the Containers screen on screen). isOn() is the last answer;
// onChange(action) is called with the new value only when it changes.
interface KaspScreen {
    readonly isOn: () => boolean;
    readonly onChange: (action: (on: boolean) => void) => void;
}

export const { kaspBattle, kaspGarage } = (function (): { readonly kaspBattle: KaspScreen; readonly kaspGarage: KaspScreen } {
    'use strict';

    const LOG = '[KI-test][screens]';
    const root = document.documentElement;
    const BATTLE = 'data-kasp-at-battle';
    const GARAGE = 'data-kasp-at-garage';
    const CONTAINERS = 'data-kasp-at-containers';

    function follower(name: string, read: () => boolean): { readonly service: KaspScreen; readonly check: () => void } {
        const actions: Array<(on: boolean) => void> = [];
        let on = read();
        return {
            service: {
                isOn: () => on,
                onChange: (action) => {
                    actions.push(action);
                },
            },
            check: () => {
                const now = read();
                if (now === on) return;
                on = now;
                // An action that fails is warned about and the others still run, so one module cannot break another.
                for (const action of actions) {
                    try {
                        action(on);
                    } catch (error: unknown) {
                        console.warn(`${LOG} a module failed to follow the ${name}:`, error instanceof Error ? error.message : error);
                    }
                }
            },
        };
    }

    const battle = follower('battle', () => root.hasAttribute(BATTLE));
    const garage = follower('garage', () => root.hasAttribute(GARAGE) || root.hasAttribute(CONTAINERS));
    new MutationObserver(() => {
        battle.check();
        garage.check();
    }).observe(root, { attributes: true, attributeFilter: [BATTLE, GARAGE, CONTAINERS] });
    return { kaspBattle: battle.service, kaspGarage: garage.service };
})();
