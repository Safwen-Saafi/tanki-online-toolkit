// MAIN-world content script: the garage's Combos screen (build-plan 31b, the owner's idea C of
// blueprint/reference/combo-ideas/ideas.html, 2026-12-01). The Combos tab is one of the game's own tabs, with the game's own logic
// (the owner, 2026-12-01): the injector (patchComboTab) adds it, last, to the garage bar's list as the game's empty category
// INVISIBLE, so its click is the game's own (pick that category, open its screen): the game unmounts the screen before, draws its
// garage frame with nothing in it, lights our tab, keeps the tank shown, and leaves it by its own tab change, Q, E or back arrow.
// window.__kaspCombosTab (here) answers the game for that category: its tab name, the tab to light, the screen title, whether the
// tank shows. This script only puts our column and cards in the empty frame while our tab is lit (page_marks.ts tells it, seen, each
// time the lit garage tab changes) and takes them away when it is not: small cards along the bottom (the first one saves what is
// worn), a click picks one, the left column shows that combo whole (each part's name and picture read live from the game, a part no
// longer owned dimmed), and its Equip button puts it on through the combo service (combos.ts). <html> carries data-kasp-combos
// while it is up (showroom.ts: the Turrets pose). Only with the showroom garage switch (its column), read at start. Nothing runs
// between clicks; the cooldown is a CSS animation.
// In a battle (build-plan 49c) the column has a second page, Choose prots: the protections the enemies' turrets ask for, the best ones
// ticked, and the button that puts the combo and the ticked ones on; each card says how many enemies are protected against its turret.
// Both are read from the battle at a drawing, in the same read of the garage, never by themselves.
// It runs in a feature box (core/box.ts, build-plan 34f4): the Combos tab's answers go through it as hooks that give the game's own
// answer for an empty category when ours throws or the box is off, and so do its listeners, timers and async actions. Switched off,
// our screen closes; the tab stays in the game's bar with no name, and opening it shows the game's empty category.
import { GAME_CLASS } from '../../game_classes';
import { startBox } from '../core/box';
import { kaspGlide } from '../core/glide';
import { clickTick, goesAlone, startingTicks } from './battle_protections';
import { kaspComboAnim } from './combo_anim';
import { kaspComboService } from './combos';
import type { KaspBattle, KaspBattleProtection, KaspCombo, KaspComboCodeAdd, KaspComboImport, KaspComboPart, KaspComboService, KaspComboSlot, KaspComboSnapshot, KaspComboView } from './combos';

startBox('combos-screen', (feature) => {
    'use strict';

    const service = kaspComboService;
    const page = window.__kaspPage;
    if (service === undefined || !(page?.isOn('kasp_showroom') ?? true)) return;

    const SCREEN_ID = 'kasp-combos';
    const MARK = 'data-kasp-combos';
    const BOX = GAME_CLASS.garage;
    const MAX_NAME = 32;

    type Words = Readonly<Record<string, string>>;
    const EN: Words = {
        tab: 'Combos',
        combo: 'Combo',
        save: 'Save',
        saveWhat: 'what you wear',
        known: 'Already saved',
        saved: 'Saved',
        nothing: 'Nothing worn to save',
        notLoaded: 'Open the garage first',
        storage: 'The browser refused to save',
        equip: 'Equip',
        equipping: 'Equipping...',
        wait: 'Wait',
        rename: 'Rename',
        delete: 'Delete',
        deleteTitle: 'Delete combo',
        deleteText: 'Delete “{name}”? This cannot be undone.',
        cancel: 'Cancel',
        empty: 'No combos yet',
        emptyHint: 'Put on what you like, then press Save on the first card.',
        notOwned: 'not owned',
        standard: 'Standard',
        locked: 'Not available',
        applied: 'changed',
        unchanged: 'already on',
        'not-owned': 'not owned, skipped',
        failed: 'failed',
        sumApplied: 'changed',
        sumUnchanged: 'already on',
        sumSkipped: 'skipped',
        sumFailed: 'failed',
        busy: 'Still equipping the last one',
        missing: 'This combo is gone',
        turret: 'Turret',
        hull: 'Hull',
        grenade: 'Grenade',
        drone: 'Drone',
        paint: 'Paint',
        augment: 'Augment',
        skin: 'Skin',
        turretShot: 'Shot colour',
        gear: 'Equipment',
        export: 'Export',
        import: 'Import',
        exportTip: 'Save this combo in a file',
        select: 'Select',
        selectTip: 'Select combos to export',
        all: 'All',
        none: 'None',
        selectHint: 'Click the combos to put in the file',
        selected: 'selected',
        importTip: 'Add the combos of a file',
        fileAdded: 'added',
        fileKnown: 'already saved',
        fileBroken: 'broken, skipped',
        fileNothing: 'No combos in this file',
        'file-not-ours': 'This is not a combos file',
        'file-damaged': 'This file is damaged or was changed',
        'file-newer': 'This file is from a newer version of the extension',
        'file-too-big': 'This file is too big',
        'file-not-loaded': 'Open the garage first',
        'file-storage': 'The browser refused to save',
        copyTip: "Copy this combo's code (for the chat or Discord)",
        copied: 'Code copied',
        copyFailed: 'The browser refused to copy',
        paste: 'Paste code',
        pasteTip: 'Add a combo from a code',
        pasteHint: 'Paste a combo code here (Ctrl+V)',
        add: 'Add',
        codeAdded: 'Added: {name}',
        codeLeft: 'left out: {n} (not in your game)',
        'code-not-code': 'This is not a combo code',
        'code-broken': 'This code is broken',
        'code-newer': 'This code is from a newer version of the extension',
        'code-known': 'Already saved',
        'code-nothing': 'Nothing in this code is in your game',
        'code-not-loaded': 'Open the garage first',
        'code-storage': 'The browser refused to save',
        choose: 'Choose prots',
        back: 'Back',
        equipCombo: 'Equip combo',
        needed: "Against this battle's turrets",
        others: 'The others',
        places: '{n} of {m}',
        alone: '{name} goes alone',
        noEnemies: 'No enemies to count yet',
        'kills-one': '{n} kill',
        'kills-other': '{n} kills',
        shield: 'Enemies protected against this turret: {n}',
    };
    // the game's own words where it has them (устройство, модуль защиты, установить), players' words for the rest
    const RU: Words = {
        tab: 'Комбо',
        combo: 'Комбо',
        save: 'Сохранить',
        saveWhat: 'то, что на тебе',
        known: 'Уже сохранено',
        saved: 'Сохранено',
        nothing: 'На танке нечего сохранять',
        notLoaded: 'Сначала открой гараж',
        storage: 'Браузер не дал сохранить',
        equip: 'Установить',
        equipping: 'Устанавливаю...',
        wait: 'Жди',
        rename: 'Переименовать',
        delete: 'Удалить',
        deleteTitle: 'Удалить комбо',
        deleteText: 'Удалить «{name}»? Вернуть его будет нельзя.',
        cancel: 'Отмена',
        empty: 'Комбо пока нет',
        emptyHint: 'Собери танк как нравится и нажми «Сохранить» на первой карточке.',
        notOwned: 'нет в гараже',
        standard: 'Стандарт',
        locked: 'Недоступно',
        applied: 'заменено',
        unchanged: 'уже стоит',
        'not-owned': 'нет в гараже, пропущено',
        failed: 'не вышло',
        sumApplied: 'заменено',
        sumUnchanged: 'уже стоит',
        sumSkipped: 'пропущено',
        sumFailed: 'не вышло',
        busy: 'Ещё ставлю прошлое комбо',
        missing: 'Этого комбо больше нет',
        turret: 'Пушка',
        hull: 'Корпус',
        grenade: 'Граната',
        drone: 'Дрон',
        paint: 'Краска',
        augment: 'Устройство',
        skin: 'Скин',
        turretShot: 'Цвет выстрела',
        gear: 'Снаряжение',
        export: 'Экспорт',
        import: 'Импорт',
        exportTip: 'Сохранить это комбо в файл',
        select: 'Выбрать',
        selectTip: 'Выбрать комбо для экспорта',
        all: 'Все',
        none: 'Снять все',
        selectHint: 'Нажми на комбо, которые нужно сохранить в файл',
        selected: 'выбрано',
        importTip: 'Добавить комбо из файла',
        fileAdded: 'добавлено',
        fileKnown: 'уже есть',
        fileBroken: 'сломано, пропущено',
        fileNothing: 'В файле нет комбо',
        'file-not-ours': 'Это не файл с комбо',
        'file-damaged': 'Файл повреждён или изменён',
        'file-newer': 'Файл из более новой версии расширения',
        'file-too-big': 'Файл слишком большой',
        'file-not-loaded': 'Сначала открой гараж',
        'file-storage': 'Браузер не дал сохранить',
        copyTip: 'Скопировать код этого комбо (для чата или Discord)',
        copied: 'Код скопирован',
        copyFailed: 'Браузер не дал скопировать',
        paste: 'Вставить код',
        pasteTip: 'Добавить комбо по коду',
        pasteHint: 'Вставь сюда код комбо (Ctrl+V)',
        add: 'Добавить',
        codeAdded: 'Добавлено: {name}',
        codeLeft: 'пропущено: {n} (нет в твоей игре)',
        'code-not-code': 'Это не код комбо',
        'code-broken': 'Код повреждён',
        'code-newer': 'Код из более новой версии расширения',
        'code-known': 'Уже сохранено',
        'code-nothing': 'Ничего из этого кода нет в твоей игре',
        'code-not-loaded': 'Сначала открой гараж',
        'code-storage': 'Браузер не дал сохранить',
        choose: 'Выбрать защиту',
        back: 'Назад',
        equipCombo: 'Установить комбо',
        needed: 'Против пушек этого боя',
        others: 'Остальные',
        places: '{n} из {m}',
        alone: '{name} ставится отдельно',
        noEnemies: 'Врагов пока не видно',
        'kills-one': '{n} убийство',
        'kills-few': '{n} убийства',
        'kills-many': '{n} убийств',
        'kills-other': '{n} убийства',
        shield: 'Врагов с защитой от этой пушки: {n}',
    };
    const russian = (): boolean => (page?.language() ?? 'EN') === 'RU';
    const say = (key: string): string => (russian() ? RU : EN)[key] ?? key;
    const kills = (n: number): string => say(`kills-${new Intl.PluralRules(russian() ? 'ru' : 'en').select(n)}`).replace('{n}', String(n));

    // the column's parts (the owner's design C, 2026-12-01): one card per group, names only (no kind words). The turret and the hull
    // big, with their augment, skin and shot colour as chips under them; then the equipment, three tiles in a row. No
    // protections: a combo has none (build-plan 49b).
    const OWNERS = [
        { slot: 'turret', extras: ['turretAugment', 'turretSkin', 'turretShot'] },
        { slot: 'hull', extras: ['hullAugment', 'hullSkin'] },
    ] as const;
    const GEAR: readonly string[] = ['grenade', 'drone', 'paint'];
    const SHOWN: readonly string[] = [...OWNERS.flatMap((o) => [o.slot, ...o.extras]), ...GEAR];
    const KIND: Readonly<Record<string, string>> = { turretAugment: 'augment', hullAugment: 'augment', turretSkin: 'skin', hullSkin: 'skin' };

    let screen: HTMLDivElement | null = null;
    // the column and the card row: made once when the screen opens (so their slide-in plays then only), refilled by render(). The
    // row (owner 2026-12-02): the Save and file cards held still on the left, the combos in a list that scrolls beside them, with
    // the game's own card row arrows at its ends (made once too, so the list keeps its place across drawings)
    let col: HTMLDivElement | null = null;
    let row: HTMLDivElement | null = null;
    let held: HTMLDivElement | null = null;
    let list: HTMLDivElement | null = null;
    let picked: string | null = null;
    let report: { readonly id: string; readonly report: KaspComboReport } | null = null;
    // the last import's report (31d1), shown in the equip summary's place until the next equip, save or import
    let fileReport: KaspComboImport | null = null;
    let importing = false;
    // Select mode (31d1, owner 2026-12-02): the combos ticked for one file, or null when not selecting
    let selecting: Set<string> | null = null;
    // the chat code (31d2): the last Copy's or Add's words, shown in the equip summary's place until the next equip, save or import;
    // the paste line while it is open (over the card row, where Select's hint sits)
    let codeNote: { readonly text: string; readonly ok: boolean } | null = null;
    let paste: HTMLDivElement | null = null;
    let adding = false;
    let note: string | null = null;
    // the delete dialog while it is up, and its key catcher (the game sees no key while it is up)
    let dialog: HTMLDivElement | null = null;
    // the delete question's key listeners on the window, by their removers
    let dialogKeys: Array<() => void> = [];
    // the window's resize listener while our screen is up, by its remover
    let stopResize = (): void => {};
    let renaming = false;
    let equipping = false;
    // the Choose prots page (49c) while it is open: the battle as it was when it opened, and the ticked protections by their property.
    // The ticks belong to the battle, so another combo picked keeps them.
    interface Choice {
        readonly battle: KaspBattle;
        ticks: readonly string[];
    }
    let choosing: Choice | null = null;
    let dragId: string | null = null;
    // the card to flash once at the next drawing (the Save card pointed at it)
    let flashing: string | null = null;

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

    // ---- the tab: one of the game's own (patchComboTab) ----

    // the game's empty category the Combos tab is (its name is the same in every build: the game's enums keep their names)
    const OUR_CATEGORY = 'INVISIBLE';
    const isOurs = (category: unknown): boolean => {
        try {
            return String(category) === OUR_CATEGORY;
        } catch {
            return false;
        }
    };

    // our tab's place: right after the game's categories, as the injector counted them on the bar's last draw (index below); -1
    // until the bar was drawn. One answer for the tab the game lights and the screen we open (audit F-77).
    let ourPlace = -1;

    function open(): void {
        const owner = document.getElementsByClassName(BOX)[0];
        if (owner === undefined || (screen !== null && screen.isConnected)) return;
        screen?.remove();
        screen = el('div');
        screen.id = SCREEN_ID;
        col = el('div', 'kasp-cb-col kasp-cb-glass');
        row = el('div', 'kasp-cb-row');
        held = el('div', 'kasp-cb-held');
        list = el('div', 'kasp-cb-list');
        const track = el('div', 'kasp-cb-track');
        track.append(list, arrow(-1), arrow(1));
        row.append(held, track);
        hookRow(row, list);
        screen.append(col, row);
        owner.append(screen);
        stopResize = feature.listen(window, 'resize', edges);
        document.documentElement.setAttribute(MARK, '');
        note = null;
        report = null;
        fileReport = null;
        codeNote = null;
        selecting = null;
        choosing = null;
        renaming = false;
        render();
    }

    function close(): void {
        closeDialog();
        closePaste();
        selecting = null;
        choosing = null;
        document.documentElement.removeAttribute(MARK);
        screen?.remove();
        screen = null;
        col = null;
        row = null;
        held = null;
        list = null;
        stopResize();
        stopResize = (): void => {};
    }

    // Each answer falls back to the game's own for its empty category: no name, the game's index, no title, no tank.
    window.__kaspCombosTab = {
        label: feature.hook(() => say('tab'), () => ''),
        // the tab the game lights: its own answer, or ours when the current category is ours (not in its list: -1). Ours is last,
        // after one tab per game category, so its place is the injector's count of them: the page has no tab bar yet when the
        // screen is opened from the main screen's Combos button (build-plan 38)
        index: feature.hook(
            (game: number, category: unknown, categories: number) => {
                ourPlace = categories;
                return game < 0 && isOurs(category) ? categories : game;
            },
            (game: number) => game,
        ),
        // the screen title: the category's name, which the game leaves empty for ours
        title: feature.hook((category: unknown) => (isOurs(category) ? say('tab') : ''), () => ''),
        // the 3D tank stays shown on our screen, as on Turrets
        shows: feature.hook((category: unknown) => isOurs(category), () => false),
        // page_marks.ts: the garage's lit tab now (its place, 'main', or null with no garage)
        seen: feature.guard((tab: string | null) => {
            if (tab !== null && ourPlace >= 0 && tab === String(ourPlace)) open();
            else close();
        }),
    };
    // switched off: our screen closes (the box has taken its window listeners off)
    feature.onOff(close);

    // ---- drawing ----

    function render(): void {
        if (col === null || held === null || list === null) return;
        const combos = service?.list() ?? [];
        // the garage read once for the whole drawing (the service's snapshot), never per card
        const snap = service?.snapshot() ?? null;
        const worn = snap?.worn ?? null;
        if (picked === null || !combos.some((c) => c.id === picked)) picked = worn ?? combos[0]?.id ?? null;
        if (selecting !== null) selecting = new Set(combos.filter((c) => selecting?.has(c.id)).map((c) => c.id));
        screen?.classList.toggle('kasp-cb-selecting', selecting !== null);
        screen?.querySelector('.kasp-cb-hint')?.remove();
        if (selecting !== null) {
            const hint = el('div', 'kasp-cb-hint kasp-cb-glass', `${say('selectHint')} · `);
            hint.append(el('b', undefined, String(selecting.size)), document.createTextNode(` ${say('selected')}`));
            screen?.append(hint);
        }
        held.replaceChildren();
        list.replaceChildren();
        col.replaceChildren();
        drawRow(held, list, combos, worn, snap);
        edges();
        const combo = combos.find((c) => c.id === picked) ?? null;
        const battle = snap?.battle ?? null;
        if (combo === null || battle === null) choosing = null;
        // in a battle both pages are drawn, one over the other with only one shown (combos_screen.css), so the column has the size of
        // the taller one and nothing jumps between them
        const pages = combo !== null && battle !== null;
        col.classList.toggle('kasp-cb-pages', pages);
        if (!pages) drawColumn(col, combo, snap);
        else {
            const first = el('div', `kasp-cb-page${choosing === null ? '' : ' kasp-cb-away'}`);
            const second = el('div', `kasp-cb-page${choosing === null ? ' kasp-cb-away' : ''}`);
            drawColumn(first, combo, snap);
            drawChoice(second, combo, choosing ?? freshChoice(battle));
            col.append(first, second);
        }
        flashing = null;
    }

    const freshChoice = (battle: KaspBattle): Choice => ({ battle, ticks: startingTicks(battle.protections, battle.slots) });

    function drawRow(held: HTMLDivElement, list: HTMLDivElement, combos: readonly KaspCombo[], worn: string | null, snap: KaspComboSnapshot | null): void {
        // what is worn is already a saved combo (exactly): the Save card says so, and a click shows that combo instead of saving
        const same = snap?.same ?? null;
        const known = combos.find((c) => c.id === same) ?? null;
        const save = el('button', `kasp-cb-card kasp-cb-save kasp-cb-glass${known === null ? '' : ' kasp-cb-known'}`, known === null ? say('save') : say('known'));
        save.type = 'button';
        save.append(el('small', undefined, known === null ? say('saveWhat') : known.name));
        save.disabled = selecting !== null;
        feature.onElement(save, 'click', () => (known === null ? startSave() : showKnown(known.id)));
        held.append(save, fileCard(combos));
        for (const combo of combos) {
            const card = el('button', 'kasp-cb-card kasp-cb-glass');
            card.type = 'button';
            card.dataset['id'] = combo.id;
            card.draggable = selecting === null;
            card.classList.toggle('kasp-cb-picked', combo.id === picked);
            card.classList.toggle('kasp-cb-worn', combo.id === worn);
            card.classList.toggle('kasp-cb-flash', combo.id === flashing);
            const views = snap?.views.get(combo.id) ?? null;
            const look = (slot: 'turret' | 'hull' | 'turretAugment' | 'hullAugment'): string | null => views?.find((v) => v.slot === slot)?.picture ?? combo[slot]?.picture ?? null;
            card.append(el('b', undefined, combo.name), picture(look('turret')), picture(look('hull')));
            // in a battle: how many enemies are protected against its turret (none said for a turret with no protection in the game)
            const turret = snap?.battle?.turrets.find((t) => t.base === combo.turret?.base);
            if (turret !== undefined && turret.property !== null) {
                const badge = el('span', `kasp-cb-shield kasp-cb-shield-${turret.shield === 0 ? 'none' : turret.shield < 3 ? 'few' : 'many'}`, String(turret.shield));
                badge.title = say('shield').replace('{n}', String(turret.shield));
                card.classList.add('kasp-cb-shielded');
                card.append(badge);
            }
            // tested on the combo itself: with no augment the view still has a picture, the game's "no augment" one
            if (combo.turretAugment !== null) card.append(picture(look('turretAugment'), 'kasp-cb-aug-turret'));
            if (combo.hullAugment !== null) card.append(picture(look('hullAugment'), 'kasp-cb-aug-hull'));
            if (selecting !== null) {
                card.classList.toggle('kasp-cb-ticked', selecting.has(combo.id));
                card.append(el('i', 'kasp-cb-tick'));
            }
            feature.onElement(card, 'click', () => {
                if (selecting !== null) {
                    if (!selecting.delete(combo.id)) selecting.add(combo.id);
                    render();
                    return;
                }
                picked = combo.id;
                renaming = false;
                render();
            });
            list.append(card);
        }
    }

    // no combos yet (owner 2026-12-03, the plain line was ugly): a card with the tab's icon in a round badge, a title and the hint,
    // drawn as the lobby window's (combos_screen.css, lobby_combos.css)
    function emptyCard(): HTMLDivElement {
        const card = el('div', 'kasp-cb-empty');
        card.append(el('i'), el('b', undefined, say('empty')), el('span', undefined, say('emptyHint')));
        return card;
    }

    // the Choose prots page: the protections the enemies' turrets ask for, best first, then the player's others, small; a click ticks
    // one, and Equip combo puts the combo and exactly the ticked ones on. A click changes only the ticks, nothing is read or drawn again.
    function drawChoice(page: HTMLDivElement, combo: KaspCombo, choice: Choice): void {
        const { battle } = choice;
        const top = el('div', 'kasp-cb-choicetop');
        const back = el('button', 'kasp-cb-back');
        back.type = 'button';
        back.title = say('back');
        back.setAttribute('aria-label', back.title);
        feature.onElement(back, 'click', () => {
            choosing = null;
            render();
        });
        const head = el('div', 'kasp-cb-choicehead');
        head.append(el('div', 'kasp-cb-cap', combo.name), el('div', 'kasp-cb-title', say('choose')));
        top.append(back, head);

        const count = el('span', 'kasp-cb-count');
        const tiles: Array<{ readonly property: string; readonly tile: HTMLButtonElement }> = [];
        const showTicks = (): void => {
            for (const { property, tile } of tiles) {
                const on = choice.ticks.includes(property);
                tile.classList.toggle('kasp-cb-on', on);
                // all places taken: a click on it would do nothing
                tile.classList.toggle('kasp-cb-shut', !on && !clickTick(choice.ticks, property, battle.slots).includes(property));
                tile.setAttribute('aria-pressed', String(on));
            }
            const alone = battle.protections.find((p) => goesAlone(p.property) && choice.ticks.includes(p.property));
            count.textContent = alone === undefined ? say('places').replace('{n}', String(choice.ticks.length)).replace('{m}', String(battle.slots)) : say('alone').replace('{name}', alone.part.name);
        };
        const tileOf = (p: KaspBattleProtection): HTMLButtonElement => {
            const tile = el('button', `kasp-cb-prot${p.owned ? '' : ' kasp-cb-gone'}`);
            tile.type = 'button';
            tile.disabled = !p.owned;
            const percent = p.percent === null ? '' : `${p.percent}%`;
            // the tile says the turret, the hover words the protection's own name too
            tile.title = [p.part.name, p.turret, p.owned ? percent : say('notOwned')].filter((word) => word !== null && word !== '').join(' · ');
            const name = el('b', undefined, p.turret ?? p.part.name);
            tile.append(picture(p.icon ?? p.part.picture), name);
            if (p.users > 0) {
                if (p.owned && percent !== '') name.append(' ', el('em', undefined, percent));
                const numbers = el('small');
                numbers.append(el('strong', undefined, `×${p.users}`), ` · ${p.owned ? kills(p.kills) : say('notOwned')}`);
                tile.append(numbers);
            }
            feature.onElement(tile, 'click', () => {
                if (equipping) return;
                choice.ticks = clickTick(choice.ticks, p.property, battle.slots);
                showTicks();
            });
            tiles.push({ property: p.property, tile });
            return tile;
        };
        const boxOf = (word: string, cls: string, list: readonly KaspBattleProtection[]): HTMLDivElement => {
            const box = el('div', 'kasp-cb-box');
            const line = el('div', 'kasp-cb-choiceline');
            line.append(el('span', 'kasp-cb-cap', say(word)));
            const grid = el('div', cls);
            grid.append(...list.map(tileOf));
            box.append(line, grid);
            return box;
        };
        const neededBox = boxOf('needed', 'kasp-cb-needed', battle.protections.filter((p) => p.users > 0));
        neededBox.firstElementChild?.append(count);
        if (!battle.protections.some((p) => p.users > 0)) neededBox.append(el('div', 'kasp-cb-note', say('noEnemies')));
        const others = battle.protections.filter((p) => p.users === 0);
        const boxes = el('div', 'kasp-cb-boxes');
        boxes.append(neededBox);
        if (others.length > 0) boxes.append(boxOf('others', 'kasp-cb-others', others));
        showTicks();

        const actions = el('div', 'kasp-cb-actions');
        const ticked = (): KaspComboPart[] =>
            choice.ticks.map((property) => battle.protections.find((p) => p.property === property)?.part).filter((part) => part !== undefined);
        // while the page is not the one shown its button is only there for its size: a live one would draw the screen again when its
        // countdown ends, over a name being typed
        actions.append(choice === choosing ? equipButton('equipCombo', () => startEquip(combo.id, ticked())) : el('button', 'kasp-cb-equip', say('equipCombo')));
        page.append(top, boxes, actions);
    }

    // in a battle, in Equip's place: opens the Choose prots page
    function chooseButton(): HTMLButtonElement {
        const b = el('button', 'kasp-cb-equip kasp-cb-choose', equipping ? say('equipping') : say('choose'));
        b.type = 'button';
        b.disabled = equipping;
        feature.onElement(b, 'click', () => {
            const battle = service?.snapshot()?.battle ?? null;
            choosing = battle === null ? null : freshChoice(battle);
            renaming = false;
            render();
        });
        return b;
    }

    function drawColumn(col: HTMLDivElement, combo: KaspCombo | null, snap: KaspComboSnapshot | null): void {
        if (combo === null) {
            const top = el('div', 'kasp-cb-toprow');
            top.append(el('div', 'kasp-cb-cap', say('combo')));
            if (codeNote !== null) top.append(codeLine(codeNote));
            else if (fileReport !== null) top.append(fileSummary(fileReport));
            col.append(top, note !== null ? el('div', 'kasp-cb-note', note) : emptyCard());
            return;
        }
        // after an equip of this combo: what it did to each part (a dot on the part, its word when the mouse is on it), and the summary
        // on the COMBO caption's row, at its right (owner, 2026-12-01)
        const done = report !== null && report.id === combo.id ? report.report.parts : [];
        const top = el('div', 'kasp-cb-toprow');
        top.append(el('div', 'kasp-cb-cap', say('combo')));
        const sum = codeNote !== null ? codeLine(codeNote) : fileReport !== null ? fileSummary(fileReport) : summary(done);
        if (sum !== null) top.append(sum);
        col.append(top, title(combo));
        const shown = snap?.views.get(combo.id) ?? savedViews(combo);
        // a locked slot (no skins or shot colours at all) has nothing of its own to change: it shows its turret's or hull's dot
        const did = (v: KaspComboView): KaspComboReportPart | undefined => {
            const slot = v.state === 'locked' ? (v.slot.startsWith('turret') ? 'turret' : 'hull') : v.slot;
            return done.find((p) => p.slot === slot);
        };
        const dot = (v: KaspComboView, into: HTMLElement): void => {
            const d = did(v);
            if (d === undefined) return;
            into.append(el('i', `kasp-cb-dot kasp-cb-st-${d.status}`));
            into.title = `${into.title} · ${say(d.status)}`;
        };
        const nameOf = (v: KaspComboView): string => (v.state === undefined ? v.name : say(v.state));
        // the words with the mouse on a part: its kind and name (and not owned)
        const tipOf = (v: KaspComboView): string => `${say(KIND[v.slot] ?? v.slot)}: ${nameOf(v)}${v.owned ? '' : ` · ${say('notOwned')}`}`;
        const lineClass = (base: string, v: KaspComboView): string =>
            `${base}${v.owned ? '' : ' kasp-cb-gone'}${v.state === undefined ? '' : ` kasp-cb-${v.state}`}`;
        // a chip: a small picture and the name
        const chip = (v: KaspComboView): HTMLDivElement => {
            const c = el('div', lineClass('kasp-cb-chip', v));
            c.title = tipOf(v);
            c.append(picture(v.picture, 'kasp-cb-pic'), el('b', undefined, nameOf(v)));
            dot(v, c);
            return c;
        };
        const box = (cls: string): HTMLDivElement => el('div', `kasp-cb-box ${cls}`);
        const cards = el('div', 'kasp-cb-boxes');
        for (const owner of OWNERS) {
            const main = shown.find((v) => v.slot === owner.slot);
            if (main === undefined) continue;
            const card = box('kasp-cb-owner');
            const head = el('div', lineClass('kasp-cb-main', main));
            head.title = tipOf(main);
            head.append(picture(main.picture, 'kasp-cb-big'));
            dot(main, head);
            const side = el('div', 'kasp-cb-side');
            side.append(el('b', `kasp-cb-mainname${main.owned ? '' : ' kasp-cb-gone'}`, main.name));
            for (const slot of owner.extras) for (const v of shown.filter((x) => x.slot === slot)) side.append(chip(v));
            card.append(head, side);
            cards.append(card);
        }
        // the equipment
        const gear = shown.filter((v) => GEAR.includes(v.slot));
        if (gear.length > 0) {
            const card = box('kasp-cb-gear');
            const tiles = el('div', 'kasp-cb-tiles');
            for (const slot of GEAR) {
                for (const v of gear.filter((x) => x.slot === slot)) {
                    const tile = el('div', lineClass(`kasp-cb-tile kasp-cb-${slot}`, v));
                    tile.title = tipOf(v);
                    tile.append(picture(v.picture), el('b', undefined, nameOf(v)));
                    dot(v, tile);
                    tiles.append(tile);
                }
            }
            card.append(el('div', 'kasp-cb-cap', say('gear')), tiles);
            cards.append(card);
        }
        col.append(cards);
        const message = messageLine(combo);
        if (message !== null) col.append(message);
        const actions = el('div', 'kasp-cb-actions');
        const battle = snap?.battle ?? null;
        actions.append(battle === null ? equipButton('equip', () => startEquip(combo.id)) : chooseButton(), copyButton(combo), deleteButton(combo));
        col.append(actions);
    }

    // the last equip in one line: how many parts it changed, found already on, skipped (not owned) or could not change
    function summary(done: readonly KaspComboReportPart[]): HTMLDivElement | null {
        if (done.length === 0) return null;
        const out = el('div', 'kasp-cb-sum');
        const counts: Array<[KaspComboReportPart['status'], string]> = [
            ['applied', 'sumApplied'],
            ['unchanged', 'sumUnchanged'],
            ['not-owned', 'sumSkipped'],
            ['failed', 'sumFailed'],
        ];
        for (const [status, word] of counts) {
            const these = done.filter((p) => p.status === status);
            if (these.length === 0) continue;
            const part = el('span');
            // which ones: the protections have no dot of their own on this page
            part.title = these.map((p) => p.name).filter((name) => name !== '').join(', ');
            part.append(el('i', `kasp-cb-dot kasp-cb-st-${status}`), el('b', undefined, String(these.length)), document.createTextNode(` ${say(word)}`));
            out.append(part);
        }
        return out;
    }

    // ---- the file (31d1): the Export and Import card after the Save card (the owner's pick A of
    // blueprint/reference/combo-ideas/file-buttons.html, 2026-12-02) ----

    // Export (the picked combo), Select (Select mode for several) and Import; in Select mode: All / None, Export N and Cancel (the
    // owner's pick of blueprint/reference/combo-ideas/export-select.html, 2026-12-02)
    function fileCard(combos: readonly KaspCombo[]): HTMLDivElement {
        const card = el('div', 'kasp-cb-card kasp-cb-file kasp-cb-glass');
        const button = (cls: string, word: string, tip: string | null, click: () => void): HTMLButtonElement => {
            const b = el('button', `kasp-cb-fbtn ${cls}`, word);
            b.type = 'button';
            if (tip !== null) b.title = tip;
            feature.onElement(b, 'click', click);
            return b;
        };
        const chosen = selecting;
        if (chosen !== null) {
            const every = combos.length > 0 && chosen.size === combos.length;
            const all = button('', say(every ? 'none' : 'all'), null, () => {
                selecting = new Set(every ? [] : combos.map((c) => c.id));
                render();
            });
            const out = button('kasp-cb-out kasp-cb-go', `${say('export')} ${chosen.size}`, null, () => {
                startExport([...chosen]);
                selecting = null;
                render();
            });
            out.disabled = chosen.size === 0;
            const cancel = button('kasp-cb-cancel', say('cancel'), null, () => {
                selecting = null;
                render();
            });
            card.append(all, out, cancel);
            return card;
        }
        const id = picked;
        const out = button('kasp-cb-out', say('export'), say('exportTip'), () => {
            if (id !== null) startExport([id]);
        });
        out.disabled = id === null;
        const select = button('kasp-cb-sel', say('select'), say('selectTip'), () => {
            closePaste();
            selecting = new Set();
            choosing = null;
            renaming = false;
            render();
        });
        select.disabled = combos.length === 0;
        const into = button('kasp-cb-in', say('import'), say('importTip'), startImport);
        into.disabled = importing;
        // 31d2 (the owner's pick B of blueprint/reference/combo-ideas/code-buttons.html): Paste code, the fourth button
        const code = button('kasp-cb-paste', say('paste'), say('pasteTip'), openPaste);
        card.classList.add('kasp-cb-four');
        card.append(out, select, into, code);
        return card;
    }

    async function onImport(): Promise<void> {
        if (service === undefined || importing) return;
        // the picker opened from the click itself (the browser allows it only then)
        const file = await service.chooseFile();
        if (file === null) return;
        importing = true;
        try {
            fileReport = await service.importFile(file);
        } finally {
            importing = false;
        }
        choosing = null;
        codeNote = null;
        report = null;
        note = null;
        renaming = false;
        render();
    }

    // the import's report in one line: how many combos were added, already saved, or broken and skipped; or why the file was refused
    function fileSummary(r: KaspComboImport): HTMLDivElement {
        const out = el('div', 'kasp-cb-sum');
        if (!r.ok) {
            out.classList.add('kasp-cb-filebad');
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
            part.append(el('i', `kasp-cb-dot kasp-cb-st-${status}`), el('b', undefined, String(count)), document.createTextNode(` ${say(word)}`));
            out.append(part);
        }
        if (out.childElementCount === 0) out.textContent = say('fileNothing');
        return out;
    }

    // ---- the chat code (31d2, the owner's pick B of blueprint/reference/combo-ideas/code-buttons.html): Copy code between Equip and
    // Delete, Paste code on the file card opening a glass line over the card row ----

    function copyButton(combo: KaspCombo): HTMLButtonElement {
        const b = el('button', 'kasp-cb-copy');
        b.type = 'button';
        b.title = say('copyTip');
        b.setAttribute('aria-label', b.title);
        feature.onElement(b, 'click', () => startCopy(combo.id));
        return b;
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
        note = null;
        render();
    }

    // the paste line: the field, Add and Cancel; Enter adds and Escape closes while the field has the keys (the game sees none)
    function openPaste(): void {
        if (screen === null) return;
        const had = paste?.querySelector('input');
        if (had !== null && had !== undefined) {
            had.focus();
            return;
        }
        const line = el('div', 'kasp-cb-pasteline kasp-cb-glass');
        const input = el('input');
        input.placeholder = say('pasteHint');
        input.spellcheck = false;
        input.autocomplete = 'off';
        input.maxLength = 2000;
        const add = el('button', 'kasp-cb-pill kasp-cb-go', say('add'));
        add.type = 'button';
        const cancel = el('button', 'kasp-cb-pill', say('cancel'));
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
        screen.append(line);
        paste = line;
        feature.timeout(() => input.focus(), 0);
    }

    function closePaste(): void {
        paste?.remove();
        paste = null;
    }

    // a pasted line's combo added (the garage is loaded on this screen; asked for anyway, as the file's import needs it); the line
    // closes when it was added, and stays open with the text to fix when it was not
    async function onAdd(text: string, button: HTMLButtonElement): Promise<void> {
        if (service === undefined || adding) return;
        adding = true;
        button.disabled = true;
        let result: KaspComboCodeAdd;
        try {
            result = (await service.loadGarage()) ? await service.addCode(text) : { ok: false, reason: 'not-loaded' };
        } finally {
            adding = false;
            button.disabled = false;
        }
        codeNote = codeWords(result);
        choosing = null;
        if (result.ok) {
            picked = service.list()[0]?.id ?? picked;
            closePaste();
        }
        report = null;
        fileReport = null;
        note = null;
        renaming = false;
        render();
    }

    function codeWords(r: KaspComboCodeAdd): { readonly text: string; readonly ok: boolean } {
        if (!r.ok) return { text: say(`code-${r.reason}`), ok: false };
        const left = r.left > 0 ? ` · ${say('codeLeft').replace('{n}', String(r.left))}` : '';
        return { text: say('codeAdded').replace('{name}', r.name) + left, ok: true };
    }

    // the code's words in the summary's place: green with a dot when it worked, yellow when not
    function codeLine(n: { readonly text: string; readonly ok: boolean }): HTMLDivElement {
        const out = el('div', `kasp-cb-sum ${n.ok ? 'kasp-cb-codeok' : 'kasp-cb-filebad'}`);
        if (!n.ok) {
            out.textContent = n.text;
            return out;
        }
        const part = el('span', 'kasp-cb-st-applied');
        part.append(el('i', 'kasp-cb-dot kasp-cb-st-applied'), document.createTextNode(n.text));
        out.append(part);
        return out;
    }

    // what the combo saved, when the garage cannot say how it is now
    function savedViews(combo: KaspCombo): KaspComboView[] {
        const out: KaspComboView[] = [];
        for (const slot of SHOWN) {
            const part = combo[slot as KaspComboSlot];
            if (part !== null) out.push({ slot, name: part.name, picture: part.picture, owned: true, worn: false });
        }
        return out;
    }

    function title(combo: KaspCombo): HTMLDivElement {
        const head = el('div', 'kasp-cb-title');
        if (!renaming) {
            const pencil = el('button', 'kasp-cb-pencil');
            pencil.type = 'button';
            pencil.title = say('rename');
            feature.onElement(pencil, 'click', startRename);
            head.append(el('span', undefined, combo.name), pencil);
            return head;
        }
        const input = el('input');
        input.value = combo.name;
        input.maxLength = MAX_NAME;
        input.spellcheck = false;
        const done = (): void => {
            if (!renaming) return;
            renaming = false;
            service?.rename(combo.id, input.value);
            render();
        };
        // the game never sees a key typed here
        for (const type of ['keydown', 'keyup', 'keypress'] as const) {
            feature.onElement(input, type, (event) => {
                event.stopPropagation();
                if (type === 'keydown' && event.key === 'Enter') done();
                if (type === 'keydown' && event.key === 'Escape') {
                    renaming = false;
                    render();
                }
            });
        }
        feature.onElement(input, 'blur', done);
        head.append(input);
        feature.timeout(() => {
            input.focus();
            input.select();
        }, 0);
        return head;
    }

    function startRename(): void {
        renaming = true;
        render();
    }

    function equipButton(word: string, start: () => void): HTMLButtonElement {
        const b = el('button', 'kasp-cb-equip', equipping ? say('equipping') : say(word));
        b.type = 'button';
        b.disabled = equipping;
        const wait = service?.cooldownMs() ?? 0;
        if (wait > 0 && !equipping) {
            const seconds = Math.ceil(wait / 1000);
            // the word in its own box, the time added after it by the stylesheet, so both beat together (the button's own
            // animation is the countdown)
            b.replaceChildren(el('span', 'kasp-cb-cool-text', say('wait')));
            b.classList.add('kasp-cb-cool');
            b.style.setProperty('--kasp-cb-from', String(seconds));
            b.style.animationDuration = `${seconds}s`;
            feature.onElement(b, 'animationend', (event) => {
                if (event.animationName === 'kasp-cb-countdown') render();
            });
        }
        feature.onElement(b, 'click', () => {
            if (equipping || b.classList.contains('kasp-cb-cool')) return;
            start();
        });
        return b;
    }

    // one line over the switch: a save that did not happen, or an equip that sent nothing
    function messageLine(combo: KaspCombo): HTMLDivElement | null {
        const r = report !== null && report.id === combo.id ? report.report : null;
        const text =
            note ??
            (r?.reason === 'busy' || r?.reason === 'missing' ? say(r.reason) : null) ??
            (r?.garage === 'not-loaded' ? say('notLoaded') : null);
        return text === null ? null : el('div', 'kasp-cb-msg', text);
    }

    function deleteButton(combo: KaspCombo): HTMLButtonElement {
        const del = el('button', 'kasp-cb-delete');
        del.type = 'button';
        del.title = say('delete');
        del.setAttribute('aria-label', del.title);
        feature.onElement(del, 'click', () => askDelete(combo));
        return del;
    }

    // The delete question: the game's own dialog (its shade, box, title and two buttons, measured from its exit question in
    // shop-quick-buy.md), inside our screen, so it goes with it. Delete confirms, Cancel, the cross, the shade and Escape cancel,
    // Enter confirms; no key reaches the game while it is up.
    function askDelete(combo: KaspCombo): void {
        if (screen === null) return;
        closeDialog();
        const shade = el('div', 'kasp-cb-shade');
        const box = el('div', 'kasp-cb-dialog');
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        const cross = el('button', 'kasp-cb-x');
        cross.type = 'button';
        cross.setAttribute('aria-label', say('cancel'));
        const head = el('h1', undefined, say('deleteTitle'));
        const text = el('span', 'kasp-cb-dtext', say('deleteText').replace('{name}', combo.name));
        const foot = el('div', 'kasp-cb-dfoot');
        const cancel = el('button', 'kasp-cb-dno', say('cancel'));
        cancel.type = 'button';
        const ok = el('button', 'kasp-cb-dyes', say('delete'));
        ok.type = 'button';
        foot.append(cancel, ok);
        box.append(cross, head, text, foot);
        shade.append(box);
        const confirm = (): void => {
            closeDialog();
            service?.remove(combo.id);
            picked = null;
            report = null;
            render();
        };
        feature.onElement(cross, 'click', closeDialog);
        feature.onElement(cancel, 'click', closeDialog);
        feature.onElement(ok, 'click', confirm);
        feature.onElement(shade, 'click', (event) => {
            if (event.target === shade) closeDialog();
        });
        const keys = (event: KeyboardEvent): void => {
            event.stopPropagation();
            if (event.type !== 'keydown') return;
            if (event.key === 'Escape') {
                event.preventDefault();
                closeDialog();
            } else if (event.key === 'Enter') {
                event.preventDefault();
                // Enter presses the focused button (Delete unless the player moved to Cancel or the cross)
                if (document.activeElement === cancel || document.activeElement === cross) closeDialog();
                else confirm();
            }
        };
        dialogKeys = (['keydown', 'keyup', 'keypress'] as const).map((type) => feature.listen<KeyboardEvent>(window, type, keys, true));
        dialog = shade;
        screen.append(shade);
        ok.focus();
    }

    function closeDialog(): void {
        for (const remove of dialogKeys) remove();
        dialogKeys = [];
        dialog?.remove();
        dialog = null;
    }

    // ---- actions ----

    // the Save card's click when what is worn is already saved: pick that combo, bring its card into view and flash it once
    function showKnown(id: string): void {
        picked = id;
        flashing = id;
        choosing = null;
        note = null;
        renaming = false;
        render();
        list?.querySelector<HTMLElement>(`.kasp-cb-card[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }

    let saving = false;
    async function onSave(): Promise<void> {
        if (service === undefined || saving) return;
        saving = true;
        let result: Awaited<ReturnType<KaspComboService['save']>>;
        try {
            result = await service.save();
        } finally {
            saving = false;
        }
        choosing = null;
        renaming = false;
        report = null;
        fileReport = null;
        codeNote = null;
        if (result.ok) {
            picked = result.combo.id;
            note = null;
        } else {
            note = say({ 'not-loaded': 'notLoaded', empty: 'nothing', storage: 'storage' }[result.reason]);
        }
        render();
    }

    // `protections`: the ones ticked on the Choose prots page, which closes when it is done; without them the worn ones stay
    async function onEquip(id: string, protections?: readonly KaspComboPart[]): Promise<void> {
        // locked while the game searches for a battle (combos_screen.css greys the screen; no equip show starts)
        if (service === undefined || document.documentElement.hasAttribute('data-kasp-at-search')) return;
        equipping = true;
        note = null;
        fileReport = null;
        codeNote = null;
        render();
        try {
            // the equip show around the equip (combo_anim.ts), unless it is switched off or this combo is worn already
            const show = window.__kaspPage?.isOn('kasp_comboshow') ?? true;
            const equip = (): Promise<KaspComboReport> => service.equip(id, protections);
            report = { id, report: await (show && service.worn() !== id ? kaspComboAnim.run(equip) : equip()) };
        } finally {
            equipping = false;
            choosing = null;
            render();
        }
    }

    // the async actions as the clicks start them, through the box (a rejection counts as an error)
    const startSave = feature.guard(onSave);
    const startImport = feature.guard(onImport);
    const startCopy = feature.guard(onCopy);
    const startAdd = feature.guard(onAdd);
    const startEquip = feature.guard(onEquip);
    const startExport = feature.guard((ids: readonly string[]) => service?.exportFile(ids));

    // ---- the card row: its arrows, the wheel glide and dragging a card to a new place ----

    // one of the game's card row arrows (its ListItems row: a strip at each end, shown only while the list can go that way, a click
    // moves it three cards, smoothly); mouse only, as the game's
    function arrow(way: -1 | 1): HTMLButtonElement {
        const b = el('button', `kasp-cb-arrow ${way < 0 ? 'kasp-cb-arrow-left' : 'kasp-cb-arrow-right'}`);
        b.type = 'button';
        b.tabIndex = -1;
        b.setAttribute('aria-hidden', 'true');
        feature.onElement(b, 'click', () => {
            const card = list?.querySelector<HTMLElement>('.kasp-cb-card');
            if (list === null || card === null || card === undefined) return;
            const step = card.offsetWidth + (parseFloat(getComputedStyle(list).columnGap) || 0);
            list.scrollBy({ left: way * 3 * step, behavior: 'smooth' });
        });
        return b;
    }

    // which arrows show: the list's place now (after each drawing, each scroll and each window resize)
    function edges(): void {
        if (row === null || list === null) return;
        const most = list.scrollWidth - list.clientWidth;
        row.classList.toggle('kasp-cb-at-start', list.scrollLeft <= 1);
        row.classList.toggle('kasp-cb-at-end', list.scrollLeft >= most - 1);
    }

    function hookRow(row: HTMLDivElement, list: HTMLDivElement): void {
        const glide = kaspGlide.glider(false);
        // the wheel anywhere on the row (the held cards too) moves the list
        feature.onElement(
            row,
            'wheel',
            (event) => {
                if (event.ctrlKey) return;
                event.preventDefault();
                event.stopPropagation();
                if (glide !== null) glide.notch(list, false, event);
                else list.scrollLeft += event.deltaY;
            },
            { passive: false },
        );
        feature.onElement(list, 'scroll', edges, { passive: true });
        feature.onElement(list, 'dragstart', (event) => {
            const card = event.target instanceof Element ? event.target.closest<HTMLElement>('.kasp-cb-card[data-id]') : null;
            if (card === null) return;
            dragId = card.dataset['id'] ?? null;
            card.classList.add('kasp-cb-drag');
            event.dataTransfer?.setData('text/plain', dragId ?? '');
        });
        feature.onElement(list, 'dragover', (event) => {
            if (dragId !== null) event.preventDefault();
        });
        feature.onElement(list, 'drop', (event) => {
            event.preventDefault();
            const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.kasp-cb-card[data-id]') : null;
            const moving = dragId;
            dragId = null;
            if (moving === null || target === null || target.dataset['id'] === moving) {
                render();
                return;
            }
            const ids = (service?.list() ?? []).map((c) => c.id).filter((id) => id !== moving);
            const at = ids.indexOf(target.dataset['id'] ?? '');
            const rect = target.getBoundingClientRect();
            ids.splice(event.clientX > rect.left + rect.width / 2 ? at + 1 : at, 0, moving);
            service?.reorder(ids);
            render();
        });
        feature.onElement(list, 'dragend', () => {
            if (dragId !== null) {
                dragId = null;
                render();
            }
        });
    }
});
