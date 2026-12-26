// MAIN-world content script: the lobby's Combos window (build-plan 31c, the owner's option 1, 2026-12-01). A button of its own in the
// lobby's bottom-left bar (an item of the game's own list, before the clan button, page_marks.ts tells this script each time the game
// draws the bar) opens it in the dock, beside news, chat and friends, with its own COMBOS tab in the dock's tab row
// (lobby_ui.ts treats it as the dock's fourth member: switching to and from it, a press off it, Esc and the closing animation).
// While it is open <html> carries data-kasp-lobby-combos: lobby.ts glides the camera so the tank stands on the right half, and the
// stylesheet fades the lobby's right block away. Inside: the saved combos as cards (the garage's cards: name, turret and hull in
// their skins, the green tick on the worn one), a click picks one, Equip puts it on through the combo service (combos.ts), inside the
// lobby equip show (31c2, lobby.ts), with the last equip's summary in the title bar and the cooldown counted down on the button. Before the
// garage is loaded (after the login and after every battle the game has not sent, or has thrown away, the garage's items) the cards
// still show, bright, from the saved combos, with the worn mark as last seen, and opening the window asks the game for the garage
// (the combo service's loadGarage(), the Garage button's own request, owner's pick 2026-12-02), "Loading combos..." meanwhile; a
// press of Equip before it has come waits for it and equips then.
// The window is built once when it opens (its parts' opening animations play then only); a pick only moves the white edge, an equip
// refreshes the parts that change. Its list scrolls as the friends list does (the game's own overflowScrollFriends style, the same
// padding and fades). Only with the combo manager (the service) and the lobby screen restyle (the dock). Nothing runs between clicks.
// It runs in a feature box (core/box.ts, build-plan 34f5): its timers, pauses, frames, listeners and async actions go through the box,
// and so do the calls page_marks.ts and the dock make to open it and to put its button back. Switched off, the window closes and its
// button leaves the bottom bar.
import { GAME_CLASS, dot } from '../../game_classes';
import { startBox } from '../core/box';
import { kaspGlide } from '../core/glide';
import { kaspComboService } from '../garage/combos';
import { linkLobbyCombos as linkToMarks } from '../core/page_marks';
import { kaspDock, linkLobbyCombos as linkToDock } from './lobby_ui';
import type { KaspCombo, KaspComboCodeAdd, KaspComboImport } from '../garage/combos';

export interface KaspLobbyCombos {
    readonly open: () => void;
    readonly close: () => void;
    // the way back to the main lobby, as its back arrow: the dock's closing animation (page_marks.ts: an accepted invite)
    readonly leave: () => void;
    readonly isOpen: () => boolean;
    readonly closer: HTMLButtonElement;
    // page_marks.ts: the lobby's bottom bar drawn anew (null: none), so the window's button goes back into it
    readonly footer: (bar: Element | null) => void;
}

startBox('lobby-combos', (feature) => {
    'use strict';

    const service = kaspComboService;
    const page = window.__kaspPage;
    if (service === undefined || !(page?.isOn('kasp_lobbyui') ?? true)) return;

    const MARK = 'data-kasp-lobby-combos';
    const ON_MARK = 'data-kasp-lobby-combos-on';

    type Words = Readonly<Record<string, string>>;
    const EN: Words = {
        equip: 'Equip',
        equipping: 'Equipping...',
        wait: 'Wait',
        loading: 'Loading combos...',
        loadFailed: 'The combos did not load. Try again.',
        empty: 'No combos yet',
        emptyHint: "Save one on the garage's Combos screen.",
        sumApplied: 'changed',
        sumUnchanged: 'already on',
        sumSkipped: 'skipped',
        sumFailed: 'failed',
        busy: 'Still equipping the last one',
        missing: 'This combo is gone',
        exportTip: 'Export: save this combo in a file',
        selectTip: 'Select combos to export',
        export: 'Export',
        all: 'All',
        none: 'None',
        cancel: 'Cancel',
        selected: 'selected',
        importTip: 'Import: add the combos of a file',
        fileAdded: 'added',
        fileKnown: 'already saved',
        fileBroken: 'broken, skipped',
        fileNothing: 'No combos in this file',
        'file-not-ours': 'This is not a combos file',
        'file-damaged': 'This file is damaged or was changed',
        'file-newer': 'This file is from a newer version of the extension',
        'file-too-big': 'This file is too big',
        'file-not-loaded': 'The combos did not load. Try again.',
        'file-storage': 'The browser refused to save',
        share: 'Share',
        shareTip: "Put this combo's code into the chat box (you pick who gets it and press Enter)",
        copyTip: "Copy this combo's code (for Discord)",
        copied: 'Code copied',
        copyFailed: 'The browser refused to copy',
        pasteTip: 'Paste a combo code',
        pasteHint: 'Paste a combo code here (Ctrl+V)',
        add: 'Add',
        codeAdded: 'Added: {name}',
        codeLeft: 'left out: {n} (not in your game)',
        'code-not-code': 'This is not a combo code',
        'code-broken': 'This code is broken',
        'code-newer': 'This code is from a newer version of the extension',
        'code-known': 'Already saved',
        'code-nothing': 'Nothing in this code is in your game',
        'code-not-loaded': 'The combos did not load. Try again.',
        'code-storage': 'The browser refused to save',
    };
    const RU: Words = {
        equip: 'Установить',
        equipping: 'Устанавливаю...',
        wait: 'Жди',
        loading: 'Загружаю комбо...',
        loadFailed: 'Комбо не загрузились. Попробуй ещё раз.',
        empty: 'Комбо пока нет',
        emptyHint: 'Сохрани комбо на экране комбо в гараже.',
        sumApplied: 'заменено',
        sumUnchanged: 'уже стоит',
        sumSkipped: 'пропущено',
        sumFailed: 'не вышло',
        busy: 'Ещё ставлю прошлое комбо',
        missing: 'Этого комбо больше нет',
        exportTip: 'Экспорт: сохранить это комбо в файл',
        selectTip: 'Выбрать комбо для экспорта',
        export: 'Экспорт',
        all: 'Все',
        none: 'Снять все',
        cancel: 'Отмена',
        selected: 'выбрано',
        importTip: 'Импорт: добавить комбо из файла',
        fileAdded: 'добавлено',
        fileKnown: 'уже есть',
        fileBroken: 'сломано, пропущено',
        fileNothing: 'В файле нет комбо',
        'file-not-ours': 'Это не файл с комбо',
        'file-damaged': 'Файл повреждён или изменён',
        'file-newer': 'Файл из более новой версии расширения',
        'file-too-big': 'Файл слишком большой',
        'file-not-loaded': 'Комбо не загрузились. Попробуй ещё раз.',
        'file-storage': 'Браузер не дал сохранить',
        share: 'В чат',
        shareTip: 'Вставить код этого комбо в чат (кому отправить и Enter — решаешь ты)',
        copyTip: 'Скопировать код этого комбо (для Discord)',
        copied: 'Код скопирован',
        copyFailed: 'Браузер не дал скопировать',
        pasteTip: 'Вставить код комбо',
        pasteHint: 'Вставь сюда код комбо (Ctrl+V)',
        add: 'Добавить',
        codeAdded: 'Добавлено: {name}',
        codeLeft: 'пропущено: {n} (нет в твоей игре)',
        'code-not-code': 'Это не код комбо',
        'code-broken': 'Код повреждён',
        'code-newer': 'Код из более новой версии расширения',
        'code-known': 'Уже сохранено',
        'code-nothing': 'Ничего из этого кода нет в твоей игре',
        'code-not-loaded': 'Комбо не загрузились. Попробуй ещё раз.',
        'code-storage': 'Браузер не дал сохранить',
    };
    const say = (key: string): string => ((page?.language() ?? 'EN') === 'RU' ? RU : EN)[key] ?? key;

    let win: HTMLDivElement | null = null;
    let head: HTMLDivElement | null = null;
    let list: HTMLDivElement | null = null;
    let foot: HTMLDivElement | null = null;
    let picked: string | null = null;
    let report: { readonly id: string; readonly report: KaspComboReport } | null = null;
    let equipping = false;
    // the last import's report (31d1), shown in the equip summary's place until the next equip or import
    let fileReport: KaspComboImport | null = null;
    let importing = false;
    // Select mode (31d1, owner 2026-12-02): the combos ticked for one file, or null when not selecting
    let selecting: Set<string> | null = null;
    // the chat code (31d2): the last Copy's or Add's words, shown in the summary's place until the next equip or import; the paste
    // line under the title bar while it is open
    let codeNote: { readonly text: string; readonly ok: boolean } | null = null;
    let paste: HTMLDivElement | null = null;
    let adding = false;
    // whether the last request for the garage (on opening, or by a press of Equip) failed
    let loadFailed = false;
    // the worn combo as last seen with the garage loaded (the mark while the garage is not loaded)
    let lastWorn: string | null = null;

    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
        const e = document.createElement(tag);
        if (cls !== undefined) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    };
    const picture = (address: string | null, cls?: string): HTMLImageElement => {
        const img = el('img', cls);
        img.alt = '';
        img.draggable = false;
        if (address !== null) img.src = address;
        feature.onElement(img, 'error', () => (img.style.visibility = 'hidden'));
        return img;
    };

    // ---- open and close (lobby_ui.ts calls these for the dock's tabs, a press off it and Esc) ----

    const isOpen = (): boolean => document.documentElement.hasAttribute(MARK);

    function open(): void {
        if (isOpen()) return;
        win?.remove();
        win = el('div');
        win.id = 'kasp-lobby-combos';
        head = el('div', 'kasp-lc-head');
        // the list in a box that fades its top and bottom edges (the box does not scroll, so the fade costs nothing while scrolling)
        const box = el('div', 'kasp-lc-box');
        list = el('div', 'kasp-lc-list');
        hookWheel(list);
        box.append(list);
        foot = el('div', 'kasp-lc-foot');
        win.append(head, box, foot);
        document.body.append(win);
        if (back === null) {
            back = el('button', 'kasp-lc-back');
            back.type = 'button';
            feature.onElement(back, 'click', leave);
            document.body.append(back);
        }
        document.documentElement.setAttribute(MARK, '');
        // the equip show's sound read once (31c2, lobby.ts)
        window.__kaspLobby?.equipPrepare();
        report = null;
        fileReport = null;
        codeNote = null;
        paste = null;
        selecting = null;
        loadFailed = false;
        render();
        startLoadOnOpen();
    }

    // the garage asked for once per opening while it is not loaded (the player's click on the Combos button), the window redrawn
    // when it has come (the cards' pictures and the worn mark from the garage, the cooldown on the button). Not with no combos saved
    // (owner 2026-12-03: nothing to show it for); an import or a pasted code asks for it themselves when they need it.
    async function loadOnOpen(): Promise<void> {
        if (service?.list().length === 0) return;
        // nothing asked for while the game searches for a battle: the window is locked then (lobby_combos.css)
        if (service === undefined || service.ready() || document.documentElement.hasAttribute('data-kasp-at-search')) return;
        showLoading();
        const ok = await service.loadGarage();
        loadFailed = !ok;
        render();
        await hideLoading();
    }

    // While the garage loads (owner 2026-12-02): a cover over the cards and the foot, greying them and taking every click, with a
    // turning ring and "Loading combos..." in its middle (lobby_combos.css); the title bar (the dock's tabs) stays usable. The cover
    // stays until everything is ready (owner 2026-12-02): the game unpacks the garage's items for about half a second once they have
    // come (its own work, which its loading screen hides after the Garage button), then the cards are redrawn and their pictures
    // decoded under it, and only then it fades away.
    const REVEAL_MAX_MS = 3000;
    function showLoading(): void {
        if (win === null || win.querySelector('.kasp-lc-wait:not(.kasp-lc-out)') !== null) return;
        const wait = el('div', 'kasp-lc-wait');
        wait.append(el('i'), el('span', undefined, say('loading')));
        win.append(wait);
    }

    async function hideLoading(): Promise<void> {
        const wait = win?.querySelector<HTMLDivElement>('.kasp-lc-wait:not(.kasp-lc-out)') ?? null;
        if (wait === null) return;
        const pictures = [...(list?.querySelectorAll('img[src]') ?? [])].filter((img): img is HTMLImageElement => img instanceof HTMLImageElement);
        await Promise.race([Promise.allSettled(pictures.map((img) => img.decode())), sleep(REVEAL_MAX_MS)]);
        // two frames drawn with the new cards under the cover, so nothing is left to draw when it goes
        await frame();
        await frame();
        wait.classList.add('kasp-lc-out');
        feature.onElement(wait, 'animationend', () => wait.remove(), { once: true });
        // the cover never left behind (taking clicks) if the fade does not run
        feature.timeout(() => wait.remove(), 600);
    }
    // the box's pause, and one frame of the box (at once when the box is off); a loop waiting on either also asks whether the box is on
    const sleep = feature.sleep;
    const frame = (): Promise<void> =>
        new Promise((done) => {
            if (feature.frame(() => done()) === 0) done();
        });

    // the way back to the lobby (owner 2026-12-01): a round arrow on the right, seen only while the window is open (lobby_combos.css);
    // a press anywhere else leaves the window open (lobby_ui.ts)
    let back: HTMLButtonElement | null = null;

    function close(): void {
        document.documentElement.removeAttribute(MARK);
        win?.remove();
        win = head = list = foot = null;
    }

    // back to the main lobby, as the player's close: the dock's closing animation (its back arrow, and page_marks.ts when the player
    // accepts an invite: the game greys PLAY for a group member, owner 2026-12-19)
    function leave(): void {
        if (!isOpen()) return;
        const dock = kaspDock;
        if (dock !== undefined) dock.close('combos');
        else close();
    }

    // what closes it at once (lobby_ui.ts presses it, after its closing animation when the player closed it)
    const closer = el('button');
    closer.type = 'button';
    feature.onElement(closer, 'click', close);

    // ---- drawing ----

    // the cards (on opening, when the garage has loaded and after an equip: the worn mark and the pictures may change), the summary
    // and the foot. The garage is read once for the whole drawing (the service's snapshot, never per card), and a card already on
    // screen is kept and only updated (its pictures are not loaded again), so a redraw changes only what changed.
    // no combos yet (owner 2026-12-03, the plain line was ugly): a card with the Combos button's icon in a round badge, a title and
    // the hint, drawn as the garage tab's (lobby_combos.css, combos_screen.css)
    function emptyCard(): HTMLDivElement {
        const card = el('div', 'kasp-lc-empty');
        card.append(el('i'), el('b', undefined, say('empty')), el('span', undefined, say('emptyHint')));
        return card;
    }

    function render(): void {
        if (list === null || head === null) return;
        const snap = service?.snapshot() ?? null;
        const ready = snap !== null;
        const combos = service?.list() ?? [];
        if (snap !== null) lastWorn = snap.worn;
        const worn = lastWorn;
        if (picked === null || !combos.some((c) => c.id === picked)) picked = worn ?? combos[0]?.id ?? null;
        if (selecting !== null) selecting = new Set(combos.filter((c) => selecting?.has(c.id)).map((c) => c.id));
        win?.classList.toggle('kasp-lc-selecting', selecting !== null);
        if (selecting !== null) head.replaceChildren(...selectHead(combos));
        else {
            const sum = codeNote !== null ? codeLine(codeNote) : fileReport !== null ? fileSummary(fileReport) : summary();
            head.replaceChildren(...(sum === null ? [] : [sum]), ...fileButtons(combos.length > 0), el('i', 'kasp-lc-sep'), pasteIcon());
        }
        const had = new Map<string, HTMLButtonElement>();
        for (const card of list.children) if (card instanceof HTMLButtonElement && card.dataset['id'] !== undefined) had.set(card.dataset['id'], card);
        const cards: HTMLElement[] = [];
        if (combos.length === 0) cards.push(emptyCard());
        for (const combo of combos) {
            const views = snap?.views.get(combo.id) ?? null;
            // the combo's own part first: with no augment the view still has a picture, the game's "no augment" one
            const look = (slot: 'turret' | 'hull' | 'turretAugment' | 'hullAugment'): string | null =>
                combo[slot] === null ? null : views?.find((v) => v.slot === slot)?.picture ?? combo[slot]?.picture ?? null;
            let card = had.get(combo.id);
            if (card === undefined) {
                card = el('button', 'kasp-lc-card');
                card.type = 'button';
                card.dataset['id'] = combo.id;
                card.append(el('b'), picture(null), picture(null), picture(null, 'kasp-lc-aug-turret'), picture(null, 'kasp-lc-aug-hull'));
                const id = combo.id;
                feature.onElement(card, 'click', () => pick(id));
            }
            const [name, turret, hull, turretAugment, hullAugment] = card.children;
            if (name !== undefined && name.textContent !== combo.name) name.textContent = combo.name;
            if (turret instanceof HTMLImageElement) show(turret, look('turret'));
            if (hull instanceof HTMLImageElement) show(hull, look('hull'));
            if (turretAugment instanceof HTMLImageElement) showAugment(turretAugment, look('turretAugment'));
            if (hullAugment instanceof HTMLImageElement) showAugment(hullAugment, look('hullAugment'));
            card.classList.toggle('kasp-lc-picked', combo.id === picked);
            card.classList.toggle('kasp-lc-worn', combo.id === worn);
            card.classList.toggle('kasp-lc-ticked', selecting?.has(combo.id) ?? false);
            cards.push(card);
        }
        // the list's children replaced only when they are not already these, in this order
        const kids = [...list.children];
        if (kids.length !== cards.length || kids.some((kid, i) => kid !== cards[i])) list.replaceChildren(...cards);
        renderFoot(ready);
    }

    // a card's picture set only when its address changes (the same address keeps the drawn picture)
    function show(img: HTMLImageElement, address: string | null): void {
        if (address === null || img.getAttribute('src') === address) return;
        img.style.visibility = '';
        img.src = address;
    }

    // a kept card never shows the icon of an augment its combo no longer has
    function showAugment(img: HTMLImageElement, address: string | null): void {
        img.hidden = address === null;
        show(img, address);
    }

    // a pick: only the white edge moves, and the foot follows
    function pick(id: string): void {
        if (selecting !== null) {
            if (!selecting.delete(id)) selecting.add(id);
            render();
            return;
        }
        picked = id;
        for (const card of list?.children ?? []) if (card instanceof HTMLElement) card.classList.toggle('kasp-lc-picked', card.dataset['id'] === id);
        renderFoot(service?.ready() ?? false);
    }

    function renderFoot(ready: boolean): void {
        if (foot === null) return;
        if (selecting !== null) {
            const chosen = selecting;
            const cancel = el('button', 'kasp-lc-cancel', say('cancel'));
            cancel.type = 'button';
            feature.onElement(cancel, 'click', () => {
                selecting = null;
                render();
            });
            const out = el('button', 'kasp-lc-equip', `${say('export')} ${chosen.size}`);
            out.type = 'button';
            out.disabled = chosen.size === 0;
            feature.onElement(out, 'click', () => {
                void service?.exportFile([...chosen]);
                selecting = null;
                render();
            });
            const row = el('div', 'kasp-lc-footrow');
            row.append(cancel, out);
            foot.replaceChildren(row);
            return;
        }
        const note = message(ready);
        // 31d2 (the owner's pick A of blueprint/reference/combo-ideas/code-buttons.html): the picked combo's actions together, Equip,
        // Share and Copy code
        const row = el('div', 'kasp-lc-footrow');
        row.append(equipButton(picked !== null, ready), ...codeButtons());
        foot.replaceChildren(...(note === null ? [] : [el('div', 'kasp-lc-note', note)]), row);
    }

    // the last equip in one line: how many parts it changed, found already on, skipped (not owned) or could not change
    function summary(): HTMLDivElement | null {
        const done = report?.report.parts ?? [];
        if (done.length === 0) return null;
        const out = el('div', 'kasp-lc-sum');
        const counts: Array<[KaspComboReportPart['status'], string]> = [
            ['applied', 'sumApplied'],
            ['unchanged', 'sumUnchanged'],
            ['not-owned', 'sumSkipped'],
            ['failed', 'sumFailed'],
        ];
        for (const [status, word] of counts) {
            const count = done.filter((p) => p.status === status).length;
            if (count === 0) continue;
            const part = el('span');
            part.append(el('i', `kasp-lc-dot kasp-lc-st-${status}`), el('b', undefined, String(count)), document.createTextNode(` ${say(word)}`));
            out.append(part);
        }
        return out;
    }

    // ---- the file (31d1): two small icons at the title bar's right end (the owner's pick B of
    // blueprint/reference/combo-ideas/file-buttons.html, 2026-12-02) ----

    // Export (the picked combo), Select (Select mode for several) and Import (the owner's pick of
    // blueprint/reference/combo-ideas/export-select.html, 2026-12-02)
    function fileButtons(any: boolean): HTMLButtonElement[] {
        const icon = (cls: string, tip: string, click: () => void): HTMLButtonElement => {
            const b = el('button', `kasp-lc-fbtn ${cls}`);
            b.type = 'button';
            b.title = tip;
            b.setAttribute('aria-label', tip);
            feature.onElement(b, 'click', click);
            return b;
        };
        const out = icon('kasp-lc-out', say('exportTip'), () => {
            if (picked !== null) void service?.exportFile([picked]);
        });
        out.disabled = picked === null;
        const select = icon('kasp-lc-sel', say('selectTip'), () => {
            closePaste();
            codeNote = null;
            selecting = new Set();
            render();
        });
        select.disabled = !any;
        const into = icon('kasp-lc-in', say('importTip'), startImport);
        into.disabled = importing;
        return [out, select, into];
    }

    // Select mode's title bar: how many are ticked, and All (None once all are ticked)
    function selectHead(combos: readonly KaspCombo[]): HTMLElement[] {
        const count = el('div', 'kasp-lc-count');
        count.append(el('b', undefined, String(selecting?.size ?? 0)), document.createTextNode(` ${say('selected')}`));
        const every = combos.length > 0 && selecting?.size === combos.length;
        const all = el('button', 'kasp-lc-all', say(every ? 'none' : 'all'));
        all.type = 'button';
        feature.onElement(all, 'click', () => {
            selecting = new Set(every ? [] : combos.map((c) => c.id));
            render();
        });
        return [count, all];
    }

    // the file picked first (the browser opens its picker only from the click itself), then the garage asked for when it is not
    // loaded (with the window's cover, as Equip), then the import
    async function onImport(): Promise<void> {
        if (service === undefined || importing) return;
        const file = await service.chooseFile();
        if (file === null || win === null) return;
        importing = true;
        render();
        const cover = !service.ready();
        try {
            if (cover) showLoading();
            const ok = await service.loadGarage();
            loadFailed = !ok;
            fileReport = ok ? await service.importFile(file) : { ok: false, reason: 'not-loaded' };
            codeNote = null;
            report = null;
        } finally {
            importing = false;
            render();
            if (cover) await hideLoading();
        }
    }

    // the import's report in one line: how many combos were added, already saved, or broken and skipped; or why the file was refused
    function fileSummary(r: KaspComboImport): HTMLDivElement {
        const out = el('div', 'kasp-lc-sum');
        if (!r.ok) {
            out.classList.add('kasp-lc-filebad');
            out.textContent = say(`file-${r.reason}`);
            return out;
        }
        const counts: Array<[number, string, string]> = [
            [r.added, 'applied', 'fileAdded'],
            [r.known, 'unchanged', 'fileKnown'],
            [r.broken, 'failed', 'fileBroken'],
        ];
        for (const [count, status, word] of counts) {
            if (count === 0) continue;
            const part = el('span');
            part.append(el('i', `kasp-lc-dot kasp-lc-st-${status}`), el('b', undefined, String(count)), document.createTextNode(` ${say(word)}`));
            out.append(part);
        }
        if (out.childElementCount === 0) out.textContent = say('fileNothing');
        return out;
    }

    // ---- the chat code (31d2, the owner's pick A of blueprint/reference/combo-ideas/code-buttons.html): Share and Copy code beside
    // Equip, Paste code a fourth icon in the title bar opening a glass line under it ----

    function codeButtons(): HTMLButtonElement[] {
        const share = el('button', 'kasp-lc-side kasp-lc-share', say('share'));
        share.type = 'button';
        share.title = say('shareTip');
        share.disabled = picked === null;
        feature.onElement(share, 'click', () => {
            if (picked !== null) startShare(picked);
        });
        const copy = el('button', 'kasp-lc-side kasp-lc-copy');
        copy.type = 'button';
        copy.title = say('copyTip');
        copy.setAttribute('aria-label', copy.title);
        copy.disabled = picked === null;
        feature.onElement(copy, 'click', () => {
            if (picked !== null) startCopy(picked);
        });
        return [share, copy];
    }

    // Share: the dock switched to the game's chat (the game's own chat button, as the dock's CHAT tab does; this window closes once
    // the chat is drawn), the game's chat box waited for right after the click (2 s at most), then the line put in it with the caret at
    // its end. Never sent: the player picks who gets it and presses Enter. Without the box the line goes onto the clipboard instead.
    // the game's chat box has no class of its own (read in its code, build 6522cbc6: a plain text input, not bound to the game's
    // state, in a box styled without a name, the chat window's only input, at its foot); the last input in the chat window
    const SHARE_WAIT_MS = 2000;
    async function onShare(id: string): Promise<void> {
        const line = (await service?.shareLine(id)) ?? null;
        if (line === null) return;
        kaspDock?.swapTo('chat');
        const until = performance.now() + SHARE_WAIT_MS;
        const find = (): HTMLInputElement | null => {
            const all = document.querySelectorAll<HTMLInputElement>(`${dot(GAME_CLASS.chatWindow)} input:not([type="hidden"], [type="checkbox"], [type="radio"])`);
            return all[all.length - 1] ?? null;
        };
        let box = find();
        while (feature.on() && box === null && performance.now() < until) {
            await frame();
            box = find();
        }
        if (box === null) {
            console.info('[KI-test] combo share: the chat box did not show; the line went onto the clipboard');
            void navigator.clipboard.writeText(line).catch(() => undefined);
            return;
        }
        // the game's box is a React field: its own value setter, then an input event, or React puts its old text back
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box) as object, 'value')?.set;
        if (setter === undefined) box.value = line;
        else setter.call(box, line);
        box.dispatchEvent(new Event('input', { bubbles: true }));
        box.focus();
        try {
            box.setSelectionRange(line.length, line.length);
        } catch {
            // a field kind with no caret position: the text is in, the caret stays where the browser puts it
        }
    }

    async function onCopy(id: string): Promise<void> {
        const line = (await service?.shareLine(id)) ?? null;
        let copied = false;
        if (line !== null) {
            try {
                await navigator.clipboard.writeText(line);
                copied = true;
            } catch {
                // the browser refused (the page not focused, or the permission taken away): said below
            }
        }
        codeNote = { text: say(copied ? 'copied' : line === null ? 'missing' : 'copyFailed'), ok: copied };
        fileReport = null;
        report = null;
        render();
    }

    function pasteIcon(): HTMLButtonElement {
        const b = el('button', 'kasp-lc-fbtn kasp-lc-paste');
        b.type = 'button';
        b.title = say('pasteTip');
        b.setAttribute('aria-label', b.title);
        feature.onElement(b, 'click', openPaste);
        return b;
    }

    // the paste line under the title bar: the field, Add and Cancel; Enter adds and Escape closes while the field has the keys (the
    // game sees none)
    function openPaste(): void {
        if (win === null || head === null) return;
        const had = paste?.querySelector('input');
        if (had !== null && had !== undefined && paste?.isConnected === true) {
            had.focus();
            return;
        }
        const line = el('div', 'kasp-lc-pasteline');
        const input = el('input');
        input.placeholder = say('pasteHint');
        input.spellcheck = false;
        input.autocomplete = 'off';
        input.maxLength = 2000;
        const add = el('button', 'kasp-lc-pill kasp-lc-go', say('add'));
        add.type = 'button';
        const cancel = el('button', 'kasp-lc-pill', say('cancel'));
        cancel.type = 'button';
        for (const type of ['keydown', 'keyup', 'keypress'] as const) {
            feature.onElement(input, type, (event) => {
                event.stopPropagation();
                if (type === 'keydown' && event.key === 'Enter') startAdd(input.value, add);
                if (type === 'keydown' && event.key === 'Escape') closePaste();
            });
        }
        feature.onElement(add, 'click', () => startAdd(input.value, add));
        feature.onElement(cancel, 'click', closePaste);
        line.append(input, add, cancel);
        head.after(line);
        paste = line;
        feature.timeout(() => input.focus(), 0);
    }

    function closePaste(): void {
        paste?.remove();
        paste = null;
    }

    // a pasted line's combo added: the garage asked for first when it is not loaded (with the window's cover, as Import), then the
    // line closes when it was added, and stays open with the text to fix when it was not
    async function onAdd(text: string, button: HTMLButtonElement): Promise<void> {
        if (service === undefined || adding) return;
        adding = true;
        button.disabled = true;
        const cover = !service.ready();
        let result: KaspComboCodeAdd = { ok: false, reason: 'not-loaded' };
        try {
            if (cover) showLoading();
            const ok = await service.loadGarage();
            loadFailed = !ok;
            if (ok) result = await service.addCode(text);
        } finally {
            adding = false;
            button.disabled = false;
        }
        codeNote = codeWords(result);
        if (result.ok) {
            picked = service.list()[0]?.id ?? picked;
            closePaste();
        }
        report = null;
        fileReport = null;
        render();
        if (cover) await hideLoading();
    }

    function codeWords(r: KaspComboCodeAdd): { readonly text: string; readonly ok: boolean } {
        if (!r.ok) return { text: say(`code-${r.reason}`), ok: false };
        const left = r.left > 0 ? ` · ${say('codeLeft').replace('{n}', String(r.left))}` : '';
        return { text: say('codeAdded').replace('{name}', r.name) + left, ok: true };
    }

    // the code's words in the summary's place: green with a dot when it worked, yellow when not
    function codeLine(n: { readonly text: string; readonly ok: boolean }): HTMLDivElement {
        const out = el('div', 'kasp-lc-sum');
        if (!n.ok) {
            out.classList.add('kasp-lc-filebad');
            out.textContent = n.text;
            return out;
        }
        const part = el('span', 'kasp-lc-codeok');
        part.append(el('i', 'kasp-lc-dot kasp-lc-st-applied'), document.createTextNode(n.text));
        out.append(part);
        return out;
    }

    function message(ready: boolean): string | null {
        if (!ready && loadFailed) return say('loadFailed');
        const r = report?.report;
        if (r?.reason === 'busy' || r?.reason === 'missing') return say(r.reason);
        return null;
    }

    function equipButton(can: boolean, ready: boolean): HTMLButtonElement {
        const b = el('button', 'kasp-lc-equip', equipping ? say('equipping') : say('equip'));
        b.type = 'button';
        b.disabled = !can || equipping;
        // the cooldown is known only with the garage loaded (after the load, onEquip draws the foot again)
        const wait = ready ? (service?.cooldownMs() ?? 0) : 0;
        if (can && wait > 0 && !equipping) {
            const seconds = Math.ceil(wait / 1000);
            b.textContent = say('wait');
            b.classList.add('kasp-lc-cool');
            b.style.setProperty('--kasp-cb-from', String(seconds));
            b.style.animationDuration = `${seconds}s`;
            feature.onElement(b, 'animationend', (event) => {
                if (event.animationName === 'kasp-cb-countdown') renderFoot(service?.ready() ?? false);
            });
        }
        feature.onElement(b, 'click', () => {
            if (b.disabled || b.classList.contains('kasp-lc-cool') || picked === null) return;
            startEquip(picked);
        });
        return b;
    }

    async function onEquip(id: string): Promise<void> {
        // locked while the game searches for a battle (lobby_combos.css greys the window and its bar button; no equip show starts)
        if (service === undefined || document.documentElement.hasAttribute('data-kasp-at-search')) return;
        equipping = true;
        loadFailed = false;
        fileReport = null;
        codeNote = null;
        // the garage not loaded yet: the opening's request waited for (or, after a failed one, asked for again), then the equip goes
        // on by itself
        if (!service.ready()) {
            showLoading();
            const ok = await service.loadGarage();
            if (!ok || service.cooldownMs() > 0) {
                loadFailed = !ok;
                equipping = false;
                render();
                await hideLoading();
                return;
            }
            render();
            await hideLoading();
        }
        renderFoot(true);
        // the equip show on the hangar's rings (31c2, lobby.ts), as the garage's: not for the combo already worn, and off with the
        // garage's equip show switch
        const svc = service;
        const fresh = svc.worn() !== id;
        const lobby = window.__kaspLobby;
        try {
            // with the show, the equip goes out once the old tank is gone (so a new tank already loaded is never seen early)
            const equip = (): Promise<KaspComboReport> => svc.equip(id);
            const run = fresh && lobby !== undefined && (window.__kaspPage?.isOn('kasp_comboshow') ?? true) ? lobby.equipShow(equip) : equip();
            report = { id, report: await run };
        } finally {
            equipping = false;
            render();
        }
    }

    // the list glides under the wheel, the page's one glide (core/glide.ts)
    const glide = kaspGlide.glider(true);
    function hookWheel(box: HTMLDivElement): void {
        feature.onElement(
            box,
            'wheel',
            (event) => {
                if (event.ctrlKey) return;
                event.preventDefault();
                event.stopPropagation();
                if (glide !== null) glide.notch(box, true, event);
                else box.scrollTop += event.deltaY;
            },
            { passive: false },
        );
    }

    // ---- the bottom bar's button: an item of the game's own list, before the clan button ----

    const MENU = GAME_CLASS.footerMenu;
    let item: HTMLElement | null = null;

    // page_marks.ts calls this each time the game draws the bottom bar anew (null: no bar): our item goes back into its list
    function footer(bar: Element | null): void {
        const list = bar?.querySelector('ul') ?? null;
        if (list === null) {
            // the lobby has gone: a remembered button would keep it all alive through the battle (battle lag, 2026-12-26)
            item = null;
            return;
        }
        if (item !== null && item.parentElement === list) return;
        // the game's items: each a child of the list, holding (or being) a menu cell; ours is built the same way
        const clan = list.querySelector(dot(GAME_CLASS.clanButton));
        const sample = (clan?.closest('ul > *') ?? list.firstElementChild) as HTMLElement | null;
        if (sample === null) return;
        item = document.createElement(sample.tagName);
        const cell = sample.classList.contains(MENU) ? item : item.appendChild(document.createElement('div'));
        cell.classList.add(MENU, 'kasp-lc-button');
        cell.append(el('div'));
        // open only: the window is left by its back arrow
        feature.onElement(item, 'click', () => {
            // locked while the game searches for a battle (lobby_combos.css greys the button)
            if (isOpen() || document.documentElement.hasAttribute('data-kasp-at-search')) return;
            const dock = kaspDock;
            if (dock !== undefined) dock.swapTo('combos');
            else open();
        });
        const clanItem = clan?.closest('ul > *') ?? null;
        list.insertBefore(item, clanItem);
    }

    // the async actions as the clicks start them, through the box (a rejection counts as an error)
    const startLoadOnOpen = feature.guard(loadOnOpen);
    const startImport = feature.guard(onImport);
    const startShare = feature.guard(onShare);
    const startCopy = feature.guard(onCopy);
    const startAdd = feature.guard(onAdd);
    const startEquip = feature.guard(onEquip);

    // Switched off: the window closes and its button leaves the bar (the box has taken its timers away).
    feature.onOff(() => {
        close();
        item?.remove();
        item = null;
        document.documentElement.removeAttribute(ON_MARK);
    });

    // open, leave and footer come from page_marks.ts and the dock: guarded (page_marks.ts calls them inside its frame loop, which an
    // error would stop); close and isOpen stay plain, so the dock can always close it
    const combosWindow: KaspLobbyCombos = {
        open: feature.guard(open),
        close,
        leave: feature.guard(leave),
        isOpen,
        closer,
        footer: feature.guard(footer),
    };
    linkToMarks(combosWindow);
    linkToDock(combosWindow);
    document.documentElement.setAttribute(ON_MARK, '');
});
