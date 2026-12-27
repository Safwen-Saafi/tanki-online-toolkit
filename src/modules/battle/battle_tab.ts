// Isolated-world content script for the battle tab's coloured icons (build-plan 18c, split in two by 18e) and the battle tab's own
// colours (build-plan 22). The colours are a stylesheet (extension/styles/battle_tab.css), which the manifest always loads, so this
// script only switches it and hands it the player's colours: while an icon switch is off, it puts that switch's attribute on the
// page's root element, and its colour rules apply only without it, so the game's own icons show; while "Own colours" is on, it
// marks the root element and writes the picked colours as variables there.
// Its start work runs in a feature box (core/box.ts): switched off, the tab keeps its last colours, and a change in the settings
// applies after a reload. The rules and the row looks it exports stay outside the box; a file that calls them runs them in its own.
import { startBox } from '../core/box';
import { kaspSwitches } from '../core/switches';

// One look behind the player's own row in the battle tab (build-plan 32c), from extension/data/row_looks.json: its id (the saved
// kasp_tabrow_look), its kind, its name in both languages, and its CSS background layers with the extension's own address already
// put in.
// A flag's group, the editor's tabs over the flags: a country, a region, an organization, an empire, an order, a pirate flag or an old state.
export type KaspFlagGroup = 'country' | 'region' | 'org' | 'empire' | 'order' | 'pirate' | 'state';

export interface KaspRowLook {
    readonly id: string;
    readonly kind: 'shape' | 'flag' | 'stamp';
    // flags only (a flag the file gives no known group is a country)
    readonly group?: KaspFlagGroup;
    readonly name: { readonly EN: string; readonly RU: string };
    readonly layers: string;
}

// Published by src/modules/battle/battle_tab.ts (audit F-71): what a good battle tab key is, written once, so the battle and the
// editor (battle_tab_editor.ts) read the keys the same way. Each read takes a saved value and gives it checked (a colour lower case),
// or null for no key or a bad one. directions and effects are the good values in the editor's order; gameSolid is the game's 75.
export type KaspTabDirection = '180deg' | '90deg' | '135deg';

export type KaspTabEffect = 'shine' | 'glow' | 'pulse' | 'sparkle';

export interface KaspTabRules {
    readonly gameSolid: number;
    readonly directions: readonly KaspTabDirection[];
    readonly effects: readonly KaspTabEffect[];
    readonly isSolid: (value: number) => boolean;
    readonly isFrost: (value: number) => boolean;
    readonly colour: (value: string | null) => string | null;
    readonly direction: (value: string | null) => KaspTabDirection | null;
    readonly effect: (value: string | null) => KaspTabEffect | null;
    readonly solid: (value: string | null) => number | null;
    readonly frost: (value: string | null) => number | null;
}

// Published by src/modules/battle/battle_tab.ts: the row looks, read from the file once and checked (null when the file is missing
// or does not check out). The editor reads them here too.
interface KaspRowLooks {
    readonly load: () => Promise<readonly KaspRowLook[] | null>;
}

// Every key of the battle tab's own colours and of the player's own row, once: read here, read and saved by the editor
// (battle_tab_editor.ts), and all removed by RESET ALL (settings_tab.ts).
export const TAB_KEYS = {
    bg: 'kasp_tabcolour_bg',
    allies: 'kasp_tabcolour_allies',
    enemies: 'kasp_tabcolour_enemies',
    box: 'kasp_tabcolour_box',
    own: 'kasp_tabcolour_own',
    text: 'kasp_tabcolour_text',
    bg2: 'kasp_tabcolour_bg2',
    // the gradient's direction: top to bottom, left to right, or the diagonal; anything else is no key (top to bottom)
    dir: 'kasp_tabcolour_dir',
    solid: 'kasp_tabcolour_solid',
    frost: 'kasp_tabcolour_frost',
    look: 'kasp_tabrow_look',
    effect: 'kasp_tabrow_effect',
} as const;

export const { kaspTabRules, kaspRowLooks } = (function (): { readonly kaspTabRules: KaspTabRules; readonly kaspRowLooks: KaspRowLooks } {
    'use strict';

    // The switch key, and the attribute that turns its colour rules off: the protection icons and their marker, then the
    // players' turret icons.
    const SWITCHES = [
        { key: 'kasp_protectioncolours', plain: 'data-kasp-plain-protections' },
        { key: 'kasp_turretcolours', plain: 'data-kasp-plain-turrets' },
    ] as const;
    // Compact modules: two protection slots per row, all of them under the mouse (off by default, switches.ts OFF_BY_DEFAULT).
    const PROTECTION_COMPACT = 'kasp_protectioncompact';

    // The battle tab's own colours (owner, 2026-11-11): while the switch is on, the root element carries data-kasp-tab-colours and
    // the stylesheet gives the Tab screen these colours; each saved one is written as a variable on the root element, and one
    // not saved, or not a #rrggbb colour, leaves the stylesheet's fallback (the game's own). Only on a change: nothing watches.
    const TAB_SWITCH = 'kasp_tabcolours';
    // The own row, the text and the background's second colour came with the editor (build-plan 32b). The text and the second
    // colour also mark the root element (mark), so their rules apply only while one is saved and the tab is the game's own until then.
    const TAB_COLOURS: ReadonlyArray<{ key: string; variable: string; mark?: string }> = [
        { key: TAB_KEYS.bg, variable: '--kasp-tab-bg' },
        { key: TAB_KEYS.allies, variable: '--kasp-tab-allies' },
        { key: TAB_KEYS.enemies, variable: '--kasp-tab-enemies' },
        { key: TAB_KEYS.box, variable: '--kasp-tab-box' },
        { key: TAB_KEYS.own, variable: '--kasp-tab-own' },
        { key: TAB_KEYS.text, variable: '--kasp-tab-text', mark: 'data-kasp-tab-text' },
        { key: TAB_KEYS.bg2, variable: '--kasp-tab-bg2', mark: 'data-kasp-tab-gradient' },
    ];

    // What a good key is, written once here and exported (kaspTabRules) for the editor (battle_tab_editor.ts), so the
    // battle and the editor read the keys the same way (audit F-71). Each read gives the checked value, or null for no key or a
    // bad one. Solid is a whole 0 to 100 (the game's own 75); Frost an even 2 to 30 px (no key: off).
    const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
    const DIRECTIONS: readonly KaspTabDirection[] = ['180deg', '90deg', '135deg'];
    const EFFECTS: readonly KaspTabEffect[] = ['shine', 'glow', 'pulse', 'sparkle'];
    const isSolid = (value: number): boolean => Number.isInteger(value) && value >= 0 && value <= 100;
    const isFrost = (value: number): boolean => Number.isInteger(value) && value >= 2 && value <= 30 && value % 2 === 0;
    const whole = (value: string | null, good: (value: number) => boolean): number | null =>
        value !== null && /^\d{1,3}$/.test(value) && good(Number(value)) ? Number(value) : null;
    const rules: KaspTabRules = {
        gameSolid: 75,
        directions: DIRECTIONS,
        effects: EFFECTS,
        isSolid,
        isFrost,
        colour: (value) => (value !== null && HEX_COLOUR.test(value) ? value.toLowerCase() : null),
        direction: (value) => DIRECTIONS.find((d) => d === value) ?? null,
        effect: (value) => EFFECTS.find((e) => e === value) ?? null,
        solid: (value) => whole(value, isSolid),
        frost: (value) => whole(value, isFrost),
    };
    const ownColours = (on: boolean): void => {
        document.documentElement.toggleAttribute('data-kasp-tab-colours', on);
    };
    const applyDirection = (value: string | null): void => {
        const style = document.documentElement.style;
        const direction = rules.direction(value);
        if (direction !== null) style.setProperty('--kasp-tab-dir', direction);
        else style.removeProperty('--kasp-tab-dir');
    };

    // Solid and Frost (build-plan 32e). Solid is how solid the background is (no key: the game's 75%); Frost blurs the battle behind
    // the tab (no key: off). A bad key is no key (rules above). Frost also marks the root element, so the stylesheet's blur exists
    // only while one is saved: off costs nothing.
    const applySolid = (value: string | null): void => {
        const style = document.documentElement.style;
        const solid = rules.solid(value);
        if (solid !== null) style.setProperty('--kasp-tab-solid', `${solid}%`);
        else style.removeProperty('--kasp-tab-solid');
    };
    const applyFrost = (value: string | null): void => {
        const root = document.documentElement;
        const frost = rules.frost(value);
        if (frost !== null) root.style.setProperty('--kasp-tab-frost', `${frost}px`);
        else root.style.removeProperty('--kasp-tab-frost');
        root.toggleAttribute('data-kasp-tab-frost', frost !== null);
    };

    // My row look (build-plan 32c): a look behind the player's own row and an effect over it. The looks are in a bundled file, read
    // once, the first time one is needed (at start, or when the player picks one), never in a battle's frames. A saved look writes
    // its layers as --kasp-tab-look and its kind as data-kasp-tab-look on the root element; the effect is data-kasp-tab-effect. The
    // stylesheet draws them on the own row, only while "Own colours" is on. A look the file does not have, or a broken file, is no
    // look; any other effect is none.
    const LOOKS_FILE = 'data/row_looks.json';
    // in the file every extension address starts with this
    const EXT = '{ext}';
    const KINDS: ReadonlySet<string> = new Set(['shape', 'flag', 'stamp']);
    const FLAG_GROUPS: ReadonlySet<string> = new Set(['country', 'region', 'org', 'empire', 'order', 'pirate', 'state']);

    const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
    function readLooks(file: unknown): KaspRowLook[] | null {
        if (typeof file !== 'object' || file === null) return null;
        const { version, looks } = file as { version?: unknown; looks?: unknown };
        if (version !== 1 || !Array.isArray(looks)) return null;
        const base = chrome.runtime.getURL('');
        const out: KaspRowLook[] = [];
        for (const look of looks as unknown[]) {
            if (typeof look !== 'object' || look === null) return null;
            const { id, kind, group, name, layers } = look as { id?: unknown; kind?: unknown; group?: unknown; name?: unknown; layers?: unknown };
            const names = (typeof name === 'object' && name !== null ? name : {}) as { EN?: unknown; RU?: unknown };
            if (!isText(id) || !isText(kind) || !KINDS.has(kind) || !isText(layers) || !isText(names.EN) || !isText(names.RU)) return null;
            const made = { id, kind: kind as KaspRowLook['kind'], name: { EN: names.EN, RU: names.RU }, layers: layers.split(EXT).join(base) };
            // a flag's group, for the editor's tabs; a flag with none the editor knows is a country
            out.push(kind === 'flag' ? { ...made, group: isText(group) && FLAG_GROUPS.has(group) ? (group as KaspFlagGroup) : 'country' } : made);
        }
        return out;
    }
    let loading: Promise<readonly KaspRowLook[] | null> | null = null;
    const rowLooks: KaspRowLooks = {
        load: () => {
            loading ??= fetch(chrome.runtime.getURL(LOOKS_FILE))
                .then((response) => (response.ok ? response.json() : null))
                .then(readLooks)
                .catch(() => null);
            return loading;
        },
    };
    // a newer pick wins over a file read still on its way for an older one
    let lookTurn = 0;
    const applyLook = (id: string | null): Promise<void> | undefined => {
        const turn = ++lookTurn;
        const root = document.documentElement;
        const clear = (): void => {
            root.style.removeProperty('--kasp-tab-look');
            root.removeAttribute('data-kasp-tab-look');
        };
        if (id === null) {
            clear();
            return;
        }
        return rowLooks.load().then((looks) => {
            if (turn !== lookTurn) return;
            const look = looks?.find((l) => l.id === id);
            if (look === undefined) {
                clear();
                return;
            }
            root.style.setProperty('--kasp-tab-look', look.layers);
            root.setAttribute('data-kasp-tab-look', look.kind);
        });
    };

    const applyEffect = (value: string | null): void => {
        const effect = rules.effect(value);
        if (effect !== null) document.documentElement.setAttribute('data-kasp-tab-effect', effect);
        else document.documentElement.removeAttribute('data-kasp-tab-effect');
    };

    // The start work, in the feature box: each switch and choice read once and hooked, after every helper above is made.
    startBox('battle-tab', (box) => {
        // The user's switches, set in the extension's settings tab: read at start, and the switch service (src/modules/core/switches.ts)
        // calls back with every change, so it applies at once. Without the service every switch counts as on.
        for (const { key, plain } of SWITCHES) {
            const apply = (on: boolean): void => {
                document.documentElement.toggleAttribute(plain, !on);
            };
            apply(kaspSwitches.isOn(key));
            kaspSwitches.onChange(key, box.guard(apply));
        }
        // Compact modules (owner 2026-12-15, off by default): battle_tab.css narrows each row's protections to two slots
        const protectionCompact = (on: boolean): void => {
            document.documentElement.toggleAttribute('data-kasp-protection-compact', on);
        };
        protectionCompact(kaspSwitches.isOn(PROTECTION_COMPACT));
        kaspSwitches.onChange(PROTECTION_COMPACT, box.guard(protectionCompact));
        ownColours(kaspSwitches.isOn(TAB_SWITCH));
        kaspSwitches.onChange(TAB_SWITCH, box.guard(ownColours));
        for (const { key, variable, mark } of TAB_COLOURS) {
            const apply = (value: string | null): void => {
                const style = document.documentElement.style;
                const colour = rules.colour(value);
                if (colour !== null) style.setProperty(variable, colour);
                else style.removeProperty(variable);
                if (mark !== undefined) document.documentElement.toggleAttribute(mark, colour !== null);
            };
            apply(kaspSwitches.getChoice(key));
            kaspSwitches.onChoice(key, box.guard(apply));
        }
        applyDirection(kaspSwitches.getChoice(TAB_KEYS.dir));
        kaspSwitches.onChoice(TAB_KEYS.dir, box.guard(applyDirection));
        applySolid(kaspSwitches.getChoice(TAB_KEYS.solid));
        kaspSwitches.onChoice(TAB_KEYS.solid, box.guard(applySolid));
        applyFrost(kaspSwitches.getChoice(TAB_KEYS.frost));
        kaspSwitches.onChoice(TAB_KEYS.frost, box.guard(applyFrost));
        const look = box.guard(applyLook);
        look(kaspSwitches.getChoice(TAB_KEYS.look));
        kaspSwitches.onChoice(TAB_KEYS.look, look);
        applyEffect(kaspSwitches.getChoice(TAB_KEYS.effect));
        kaspSwitches.onChoice(TAB_KEYS.effect, box.guard(applyEffect));
    });
    return { kaspTabRules: rules, kaspRowLooks: rowLooks };
})();
