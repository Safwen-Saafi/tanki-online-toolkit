// MAIN-world content script: the lobby's Combos window (build-plan 31c, the owner's option 1, 2026-12-01). A button of its own in the
// lobby's bottom-left bar (an item of the game's own list, before the clan button, page_marks.ts tells this script each time the game
// draws the bar) opens it in the dock, beside news, chat and friends, with its own COMBOS tab in the dock's tab row
// (lobby_ui.ts treats it as the dock's fourth member: switching to and from it, a press off it, Esc and the closing animation).
// While it is open <html> carries data-kasp-lobby-combos: lobby.ts glides the camera so the tank stands on the right half, and the
// stylesheet fades the lobby's right block away. Inside: the saved combos as cards (the garage's cards: name, turret and hull in
// their skins, the green tick on the worn one), a click picks one, Equip puts it on through the combo service (combos.ts), instant
// (no equip show in the lobby), with the last equip's summary in the title bar and the cooldown counted down on the button. Before the
// garage was opened this session the game has not sent the garage's items: the cards are dimmed and Equip is off, with a note.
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
        notReady: 'Open the garage once to equip combos.',
        empty: "No combos yet. Save one on the garage's Combos screen.",
        sumApplied: 'changed',
        sumUnchanged: 'already on',
        sumSkipped: 'skipped',
        sumFailed: 'failed',
        busy: 'Still equipping the last one',
        missing: 'This combo is gone',
    };
    const RU: Words = {
        equip: 'Установить',
        equipping: 'Устанавливаю...',
        wait: 'Жди',
        notReady: 'Открой гараж один раз, чтобы ставить комбо.',
        empty: 'Комбо пока нет. Сохрани комбо на экране комбо в гараже.',
        sumApplied: 'заменено',
        sumUnchanged: 'уже стоит',
        sumSkipped: 'пропущено',
        sumFailed: 'не вышло',
        busy: 'Ещё ставлю прошлое комбо',
        missing: 'Этого комбо больше нет',
    };
    const say = (key: string): string => ((page?.language() ?? 'EN') === 'RU' ? RU : EN)[key] ?? key;

    let win: HTMLDivElement | null = null;
    let head: HTMLDivElement | null = null;
    let list: HTMLDivElement | null = null;
    let foot: HTMLDivElement | null = null;
    let picked: string | null = null;
    let report: { readonly id: string; readonly report: KaspComboReport } | null = null;
    let equipping = false;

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
        render();
    }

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

    // the cards (on opening and after an equip: the worn mark and the pictures may change), the summary and the foot
    function render(): void {
        if (list === null || head === null) return;
        const ready = service?.ready() ?? false;
        const combos = service?.list() ?? [];
        const worn = ready ? (service?.worn() ?? null) : null;
        if (picked === null || !combos.some((c) => c.id === picked)) picked = worn ?? combos[0]?.id ?? null;
        const sum = summary();
        head.replaceChildren(...(sum === null ? [] : [sum]));
        list.classList.toggle('kasp-lc-off', !ready);
        const cards: HTMLElement[] = [];
        if (combos.length === 0) cards.push(el('div', 'kasp-lc-empty', say('empty')));
        for (const combo of combos) {
            const card = el('button', 'kasp-lc-card');
            card.type = 'button';
            card.dataset['id'] = combo.id;
            card.classList.toggle('kasp-lc-picked', combo.id === picked);
            card.classList.toggle('kasp-lc-worn', combo.id === worn);
            const views = ready ? (service?.describe(combo.id) ?? null) : null;
            const look = (slot: 'turret' | 'hull'): string | null => views?.find((v) => v.slot === slot)?.picture ?? combo[slot]?.picture ?? null;
            card.append(el('b', undefined, combo.name), picture(look('turret')), picture(look('hull')));
            card.addEventListener('click', () => pick(combo.id));
            cards.push(card);
        }
        list.replaceChildren(...cards);
        renderFoot(ready);
    }

    // a pick: only the white edge moves, and the foot follows
    function pick(id: string): void {
        picked = id;
        for (const card of list?.children ?? []) if (card instanceof HTMLElement) card.classList.toggle('kasp-lc-picked', card.dataset['id'] === id);
        renderFoot(service?.ready() ?? false);
    }

    function renderFoot(ready: boolean): void {
        if (foot === null) return;
        const note = message(ready);
        foot.replaceChildren(...(note === null ? [] : [el('div', 'kasp-lc-note', note)]), equipButton(ready && picked !== null));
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

    function message(ready: boolean): string | null {
        if (!ready) return say('notReady');
        const r = report?.report;
        if (r?.reason === 'busy' || r?.reason === 'missing') return say(r.reason);
        return null;
    }

    function equipButton(can: boolean): HTMLButtonElement {
        const b = el('button', 'kasp-lc-equip', equipping ? say('equipping') : say('equip'));
        b.type = 'button';
        b.disabled = !can || equipping;
        const wait = service?.cooldownMs() ?? 0;
        if (can && wait > 0 && !equipping) {
            const seconds = Math.ceil(wait / 1000);
            b.textContent = say('wait');
            b.classList.add('kasp-lc-cool');
            b.style.setProperty('--kasp-cb-from', String(seconds));
            b.style.animationDuration = `${seconds}s`;
            b.addEventListener('animationend', (event) => {
                if (event.animationName === 'kasp-cb-countdown') renderFoot(true);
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
