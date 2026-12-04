// Isolated-world content script for the battle tab's coloured icons (build-plan 18c, split in two by 18e) and the battle tab's own
// colours (build-plan 22). The colours are a stylesheet (extension/styles/battle_tab.css), which the manifest always loads, so this
// script only switches it and hands it the player's colours: while an icon switch is off, it puts that switch's attribute on the
// page's root element, and its colour rules apply only without it, so the game's own icons show; while "Own colours" is on, it
// marks the root element and writes the picked colours as variables there.
(function () {
    'use strict';

    // The switch key, and the attribute that turns its colour rules off: the protection icons and their marker, then the
    // players' turret icons.
    const SWITCHES = [
        { key: 'kasp_protectioncolours', plain: 'data-kasp-plain-protections' },
        { key: 'kasp_turretcolours', plain: 'data-kasp-plain-turrets' },
    ] as const;

    // The user's switches, set in the extension's settings tab: read at start, and the switch service (src/modules/switches.ts)
    // calls back with every change, so it applies at once. Without the service every switch counts as on.
    for (const { key, plain } of SWITCHES) {
        const apply = (on: boolean): void => {
            document.documentElement.toggleAttribute(plain, !on);
        };
        apply(window.kaspSwitches?.isOn(key) ?? true);
        window.kaspSwitches?.onChange(key, apply);
    }

    // The battle tab's own colours (owner, 2026-11-11): while the switch is on, the root element carries data-kasp-tab-colours and
    // the stylesheet gives the Tab screen these colours; each saved one is written as a variable on the root element, and one
    // not saved, or not a #rrggbb colour, leaves the stylesheet's fallback (the game's own). Only on a change: nothing watches.
    const TAB_SWITCH = 'kasp_tabcolours';
    // The own row, the text and the background's second colour came with the editor (build-plan 32b). The text and the second
    // colour also mark the root element (mark), so their rules apply only while one is saved and the tab is the game's own until then.
    const TAB_COLOURS: ReadonlyArray<{ key: string; variable: string; mark?: string }> = [
        { key: 'kasp_tabcolour_bg', variable: '--kasp-tab-bg' },
        { key: 'kasp_tabcolour_allies', variable: '--kasp-tab-allies' },
        { key: 'kasp_tabcolour_enemies', variable: '--kasp-tab-enemies' },
        { key: 'kasp_tabcolour_box', variable: '--kasp-tab-box' },
        { key: 'kasp_tabcolour_own', variable: '--kasp-tab-own' },
        { key: 'kasp_tabcolour_text', variable: '--kasp-tab-text', mark: 'data-kasp-tab-text' },
        { key: 'kasp_tabcolour_bg2', variable: '--kasp-tab-bg2', mark: 'data-kasp-tab-gradient' },
    ];
    const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
    // The gradient's direction: top to bottom, left to right, or the diagonal; anything else is no key (top to bottom).
    const TAB_DIRECTION = 'kasp_tabcolour_dir';
    const DIRECTIONS: ReadonlySet<string> = new Set(['180deg', '90deg', '135deg']);

    const ownColours = (on: boolean): void => {
        document.documentElement.toggleAttribute('data-kasp-tab-colours', on);
    };
    ownColours(window.kaspSwitches?.isOn(TAB_SWITCH) ?? true);
    window.kaspSwitches?.onChange(TAB_SWITCH, ownColours);
    for (const { key, variable, mark } of TAB_COLOURS) {
        const apply = (value: string | null): void => {
            const style = document.documentElement.style;
            const good = value !== null && HEX_COLOUR.test(value);
            if (good) style.setProperty(variable, value);
            else style.removeProperty(variable);
            if (mark !== undefined) document.documentElement.toggleAttribute(mark, good);
        };
        apply(window.kaspSwitches?.getChoice(key) ?? null);
        window.kaspSwitches?.onChoice(key, apply);
    }
    const applyDirection = (value: string | null): void => {
        const style = document.documentElement.style;
        if (value !== null && DIRECTIONS.has(value)) style.setProperty('--kasp-tab-dir', value);
        else style.removeProperty('--kasp-tab-dir');
    };
    applyDirection(window.kaspSwitches?.getChoice(TAB_DIRECTION) ?? null);
    window.kaspSwitches?.onChoice(TAB_DIRECTION, applyDirection);

    // Solid and Frost (build-plan 32e). Solid is how solid the background is, a whole 0 to 100 (no key: the game's 75%); Frost blurs
    // the battle behind the tab, an even 2 to 30 px (no key: off). A bad key is no key. Frost also marks the root element, so the
    // stylesheet's blur exists only while one is saved: off costs nothing.
    const TAB_SOLID = 'kasp_tabcolour_solid';
    const TAB_FROST = 'kasp_tabcolour_frost';
    const applySolid = (value: string | null): void => {
        const style = document.documentElement.style;
        const solid = Number(value);
        if (value !== null && /^\d{1,3}$/.test(value) && solid <= 100) style.setProperty('--kasp-tab-solid', `${solid}%`);
        else style.removeProperty('--kasp-tab-solid');
    };
    applySolid(window.kaspSwitches?.getChoice(TAB_SOLID) ?? null);
    window.kaspSwitches?.onChoice(TAB_SOLID, applySolid);
    const applyFrost = (value: string | null): void => {
        const root = document.documentElement;
        const frost = Number(value);
        const good = value !== null && /^\d{1,2}$/.test(value) && frost >= 2 && frost <= 30 && frost % 2 === 0;
        if (good) root.style.setProperty('--kasp-tab-frost', `${frost}px`);
        else root.style.removeProperty('--kasp-tab-frost');
        root.toggleAttribute('data-kasp-tab-frost', good);
    };
    applyFrost(window.kaspSwitches?.getChoice(TAB_FROST) ?? null);
    window.kaspSwitches?.onChoice(TAB_FROST, applyFrost);

    // My row look (build-plan 32c): a look behind the player's own row and an effect over it. The looks are in a bundled file, read
    // once, the first time one is needed (at start, or when the player picks one), never in a battle's frames. A saved look writes
    // its layers as --kasp-tab-look and its kind as data-kasp-tab-look on the root element; the effect is data-kasp-tab-effect. The
    // stylesheet draws them on the own row, only while "Own colours" is on. A look the file does not have, or a broken file, is no
    // look; any other effect is none.
    const LOOK_KEY = 'kasp_tabrow_look';
    const EFFECT_KEY = 'kasp_tabrow_effect';
    const LOOKS_FILE = 'data/row_looks.json';
    // in the file every extension address starts with this
    const EXT = '{ext}';
    const KINDS: ReadonlySet<string> = new Set(['shape', 'flag', 'stamp']);
    const FLAG_GROUPS: ReadonlySet<string> = new Set(['country', 'region', 'org', 'empire', 'order', 'pirate', 'state']);
    const EFFECTS: ReadonlySet<string> = new Set(['shine', 'glow', 'pulse', 'sparkle']);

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
    window.kaspRowLooks = rowLooks;

    // a newer pick wins over a file read still on its way for an older one
    let lookTurn = 0;
    const applyLook = (id: string | null): void => {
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
        void rowLooks.load().then((looks) => {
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
    applyLook(window.kaspSwitches?.getChoice(LOOK_KEY) ?? null);
    window.kaspSwitches?.onChoice(LOOK_KEY, applyLook);

    const applyEffect = (value: string | null): void => {
        if (value !== null && EFFECTS.has(value)) document.documentElement.setAttribute('data-kasp-tab-effect', value);
        else document.documentElement.removeAttribute('data-kasp-tab-effect');
    };
    applyEffect(window.kaspSwitches?.getChoice(EFFECT_KEY) ?? null);
    window.kaspSwitches?.onChoice(EFFECT_KEY, applyEffect);
})();
