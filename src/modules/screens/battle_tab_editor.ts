// Isolated-world content script: the battle tab colours editor (build-plan 32b, the owner's pick B). The settings tab's "Edit
// colours…" button opens it (window.kaspTabEditor.open): a glass window over the settings, in the page's body, with a full copy of
// the real battle tab on the left (extension/data/battle_tab_copy.json, made by scripts/battle-tab-copy/make.mjs, made-up names and
// the game's pictures bundled in extension/battle_tab_copy/) and the colours on the right. Every change paints the copy only (the
// draft); Save writes the draft to the saved keys in one go, and battle_tab.ts applies them to the real tab. Undo puts the draft
// back to what is saved; closing drops it. Under the colours, "My row look" and "Effect on my row" (build-plan 32c) are part of the
// same draft. While the window is open its keys and clicks stop here, so the game behind never gets them. Nothing of it runs in a
// battle, and nothing runs while it is closed.
(function () {
    'use strict';

    const LOG = '[KI-test][tab-editor]';
    const COPY_FILE = 'data/battle_tab_copy.json';
    // In the copy every extension address starts with this (make.mjs); it becomes the extension's own address here.
    const EXT = '{ext}';
    const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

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
    } as const;
    // The game's own colours, also in settings_tab.ts and styles/battle_tab.css; change all three together.
    const FALLBACK = { bg: '#001926', allies: '#00d4ff', enemies: '#fe6666', box: '#1d3650', text: '#ffffff' } as const;
    // The second colour the Gradient tick starts with, before one is picked: a lighter blue of the game's background.
    const FIRST_BG2 = '#003a52';
    const DIRECTIONS = ['180deg', '90deg', '135deg'] as const;
    type Direction = (typeof DIRECTIONS)[number];
    const ARROWS: Record<Direction, string> = { '180deg': '↓', '90deg': '→', '135deg': '↘' };

    // My row look (build-plan 32c): a look from data/row_looks.json (window.kaspRowLooks, battle_tab.ts) behind the own row and an
    // effect over it. Their keys are locked (32d's presets store them); battle_tab.ts reads them too.
    const LOOK_KEY = 'kasp_tabrow_look';
    const EFFECT_KEY = 'kasp_tabrow_effect';
    const EFFECTS = ['shine', 'glow', 'pulse', 'sparkle'] as const;
    type Effect = (typeof EFFECTS)[number];
    const KINDS = ['shape', 'flag', 'stamp'] as const;
    type Kind = (typeof KINDS)[number];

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
        myPresets: { EN: 'My presets (3 at most)', RU: 'Мои наборы (не больше 3)' },
        preset: { EN: 'Preset', RU: 'Набор' },
        empty: { EN: 'Empty', RU: 'Пусто' },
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
        search: { EN: 'Search a country', RU: 'Поиск страны' },
        noFlag: { EN: 'No flag found', RU: 'Флаг не найден' },
        noLooks: { EN: 'The row looks could not be loaded. The colours still work.', RU: 'Не удалось загрузить виды строки. Цвета всё равно работают.' },
        effect: { EN: 'Effect on my row', RU: 'Эффект моей строки' },
        effects: {
            EN: { shine: 'Shine', glow: 'Glow', pulse: 'Pulse', sparkle: 'Sparkle' },
            RU: { shine: 'Блик', glow: 'Свечение', pulse: 'Пульс', sparkle: 'Искры' },
        },
        advantages: { EN: 'Advantages', RU: 'Преимущества' },
        disadvantages: { EN: 'Disadvantages', RU: 'Недостатки' },
    } as const;

    // ---- the saved colours ----

    const choice = (key: string): string | null => window.kaspSwitches?.getChoice(key) ?? null;
    const hex = (key: string, fallback: string): string => {
        const value = choice(key);
        return value !== null && HEX_COLOUR.test(value) ? value.toLowerCase() : fallback;
    };
    const hexOrNull = (key: string): string | null => {
        const value = choice(key);
        return value !== null && HEX_COLOUR.test(value) ? value.toLowerCase() : null;
    };
    const isDirection = (value: string | null): value is Direction => DIRECTIONS.some((d) => d === value);
    const isEffect = (value: string | null): value is Effect => EFFECTS.some((e) => e === value);

    function readSaved(): Colours {
        const dir = choice(KEYS.dir);
        const look = choice(LOOK_KEY);
        const effect = choice(EFFECT_KEY);
        return {
            bg: hex(KEYS.bg, FALLBACK.bg),
            allies: hex(KEYS.allies, FALLBACK.allies),
            enemies: hex(KEYS.enemies, FALLBACK.enemies),
            box: hex(KEYS.box, FALLBACK.box),
            text: hex(KEYS.text, FALLBACK.text),
            own: hexOrNull(KEYS.own),
            bg2: hexOrNull(KEYS.bg2),
            dir: isDirection(dir) ? dir : '180deg',
            look: look === '' ? null : look,
            effect: isEffect(effect) ? effect : null,
        };
    }

    const sameColours = (a: Colours, b: Colours): boolean =>
        a.bg === b.bg && a.allies === b.allies && a.enemies === b.enemies && a.box === b.box && a.text === b.text && a.own === b.own &&
        a.bg2 === b.bg2 && (a.bg2 === null || a.dir === b.dir) && a.look === b.look && a.effect === b.effect;

    const GAME_OWN: Colours = { ...FALLBACK, own: null, bg2: null, dir: '180deg', look: null, effect: null };

    // Writes every key; a value equal to its default removes the key, as the colour rows always did.
    function writeSaved(colours: Colours): void {
        const set = (key: string, value: string | null): void => {
            window.kaspSwitches?.setChoice(key, value);
        };
        for (const part of ['bg', 'allies', 'enemies', 'box', 'text'] as const) set(KEYS[part], colours[part] === FALLBACK[part] ? null : colours[part]);
        set(KEYS.own, colours.own);
        set(KEYS.bg2, colours.bg2);
        set(KEYS.dir, colours.bg2 === null || colours.dir === '180deg' ? null : colours.dir);
        set(LOOK_KEY, colours.look);
        set(EFFECT_KEY, colours.effect);
    }

    // The background as CSS: one colour or the gradient.
    const backgroundOf = (c: Colours): string => (c.bg2 === null ? c.bg : `linear-gradient(${c.dir}, ${c.bg}, ${c.bg2})`);

    // The six colours of a strip: the background (or its gradient), allies, enemies, own row, text and box.
    const swatchesOf = (c: Colours): string[] => [backgroundOf(c), c.allies, c.enemies, c.own ?? c.allies, c.text, c.box];

    // For the settings panel's strip: the saved colours, and whether all are the game's (a saved look or effect is not: the words
    // say "Your colours").
    function summary(): KaspTabEditorSummary {
        const saved = readSaved();
        return { swatches: swatchesOf(saved), gameOwn: sameColours(saved, GAME_OWN) };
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
    // is not the locked shape. RESET ALL never removes them (owner, 2026-12-03); only a slot's Remove does.
    const SLOT_KEYS = ['kasp_tabpreset_1', 'kasp_tabpreset_2', 'kasp_tabpreset_3'] as const;
    const SLOT_VERSION = 1;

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
        const colour = (v: unknown): v is string => typeof v === 'string' && HEX_COLOUR.test(v);
        const colourOrNull = (v: unknown): v is string | null => v === null || colour(v);
        const { bg, allies, enemies, box, text: textColour, own, bg2, dir, look, effect } = d;
        if (d['v'] !== SLOT_VERSION || !colour(bg) || !colour(allies) || !colour(enemies) || !colour(box) || !colour(textColour) ||
            !colourOrNull(own) || !colourOrNull(bg2) || typeof dir !== 'string' || !isDirection(dir) ||
            !(look === null || (typeof look === 'string' && look !== '')) || !(effect === null || (typeof effect === 'string' && isEffect(effect)))) return null;
        return {
            bg: bg.toLowerCase(), allies: allies.toLowerCase(), enemies: enemies.toLowerCase(), box: box.toLowerCase(), text: textColour.toLowerCase(),
            own: own?.toLowerCase() ?? null, bg2: bg2?.toLowerCase() ?? null, dir, look, effect,
        };
    }

    function writeSlot(key: string, c: Colours | null): void {
        window.kaspSwitches?.setChoice(key, c === null ? null : JSON.stringify({ v: SLOT_VERSION, ...c }));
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

    interface Open {
        readonly veil: HTMLElement;
        readonly onKey: (event: KeyboardEvent) => void;
        readonly onResize: () => void;
    }
    let open: Open | null = null;

    function openEditor(language: KaspLanguageCode, saved?: () => void): void {
        closeEditor();
        let stored = readSaved();
        let draft: Colours = stored;
        // the second colour picked last, so the Gradient tick off and on again gives it back
        let lastBg2 = draft.bg2 ?? FIRST_BG2;

        const veil = element('div', 'kasp-tab-editor-veil');
        const win = element('div', 'kasp-tab-editor');
        win.setAttribute('role', 'dialog');
        win.setAttribute('aria-modal', 'true');
        win.setAttribute('aria-label', TEXT.title[language]);
        veil.append(win);

        // the title bar
        const head = element('div', 'kasp-tab-editor-head');
        const closeButton = button('', TEXT.close[language]);
        head.append(element('span', 'kasp-tab-editor-title', TEXT.title[language]), closeButton);

        // the copy side
        const copySide = element('div', 'kasp-tab-editor-copy-side');
        const note = element('div', 'kasp-tab-editor-note', TEXT.copyNote[language]);
        const frame = element('div', 'kasp-tab-editor-frame');
        copySide.append(note, frame);

        // the controls column: the colours, then Undo and Save
        const side = element('div', 'kasp-tab-editor-side');
        const scroller = element('div', 'kasp-tab-editor-controls');
        const refreshers: Array<() => void> = [];

        // A strip of a draft's six colours, as on the settings panel's row.
        const strip = (c: Colours): HTMLElement => {
            const made = element('span', 'kasp-tab-editor-strip');
            for (const swatch of swatchesOf(c)) {
                const part = document.createElement('i');
                part.style.setProperty('background', swatch);
                made.append(part);
            }
            return made;
        };
        // A preset or a slot into the draft. A look the looks file does not have (or a file not read) is no look; the rest loads.
        const load = (c: Colours): void => {
            if (c.bg2 !== null) lastBg2 = c.bg2;
            change({ ...c, look: c.look !== null && looks.has(c.look) ? c.look : null });
        };

        // Ready-made presets (32d): the one the draft matches has a green edge.
        scroller.append(element('div', 'kasp-tab-editor-heading', TEXT.presets[language]));
        const presets = element('div', 'kasp-tab-editor-presets');
        const presetButtons = PRESETS.map((preset): [Colours, HTMLButtonElement] => {
            const made = document.createElement('button');
            made.type = 'button';
            made.className = 'kasp-tab-editor-preset';
            made.append(strip(preset.c), element('span', '', preset.name[language]));
            made.addEventListener('click', () => load(preset.c));
            presets.append(made);
            return [preset.c, made];
        });
        scroller.append(presets);
        refreshers.push(() => {
            for (const [c, made] of presetButtons) {
                const on = sameColours(draft, c);
                made.classList.toggle('kasp-tab-editor-on', on);
                made.setAttribute('aria-pressed', String(on));
            }
        });

        // My presets (32d): 3 slots, read at the open. "Save here" keeps the draft at once (a slot is its own place, not the battle
        // tab's colours); Overwrite and Remove ask once in the slot's place, so a misclick never loses a kept preset.
        scroller.append(element('div', 'kasp-tab-editor-heading', TEXT.myPresets[language]));
        const slotList = element('div', 'kasp-tab-editor-slots');
        scroller.append(slotList);
        SLOT_KEYS.forEach((key, index) => {
            let kept = readSlot(key);
            const slot = element('div', 'kasp-tab-editor-slot');
            slotList.append(slot);
            const name = `${TEXT.preset[language]} ${index + 1}`;
            const small = (text: string): HTMLButtonElement => {
                const made = button('kasp-tab-editor-small', text);
                made.setAttribute('aria-label', `${text}: ${name}`);
                return made;
            };
            // asking: the question shown in place of the buttons, or null; back: focus the slot's button again after a question
            const render = (asking: 'overwrite' | 'remove' | null, back = false): void => {
                slot.classList.toggle('kasp-tab-editor-full', kept !== null);
                const look = kept === null ? element('span', 'kasp-tab-editor-muted', TEXT.empty[language]) : strip(kept);
                const label = element('span', 'kasp-tab-editor-slot-name', name);
                const actions = element('span', 'kasp-tab-editor-slot-actions');
                slot.replaceChildren(look, label, actions);
                if (asking !== null) {
                    const yes = small(TEXT.yes[language]);
                    const no = small(TEXT.no[language]);
                    actions.append(element('span', '', asking === 'overwrite' ? TEXT.overwriteAsk[language] : TEXT.removeAsk[language]), yes, no);
                    yes.addEventListener('click', () => {
                        writeSlot(key, asking === 'overwrite' ? draft : null);
                        kept = readSlot(key);
                        render(null, true);
                    });
                    no.addEventListener('click', () => render(null, true));
                    yes.focus();
                    return;
                }
                const loadButton = small(TEXT.load[language]);
                loadButton.disabled = kept === null;
                loadButton.addEventListener('click', () => {
                    if (kept !== null) load(kept);
                });
                const store = small(kept === null ? TEXT.saveHere[language] : TEXT.overwrite[language]);
                store.addEventListener('click', () => {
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
                    const remove = small(TEXT.remove[language]);
                    remove.addEventListener('click', () => render('remove'));
                    actions.append(remove);
                }
            };
            render(null);
        });

        scroller.append(element('div', 'kasp-tab-editor-heading', TEXT.colours[language]));

        const colourInput = (label: string): HTMLInputElement => {
            const input = document.createElement('input');
            input.type = 'color';
            input.className = 'kasp-pick-input';
            input.setAttribute('aria-label', label);
            return input;
        };
        const resetButton = (label: string): HTMLButtonElement => {
            const made = button('kasp-tab-editor-small', TEXT.reset[language]);
            made.setAttribute('aria-label', `${TEXT.reset[language]}: ${label}`);
            return made;
        };
        const row = (label: string, input: HTMLInputElement, reset: HTMLButtonElement): HTMLElement => {
            const line = element('div', 'kasp-tab-editor-row');
            const name = element('label', 'kasp-tab-editor-label');
            name.append(element('span', '', label), input);
            line.append(name, reset);
            return line;
        };

        // the background, its gradient tick, second colour and directions
        const bgInput = colourInput(TEXT.background[language]);
        const bgReset = resetButton(TEXT.background[language]);
        scroller.append(row(TEXT.background[language], bgInput, bgReset));
        const gradient = element('div', 'kasp-tab-editor-gradient');
        const tickLabel = element('label', 'kasp-tab-editor-tick');
        const tick = document.createElement('input');
        tick.type = 'checkbox';
        tickLabel.append(tick, element('span', '', TEXT.gradient[language]));
        const bg2Input = colourInput(TEXT.secondColour[language]);
        const directions = element('div', 'kasp-tab-editor-directions');
        directions.setAttribute('role', 'radiogroup');
        directions.setAttribute('aria-label', TEXT.direction[language]);
        const dirButtons = DIRECTIONS.map((dir): [Direction, HTMLButtonElement] => {
            const made = button('kasp-tab-editor-dir', ARROWS[dir]);
            made.title = TEXT.dirNames[language][dir];
            made.setAttribute('role', 'radio');
            made.setAttribute('aria-label', TEXT.dirNames[language][dir]);
            made.addEventListener('click', () => change({ ...draft, dir }));
            directions.append(made);
            return [dir, made];
        });
        const gradientParts = element('div', 'kasp-tab-editor-gradient-parts');
        gradientParts.append(bg2Input, directions);
        gradient.append(tickLabel, gradientParts);
        scroller.append(gradient);
        bgInput.addEventListener('input', () => change({ ...draft, bg: bgInput.value.toLowerCase() }));
        bg2Input.addEventListener('input', () => {
            lastBg2 = bg2Input.value.toLowerCase();
            change({ ...draft, bg2: lastBg2 });
        });
        tick.addEventListener('change', () => change({ ...draft, bg2: tick.checked ? lastBg2 : null }));
        bgReset.addEventListener('click', () => change({ ...draft, bg: FALLBACK.bg, bg2: null, dir: '180deg' }));
        refreshers.push(() => {
            bgInput.value = draft.bg;
            tick.checked = draft.bg2 !== null;
            bg2Input.value = draft.bg2 ?? lastBg2;
            bg2Input.disabled = draft.bg2 === null;
            gradientParts.classList.toggle('kasp-tab-editor-off', draft.bg2 === null);
            for (const [dir, made] of dirButtons) {
                made.disabled = draft.bg2 === null;
                made.setAttribute('aria-checked', String(dir === draft.dir));
                made.classList.toggle('kasp-tab-editor-on', dir === draft.dir);
            }
            bgReset.disabled = draft.bg === FALLBACK.bg && draft.bg2 === null;
        });

        // the plain colours, and the own row, which follows the allies' colour until one is picked
        const plain = (part: Exclude<Plain, 'bg'>, label: string): void => {
            const input = colourInput(label);
            const reset = resetButton(label);
            input.addEventListener('input', () => change({ ...draft, [part]: input.value.toLowerCase() }));
            reset.addEventListener('click', () => change({ ...draft, [part]: FALLBACK[part] }));
            refreshers.push(() => {
                input.value = draft[part];
                reset.disabled = draft[part] === FALLBACK[part];
            });
            scroller.append(row(label, input, reset));
        };
        plain('allies', TEXT.allies[language]);
        plain('enemies', TEXT.enemies[language]);
        const ownInput = colourInput(TEXT.own[language]);
        const ownReset = resetButton(TEXT.own[language]);
        ownInput.addEventListener('input', () => {
            const value = ownInput.value.toLowerCase();
            change({ ...draft, own: value === draft.allies ? null : value });
        });
        ownReset.addEventListener('click', () => change({ ...draft, own: null }));
        refreshers.push(() => {
            ownInput.value = draft.own ?? draft.allies;
            ownReset.disabled = draft.own === null;
        });
        scroller.append(row(TEXT.own[language], ownInput, ownReset));
        plain('text', TEXT.text[language]);
        plain('box', TEXT.box[language]);

        // My row look (build-plan 32c): the three kinds, a search over the flags, and the kind's tiles, each a small own row with
        // that look; None first. The looks come from their file (window.kaspRowLooks, read once); until it is read the part is
        // empty, and if it cannot be read a line says so, while the colours and the effect work as ever.
        let looks = new Map<string, KaspRowLook>();
        const lookHead = element('div', 'kasp-tab-editor-heading', TEXT.look[language]);
        lookHead.append(' ', element('span', 'kasp-tab-editor-muted', TEXT.onlyYou[language]));
        const lookPart = element('div', 'kasp-tab-editor-look-part');
        scroller.append(lookHead, lookPart);

        // the look shown as picked: the draft's, or None for an id the file does not have
        const drawnLook = (): KaspRowLook | undefined => (draft.look === null ? undefined : looks.get(draft.look));
        const plainText = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

        function buildLooks(list: readonly KaspRowLook[]): void {
            looks = new Map(list.map((look) => [look.id, look]));
            // a saved look the file no longer has (a flag dropped from the set) is no look
            if (stored.look !== null && !looks.has(stored.look)) {
                const gone = stored.look;
                stored = { ...stored, look: null };
                if (draft.look === gone) draft = { ...draft, look: null };
            }
            let shown: Kind = (stored.look === null ? undefined : looks.get(stored.look)?.kind) ?? 'shape';

            const kinds = element('div', 'kasp-tab-editor-kinds');
            const kindButtons = KINDS.map((kind): [Kind, HTMLButtonElement] => {
                const made = button('kasp-tab-editor-kind', TEXT.kinds[language][kind]);
                made.addEventListener('click', () => {
                    shown = kind;
                    show();
                });
                kinds.append(made);
                return [kind, made];
            });
            const search = document.createElement('input');
            search.type = 'search';
            search.className = 'kasp-tab-editor-search';
            search.placeholder = TEXT.search[language];
            search.setAttribute('aria-label', TEXT.search[language]);
            search.spellcheck = false;
            const grid = element('div', 'kasp-tab-editor-looks');
            const noFlag = element('div', 'kasp-tab-editor-note', TEXT.noFlag[language]);
            lookPart.append(kinds, search, grid, noFlag);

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
                made.addEventListener('click', () => change({ ...draft, look: id }));
                tileIds.set(made, id);
                return made;
            };
            const noneTile = tile(null, TEXT.none[language], 'none');
            // each kind's tiles are made the first time it is shown, so the flags' pictures load only when Flags is opened
            const tiles = new Map<Kind, HTMLButtonElement[]>();
            const tilesOf = (kind: Kind): HTMLButtonElement[] => {
                let made = tiles.get(kind);
                if (made === undefined) {
                    made = list.filter((look) => look.kind === kind).map((look) => tile(look.id, look.name[language], look.layers));
                    tiles.set(kind, made);
                }
                return made;
            };
            const filter = (): void => {
                const words = plainText(search.value.trim());
                let any = false;
                for (const made of tilesOf('flag')) {
                    const hit = (made.dataset['find'] ?? '').includes(words);
                    made.hidden = !hit;
                    any ||= hit;
                }
                noFlag.hidden = any;
            };
            search.addEventListener('input', filter);
            const refreshTiles = (): void => {
                const on = drawnLook()?.id ?? null;
                for (const [made, id] of tileIds) {
                    made.classList.toggle('kasp-tab-editor-on', id === on);
                    made.setAttribute('aria-pressed', String(id === on));
                }
            };
            refreshers.push(refreshTiles);
            const show = (): void => {
                for (const [kind, made] of kindButtons) {
                    made.classList.toggle('kasp-tab-editor-on', kind === shown);
                    made.setAttribute('aria-pressed', String(kind === shown));
                }
                search.hidden = shown !== 'flag';
                grid.replaceChildren(noneTile, ...tilesOf(shown));
                if (shown === 'flag') filter();
                else noFlag.hidden = true;
                refreshTiles();
                grid.scrollTop = 0;
            };
            show();
            // the saved look's tile in sight at the open
            const picked = [...tileIds].find(([made, id]) => id !== null && id === stored.look && made.isConnected)?.[0];
            if (picked !== undefined) grid.scrollTop = picked.offsetTop - (grid.clientHeight - picked.offsetHeight) / 2;
        }

        // Effect on my row: None and the four effects.
        const effectHead = element('div', 'kasp-tab-editor-heading', TEXT.effect[language]);
        const effects = element('div', 'kasp-tab-editor-kinds');
        effects.setAttribute('role', 'radiogroup');
        effects.setAttribute('aria-label', TEXT.effect[language]);
        const effectButtons = [null, ...EFFECTS].map((effect): [Effect | null, HTMLButtonElement] => {
            const made = button('kasp-tab-editor-kind', effect === null ? TEXT.none[language] : TEXT.effects[language][effect]);
            made.setAttribute('role', 'radio');
            made.addEventListener('click', () => change({ ...draft, effect }));
            effects.append(made);
            return [effect, made];
        });
        scroller.append(effectHead, effects);
        refreshers.push(() => {
            for (const [effect, made] of effectButtons) {
                made.setAttribute('aria-checked', String(effect === draft.effect));
                made.classList.toggle('kasp-tab-editor-on', effect === draft.effect);
            }
        });

        // Undo and Save, with the line saying whether the draft is saved
        const actions = element('div', 'kasp-tab-editor-actions');
        const state = element('span', 'kasp-tab-editor-state');
        state.setAttribute('role', 'status');
        const undo = button('', TEXT.undo[language]);
        const save = button('kasp-tab-editor-save', TEXT.save[language]);
        actions.append(state, undo, save);
        undo.addEventListener('click', () => change(stored));
        save.addEventListener('click', () => {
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
        side.append(scroller, actions);

        const body = element('div', 'kasp-tab-editor-body');
        body.append(copySide, side);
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

        const rowLooks = window.kaspRowLooks;
        (rowLooks === undefined ? Promise.resolve(null) : rowLooks.load()).then((list) => {
            if (open?.veil !== veil) return;
            if (list === null) {
                lookPart.append(element('div', 'kasp-tab-editor-missing', TEXT.noLooks[language]));
                return;
            }
            buildLooks(list);
            paint();
        }).catch(() => undefined);

        // The copy, fitted to the left side (scaled down, never up), once its file is read.
        let fit = (): void => undefined;
        loadCopy().then((file) => {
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
                const room = copySide.getBoundingClientRect();
                const scale = Math.min(1, room.width / file.w, (room.height - note.getBoundingClientRect().height - 8) / file.h);
                scaled.style.transform = `scale(${Math.max(scale, 0.1)})`;
                frame.style.width = `${file.w * scale}px`;
                frame.style.height = `${file.h * scale}px`;
            };
            fit();
        }).catch(() => undefined);

        // Its clicks and keys stop here, so the game behind never gets them. A click on the veil, started on the veil, closes it
        // (a drag from inside to outside does not); Escape closes it. Other keys keep their own use inside the window (Tab, Space
        // and Enter on a button, the colour picker), only the game does not get them.
        let downOnVeil = false;
        veil.addEventListener('pointerdown', (event) => {
            downOnVeil = event.target === veil;
        });
        for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick', 'wheel', 'contextmenu']) {
            veil.addEventListener(kind, (event) => event.stopPropagation());
        }
        veil.addEventListener('click', (event) => {
            if (event.target === veil && downOnVeil) closeEditor();
        });
        closeButton.addEventListener('click', closeEditor);
        const onKey = (event: KeyboardEvent): void => {
            event.stopImmediatePropagation();
            if (event.type === 'keydown' && event.key === 'Escape') {
                event.preventDefault();
                closeEditor();
            }
        };
        const onResize = (): void => fit();
        for (const kind of ['keydown', 'keyup', 'keypress']) window.addEventListener(kind, onKey as EventListener, true);
        window.addEventListener('resize', onResize);
        open = { veil, onKey, onResize };
        document.body.append(veil);
        closeButton.focus();
    }

    // Closing drops the draft: nothing was saved but by Save.
    function closeEditor(): void {
        if (open === null) return;
        const { veil, onKey, onResize } = open;
        open = null;
        for (const kind of ['keydown', 'keyup', 'keypress']) window.removeEventListener(kind, onKey as EventListener, true);
        window.removeEventListener('resize', onResize);
        veil.remove();
    }

    window.kaspTabEditor = { open: openEditor, close: closeEditor, summary };
})();
