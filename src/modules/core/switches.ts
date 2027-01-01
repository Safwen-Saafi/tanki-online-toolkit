// Isolated-world content script: the switch service. It is the one place that knows how a feature's switch is saved: off is the
// exact text 0 under its localStorage key, on is no key, any other value is on, and a storage that cannot be read counts as on.
// It exports kaspSwitches for the other modules, which share this isolated world, and loads right after language.js so
// every module finds it when it starts. The settings tab saves through set(); a live module reads its switch once and leaves an
// action with onChange(), which set() calls directly with the new value, so a change reaches it at once, with no loop and no
// event the game's page could see. A reload module just reads its switch once at start. A choice (such as the chat's target
// language) works the same way through getChoice, setChoice and onChoice: its value is the text under its key, and no key, or a
// storage that cannot be read, means the module's own default.
// A few switches are off by default (OFF_BY_DEFAULT): for those on is the exact text 1 and off is no key, so a fresh profile, or a
// storage that cannot be read, has them off.

// Published by src/modules/core/switches.ts, the one place that knows how a feature's switch is saved (off is the exact text 0 under its
// localStorage key, on is no key). isOn(key) reads the saved value; set(key, on) saves it (only the settings tab calls it) and is
// false when the browser refused; onChange(key, action) leaves an action that set calls with the new value when that switch really
// changes, which is how a live module learns of a change with no loop and no page event. A choice (such as the chat's target
// language) is the same with a text: getChoice(key) is the saved text, or null for the module's default; setChoice(key, null)
// goes back to that default; onChoice(key, action) is called with the new value when it really changes.
interface KaspSwitches {
    readonly isOn: (key: string) => boolean;
    readonly set: (key: string, on: boolean) => boolean;
    readonly onChange: (key: string, action: (on: boolean) => void) => void;
    readonly getChoice: (key: string) => string | null;
    readonly setChoice: (key: string, value: string | null) => boolean;
    readonly onChoice: (key: string, action: (value: string | null) => void) => void;
    // false only for the few switches that are off on a fresh profile (switches.ts OFF_BY_DEFAULT)
    readonly onByDefault: (key: string) => boolean;
}

export const kaspSwitches: KaspSwitches = (function () {
    'use strict';

    const LOG = '[KI-test][switches]';
    const OFF = '0';
    const ON = '1';
    // The Birthday banners in the lobby (build-plan 26e, owner 2026-11-21: there only if the player wants them) and the lobby sounds'
    // mute when away (owner 2026-12-14: off by default, the sounds play on in the background as before) and the battle tab's
    // compact modules (owner 2026-12-15: off by default, every row shows all its protections as before) and the light containers for
    // slow PCs (owner 2026-12-24: only a player who wants them gets softer containers). The page's world
    // reads switches with the same rule and its own copy of this list (window.__kaspPage in injector.ts): change both together.
    const OFF_BY_DEFAULT: ReadonlySet<string> = new Set(['kasp_lobbybanners', 'kasp_lobbymuteaway', 'kasp_protectioncompact', 'kasp_containerslight', 'kasp_lobbylight']);
    const actions = new Map<string, Array<(on: boolean) => void>>();
    const choiceActions = new Map<string, Array<(value: string | null) => void>>();

    // An action that fails is warned about and the others still run, so one module cannot break another or the panel.
    function tell<T>(key: string, list: ReadonlyArray<(value: T) => void> | undefined, value: T): void {
        for (const action of list ?? []) {
            try {
                action(value);
            } catch (error: unknown) {
                console.warn(`${LOG} a module failed to apply ${key}:`, error instanceof Error ? error.message : error);
            }
        }
    }

    function listen<T>(map: Map<string, Array<(value: T) => void>>, key: string, action: (value: T) => void): void {
        const list = map.get(key);
        if (list === undefined) map.set(key, [action]);
        else list.push(action);
    }

    function isOn(key: string): boolean {
        const offByDefault = OFF_BY_DEFAULT.has(key);
        try {
            const value = localStorage.getItem(key);
            return offByDefault ? value === ON : value !== OFF;
        } catch {
            return !offByDefault;
        }
    }

    // Saves the switch, then tells the modules waiting on it, only when its value really changed.
    function set(key: string, on: boolean): boolean {
        const was = isOn(key);
        try {
            if (OFF_BY_DEFAULT.has(key)) {
                if (on) localStorage.setItem(key, ON);
                else localStorage.removeItem(key);
            } else if (on) localStorage.removeItem(key);
            else localStorage.setItem(key, OFF);
        } catch (error: unknown) {
            console.warn(`${LOG} could not save ${key}:`, error instanceof Error ? error.message : error);
            return false;
        }
        if (was !== on) tell(key, actions.get(key), on);
        return true;
    }

    function onChange(key: string, action: (on: boolean) => void): void {
        listen(actions, key, action);
    }

    function getChoice(key: string): string | null {
        try {
            return localStorage.getItem(key);
        } catch {
            return null;
        }
    }

    // Saves the choice (null removes it, back to the module's default), then tells the modules waiting on it, only when it changed.
    function setChoice(key: string, value: string | null): boolean {
        const was = getChoice(key);
        try {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
        } catch (error: unknown) {
            console.warn(`${LOG} could not save ${key}:`, error instanceof Error ? error.message : error);
            return false;
        }
        if (was !== value) tell(key, choiceActions.get(key), value);
        return true;
    }

    function onChoice(key: string, action: (value: string | null) => void): void {
        listen(choiceActions, key, action);
    }

    // a switch's value on a fresh profile and after the settings tab's RESET ALL (the one list of off-by-default switches is here)
    const onByDefault = (key: string): boolean => !OFF_BY_DEFAULT.has(key);

    return { isOn, set, onChange, getChoice, setChoice, onChoice, onByDefault };
})();
