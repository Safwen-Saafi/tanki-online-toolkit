// Isolated-world content script: the battle tab colours editor (build-plan 32b, the owner's pick B). The settings tab's "Edit
// colours…" button opens it (window.kaspTabEditor.open): a glass window over the settings, in the page's body, with a full copy of
// the real battle tab on the left (extension/data/battle_tab_copy.json, made by scripts/battle-tab-copy/make.mjs, made-up names and
// the game's pictures bundled in extension/battle_tab_copy/) and the colours on the right. Every change paints the copy only (the
// draft); Save writes the draft to the saved keys in one go, and battle_tab.ts applies them to the real tab. Undo puts the draft
// back to what is saved; closing drops it. While the window is open its keys and clicks stop here, so the game behind never gets
// them. Nothing of it runs in a battle, and nothing runs while it is closed.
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

    type Plain = 'bg' | 'allies' | 'enemies' | 'box' | 'text';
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

    function readSaved(): Colours {
        const dir = choice(KEYS.dir);
        return {
            bg: hex(KEYS.bg, FALLBACK.bg),
            allies: hex(KEYS.allies, FALLBACK.allies),
            enemies: hex(KEYS.enemies, FALLBACK.enemies),
            box: hex(KEYS.box, FALLBACK.box),
            text: hex(KEYS.text, FALLBACK.text),
            own: hexOrNull(KEYS.own),
            bg2: hexOrNull(KEYS.bg2),
            dir: isDirection(dir) ? dir : '180deg',
        };
    }

    const sameColours = (a: Colours, b: Colours): boolean =>
        a.bg === b.bg && a.allies === b.allies && a.enemies === b.enemies && a.box === b.box && a.text === b.text && a.own === b.own &&
        a.bg2 === b.bg2 && (a.bg2 === null || a.dir === b.dir);

    const GAME_OWN: Colours = { ...FALLBACK, own: null, bg2: null, dir: '180deg' };

    // Writes every key; a value equal to its default removes the key, as the colour rows always did.
    function writeSaved(colours: Colours): void {
        const set = (key: string, value: string | null): void => {
            window.kaspSwitches?.setChoice(key, value);
        };
        for (const part of ['bg', 'allies', 'enemies', 'box', 'text'] as const) set(KEYS[part], colours[part] === FALLBACK[part] ? null : colours[part]);
        set(KEYS.own, colours.own);
        set(KEYS.bg2, colours.bg2);
        set(KEYS.dir, colours.bg2 === null || colours.dir === '180deg' ? null : colours.dir);
    }

    // The background as CSS: one colour or the gradient.
    const backgroundOf = (c: Colours): string => (c.bg2 === null ? c.bg : `linear-gradient(${c.dir}, ${c.bg}, ${c.bg2})`);

    // For the settings panel's strip: the saved background, allies, enemies, own row, text and box, and whether all are the game's.
    function summary(): KaspTabEditorSummary {
        const saved = readSaved();
        return {
            swatches: [backgroundOf(saved), saved.allies, saved.enemies, saved.own ?? saved.allies, saved.text, saved.box],
            gameOwn: sameColours(saved, GAME_OWN),
        };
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
        scroller.append(element('div', 'kasp-tab-editor-heading', TEXT.colours[language]));
        const refreshers: Array<() => void> = [];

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
            for (const refresh of refreshers) refresh();
        }
        function change(next: Colours): void {
            draft = next;
            paint();
        }
        paint();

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
