// MAIN-world content script: the lobby's Combos window (build-plan 31c, the owner's option 1, 2026-12-01). A button of its own in the
// lobby's bottom-left bar (an item of the game's own list, before the clan button, page_marks.ts tells this script each time the game
// draws the bar) opens it in the dock, beside news, chat and friends, with its own COMBOS tab in the dock's tab row
// (lobby_ui.ts treats it as the dock's fourth member: switching to and from it, a press off it, Esc and the closing animation).
// While it is open <html> carries data-kasp-lobby-combos: lobby.ts glides the camera so the tank stands on the right half, and the
// stylesheet fades the lobby's right block away. Inside: the saved combos as cards (the garage's cards: name, turret and hull in
// their skins, the green tick on the worn one), a click picks one, Equip puts it on through the combo service (combos.ts), instant
// (no equip show in the lobby), with the last equip's summary in the title bar and the cooldown counted down on the button. Before the
// garage is loaded (after the login and after every battle the game has not sent, or has thrown away, the garage's items) the cards
// still show, bright, from the saved combos, with the worn mark as last seen, and opening the window asks the game for the garage
// (the combo service's loadGarage(), the Garage button's own request, owner's pick 2026-12-02), "Loading garage..." meanwhile; a
// press of Equip before it has come waits for it and equips then.
// The window is built once when it opens (its parts' opening animations play then only); a pick only moves the white edge, an equip
// refreshes the parts that change. Its list scrolls as the friends list does (the game's own overflowScrollFriends style, the same
// padding and fades). Only with the combo manager (the service) and the lobby screen restyle (the dock). Nothing runs between clicks.
(function () {
    'use strict';

    const service = window.__kaspComboService;
    const page = window.__kaspPage;
    if (service === undefined || !(page?.isOn('kasp_lobbyui') ?? true)) return;

    const MARK = 'data-kasp-lobby-combos';
    const ON_MARK = 'data-kasp-lobby-combos-on';

    type Words = Readonly<Record<string, string>>;
    const EN: Words = {
        equip: 'Equip',
        equipping: 'Equipping...',
        wait: 'Wait',
        loading: 'Loading garage...',
        loadFailed: 'The garage did not load. Try again.',
        empty: "No combos yet. Save one on the garage's Combos screen.",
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
        'file-not-loaded': 'The garage did not load. Try again.',
        'file-storage': 'The browser refused to save',
    };
    const RU: Words = {
        equip: 'Установить',
        equipping: 'Устанавливаю...',
        wait: 'Жди',
        loading: 'Загружаю гараж...',
        loadFailed: 'Гараж не загрузился. Попробуй ещё раз.',
        empty: 'Комбо пока нет. Сохрани комбо на экране комбо в гараже.',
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
        'file-not-loaded': 'Гараж не загрузился. Попробуй ещё раз.',
        'file-storage': 'Браузер не дал сохранить',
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
    const picture = (address: string | null): HTMLImageElement => {
        const img = el('img');
        img.alt = '';
        img.draggable = false;
        if (address !== null) img.src = address;
        img.addEventListener('error', () => (img.style.visibility = 'hidden'));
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
            back.addEventListener('click', () => {
                const dock = window.__kaspDock;
                if (dock !== undefined) dock.close('combos');
                else close();
            });
            document.body.append(back);
        }
        document.documentElement.setAttribute(MARK, '');
        // the equip show's sound read once (31c2, lobby.ts)
        window.__kaspLobby?.equipPrepare();
        report = null;
        fileReport = null;
        selecting = null;
        loadFailed = false;
        render();
        void loadOnOpen();
    }

    // the garage asked for once per opening while it is not loaded (the player's click on the Combos button), the window redrawn
    // when it has come (the cards' pictures and the worn mark from the garage, the cooldown on the button)
    async function loadOnOpen(): Promise<void> {
        if (service === undefined || service.ready()) return;
        showLoading();
        const ok = await service.loadGarage();
        loadFailed = !ok;
        render();
        await hideLoading();
    }

    // While the garage loads (owner 2026-12-02): a cover over the cards and the foot, greying them and taking every click, with a
    // turning ring and "Loading garage..." in its middle (lobby_combos.css); the title bar (the dock's tabs) stays usable. The cover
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
        wait.addEventListener('animationend', () => wait.remove(), { once: true });
        // the cover never left behind (taking clicks) if the fade does not run
        window.setTimeout(() => wait.remove(), 600);
    }
    const sleep = (ms: number): Promise<void> => new Promise((done) => window.setTimeout(done, ms));
    const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));

    // the way back to the lobby (owner 2026-12-01): a round arrow on the right, seen only while the window is open (lobby_combos.css);
    // a press anywhere else leaves the window open (lobby_ui.ts)
    let back: HTMLButtonElement | null = null;

    function close(): void {
        document.documentElement.removeAttribute(MARK);
        win?.remove();
        win = head = list = foot = null;
    }

    // what closes it at once (lobby_ui.ts presses it, after its closing animation when the player closed it)
    const closer = el('button');
    closer.type = 'button';
    closer.addEventListener('click', close);

    // ---- drawing ----

    // the cards (on opening, when the garage has loaded and after an equip: the worn mark and the pictures may change), the summary
    // and the foot. The garage is read once for the whole drawing (the service's snapshot, never per card), and a card already on
    // screen is kept and only updated (its pictures are not loaded again), so a redraw changes only what changed.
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
            const sum = fileReport !== null ? fileSummary(fileReport) : summary();
            head.replaceChildren(...(sum === null ? [] : [sum]), ...fileButtons(combos.length > 0));
        }
        const had = new Map<string, HTMLButtonElement>();
        for (const card of list.children) if (card instanceof HTMLButtonElement && card.dataset['id'] !== undefined) had.set(card.dataset['id'], card);
        const cards: HTMLElement[] = [];
        if (combos.length === 0) cards.push(el('div', 'kasp-lc-empty', say('empty')));
        for (const combo of combos) {
            const views = snap?.views.get(combo.id) ?? null;
            const look = (slot: 'turret' | 'hull'): string | null => views?.find((v) => v.slot === slot)?.picture ?? combo[slot]?.picture ?? null;
            let card = had.get(combo.id);
            if (card === undefined) {
                card = el('button', 'kasp-lc-card');
                card.type = 'button';
                card.dataset['id'] = combo.id;
                card.append(el('b'), picture(null), picture(null));
                const id = combo.id;
                card.addEventListener('click', () => pick(id));
            }
            const [name, turret, hull] = card.children;
            if (name !== undefined && name.textContent !== combo.name) name.textContent = combo.name;
            if (turret instanceof HTMLImageElement) show(turret, look('turret'));
            if (hull instanceof HTMLImageElement) show(hull, look('hull'));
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
            cancel.addEventListener('click', () => {
                selecting = null;
                render();
            });
            const out = el('button', 'kasp-lc-equip', `${say('export')} ${chosen.size}`);
            out.type = 'button';
            out.disabled = chosen.size === 0;
            out.addEventListener('click', () => {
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
        foot.replaceChildren(...(note === null ? [] : [el('div', 'kasp-lc-note', note)]), equipButton(picked !== null, ready));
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
            b.addEventListener('click', click);
            return b;
        };
        const out = icon('kasp-lc-out', say('exportTip'), () => {
            if (picked !== null) void service?.exportFile([picked]);
        });
        out.disabled = picked === null;
        const select = icon('kasp-lc-sel', say('selectTip'), () => {
            selecting = new Set();
            render();
        });
        select.disabled = !any;
        const into = icon('kasp-lc-in', say('importTip'), () => void onImport());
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
        all.addEventListener('click', () => {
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
            b.addEventListener('animationend', (event) => {
                if (event.animationName === 'kasp-cb-countdown') renderFoot(service?.ready() ?? false);
            });
        }
        b.addEventListener('click', () => {
            if (b.disabled || b.classList.contains('kasp-lc-cool') || picked === null) return;
            void onEquip(picked);
        });
        return b;
    }

    async function onEquip(id: string): Promise<void> {
        if (service === undefined) return;
        equipping = true;
        loadFailed = false;
        fileReport = null;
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
    const glide = window.__kaspGlide?.glider(true) ?? null;
    function hookWheel(box: HTMLDivElement): void {
        box.addEventListener(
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

    const MENU = 'FooterComponentStyle-containerMenu';
    let item: HTMLElement | null = null;

    // page_marks.ts calls this each time the game draws the bottom bar anew (null: no bar): our item goes back into its list
    function footer(bar: Element | null): void {
        const list = bar?.querySelector('ul') ?? null;
        if (list === null || (item !== null && item.parentElement === list)) return;
        // the game's items: each a child of the list, holding (or being) a menu cell; ours is built the same way
        const clan = list.querySelector('.FooterComponentStyle-clanButton');
        const sample = (clan?.closest('ul > *') ?? list.firstElementChild) as HTMLElement | null;
        if (sample === null) return;
        item = document.createElement(sample.tagName);
        const cell = sample.classList.contains(MENU) ? item : item.appendChild(document.createElement('div'));
        cell.classList.add(MENU, 'kasp-lc-button');
        cell.append(el('div'));
        // open only: the window is left by its back arrow
        item.addEventListener('click', () => {
            if (isOpen()) return;
            const dock = window.__kaspDock;
            if (dock !== undefined) dock.swapTo('combos');
            else open();
        });
        const clanItem = clan?.closest('ul > *') ?? null;
        list.insertBefore(item, clanItem);
    }

    window.__kaspLobbyCombos = { open, close, isOpen, closer, footer };
    document.documentElement.setAttribute(ON_MARK, '');
})();
