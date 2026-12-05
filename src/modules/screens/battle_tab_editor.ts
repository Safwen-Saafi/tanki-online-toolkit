// Isolated-world content script: the battle tab colours editor (build-plan 32b; its look, layout B, build-plan 32e). The settings
// tab's Edit button opens it (kaspTabEditor.open): a window in our garage and lobby glass, in the page's body, with a full
// copy of the real battle tab on the left (extension/data/battle_tab_copy.json, made by scripts/battle-tab-copy/make.mjs, made-up
// names and the game's pictures bundled in extension/battle_tab_copy/), over no map or one of the owner's battle screenshots
// (extension/battle_tab_copy/maps/), and on the right a glass panel showing one part at a time, picked on a rail of three buttons:
// Presets (32d), Colours (with Solid and Frost, 32e) and My row (the look and the effect, 32c). Every change paints the copy only
// (the draft); Save writes the draft to the saved keys in one go, and battle_tab.ts applies them to the real tab. Undo puts the
// draft back to what is saved; closing drops it. While the window is open its keys and clicks stop here, so the game behind never
// gets them. Nothing of it runs in a battle, and nothing runs while it is closed.
// It has a feature box (core/box.ts; called feature here, since box is one of its colours), made at load with nothing to start and
// kept for the window: switched off, the editor closes, as with its close button, and nothing unsaved is saved.
import { kaspRowLooks, kaspTabRules } from '../battle/battle_tab';
import { startBox } from '../core/box';
import { kaspSwitches } from '../core/switches';
import type { KaspFlagGroup, KaspRowLook, KaspTabDirection, KaspTabEffect, KaspTabRules } from '../battle/battle_tab';

// Published by src/modules/screens/battle_tab_editor.ts (build-plan 32b), the battle tab colours editor. open(language, saved) opens
// its window over the settings (saved is called after each Save); close() closes it and drops what is not saved; summary() is what the
// settings panel's card shows (32e): the saved background (a colour or a gradient), allies, enemies, own row, text and box colours as
// CSS, whether everything is the game's own, and for its small own row the row's and the text's colours, the saved look's id (or
// null; settings_tab.ts finds it in kaspRowLooks) and the effect with its name in the language asked.
interface KaspTabEditorSummary {
    readonly swatches: readonly string[];
    readonly gameOwn: boolean;
    readonly own: string;
    readonly text: string;
    readonly look: string | null;
    readonly effect: string | null;
    readonly effectName: string | null;
}

interface KaspTabEditor {
    readonly open: (language: KaspLanguageCode, saved?: () => void) => void;
    readonly close: () => void;
    readonly summary: (language: KaspLanguageCode) => KaspTabEditorSummary;
}

export const kaspTabEditor: KaspTabEditor = (function () {
    'use strict';

    const LOG = '[KI-test][tab-editor]';
    // nothing to start at load: the box is kept for the window, and closes it when it goes off
    const feature = startBox('battle-tab-editor', () => undefined);
    feature.onOff(closeEditor);
    const COPY_FILE = 'data/battle_tab_copy.json';
    // In the copy every extension address starts with this (make.mjs); it becomes the extension's own address here.
    const EXT = '{ext}';
    // What a good key is: battle_tab.ts's rules (kaspTabRules, audit F-71), so the editor reads and saves the keys exactly as
    // a battle reads them.
    const rules: KaspTabRules = kaspTabRules;

    // The saved keys (battle_tab.ts reads them; 32c and 32d read them too). No key = the game's own colour (FALLBACK); the own row
    // with no key follows the allies' colour, and the background with no second colour is one colour, as before the editor.
    const KEYS = {
        bg: 'kasp_tabcolour_bg',
        allies: 'kasp_tabcolour_allies',
        enemies: 'kasp_tabcolour_enemies',
        box: 'kasp_tabcolour_box',
        own: 'kasp_tabcolour_own',
        text: 'kasp_tabcolour_text',
        bg2: 'kasp_tabcolour_bg2',
        dir: 'kasp_tabcolour_dir',
        solid: 'kasp_tabcolour_solid',
        frost: 'kasp_tabcolour_frost',
    } as const;
    // The game's own colours, also in styles/battle_tab.css; change both together. The settings card takes them from summary().
    const FALLBACK = { bg: '#001926', allies: '#00d4ff', enemies: '#fe6666', box: '#1d3650', text: '#ffffff' } as const;
    // The second colour the Gradient tick starts with, before one is picked: a lighter blue of the game's background.
    const FIRST_BG2 = '#003a52';
    const DIRECTIONS = rules.directions;
    type Direction = KaspTabDirection;
    const ARROWS: Record<Direction, string> = { '180deg': '↓', '90deg': '→', '135deg': '↘' };
    // Solid and Frost (32e): the background's strength in percent (the game's own 75), and the blur behind it in px. The draft
    // holds 0 for no frost; the key holds only a frost that is on.
    const GAME_SOLID = rules.gameSolid;
    const isFrostOrOff = (value: number): boolean => value === 0 || rules.isFrost(value);

    // My row look (build-plan 32c): a look from data/row_looks.json (kaspRowLooks, battle_tab.ts) behind the own row and an
    // effect over it. Their keys are locked (32d's presets store them); battle_tab.ts reads them too.
    const LOOK_KEY = 'kasp_tabrow_look';
    const EFFECT_KEY = 'kasp_tabrow_effect';
    const EFFECTS = rules.effects;
    type Effect = KaspTabEffect;
    const KINDS = ['shape', 'flag', 'stamp'] as const;
    type Kind = (typeof KINDS)[number];
    // the flags' groups, a tab each over the flags, in this order
    const GROUPS: readonly KaspFlagGroup[] = ['country', 'region', 'org', 'empire', 'order', 'pirate', 'state'];

    type Plain = 'bg' | 'allies' | 'enemies' | 'box' | 'text';
    // The draft: the colours, and the look and the effect, which Undo and Save cover with them.
    interface Colours {
        readonly bg: string;
        readonly allies: string;
        readonly enemies: string;
        readonly box: string;
        readonly text: string;
        // null: no key (follows the allies' colour)
        readonly own: string | null;
        // null: no gradient
        readonly bg2: string | null;
        readonly dir: Direction;
        // null: no look; an id the looks file does not have is made null once the file is read
        readonly look: string | null;
        // null: no effect
        readonly effect: Effect | null;
        // 0 to 100, the game's 75
        readonly solid: number;
        // 0 (off) or an even 2 to 30
        readonly frost: number;
    }

    const TEXT = {
        title: { EN: 'Battle tab colours', RU: 'Цвета таблицы боя' },
        close: { EN: 'Close', RU: 'Закрыть' },
        closeDrop: { EN: 'Close without saving', RU: 'Закрыть без сохранения' },
        copyNote: { EN: 'Your battle tab, as it will look in a battle (made-up names)', RU: 'Ваша таблица боя, как она будет выглядеть в бою (имена выдуманы)' },
        noCopy: { EN: 'The battle tab copy could not be loaded. The colours still work.', RU: 'Не удалось загрузить копию таблицы боя. Цвета всё равно работают.' },
        colours: { EN: 'Colours', RU: 'Цвета' },
        background: { EN: 'Background', RU: 'Фон' },
        gradient: { EN: 'Gradient', RU: 'Градиент' },
        secondColour: { EN: 'Second colour', RU: 'Второй цвет' },
        direction: { EN: 'Direction', RU: 'Направление' },
        dirNames: {
            EN: { '180deg': 'Top to bottom', '90deg': 'Left to right', '135deg': 'Diagonal' },
            RU: { '180deg': 'Сверху вниз', '90deg': 'Слева направо', '135deg': 'По диагонали' },
        },
        allies: { EN: "Allies' rows", RU: 'Строки союзников' },
        enemies: { EN: "Enemies' rows", RU: 'Строки противников' },
        own: { EN: 'My own row', RU: 'Моя строка' },
        text: { EN: 'Text', RU: 'Текст' },
        box: { EN: 'Augment info box', RU: 'Окно описания устройства' },
        reset: { EN: 'Default', RU: 'Сбросить' },
        undo: { EN: 'Undo', RU: 'Отменить' },
        save: { EN: 'Save', RU: 'Сохранить' },
        saved: { EN: 'Saved', RU: 'Сохранено' },
        notSaved: { EN: 'Not saved yet', RU: 'Ещё не сохранено' },
        presets: { EN: 'Ready-made presets', RU: 'Готовые наборы' },
        myPresets: { EN: 'My presets', RU: 'Мои наборы' },
        atMost: { EN: '3 at most', RU: 'не больше 3' },
        preset: { EN: 'Preset', RU: 'Набор' },
        empty: { EN: 'empty', RU: 'пусто' },
        load: { EN: 'Load', RU: 'Загрузить' },
        saveHere: { EN: 'Save here', RU: 'Сохранить сюда' },
        overwrite: { EN: 'Overwrite', RU: 'Перезаписать' },
        overwriteAsk: { EN: 'Overwrite?', RU: 'Перезаписать?' },
        remove: { EN: 'Remove', RU: 'Удалить' },
        removeAsk: { EN: 'Remove?', RU: 'Удалить?' },
        yes: { EN: 'Yes', RU: 'Да' },
        no: { EN: 'No', RU: 'Нет' },
        look: { EN: 'My row look', RU: 'Вид моей строки' },
        onlyYou: { EN: 'only you see it', RU: 'видите только вы' },
        kinds: {
            EN: { shape: 'Shapes', flag: 'Flags', stamp: 'Fun stamps' },
            RU: { shape: 'Узоры', flag: 'Флаги', stamp: 'Приколы' },
        },
        none: { EN: 'None', RU: 'Нет' },
        groups: {
            EN: { country: 'Countries', region: 'Regions', org: 'Organizations', empire: 'Empires', order: 'Orders', pirate: 'Pirates', state: 'Old states' },
            RU: { country: 'Страны', region: 'Регионы', org: 'Организации', empire: 'Империи', order: 'Ордена', pirate: 'Пираты', state: 'Бывшие страны' },
        },
        flagGroups: { EN: 'Flag groups', RU: 'Группы флагов' },
        search: { EN: 'Search a flag', RU: 'Поиск флага' },
        noFlag: { EN: 'No flag found', RU: 'Флаг не найден' },
        noLooks: { EN: 'The row looks could not be loaded. The colours still work.', RU: 'Не удалось загрузить виды строки. Цвета всё равно работают.' },
        effect: { EN: 'Effect on my row', RU: 'Эффект моей строки' },
        effects: {
            EN: { shine: 'Shine', glow: 'Glow', pulse: 'Pulse', sparkle: 'Sparkle' },
            RU: { shine: 'Блик', glow: 'Свечение', pulse: 'Пульс', sparkle: 'Искры' },
        },
        // 32e: the rail, the maps, Solid and Frost
        parts: {
            EN: { presets: 'Presets', colours: 'Colours', row: 'My row' },
            RU: { presets: 'Наборы', colours: 'Цвета', row: 'Моя строка' },
        },
        mapBehind: { EN: 'Map behind:', RU: 'Карта за таблицей:' },
        maps: {
            EN: { plain: 'Plain', snow: 'Snow', night: 'Night', 'night-2': 'Night 2', sunny: 'Sunny', city: 'City' },
            RU: { plain: 'Без карты', snow: 'Снег', night: 'Ночь', 'night-2': 'Ночь 2', sunny: 'Солнечно', city: 'Город' },
        },
        solid: { EN: 'Solid', RU: 'Плотность' },
        solidHint: { EN: "How much the map shows through the tab. The game's own is 75%.", RU: 'Насколько карта видна сквозь таблицу. В игре — 75%.' },
        frost: { EN: 'Frost', RU: 'Размытие' },
        frostHint: {
            EN: 'Blurs the map behind the tab, so the text reads on any map. Costs some fps while Tab is held; Off costs nothing.',
            RU: 'Размывает карту за таблицей, чтобы текст читался на любой карте. Пока зажат Tab, может снизить FPS; «Выкл.» ничего не стоит.',
        },
        off: { EN: 'Off', RU: 'Выкл.' },
        followsAllies: { EN: 'follows allies', RU: 'как у союзников' },
        advantages: { EN: 'Advantages', RU: 'Преимущества' },
        disadvantages: { EN: 'Disadvantages', RU: 'Недостатки' },
    } as const;

    // ---- the saved colours ----

    const choice = (key: string): string | null => kaspSwitches.getChoice(key);
    const colourOf = (key: string): string | null => rules.colour(choice(key));

    function readSaved(): Colours {
        const look = choice(LOOK_KEY);
        return {
            bg: colourOf(KEYS.bg) ?? FALLBACK.bg,
            allies: colourOf(KEYS.allies) ?? FALLBACK.allies,
            enemies: colourOf(KEYS.enemies) ?? FALLBACK.enemies,
            box: colourOf(KEYS.box) ?? FALLBACK.box,
            text: colourOf(KEYS.text) ?? FALLBACK.text,
            own: colourOf(KEYS.own),
            bg2: colourOf(KEYS.bg2),
            dir: rules.direction(choice(KEYS.dir)) ?? '180deg',
            look: look === '' ? null : look,
            effect: rules.effect(choice(EFFECT_KEY)),
            solid: rules.solid(choice(KEYS.solid)) ?? GAME_SOLID,
            frost: rules.frost(choice(KEYS.frost)) ?? 0,
        };
    }

    const sameColours = (a: Colours, b: Colours): boolean =>
        a.bg === b.bg && a.allies === b.allies && a.enemies === b.enemies && a.box === b.box && a.text === b.text && a.own === b.own &&
        a.bg2 === b.bg2 && (a.bg2 === null || a.dir === b.dir) && a.look === b.look && a.effect === b.effect &&
        a.solid === b.solid && a.frost === b.frost;

    const GAME_OWN: Colours = { ...FALLBACK, own: null, bg2: null, dir: '180deg', look: null, effect: null, solid: GAME_SOLID, frost: 0 };

    // Writes every key; a value equal to its default removes the key, as the colour rows always did.
    function writeSaved(colours: Colours): void {
        const set = (key: string, value: string | null): void => {
            kaspSwitches.setChoice(key, value);
        };
        for (const part of ['bg', 'allies', 'enemies', 'box', 'text'] as const) set(KEYS[part], colours[part] === FALLBACK[part] ? null : colours[part]);
        set(KEYS.own, colours.own);
        set(KEYS.bg2, colours.bg2);
        set(KEYS.dir, colours.bg2 === null || colours.dir === '180deg' ? null : colours.dir);
        set(LOOK_KEY, colours.look);
        set(EFFECT_KEY, colours.effect);
        set(KEYS.solid, colours.solid === GAME_SOLID ? null : String(colours.solid));
        set(KEYS.frost, colours.frost === 0 ? null : String(colours.frost));
    }

    // The background as CSS: one colour or the gradient.
    const backgroundOf = (c: Colours): string => (c.bg2 === null ? c.bg : `linear-gradient(${c.dir}, ${c.bg}, ${c.bg2})`);

    // The six colours of a strip: the background (or its gradient), allies, enemies, own row, text and box.
    const swatchesOf = (c: Colours): string[] => [backgroundOf(c), c.allies, c.enemies, c.own ?? c.allies, c.text, c.box];

    // For the settings panel's card: the saved colours, whether all are the game's (a saved look, effect, Solid or Frost is not: the
    // words say "Your colours"), and what its small own row shows (its colour, the text's, the look's id and the effect).
    function summary(language: KaspLanguageCode): KaspTabEditorSummary {
        const saved = readSaved();
        return {
            swatches: swatchesOf(saved),
            gameOwn: sameColours(saved, GAME_OWN),
            own: saved.own ?? saved.allies,
            text: saved.text,
            look: saved.look,
            effect: saved.effect,
            effectName: saved.effect === null ? null : TEXT.effects[language][saved.effect],
        };
    }

    // ---- the presets (build-plan 32d) ----

    // The ready-made presets (the mockup's eight, owner 2026-12-03): each a whole draft; a part one leaves out is the game's own.
    // A click fills the draft only; Save keeps it.
    const PRESETS: ReadonlyArray<{ readonly name: Readonly<Record<KaspLanguageCode, string>>; readonly c: Colours }> = [
        { name: { EN: 'Game default', RU: 'Как в игре' }, c: GAME_OWN },
        { name: { EN: 'Midnight', RU: 'Полночь' }, c: { ...GAME_OWN, bg: '#05070f', bg2: '#141c3d', allies: '#3d7bff', enemies: '#ff4d6d', own: '#6fa0ff', text: '#e8ecff', box: '#141a33', effect: 'glow' } },
        { name: { EN: 'Neon', RU: 'Неон' }, c: { ...GAME_OWN, bg: '#0a0014', bg2: '#00142a', dir: '90deg', allies: '#00ffc8', enemies: '#ff2fd6', box: '#1a0533', effect: 'shine' } },
        { name: { EN: 'Classic', RU: 'Классический' }, c: { ...GAME_OWN, bg: '#101820', allies: '#2f8cff', enemies: '#ff3b3b', own: '#ffd84a', box: '#1f2b3a' } },
        { name: { EN: 'Royal', RU: 'Королевский' }, c: { ...GAME_OWN, bg: '#120c02', bg2: '#2a1a05', dir: '135deg', allies: '#ffc940', enemies: '#b04bff', own: '#ffd84a', text: '#fff6dc', box: '#2b2010', look: 'shape:crowns', effect: 'shine' } },
        { name: { EN: 'Forest', RU: 'Лес' }, c: { ...GAME_OWN, bg: '#07140c', bg2: '#12301c', allies: '#5bdc6e', enemies: '#ff8a3d', own: '#b6ff5c', text: '#f0fff0', box: '#163222', look: 'shape:camo' } },
        { name: { EN: 'Sunset', RU: 'Закат' }, c: { ...GAME_OWN, bg: '#1a0612', bg2: '#2b1405', dir: '90deg', allies: '#ffb347', enemies: '#ff4f81', own: '#ffd84a', box: '#2a1220', effect: 'pulse' } },
        { name: { EN: 'Mono', RU: 'Монохром' }, c: { ...GAME_OWN, bg: '#111111', allies: '#bbbbbb', enemies: '#777777', own: '#ffffff', box: '#262626' } },
    ];

    // The player's 3 own slots: each a draft as JSON text under its key (locked in 32d). No key is an empty slot; so is a value that
    // is not the locked shape. RESET ALL never removes them (owner, 2026-12-03); only a slot's Remove does. Version 2 (32e) adds
    // solid and frost; a version 1 slot still loads, with the game's 75% and no frost.
    const SLOT_KEYS = ['kasp_tabpreset_1', 'kasp_tabpreset_2', 'kasp_tabpreset_3'] as const;
    const SLOT_VERSION = 2;

    function readSlot(key: string): Colours | null {
        const text = choice(key);
        if (text === null) return null;
        let data: unknown;
        try {
            data = JSON.parse(text);
        } catch {
            return null;
        }
        if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
        const d = data as Record<string, unknown>;
        // a value of the slot read by the battle's rules: a text it checks, or null for anything else
        const asText = (v: unknown): string | null => (typeof v === 'string' ? v : null);
        const colour = (v: unknown): string | null => rules.colour(asText(v));
        const { bg, allies, enemies, box, text: textColour, own, bg2, dir, look, effect } = d;
        const solid = d['v'] === 1 ? GAME_SOLID : d['solid'];
        const frost = d['v'] === 1 ? 0 : d['frost'];
        const made = {
            bg: colour(bg), allies: colour(allies), enemies: colour(enemies), box: colour(box), text: colour(textColour),
            own: colour(own), bg2: colour(bg2), dir: rules.direction(asText(dir)), effect: rules.effect(asText(effect)),
        };
        if ((d['v'] !== 1 && d['v'] !== SLOT_VERSION) || typeof solid !== 'number' || !rules.isSolid(solid) || typeof frost !== 'number' || !isFrostOrOff(frost) ||
            made.bg === null || made.allies === null || made.enemies === null || made.box === null || made.text === null ||
            (own !== null && made.own === null) || (bg2 !== null && made.bg2 === null) || made.dir === null ||
            !(look === null || (typeof look === 'string' && look !== '')) || (effect !== null && made.effect === null)) return null;
        return {
            bg: made.bg, allies: made.allies, enemies: made.enemies, box: made.box, text: made.text,
            own: made.own, bg2: made.bg2, dir: made.dir, look, effect: made.effect, solid, frost,
        };
    }

    function writeSlot(key: string, c: Colours | null): void {
        kaspSwitches.setChoice(key, c === null ? null : JSON.stringify({ v: SLOT_VERSION, ...c }));
    }

    // ---- the copy's data, checked before use ----

    interface CopyNode {
        readonly id: number;
        readonly tag: 'div' | 'img';
        readonly part?: 'bg' | 'allies' | 'enemies' | 'own' | 'text';
        readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
        readonly style: Readonly<Record<string, string>>;
        readonly src?: string;
        readonly children: ReadonlyArray<CopyNode | string>;
    }
    interface BoxText {
        readonly name: string;
        readonly rarity: string | null;
        readonly advantages: readonly string[];
        readonly disadvantages: readonly string[];
    }
    interface CopyFile {
        readonly w: number;
        readonly h: number;
        readonly nodes: readonly CopyNode[];
        readonly pseudo: ReadonlyArray<{ readonly id: number; readonly which: 'before' | 'after'; readonly style: Readonly<Record<string, string>> }>;
        readonly box: { readonly at: { readonly x: number; readonly y: number } } & Readonly<Record<KaspLanguageCode, BoxText>>;
    }

    const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
    const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
    const isStyle = (value: unknown): value is Record<string, string> => isRecord(value) && Object.values(value).every((v) => typeof v === 'string');
    const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((v) => typeof v === 'string');
    const PARTS: ReadonlySet<unknown> = new Set(['bg', 'allies', 'enemies', 'own', 'text']);

    function isNode(value: unknown): value is CopyNode {
        if (!isRecord(value)) return false;
        const box = value['box'];
        return isNumber(value['id']) && (value['tag'] === 'div' || value['tag'] === 'img') &&
            (value['part'] === undefined || PARTS.has(value['part'])) &&
            isRecord(box) && isNumber(box['x']) && isNumber(box['y']) && isNumber(box['w']) && isNumber(box['h']) &&
            isStyle(value['style']) && (value['src'] === undefined || typeof value['src'] === 'string') &&
            Array.isArray(value['children']) && value['children'].every((child) => typeof child === 'string' || isNode(child));
    }

    function isBoxText(value: unknown): value is BoxText {
        return isRecord(value) && typeof value['name'] === 'string' && (value['rarity'] === null || typeof value['rarity'] === 'string') &&
            isStrings(value['advantages']) && isStrings(value['disadvantages']);
    }

    function isCopyFile(value: unknown): value is CopyFile {
        if (!isRecord(value) || value['version'] !== 1 || !isNumber(value['w']) || !isNumber(value['h'])) return false;
        const box = value['box'];
        const pseudo = value['pseudo'];
        return Array.isArray(value['nodes']) && value['nodes'].every(isNode) &&
            Array.isArray(pseudo) && pseudo.every((p: unknown) => isRecord(p) && isNumber(p['id']) && (p['which'] === 'before' || p['which'] === 'after') && isStyle(p['style'])) &&
            isRecord(box) && isRecord(box['at']) && isNumber(box['at']['x']) && isNumber(box['at']['y']) && isBoxText(box['EN']) && isBoxText(box['RU']);
    }

    // Read once, on the first open; a failed read is tried again at the next open.
    let copyFile: Promise<CopyFile | null> | null = null;

    function loadCopy(): Promise<CopyFile | null> {
        if (copyFile !== null) return copyFile;
        const loading = fetch(chrome.runtime.getURL(COPY_FILE))
            .then((response) => (response.ok ? response.json() : null))
            .then((data: unknown) => {
                if (isCopyFile(data)) return data;
                console.warn(`${LOG} ${COPY_FILE} is not a copy this version reads`);
                return null;
            })
            .catch((error: unknown) => {
                console.warn(`${LOG} could not read ${COPY_FILE}:`, error instanceof Error ? error.message : error);
                return null;
            });
        copyFile = loading;
        loading.then((file) => {
            if (file === null) copyFile = null;
        }).catch(() => undefined);
        return loading;
    }

    // ---- drawing the copy ----

    function element(tag: string, className: string, text?: string): HTMLElement {
        const node = document.createElement(tag);
        node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function button(className: string, text: string): HTMLButtonElement {
        const made = document.createElement('button');
        made.type = 'button';
        made.className = `kasp-tab-editor-button ${className}`.trim();
        made.textContent = text;
        return made;
    }

    const extAddress = (value: string): string => value.split(EXT).join(chrome.runtime.getURL(''));
    const copyId = (id: number): string => `kasp-tab-copy-${id}`;

    // One element at the box the probe measured, with the styles that make its look. No game class name goes on it: the game's
    // rules and ours (battle_tab.css) must not reach the copy, whose colours are the draft's.
    function buildNode(node: CopyNode): HTMLElement {
        const made = document.createElement(node.tag);
        made.id = copyId(node.id);
        if (node.part !== undefined) made.dataset['part'] = node.part;
        for (const [name, value] of Object.entries(node.style)) made.style.setProperty(name, extAddress(value));
        const place: Record<string, string> = {
            position: 'absolute', left: `${node.box.x}px`, top: `${node.box.y}px`, width: `${node.box.w}px`, height: `${node.box.h}px`,
            'box-sizing': 'border-box', margin: '0', padding: '0',
        };
        if (node.children.some((child) => typeof child === 'string')) Object.assign(place, { 'line-height': `${node.box.h}px`, 'white-space': 'nowrap' });
        for (const [name, value] of Object.entries(place)) made.style.setProperty(name, value);
        if (made instanceof HTMLImageElement) {
            made.alt = '';
            if (node.src !== undefined) made.src = extAddress(node.src);
        } else {
            for (const child of node.children) made.append(typeof child === 'string' ? document.createTextNode(child) : buildNode(child));
        }
        return made;
    }

    // The pseudo elements, as rules on the copy's own ids (from our bundled file, never from the page).
    function pseudoRules(file: CopyFile): string {
        return file.pseudo.map((p) => {
            const body = Object.entries(p.style).map(([name, value]) => `${name}:${extAddress(value)}`).join(';');
            return `#${copyId(p.id)}::${p.which}{${body}}`;
        }).join('\n');
    }

    // The augment box, as augments.ts draws the battle tab's: the garage box's classes, sized by battle_tab.css.
    const NUMBER_PATTERN = /([<>≤≥]?[+\-−]?\d+(?:[.,]\d+)?%?)/;
    const MARKER_PATTERN = /\{[a-z_]+(?:\|([^{}|]*))?\}/g;
    const FRAME_RANKS: ReadonlySet<string> = new Set(['rare', 'epic', 'legendary', 'exotic']);
    const CONTAINER_RANKS: ReadonlySet<string> = new Set(['rare', 'epic', 'legendary']);

    function icon(className: string, path: string): HTMLImageElement {
        const image = document.createElement('img');
        image.className = className;
        image.alt = '';
        image.src = chrome.runtime.getURL(`icons/${path}`);
        return image;
    }

    function buildBox(file: CopyFile, language: KaspLanguageCode): HTMLElement {
        const text = file.box[language];
        const box = element('div', 'kasp-spec-tooltip kasp-tab-editor-box');
        box.style.left = `${file.box.at.x}px`;
        box.style.top = `${file.box.at.y}px`;
        const rarity = text.rarity;
        if (rarity !== null && FRAME_RANKS.has(rarity)) box.append(icon('kasp-spec-corner-start', `corners/corner_${rarity}.svg`), icon('kasp-spec-corner-end', `corners/corner_${rarity}.svg`));
        if (rarity !== null && CONTAINER_RANKS.has(rarity)) box.append(icon('kasp-spec-container', `containers/${rarity}_container.svg`));
        box.dataset['rarity'] = rarity ?? '';
        box.append(element('div', 'kasp-spec-name', text.name));
        const columns = element('div', 'kasp-spec-columns');
        const column = (kind: 'positive' | 'negative', heading: string, lines: readonly string[]): void => {
            if (lines.length === 0) return;
            const col = element('div', `kasp-spec-col kasp-spec-${kind}`);
            const title = element('div', 'kasp-spec-heading');
            title.append(icon('kasp-spec-sign', kind === 'positive' ? 'corners/advantages.svg' : 'corners/disadvantages.svg'), heading);
            const list = element('ul', 'kasp-spec-lines');
            for (const line of lines) {
                const item = element('li', 'kasp-spec-line');
                // the effect markers as their names only; the numbers marked as the real box marks them
                line.replace(MARKER_PATTERN, (_whole, name: string | undefined) => name ?? '').split(NUMBER_PATTERN).forEach((part, index) => {
                    if (part === '') return;
                    item.append(index % 2 === 1 ? element('span', 'kasp-spec-num', part) : document.createTextNode(part));
                });
                list.append(item);
            }
            col.append(title, list);
            columns.append(col);
        };
        column('positive', TEXT.advantages[language], text.advantages);
        column('negative', TEXT.disadvantages[language], text.disadvantages);
        box.append(columns);
        return box;
    }

    // ---- the window ----

    // The maps behind the copy (32e): the owner's own battle screenshots (1919 x 1079, his name blurred), for the editor's view
    // only; the pick is not saved. Plain is no map.
    const MAPS = ['plain', 'snow', 'night', 'night-2', 'sunny', 'city'] as const;
    type MapId = (typeof MAPS)[number];
    const MAP_SCREEN = { w: 1919, h: 1079 } as const;
    const mapAddress = (map: Exclude<MapId, 'plain'>): string => chrome.runtime.getURL(`battle_tab_copy/maps/${map}.webp`);

    // The side panel's three parts, picked on the rail (the garage's tab column).
    const SIDE_PARTS = ['presets', 'colours', 'row'] as const;
    type SidePart = (typeof SIDE_PARTS)[number];
    type Shape = readonly [string, Readonly<Record<string, string>>];
    const RAIL_ICONS: Record<SidePart, readonly Shape[]> = {
        presets: [
            ['rect', { x: '3', y: '4', width: '18', height: '5', rx: '1.5' }],
            ['rect', { x: '3', y: '11', width: '18', height: '5', rx: '1.5' }],
            ['path', { d: 'M3 19.5h12' }],
        ],
        colours: [
            ['circle', { cx: '12', cy: '12', r: '9' }],
            ['circle', { cx: '8.5', cy: '9.5', r: '1.4', fill: 'currentColor' }],
            ['circle', { cx: '12', cy: '7.5', r: '1.4', fill: 'currentColor' }],
            ['circle', { cx: '15.5', cy: '9.5', r: '1.4', fill: 'currentColor' }],
            ['path', { d: 'M12 21c-2 0-2-3 0-3s3-1 3-3' }],
        ],
        row: [
            ['rect', { x: '2.5', y: '8', width: '19', height: '8', rx: '2' }],
            ['path', { d: 'M6 12h6M16 10.5l1 1.5-1 1.5' }],
        ],
    };

    // A line drawing in the text's colour (its stroke is the stylesheet's).
    function drawing(shapes: readonly Shape[]): SVGSVGElement {
        const space = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(space, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        for (const [tag, attributes] of shapes) {
            const shape = document.createElementNS(space, tag);
            for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
            svg.append(shape);
        }
        return svg;
    }

    interface Open {
        readonly veil: HTMLElement;
        // the removers of its window listeners
        readonly removers: ReadonlyArray<() => void>;
    }
    let open: Open | null = null;

    function openEditor(language: KaspLanguageCode, saved?: () => void): void {
        closeEditor();
        let stored = readSaved();
        let draft: Colours = stored;
        // the second colour picked last, so the Gradient switch off and on again gives it back
        let lastBg2 = draft.bg2 ?? FIRST_BG2;
        let map: MapId = 'plain';
        let part: SidePart = 'presets';

        const veil = element('div', 'kasp-tab-editor-veil');
        const win = element('div', 'kasp-tab-editor kasp-tab-editor-glass kasp-tab-preview');
        win.setAttribute('role', 'dialog');
        win.setAttribute('aria-modal', 'true');
        win.setAttribute('aria-label', TEXT.title[language]);
        veil.append(win);

        // the title bar
        const head = element('div', 'kasp-tab-editor-head');
        const closeButton = button('kasp-tab-editor-small kasp-tab-editor-close', TEXT.close[language]);
        head.append(element('span', 'kasp-tab-editor-title', TEXT.title[language]), element('span', 'kasp-tab-editor-muted', TEXT.copyNote[language]), closeButton);

        // the copy side: the map picker, then the stage with the copy (or the battle screen) in its middle
        const copySide = element('div', 'kasp-tab-editor-copy-side');
        const picker = element('div', 'kasp-tab-editor-maps');
        picker.setAttribute('role', 'radiogroup');
        picker.setAttribute('aria-label', TEXT.mapBehind[language]);
        picker.append(element('span', 'kasp-tab-editor-muted', TEXT.mapBehind[language]));
        const mapButtons = MAPS.map((id): [MapId, HTMLButtonElement] => {
            const made = document.createElement('button');
            made.type = 'button';
            made.className = 'kasp-tab-editor-map';
            made.setAttribute('role', 'radio');
            if (id !== 'plain') made.style.setProperty('background-image', `url("${mapAddress(id)}")`);
            made.append(element('span', '', TEXT.maps[language][id]));
            feature.onElement(made, 'click', () => {
                map = id;
                showMap();
            });
            picker.append(made);
            return [id, made];
        });
        const stage = element('div', 'kasp-tab-editor-stage');
        const frame = element('div', 'kasp-tab-editor-frame');
        // a map that does not load leaves the plain backdrop under it (the stylesheet's second layer)
        const backdrop = element('div', 'kasp-tab-editor-backdrop');
        frame.append(backdrop);
        stage.append(frame);
        copySide.append(picker, stage);

        // the side panel: one part at a time, then Undo and Save
        const side = element('div', 'kasp-tab-editor-side kasp-tab-editor-glass');
        const scroller = element('div', 'kasp-tab-editor-controls');
        const parts: Record<SidePart, HTMLElement> = {
            presets: element('div', 'kasp-tab-editor-part'),
            colours: element('div', 'kasp-tab-editor-part'),
            row: element('div', 'kasp-tab-editor-part'),
        };
        scroller.append(parts.presets, parts.colours, parts.row);
        const refreshers: Array<() => void> = [];

        // a part's title, with a quiet note after it
        const heading = (text: string, note?: string): HTMLElement => {
            const made = element('div', 'kasp-tab-editor-heading');
            made.append(element('span', 'kasp-tab-editor-title', text));
            if (note !== undefined) made.append(element('span', 'kasp-tab-editor-muted', note));
            return made;
        };
        const section = (...children: HTMLElement[]): HTMLElement => {
            const made = element('div', 'kasp-tab-editor-section');
            made.append(...children);
            return made;
        };
        // a rounded switch of a few choices (the kinds, the effects)
        const segment = (label: string): HTMLElement => {
            const made = element('div', 'kasp-tab-editor-seg');
            made.setAttribute('aria-label', label);
            return made;
        };
        const segButton = (text: string): HTMLButtonElement => {
            const made = document.createElement('button');
            made.type = 'button';
            made.textContent = text;
            return made;
        };

        // A strip of a draft's six colours, as on the settings panel's row.
        const strip = (c: Colours): HTMLElement => {
            const made = element('span', 'kasp-tab-editor-strip');
            for (const swatch of swatchesOf(c)) {
                const one = document.createElement('i');
                one.style.setProperty('background', swatch);
                made.append(one);
            }
            return made;
        };
        // A preset or a slot into the draft. A look the looks file does not have (or a file that cannot be read) is no look; the
        // rest loads. While the file is still on its way the look's id is kept, and checked once the file is there (audit F-72).
        const load = (c: Colours): void => {
            if (c.bg2 !== null) lastBg2 = c.bg2;
            change({ ...c, look: c.look !== null && (!looksRead || looks.has(c.look)) ? c.look : null });
        };

        // ---- Presets: the ready-made ones (32d), the one the draft matches with a green edge; then the 3 own slots ----
        const presets = element('div', 'kasp-tab-editor-presets');
        const presetButtons = PRESETS.map((preset): [Colours, HTMLButtonElement] => {
            const made = document.createElement('button');
            made.type = 'button';
            made.className = 'kasp-tab-editor-preset';
            made.append(strip(preset.c), element('span', '', preset.name[language]));
            feature.onElement(made, 'click', () => load(preset.c));
            presets.append(made);
            return [preset.c, made];
        });
        refreshers.push(() => {
            for (const [c, made] of presetButtons) {
                const on = sameColours(draft, c);
                made.classList.toggle('kasp-tab-editor-on', on);
                made.setAttribute('aria-pressed', String(on));
            }
        });

        // My presets: 3 slots, read at the open. "Save here" keeps the draft at once (a slot is its own place, not the battle tab's
        // colours); Overwrite and Remove ask once in the slot's place, so a misclick never loses a kept preset.
        const slotList = element('div', 'kasp-tab-editor-slots');
        parts.presets.append(
            section(heading(TEXT.presets[language]), presets),
            section(heading(TEXT.myPresets[language], TEXT.atMost[language]), slotList),
        );
        SLOT_KEYS.forEach((key, index) => {
            let kept = readSlot(key);
            const slot = element('div', 'kasp-tab-editor-slot kasp-tab-editor-cell');
            slotList.append(slot);
            const name = `${TEXT.preset[language]} ${index + 1}`;
            const small = (text: string, label = `${text}: ${name}`): HTMLButtonElement => {
                const made = button('kasp-tab-editor-small', text);
                made.setAttribute('aria-label', label);
                return made;
            };
            // asking: the question shown in place of the buttons, or null; back: focus the slot's button again after a question
            const render = (asking: 'overwrite' | 'remove' | null, back = false): void => {
                slot.classList.toggle('kasp-tab-editor-full', kept !== null);
                const look = kept === null ? element('span', 'kasp-tab-editor-strip kasp-tab-editor-strip-empty') : strip(kept);
                const label = element('span', 'kasp-tab-editor-slot-name', name);
                if (kept === null) label.append(element('span', 'kasp-tab-editor-muted', ` · ${TEXT.empty[language]}`));
                const actions = element('span', 'kasp-tab-editor-slot-actions');
                slot.replaceChildren(look, label, actions);
                if (asking !== null) {
                    const yes = small(TEXT.yes[language]);
                    const no = small(TEXT.no[language]);
                    actions.append(element('span', 'kasp-tab-editor-muted', asking === 'overwrite' ? TEXT.overwriteAsk[language] : TEXT.removeAsk[language]), yes, no);
                    feature.onElement(yes, 'click', () => {
                        writeSlot(key, asking === 'overwrite' ? draft : null);
                        kept = readSlot(key);
                        render(null, true);
                    });
                    feature.onElement(no, 'click', () => render(null, true));
                    yes.focus();
                    return;
                }
                const loadButton = small(TEXT.load[language]);
                loadButton.disabled = kept === null;
                feature.onElement(loadButton, 'click', () => {
                    if (kept !== null) load(kept);
                });
                const store = small(kept === null ? TEXT.saveHere[language] : TEXT.overwrite[language]);
                feature.onElement(store, 'click', () => {
                    if (kept !== null) {
                        render('overwrite');
                        return;
                    }
                    writeSlot(key, draft);
                    kept = readSlot(key);
                    render(null);
                });
                actions.append(loadButton, store);
                if (back) store.focus();
                if (kept !== null) {
                    const remove = small('✕', `${TEXT.remove[language]}: ${name}`);
                    remove.classList.add('kasp-tab-editor-icon');
                    remove.title = TEXT.remove[language];
                    feature.onElement(remove, 'click', () => render('remove'));
                    actions.append(remove);
                }
            };
            render(null);
        });

        // ---- Colours: a glass cell each (a big chip with the browser's picker under it, the name and the code, ↺ for Default) ----
        const colourInput = (label: string): HTMLInputElement => {
            const input = document.createElement('input');
            input.type = 'color';
            input.setAttribute('aria-label', label);
            return input;
        };
        const chipOf = (input: HTMLInputElement, extra = ''): HTMLElement => {
            const chip = element('label', `kasp-tab-editor-chip ${extra}`.trim());
            chip.append(input);
            return chip;
        };
        interface Cell {
            readonly cell: HTMLElement;
            readonly input: HTMLInputElement;
            readonly chip: HTMLElement;
            readonly code: HTMLElement;
            readonly reset: HTMLButtonElement;
        }
        const colourCell = (label: string): Cell => {
            const input = colourInput(label);
            const chip = chipOf(input);
            const name = element('span', 'kasp-tab-editor-colour-name', label);
            const code = element('small', '');
            name.append(code);
            const reset = button('kasp-tab-editor-icon', '↺');
            reset.title = TEXT.reset[language];
            reset.setAttribute('aria-label', `${TEXT.reset[language]}: ${label}`);
            const cell = element('div', 'kasp-tab-editor-colour kasp-tab-editor-cell');
            cell.append(chip, name, reset);
            return { cell, input, chip, code, reset };
        };
        const showColour = (made: Cell, value: string, words = value): void => {
            made.input.value = value;
            made.chip.style.setProperty('background', value);
            made.code.textContent = words;
        };
        const colours = element('div', 'kasp-tab-editor-colours');

        // the background, then its Gradient line: a round switch, the second colour and the three directions
        const bgCell = colourCell(TEXT.background[language]);
        const gradient = element('div', 'kasp-tab-editor-gradient');
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'kasp-tab-editor-toggle';
        toggle.setAttribute('role', 'switch');
        toggle.setAttribute('aria-label', TEXT.gradient[language]);
        const bg2Input = colourInput(TEXT.secondColour[language]);
        const bg2Chip = chipOf(bg2Input, 'kasp-tab-editor-chip-small');
        const directions = element('div', 'kasp-tab-editor-directions');
        directions.setAttribute('role', 'radiogroup');
        directions.setAttribute('aria-label', TEXT.direction[language]);
        const dirButtons = DIRECTIONS.map((dir): [Direction, HTMLButtonElement] => {
            const made = button('kasp-tab-editor-icon', ARROWS[dir]);
            made.title = TEXT.dirNames[language][dir];
            made.setAttribute('role', 'radio');
            made.setAttribute('aria-label', TEXT.dirNames[language][dir]);
            feature.onElement(made, 'click', () => change({ ...draft, dir }));
            directions.append(made);
            return [dir, made];
        });
        gradient.append(toggle, element('span', '', TEXT.gradient[language]), bg2Chip, directions);
        colours.append(bgCell.cell, gradient);
        feature.onElement(bgCell.input, 'input', () => change({ ...draft, bg: bgCell.input.value.toLowerCase() }));
        feature.onElement(bg2Input, 'input', () => {
            lastBg2 = bg2Input.value.toLowerCase();
            change({ ...draft, bg2: lastBg2 });
        });
        feature.onElement(toggle, 'click', () => change({ ...draft, bg2: draft.bg2 === null ? lastBg2 : null }));
        feature.onElement(bgCell.reset, 'click', () => change({ ...draft, bg: FALLBACK.bg, bg2: null, dir: '180deg' }));
        refreshers.push(() => {
            showColour(bgCell, draft.bg);
            const on = draft.bg2 !== null;
            toggle.setAttribute('aria-checked', String(on));
            toggle.classList.toggle('kasp-tab-editor-on', on);
            gradient.classList.toggle('kasp-tab-editor-off', !on);
            bg2Input.value = draft.bg2 ?? lastBg2;
            bg2Chip.style.setProperty('background', draft.bg2 ?? lastBg2);
            bg2Input.disabled = !on;
            for (const [dir, made] of dirButtons) {
                made.disabled = !on;
                made.setAttribute('aria-checked', String(dir === draft.dir));
                made.classList.toggle('kasp-tab-editor-on', dir === draft.dir);
            }
            bgCell.reset.disabled = draft.bg === FALLBACK.bg && draft.bg2 === null;
        });

        // the plain colours, and the own row, which follows the allies' colour until one is picked
        const plain = (part: Exclude<Plain, 'bg'>, label: string): void => {
            const made = colourCell(label);
            feature.onElement(made.input, 'input', () => change({ ...draft, [part]: made.input.value.toLowerCase() }));
            feature.onElement(made.reset, 'click', () => change({ ...draft, [part]: FALLBACK[part] }));
            refreshers.push(() => {
                showColour(made, draft[part]);
                made.reset.disabled = draft[part] === FALLBACK[part];
            });
            colours.append(made.cell);
        };
        plain('allies', TEXT.allies[language]);
        plain('enemies', TEXT.enemies[language]);
        const ownCell = colourCell(TEXT.own[language]);
        feature.onElement(ownCell.input, 'input', () => {
            const value = ownCell.input.value.toLowerCase();
            change({ ...draft, own: value === draft.allies ? null : value });
        });
        feature.onElement(ownCell.reset, 'click', () => change({ ...draft, own: null }));
        refreshers.push(() => {
            showColour(ownCell, draft.own ?? draft.allies, draft.own ?? TEXT.followsAllies[language]);
            ownCell.reset.disabled = draft.own === null;
        });
        colours.append(ownCell.cell);
        plain('text', TEXT.text[language]);
        plain('box', TEXT.box[language]);

        // Solid and Frost (32e), each a slider in a cell with its value and a short hint
        const slider = (name: string, hint: string, range: { min: number; max: number; step: number }, value: (c: Colours) => number,
            words: (n: number) => string, set: (n: number) => Colours): HTMLElement => {
            const cell = element('label', 'kasp-tab-editor-slider kasp-tab-editor-cell');
            const shown = element('span', 'kasp-tab-editor-value');
            const input = document.createElement('input');
            input.type = 'range';
            input.min = String(range.min);
            input.max = String(range.max);
            input.step = String(range.step);
            feature.onElement(input, 'input', () => change(set(Number(input.value))));
            cell.append(element('span', '', name), shown, input, element('small', '', hint));
            refreshers.push(() => {
                input.value = String(value(draft));
                shown.textContent = words(value(draft));
            });
            return cell;
        };
        const solid = slider(TEXT.solid[language], TEXT.solidHint[language], { min: 0, max: 100, step: 5 }, (c) => c.solid,
            (n) => `${n}%`, (n) => ({ ...draft, solid: n }));
        const frost = slider(TEXT.frost[language], TEXT.frostHint[language], { min: 0, max: 30, step: 2 }, (c) => c.frost,
            (n) => (n === 0 ? TEXT.off[language] : `${n} px`), (n) => ({ ...draft, frost: n }));
        parts.colours.append(section(heading(TEXT.colours[language]), colours), section(heading(TEXT.background[language]), solid, frost));

        // ---- My row: the look (32c), the three kinds, a search over the flags, and the kind's tiles, each a small own row with
        // that look, None first. The looks come from their file (kaspRowLooks, read once); until it is read the part is
        // empty, and if it cannot be read a line says so, while the colours and the effect work as ever. Then the effect. ----
        let looks = new Map<string, KaspRowLook>();
        // whether the file's answer came (the looks, or that it cannot be read)
        let looksRead = false;
        const lookPart = element('div', 'kasp-tab-editor-section');
        lookPart.append(heading(TEXT.look[language], TEXT.onlyYou[language]));
        // the saved look's tile in sight, the first time the part is shown once the tiles are there
        let lookInSight: (() => void) | null = null;

        // the look shown as picked: the draft's, or None for an id the file does not have
        const drawnLook = (): KaspRowLook | undefined => (draft.look === null ? undefined : looks.get(draft.look));
        const plainText = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

        function buildLooks(list: readonly KaspRowLook[]): void {
            looks = new Map(list.map((look) => [look.id, look]));
            looksRead = true;
            // a saved look the file no longer has (a flag dropped from the set) is no look; so is a look loaded from a preset or a
            // slot before the file was read
            if (stored.look !== null && !looks.has(stored.look)) stored = { ...stored, look: null };
            if (draft.look !== null && !looks.has(draft.look)) draft = { ...draft, look: null };
            let shown: Kind = (stored.look === null ? undefined : looks.get(stored.look)?.kind) ?? 'shape';
            // the flags' group shown: the saved flag's, else Countries
            let group: KaspFlagGroup = (stored.look === null ? undefined : looks.get(stored.look)?.group) ?? 'country';

            const kinds = segment(TEXT.look[language]);
            const kindButtons = KINDS.map((kind): [Kind, HTMLButtonElement] => {
                const made = segButton(TEXT.kinds[language][kind]);
                feature.onElement(made, 'click', () => {
                    shown = kind;
                    show();
                });
                kinds.append(made);
                return [kind, made];
            });
            // the flags' group tabs, shown with Flags only; a click shows that group from its top, and clears the search
            const groups = segment(TEXT.flagGroups[language]);
            groups.classList.add('kasp-tab-editor-groups');
            const groupButtons = GROUPS.map((g): [KaspFlagGroup, HTMLButtonElement] => {
                const made = segButton(TEXT.groups[language][g]);
                feature.onElement(made, 'click', () => {
                    group = g;
                    search.value = '';
                    filter();
                    grid.scrollTop = 0;
                });
                groups.append(made);
                return [g, made];
            });
            const search = document.createElement('input');
            search.type = 'search';
            search.className = 'kasp-tab-editor-search';
            search.placeholder = TEXT.search[language];
            search.setAttribute('aria-label', TEXT.search[language]);
            search.spellcheck = false;
            const grid = element('div', 'kasp-tab-editor-looks');
            const noFlag = element('div', 'kasp-tab-editor-note', TEXT.noFlag[language]);
            lookPart.append(kinds, groups, search, grid, noFlag);

            const tileIds = new Map<HTMLButtonElement, string | null>();
            const tile = (id: string | null, name: string, layers: string): HTMLButtonElement => {
                const made = document.createElement('button');
                made.type = 'button';
                made.className = 'kasp-tab-editor-look';
                made.title = name;
                made.setAttribute('aria-label', name);
                made.dataset['find'] = plainText(name);
                const picture = document.createElement('i');
                picture.style.setProperty('background', layers);
                made.append(picture, element('span', '', name));
                feature.onElement(made, 'click', () => change({ ...draft, look: id }));
                tileIds.set(made, id);
                return made;
            };
            const noneTile = tile(null, TEXT.none[language], 'none');
            // each kind's tiles are made the first time it is shown, so the flags' pictures load only when Flags is opened; the
            // flags A to Z in the game's language, each marked with its group
            const tiles = new Map<Kind, HTMLButtonElement[]>();
            const sorter = new Intl.Collator(language === 'RU' ? 'ru' : 'en');
            const tilesOf = (kind: Kind): HTMLButtonElement[] => {
                let made = tiles.get(kind);
                if (made === undefined) {
                    const ofKind = list.filter((look) => look.kind === kind);
                    if (kind === 'flag') ofKind.sort((a, b) => sorter.compare(a.name[language], b.name[language]));
                    made = ofKind.map((look) => {
                        const one = tile(look.id, look.name[language], look.layers);
                        if (look.group !== undefined) one.dataset['group'] = look.group;
                        return one;
                    });
                    tiles.set(kind, made);
                }
                return made;
            };
            // Flags show the group's tiles; while a search is typed, the hits from every group, and no group tab is lit.
            const filter = (): void => {
                const words = plainText(search.value.trim());
                let any = false;
                for (const made of tilesOf('flag')) {
                    const hit = words === '' ? made.dataset['group'] === group : (made.dataset['find'] ?? '').includes(words);
                    made.hidden = !hit;
                    any ||= hit;
                }
                noFlag.hidden = any;
                for (const [g, made] of groupButtons) {
                    const on = words === '' && g === group;
                    made.classList.toggle('kasp-tab-editor-on', on);
                    made.setAttribute('aria-pressed', String(on));
                }
            };
            feature.onElement(search, 'input', filter);
            const refreshTiles = (): void => {
                const on = drawnLook()?.id ?? null;
                for (const [made, id] of tileIds) {
                    made.classList.toggle('kasp-tab-editor-on', id === on);
                    made.setAttribute('aria-pressed', String(id === on));
                }
                // a dot on the group tab that holds the picked flag
                const pickedGroup = drawnLook()?.group;
                for (const [g, made] of groupButtons) made.classList.toggle('kasp-tab-editor-dot', g === pickedGroup);
            };
            refreshers.push(refreshTiles);
            const show = (): void => {
                for (const [kind, made] of kindButtons) {
                    made.classList.toggle('kasp-tab-editor-on', kind === shown);
                    made.setAttribute('aria-pressed', String(kind === shown));
                }
                search.hidden = shown !== 'flag';
                groups.hidden = shown !== 'flag';
                grid.replaceChildren(noneTile, ...tilesOf(shown));
                if (shown === 'flag') filter();
                else noFlag.hidden = true;
                refreshTiles();
                grid.scrollTop = 0;
            };
            show();
            lookInSight = (): void => {
                const picked = [...tileIds].find(([made, id]) => id !== null && id === stored.look && made.isConnected)?.[0];
                if (picked !== undefined) grid.scrollTop = picked.offsetTop - (grid.clientHeight - picked.offsetHeight) / 2;
            };
            if (part === 'row') {
                lookInSight();
                lookInSight = null;
            }
        }

        // Effect on my row: None and the four effects.
        const effects = segment(TEXT.effect[language]);
        effects.setAttribute('role', 'radiogroup');
        const effectButtons = [null, ...EFFECTS].map((effect): [Effect | null, HTMLButtonElement] => {
            const made = segButton(effect === null ? TEXT.none[language] : TEXT.effects[language][effect]);
            made.setAttribute('role', 'radio');
            feature.onElement(made, 'click', () => change({ ...draft, effect }));
            effects.append(made);
            return [effect, made];
        });
        parts.row.append(lookPart, section(heading(TEXT.effect[language]), effects));
        refreshers.push(() => {
            for (const [effect, made] of effectButtons) {
                made.setAttribute('aria-checked', String(effect === draft.effect));
                made.classList.toggle('kasp-tab-editor-on', effect === draft.effect);
            }
        });

        // Undo and Save at the panel's foot, with the line (and its dot) saying whether the draft is saved
        const foot = element('div', 'kasp-tab-editor-foot');
        const state = element('span', 'kasp-tab-editor-state');
        state.setAttribute('role', 'status');
        const undo = button('', TEXT.undo[language]);
        const save = button('kasp-tab-editor-save', TEXT.save[language]);
        foot.append(state, undo, save);
        feature.onElement(undo, 'click', () => change(stored));
        feature.onElement(save, 'click', () => {
            writeSaved(draft);
            stored = readSaved();
            draft = stored;
            paint();
            saved?.();
        });
        refreshers.push(() => {
            const dirty = !sameColours(draft, stored);
            undo.disabled = !dirty;
            save.disabled = !dirty;
            state.textContent = dirty ? TEXT.notSaved[language] : TEXT.saved[language];
            state.classList.toggle('kasp-tab-editor-dirty', dirty);
            closeButton.textContent = dirty ? TEXT.closeDrop[language] : TEXT.close[language];
        });
        side.append(scroller, foot);

        // the rail on the right edge: a square glass button per part, the open one with a gold edge
        const rail = element('div', 'kasp-tab-editor-rail');
        rail.setAttribute('role', 'tablist');
        rail.setAttribute('aria-orientation', 'vertical');
        const railButtons = SIDE_PARTS.map((id): [SidePart, HTMLButtonElement] => {
            const made = document.createElement('button');
            made.type = 'button';
            made.className = 'kasp-tab-editor-rail-button kasp-tab-editor-glass';
            made.setAttribute('role', 'tab');
            made.append(drawing(RAIL_ICONS[id]), element('span', '', TEXT.parts[language][id]));
            feature.onElement(made, 'click', () => {
                part = id;
                showPart();
            });
            rail.append(made);
            return [id, made];
        });
        function showPart(): void {
            for (const [id, made] of railButtons) {
                made.classList.toggle('kasp-tab-editor-on', id === part);
                made.setAttribute('aria-selected', String(id === part));
            }
            for (const id of SIDE_PARTS) parts[id].hidden = id !== part;
            scroller.scrollTop = 0;
            if (part === 'row' && lookInSight !== null) {
                lookInSight();
                lookInSight = null;
            }
        }

        const body = element('div', 'kasp-tab-editor-body');
        body.append(copySide, side, rail);
        win.append(head, body);

        // The draft as variables on the window, which its stylesheet gives the copy and the box; the controls show it.
        function paint(): void {
            const style = win.style;
            style.setProperty('--kasp-ed-bg', draft.bg);
            style.setProperty('--kasp-ed-bg2', draft.bg2 ?? draft.bg);
            style.setProperty('--kasp-ed-dir', draft.dir);
            style.setProperty('--kasp-ed-allies', draft.allies);
            style.setProperty('--kasp-ed-enemies', draft.enemies);
            style.setProperty('--kasp-ed-own', draft.own ?? draft.allies);
            style.setProperty('--kasp-ed-text', draft.text);
            style.setProperty('--kasp-ed-box', draft.box);
            style.setProperty('--kasp-ed-solid', `${draft.solid}%`);
            style.setProperty('--kasp-ed-frost', draft.frost === 0 ? 'none' : `blur(${draft.frost}px)`);
            // the look and the effect as battle_tab.ts marks the root element, so battle_tab.css's rules draw the copy's own row;
            // the variable is always set here, so the saved look on the root element never shows through
            const look = drawnLook();
            style.setProperty('--kasp-tab-look', look?.layers ?? 'none');
            if (look === undefined) delete win.dataset['kaspTabLook'];
            else win.dataset['kaspTabLook'] = look.kind;
            if (draft.effect === null) delete win.dataset['kaspTabEffect'];
            else win.dataset['kaspTabEffect'] = draft.effect;
            for (const refresh of refreshers) refresh();
        }
        function change(next: Colours): void {
            draft = next;
            paint();
        }
        paint();
        showPart();

        kaspRowLooks.load().then(feature.guard((list: readonly KaspRowLook[] | null) => {
            if (open?.veil !== veil) return;
            if (list === null) {
                lookPart.append(element('div', 'kasp-tab-editor-missing', TEXT.noLooks[language]));
                // as before the answer: a look loaded meanwhile is no look; the saved one stays as it is
                looksRead = true;
                if (draft.look !== null && draft.look !== stored.look) change({ ...draft, look: null });
                return;
            }
            buildLooks(list);
            paint();
        })).catch(() => undefined);

        // The copy in the stage's middle, scaled down to fit, never up. Plain: the tab alone. A map: the whole battle screen
        // (1919 x 1079), the tab centred on it across and up-down, as the game shows it.
        let fit = (): void => undefined;
        function showMap(): void {
            for (const [id, made] of mapButtons) {
                made.classList.toggle('kasp-tab-editor-on', id === map);
                made.setAttribute('aria-checked', String(id === map));
            }
            if (map === 'plain') backdrop.style.removeProperty('--kasp-ed-map');
            else backdrop.style.setProperty('--kasp-ed-map', `url("${mapAddress(map)}")`);
            fit();
        }
        showMap();
        loadCopy().then(feature.guard((file: CopyFile | null) => {
            if (open?.veil !== veil) return;
            if (file === null) {
                frame.replaceWith(element('div', 'kasp-tab-editor-missing', TEXT.noCopy[language]));
                return;
            }
            const rules = element('style', '');
            rules.textContent = pseudoRules(file);
            const copy = element('div', 'kasp-tab-editor-copy');
            copy.style.width = `${file.w}px`;
            copy.style.height = `${file.h}px`;
            for (const node of file.nodes) copy.append(buildNode(node));
            copy.append(buildBox(file, language));
            const scaled = element('div', 'kasp-tab-editor-scale');
            scaled.append(copy);
            frame.append(rules, scaled);
            fit = (): void => {
                const room = stage.getBoundingClientRect();
                const screen = map === 'plain'
                    ? { w: file.w, h: file.h, x: 0, y: 0 }
                    : { w: MAP_SCREEN.w, h: MAP_SCREEN.h, x: (MAP_SCREEN.w - file.w) / 2, y: (MAP_SCREEN.h - file.h) / 2 };
                const scale = Math.max(0.1, Math.min(1, room.width / screen.w, room.height / screen.h));
                frame.style.width = `${screen.w * scale}px`;
                frame.style.height = `${screen.h * scale}px`;
                scaled.style.left = `${screen.x * scale}px`;
                scaled.style.top = `${screen.y * scale}px`;
                scaled.style.transform = `scale(${scale})`;
            };
            fit();
        })).catch(() => undefined);

        // Its clicks and keys stop here, so the game behind never gets them. A click on the veil, started on the veil, closes it
        // (a drag from inside to outside does not); Escape closes it. Other keys keep their own use inside the window (Tab, Space
        // and Enter on a button, the colour picker), only the game does not get them.
        let downOnVeil = false;
        feature.onElement(veil, 'pointerdown', (event) => {
            downOnVeil = event.target === veil;
        });
        for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'contextmenu']) {
            feature.onElement(veil, kind, (event) => event.stopPropagation());
        }
        feature.onElement(veil, 'click', (event) => {
            if (event.target === veil && downOnVeil) closeEditor();
        });
        feature.onElement(closeButton, 'click', closeEditor);
        const onKey = (event: KeyboardEvent): void => {
            event.stopImmediatePropagation();
            if (event.type === 'keydown' && event.key === 'Escape') {
                event.preventDefault();
                closeEditor();
            }
        };
        // The wheel (owner 2026-12-03: the settings behind scrolled). Stopping the event's way to the game is not enough: scrolling
        // is the browser's own default action, and where the part under the mouse cannot scroll (the copy, the title bar, a list at
        // its end) the browser passes the scroll on to the page behind. So while the window is open the wheel is taken first on the
        // window: the game never gets it, and it scrolls only a list of the window that can still move that way, nothing else.
        const canScroll = (from: EventTarget | null, dy: number, dx: number): boolean => {
            for (let node = from instanceof Element ? from : null; node !== null && node !== veil; node = node.parentElement) {
                const style = getComputedStyle(node);
                const down = (style.overflowY === 'auto' || style.overflowY === 'scroll') && (dy > 0
                    ? node.scrollTop + node.clientHeight < node.scrollHeight - 1
                    : dy < 0 && node.scrollTop > 0);
                const across = (style.overflowX === 'auto' || style.overflowX === 'scroll') && (dx > 0
                    ? node.scrollLeft + node.clientWidth < node.scrollWidth - 1
                    : dx < 0 && node.scrollLeft > 0);
                if (down || across) return true;
            }
            return false;
        };
        const onWheel = (event: WheelEvent): void => {
            event.stopImmediatePropagation();
            if (!canScroll(event.target, event.deltaY, event.deltaX)) event.preventDefault();
        };
        const onResize = (): void => fit();
        const removers = [
            ...['keydown', 'keyup', 'keypress'].map((kind) => feature.listen(window, kind, onKey, true)),
            feature.listen(window, 'wheel', onWheel, { capture: true, passive: false }),
            feature.listen(window, 'resize', onResize),
        ];
        open = { veil, removers };
        document.body.append(veil);
        fit();
        closeButton.focus();
    }

    // Closing drops the draft: nothing was saved but by Save.
    function closeEditor(): void {
        if (open === null) return;
        const { veil, removers } = open;
        open = null;
        for (const remove of removers) remove();
        veil.remove();
    }

    return { open: openEditor, close: closeEditor, summary };
})();
