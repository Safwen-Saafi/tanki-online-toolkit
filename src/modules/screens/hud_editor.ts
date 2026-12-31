// The battle screen editor's page (build-plan 52b; the owner's pick, idea B "Real size", 2026-12-28). An icon of ours, last in the
// lobby's bottom bar, opens a page over the whole window: a photo of a battle with the parts of the battle screen drawn on it exactly
// where and as big as the battle draws them. A part is dragged, sized by the four corners and the four sides of its green frame or by the
// mouse wheel, moved by the arrow keys; a card beside the picked one (hud_editor_card.ts) has the rest. The bar, under the place of the
// battle messages: the photos, Looks, Undo, Redo, Reset all, Save and Close, and under them the tabs. A whole drag, one pull of a slider
// and one run of the wheel are one Undo each.
// - A tab for each area of the battle screen (the owner's wish, 2026-12-29: too much on one screen): its parts can be picked, the others are
//   faint and let the mouse through. "Everything" has all of them, "Team colours" none: it opens the box of the two colours
//   (hud_editor_teams.ts). The list of parts has those of the open tab, and is where a part that is off is found again. An Undo or a Redo
//   of something that is in another tab opens that one, so the player sees what it did. Nothing about the tabs is saved.
// - "Themes and looks" opens the box of the themes, the ready-made looks and the player's own three (hud_editor_looks.ts), on the tab with
//   everything: each changes all of it. The box stays open while he tries them. With a theme on, the photo shows its pictures and colours
//   (hud_editor_themes.css), and the cards have no colours and no designs: his own are set aside, as in the battle (hud_theme_choices.ts).
// - A row of buttons (the supplies, the left ones) can be picked as one: by "Whole row" on the card of one of them, or by the row's title in
//   the list. The frame is then round all of it and every change goes on all of it, one Undo each. It stays picked as one until another
//   part or "This one" is clicked. Nothing more is saved for it: each button has its own choice (52c).
// - Only in the lobby (owner 2026-12-28): the icon is on its bar, and the page closes by itself when the lobby goes, a search starts or
//   the player accepts an invite (page_marks.ts tells). What was changed is then kept until the game loads again: the page opens as it
//   was. Close and Esc leave it too; with changes the button says "Close without saving", and Esc does nothing, so one key never loses them.
//   Esc closes the open box under the bar first.
// - Closed, there is only the icon: no timer, no watcher and no listener on the page, and in a battle not even the icon.
// - The game behind gets no key, click or wheel from the page. The game's own pop-ups come over the page (hud_editor.css) and have the
//   keys while one shows; its answer box on the right (an invite) has all but the few this page uses.
// - The dock's own click and key handling (lobby_ui.ts) lets the icon's press through and rests while the page is open (its mark on
//   <html>), so news, chat, friends or Combos stay open under it.
// - Behind the parts are samples of what else shows a side in battle (drawScene): the player sees his team colours on all of it before he
//   saves. No part, no press.
// - The sums (places, sizes, snapping) are in hud_editor_sums.ts, the parts' looks in hud_editor_drawings.ts, every text in
//   hud_editor_texts.ts, what is saved and how in src/hud_choices.ts. The battle does not read the page: the saved text is read once, at
//   loading, by the injector (src/hud_parts.ts) and for the parts that are page elements by hud_page_sheet.ts (src/hud_page.ts), so
//   what is saved shows from the next time the game loads.
import { element } from '../../dom';
import { GAME_CLASS, dot } from '../../game_classes';
import { HUD_DRAWN, HUD_KEY, HUD_PARTS, HUD_PART_NAMES, HUD_SIDES, HUD_SIDE_NAMES, HUD_SWITCH, drawnOn, isOnPage, isPlaced, readHudChoices, rgbaOf, sideColour, staysOn, themeOf, writeHudChoices } from '../../hud_choices';
import type { HudPageName, HudPartName } from '../../hud_choices';
import { CHAT_BUTTONS_MARK, HUD_ASIDE, HUD_CHAT_WIDE, HUD_LOWER, interfaceScale, interfaceSliders } from '../../hud_page';
import { HUD_THEMES, colouredChoices, themedChoices } from '../../hud_theme_choices';
import { startBox } from '../core/box';
import { onScreen } from '../core/page_marks';
import { HELD, SHOWS_SIDES, hudButton, hudCard, pickedWords } from './hud_editor_card';
import type { HudCard } from './hud_editor_card';
import { dressPart, turretChanged } from './hud_editor_designs';
import { GAME_SIDES, drawPart, drawScene, tint, wearTheme } from './hud_editor_drawings';
import { hudLooks } from './hud_editor_looks';
import type { HudLooks } from './hud_editor_looks';
import { HUD_GROUPS, HUD_PULLS, HUD_TABS, HUD_TAB_NAMES, boxOf, cardSpot, changedIn, hudSteps, isRow, membersOf, movedPlaces, namesOf, nudgedPlaces, overlap, partsOf, placeOf, pulledPlaces, rowOf, sameDraft, seenBoxOf, seenOf, shapeOf, sizeOf, sizedPlaces, snapped, tabOf, withPart, withPlaces } from './hud_editor_sums';
import type { HudBox, HudDraft, HudGroupName, HudPick, HudPull, HudRowName, HudSnap, HudStage, HudTabName } from './hud_editor_sums';
import { hudTeams } from './hud_editor_teams';
import type { HudTeams } from './hud_editor_teams';
import { texts } from './hud_editor_texts';

startBox('hud-editor', (feature) => {
    'use strict';

    // its own switch (52g); and the icon is on the restyled lobby's bar, and the page wears its glass
    if (![HUD_SWITCH, 'kasp_lobbyui'].every((key) => window.__kaspPage?.isOn(key) ?? true)) return;

    const root = document.documentElement;
    const OPEN = 'data-kasp-hud-editor';
    // the keys the page itself uses (Alt: no snapping; the browser would go to its menu on it)
    const KEYS = new Set(['Escape', 'Alt', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
    const ARROWS = new Map<string, readonly [number, number]>([['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]], ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]]]);
    // a press becomes a drag after so many window pixels, so a click does not move a part
    const STILL = 3;
    const WHEEL_STEP = 5;
    // turns of the wheel closer together than this are one run of it
    const WHEEL_RUN_MS = 600;
    const NO_LINES: HudSnap = { dx: 0, dy: 0, lineX: null, lineY: null };

    interface Page {
        readonly veil: HTMLElement;
        readonly field: HTMLElement;
        readonly scene: HTMLElement;
        readonly parts: ReadonlyMap<HudPartName, HTMLElement>;
        readonly frame: HTMLElement;
        readonly label: HTMLElement;
        readonly grips: readonly (readonly [HudPull, HTMLElement])[];
        readonly lines: readonly [HTMLElement, HTMLElement];
        readonly card: HudCard;
        readonly tools: HTMLElement;
        readonly list: PartList;
        readonly listButton: HTMLButtonElement;
        readonly looks: HudLooks;
        readonly looksButton: HTMLButtonElement;
        readonly teams: HudTeams;
        readonly tabs: ReadonlyMap<HudTabName, HTMLButtonElement>;
        readonly undo: HTMLButtonElement;
        readonly redo: HTMLButtonElement;
        readonly reset: HTMLButtonElement;
        readonly save: HTMLButtonElement;
        readonly close: HTMLButtonElement;
        // what became of Save, under the bar, until the next change
        readonly said: HTMLElement;
        readonly restart: HTMLElement;
        readonly words: HTMLElement;
        stored: Stored;
        readonly removers: readonly (() => void)[];
    }
    // what is saved, for Save and "Close without saving", and the game's own battle screen, for Reset all
    interface Stored {
        readonly saved: HudDraft;
        readonly game: HudDraft;
    }
    interface PartList {
        readonly box: HTMLElement;
        // the parts of this tab
        readonly fill: (tab: HudTabName) => void;
        readonly show: (draft: HudDraft) => void;
    }
    // what is under the mouse button: where the press was and what the draft was then
    interface Pull {
        readonly id: number;
        readonly x: number;
        readonly y: number;
        readonly from: HudDraft;
        // the handle of the frame it is on; null: on the part, which is dragged
        readonly by: HudPull | null;
        moving: boolean;
    }

    let page: Page | null = null;
    // the player's work, kept when the page closes by itself; null: start from what is saved
    let draft: HudDraft | null = null;
    let photo = 'sunny';
    // Undo and Redo, kept and dropped with the draft
    let steps = hudSteps();
    let picked: HudPick | null = null;
    // which of the three lock marks shows
    let turret = 'striker';
    // the open tab and its parts, the ones that can be picked
    let tab: HudTabName = 'all';
    let here = partsOf(tab);
    let pull: Pull | null = null;
    // what the last change came from: changes from the same one (a drag, a slider, a run of the wheel, an arrow key held down) are one step
    let holding: object | null = null;
    let wheel: { at: number; readonly from: HudDraft | null } = { at: 0, from: null };
    let arrowPress = {};
    // measured when the page opens and when the window changes
    let stage: HudStage = { w: 0, h: 0, unit: 1 };
    // ... and for the parts that are elements of the game's page (HudStage says what is different)
    let pageStage: HudStage = stage;
    // ... and for the target warning, which the game draws in the window's own pixels
    let plainStage: HudStage = stage;
    // the page's parts with a theme on: some stand a little aside or lower, and the chat box is longer by the translation buttons while they are switched on
    const pageStageNow = (): HudStage => {
        if (draft === null || themeOf(draft.choices) === null) return pageStage;
        const themed = { ...pageStage, aside: HUD_ASIDE, lower: HUD_LOWER };
        return root.hasAttribute(CHAT_BUTTONS_MARK) ? { ...themed, wide: { ...pageStage.wide, chatBox: HUD_CHAT_WIDE } } : themed;
    };
    const stageOf = (name: HudPartName | undefined): HudStage =>
        name === undefined ? stage : isOnPage(name) ? pageStageNow() : name === 'alert' ? plainStage : stage;

    // The window as the battle would draw on it: one interface pixel is the game's own number (its text size over 16) times its
    // interface size slider. Its page elements have no slider, and the player's name and numbers are as wide as they are: measured on their
    // drawings.
    function measure(): void {
        const sliders = interfaceSliders(localStorage);
        const game = document.getElementById('root');
        const size = game === null ? 16 : Number.parseFloat(getComputedStyle(game).fontSize) || 16;
        const [w, h] = [window.innerWidth, window.innerHeight];
        stage = { w, h, unit: (size / 16) * interfaceScale(sliders), sliders };
        plainStage = { w, h, unit: 1 };
        const unit = (Number.parseFloat(getComputedStyle(root).fontSize) || size) / 16;
        const wide: { [P in HudPageName]?: number } = {};
        for (const name of ['name', 'xpText', 'news'] as const) {
            const made = page?.parts.get(name);
            made?.style.setProperty('--kasp-hud-px', `${unit}px`);
            const text = made?.firstElementChild?.getBoundingClientRect().width ?? 0;
            if (text > 0) wide[name] = text / unit;
        }
        pageStage = { w, h, unit, edge: true, wide };
    }

    function put(made: HTMLElement, box: HudBox): void {
        made.style.left = `${box.x}px`;
        made.style.top = `${box.y}px`;
        made.style.width = `${box.w}px`;
        made.style.height = `${box.h}px`;
    }

    // what is picked: a part or a row's, on the window
    const pickedNow = (from: HudDraft) => membersOf(from.choices, namesOf(picked), stageOf(picked?.name));

    function draw(snap: HudSnap = NO_LINES): void {
        if (page === null || draft === null) return;
        const names = namesOf(picked);
        // each side's colour, and what the white and the dark drawings on its signs are drawn in, as in the battle
        for (const side of HUD_SIDE_NAMES) {
            const own = sideColour(draft.choices, side);
            const colour = own ?? HUD_SIDES[side];
            page.field.style.setProperty(`--kasp-hud-${side}`, colour);
            for (const [what, game] of Object.entries(GAME_SIDES)) page.field.style.setProperty(`--kasp-hud-${side}-${what}`, own ?? game[side]);
            for (const own of ['white', 'dark'] as const) page.field.style.setProperty(`--kasp-hud-${side}-${own}`, HUD_DRAWN[drawnOn(rgbaOf(colour), own)]);
        }
        page.scene.style.setProperty('--kasp-hud-px', `${stage.unit}px`);
        page.scene.classList.toggle('kasp-hud-faint', tab !== 'all' && tab !== 'teams');
        const theme = themeOf(draft.choices);
        wearTheme(page.field, theme);
        const choices = theme === null ? colouredChoices(draft.choices) : themedChoices(draft.choices, HUD_THEMES[theme]);
        for (const [name, made] of page.parts) {
            const { solid, off, signs, colours } = choices.get(name) ?? {};
            const on = stageOf(name);
            const place = placeOf(choices, name, on);
            put(made, boxOf(shapeOf(choices, name, on), place, on));
            // the side its lines stand on, for the kill log
            made.dataset['at'] = place.at;
            made.style.setProperty('--kasp-hud-px', `${(on.unit * place.size) / 100}px`);
            made.style.opacity = String((solid ?? 100) / 100);
            made.hidden = off === true;
            tint(made, name, colours);
            dressPart(made, name, choices, turret);
            for (const sign of HUD_PARTS[name].signs) {
                made.style.setProperty(`--kasp-hud-${sign}-size`, String((signs?.[sign]?.size ?? 100) / 100));
                made.classList.toggle(`kasp-hud-no-${sign}`, signs?.[sign]?.off === true);
            }
            made.classList.toggle('kasp-hud-picked', names.includes(name));
            made.classList.toggle('kasp-hud-still', !here.has(name));
            // (the self-destruct stripes lie behind all that stands at the top and at the bottom: with every part shown they are faint, until picked)
            const isQuiet = here.has(name) ? name === 'destroy' && tab === 'all' && !names.includes(name) : !(tab === 'teams' && SHOWS_SIDES.has(name));
            made.classList.toggle('kasp-hud-faint', isQuiet);
        }

        page.frame.hidden = picked === null;
        page.card.box.hidden = picked === null;
        if (picked !== null) {
            const parts = pickedNow(draft);
            const on = stageOf(picked.name);
            const seen = seenOf(parts, on);
            put(page.frame, seen);
            page.label.textContent = `${pickedWords(picked)} ${sizeOf(parts)}%`;
            // the name goes under the part at the window's top, and grows to the left on its right half, so it is never cut
            page.frame.classList.toggle('kasp-hud-low', seen.y < 46);
            page.frame.classList.toggle('kasp-hud-far', seen.x + seen.w / 2 > stage.w / 2);
            page.frame.classList.toggle('kasp-hud-wide', picked.name === 'destroy');
            page.card.show(picked, draft, on, turret);
        }
        const [across, down] = page.lines;
        across.hidden = snap.lineX === null;
        down.hidden = snap.lineY === null;
        across.style.left = `${snap.lineX ?? 0}px`;
        down.style.top = `${snap.lineY ?? 0}px`;
        page.list.show(draft);
        page.teams.show(draft);
        page.looks.show(draft);
        page.undo.disabled = !steps.canUndo();
        page.redo.disabled = !steps.canRedo();
        const { saved, game } = page.stored;
        page.reset.disabled = sameDraft(draft, game);
        page.save.disabled = sameDraft(draft, saved);
        page.close.textContent = page.save.disabled ? texts().close : texts().drop;
    }

    function placeCard(): void {
        if (page === null || draft === null || picked === null) return;
        const { box } = page.card;
        const tools = page.tools.getBoundingClientRect();
        const at = cardSpot(
            seenOf(pickedNow(draft), stageOf(picked.name)),
            { w: box.offsetWidth, h: box.offsetHeight },
            { x: tools.left, y: tools.top, w: tools.width, h: tools.height },
            stage,
        );
        box.style.left = `${at.x}px`;
        box.style.top = `${at.y}px`;
    }

    // ---- changes ----

    // Every change of the player's comes through here. The card stays where it is while its own slider or colour box is held, for a design picked on it, and while a
    // part is dragged; any other change puts it beside the part again.
    function change(next: HudDraft, from: object = {}, snap: HudSnap = NO_LINES): void {
        if (draft === null) return;
        if (!sameDraft(next, draft)) {
            if (from !== holding) steps.keep(draft);
            holding = from;
            draft = next;
            say(null);
        }
        draw(snap);
        if (pull === null && !(from instanceof HTMLElement)) placeCard();
    }

    // a slider or a colour box let go, or a design picked: the card moves only if the part has grown under it
    function released(): void {
        holding = null;
        if (page === null || draft === null || picked === null) return;
        const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = page.card.box;
        if (overlap(seenOf(pickedNow(draft), stageOf(picked.name)), { x, y, w, h })) placeCard();
    }

    function stepTo(next: HudDraft | null): void {
        if (next === null || draft === null) return;
        const changed = changedIn(draft, next);
        turret = turretChanged(draft.choices, next.choices) ?? turret;
        holding = null;
        draft = next;
        say(null);
        const [first] = changed;
        if (tab !== 'all' && first !== undefined && !changed.some((name) => tabOf(name) === tab)) openTab(tabOf(first));
        draw();
        placeCard();
    }
    const undo = (): void => {
        if (draft !== null) stepTo(steps.undo(draft));
    };
    const redo = (): void => {
        if (draft !== null) stepTo(steps.redo(draft));
    };

    function pick(next: HudPick | null): void {
        if (next?.name !== picked?.name || next?.whole !== picked?.whole) holding = null;
        picked = next;
        draw();
        placeCard();
    }

    // The list of parts or the looks, under the bar: one at a time, or none.
    function openBox(which: 'list' | 'looks' | null): void {
        if (page === null || draft === null) return;
        const { list, listButton, looks, looksButton } = page;
        list.box.hidden = which !== 'list';
        looks.box.hidden = which !== 'looks';
        listButton.setAttribute('aria-expanded', String(which === 'list'));
        looksButton.setAttribute('aria-expanded', String(which === 'looks'));
        if (which !== null) say(null);
        if (which === 'looks') {
            looks.fill();
            looks.show(draft);
        }
    }

    // (a look is for all of the screen: every part shows, and none is picked)
    function openLooks(): void {
        picked = null;
        openTab('all');
        openBox('looks');
    }

    function openTab(next: HudTabName): void {
        if (page === null) return;
        tab = next;
        here = partsOf(tab);
        openBox(null);
        page.list.fill(tab);
        page.listButton.disabled = here.size === 0;
        page.teams.box.hidden = tab !== 'teams';
        for (const [name, made] of page.tabs) made.setAttribute('aria-selected', String(name === tab));
        // what is picked stays so in a tab that has it too
        pick(picked !== null && here.has(picked.name) ? picked : null);
    }

    // ---- saving ----

    const savedText = (): string | null => window.__kaspPage?.choice(HUD_KEY) ?? null;

    function readStored(): Stored {
        const text = savedText();
        return {
            saved: { choices: readHudChoices(text), others: true },
            // Reset all lets go of what another version saved too, when there is any
            game: { choices: new Map(), others: writeHudChoices(text, new Map()) === null },
        };
    }

    function save(): void {
        if (page === null || draft === null) return;
        const text = writeHudChoices(draft.others ? savedText() : null, draft.choices);
        try {
            if (text === null) localStorage.removeItem(HUD_KEY);
            else localStorage.setItem(HUD_KEY, text);
        } catch {
            // a full or closed storage: what was saved before is still there, and so are the changes
            say(texts().refused);
            return;
        }
        holding = null;
        page.stored = readStored();
        draft = page.stored.saved;
        openBox(null);
        say(texts().saved);
        draw();
    }

    function say(words: string | null): void {
        if (page === null) return;
        page.said.hidden = words === null;
        page.words.textContent = words ?? '';
        page.restart.hidden = words !== texts().saved;
    }

    // ---- moving and sizing the picked part ----

    // the part an event is on; the green handles are the picked part's
    function partAt(target: EventTarget | null): HudPartName | null {
        if (page === null || !(target instanceof Element)) return null;
        if (target.closest('.kasp-hud-grip') !== null) return picked?.name ?? null;
        for (const [name, made] of page.parts) if (here.has(name) && made.contains(target)) return name;
        return null;
    }

    function onDown(event: PointerEvent): void {
        if (page === null || draft === null || event.button !== 0 || pull !== null) return;
        const name = partAt(event.target);
        openBox(null);
        // a number still being typed on the card is for the part picked until now
        const typing = document.activeElement;
        if (typing instanceof HTMLElement && page.card.box.contains(typing)) typing.blur();
        // a button of the row that is picked as one takes all of it along
        pick(name === null ? null : { name, whole: picked?.whole === true && namesOf(picked).includes(name) });
        if (name !== null) {
            const by = page.grips.find(([, made]) => made === event.target)?.[0] ?? null;
            pull = { id: event.pointerId, x: event.clientX, y: event.clientY, from: draft, by, moving: false };
            // (the field takes the mouse now, so it shows the handle's arrows)
            if (by !== null) page.field.dataset['pull'] = by;
            // the moves come here also when the mouse leaves the window
            page.field.setPointerCapture(event.pointerId);
        }
    }

    function onMove(event: PointerEvent): void {
        if (page === null || draft === null || pull === null || event.pointerId !== pull.id) return;
        const names = namesOf(picked);
        const placed = names.some(isPlaced);
        // (what only the game places is not dragged. It grows from its middle: twice as much, and its handle stays at the mouse)
        if (!placed && pull.by === null) return;
        const times = placed ? 1 : 2;
        const dx = (event.clientX - pull.x) * times;
        const dy = (event.clientY - pull.y) * times;
        if (!pull.moving) {
            if (Math.hypot(dx, dy) < STILL) return;
            pull.moving = true;
            page.veil.classList.add('kasp-hud-moving');
        }
        const from = pickedNow(pull.from);
        const on = stageOf(picked?.name);
        let next = withPlaces(draft, names, pull.by !== null ? pulledPlaces(from, pull.by, dx, dy, on) : movedPlaces(from, dx, dy, on), on);
        let snap = NO_LINES;
        if (pull.by === null && !event.altKey) {
            const { choices } = next;
            // (what only the game places is not there to line up with)
            const others = HUD_PART_NAMES.filter((other) => isPlaced(other) && !names.includes(other) && choices.get(other)?.off !== true);
            const boxes = others.map((other) => seenBoxOf(shapeOf(choices, other, stageOf(other)), placeOf(choices, other, stageOf(other)), stageOf(other)));
            const parts = pickedNow(next);
            snap = snapped(seenOf(parts, on), boxes, on);
            next = withPlaces(next, names, movedPlaces(parts, snap.dx, snap.dy, on), on);
        }
        change(next, pull, snap);
    }

    function onUp(event: PointerEvent): void {
        if (pull === null || event.pointerId !== pull.id) return;
        pull = null;
        page?.veil.classList.remove('kasp-hud-moving');
        delete page?.field.dataset['pull'];
        draw();
        placeCard();
    }

    // ---- the keys and the wheel, taken before the game ----

    // the game's pop-ups are boxes of #modal-root, there only while they show
    const popUp = (): boolean => document.getElementById('modal-root')?.hasChildNodes() ?? false;

    // the letter of a key; on a keyboard of another alphabet, the one in its place on an English one
    const letterOf = (event: KeyboardEvent): string => (/^[a-z]$/i.test(event.key) ? event.key : event.code.replace('Key', '')).toLowerCase();

    function onKey(event: KeyboardEvent): void {
        if (page === null || popUp()) return;
        const box = event.target instanceof HTMLInputElement ? event.target : null;
        // a number being typed, and a slider reached with the Tab key, use their keys themselves
        const theirs = event.key !== 'Escape' && (box?.type === 'number' || (box?.type === 'range' && !box.classList.contains(HELD) && ARROWS.has(event.key)));
        const letter = event.ctrlKey && !event.altKey ? letterOf(event) : '';
        const ours = KEYS.has(event.key) || letter === 'z' || letter === 'y';
        if (!ours && !theirs && document.querySelector(dot(GAME_CLASS.answerBox)) !== null) return;
        event.stopImmediatePropagation();
        if (theirs || !ours) return;
        event.preventDefault();
        if (event.type !== 'keydown' || draft === null || pull !== null) return;
        if (event.key === 'Escape') {
            if (!page.list.box.hidden || !page.looks.box.hidden) openBox(null);
            else if (sameDraft(draft, page.stored.saved)) leave();
            return;
        }
        if (letter === 'z' && !event.shiftKey) return undo();
        if (letter === 'z' || letter === 'y') return redo();
        const arrow = ARROWS.get(event.key);
        if (arrow === undefined || picked === null) return;
        if (!event.repeat) arrowPress = {};
        const step = event.shiftKey ? 10 : 1;
        const on = stageOf(picked.name);
        change(withPlaces(draft, namesOf(picked), nudgedPlaces(pickedNow(draft), arrow[0] * step, arrow[1] * step, on), on), arrowPress);
    }

    function onWheel(event: WheelEvent): void {
        if (popUp()) return;
        event.stopImmediatePropagation();
        // the card or the list, when the window is too low for all of it
        const long = event.target instanceof Element ? event.target.closest('.kasp-hud-scroll') : null;
        if (long !== null && long.scrollHeight > long.clientHeight) return;
        // nothing else on the page scrolls, and a wheel left alone would scroll the game behind it
        event.preventDefault();
        const over = partAt(event.target);
        const names = namesOf(picked);
        if (draft === null || pull !== null || event.deltaY === 0 || over === null || !names.includes(over)) return;
        // each turn of a run starts from what was there before it, as a slider's pull does: a row's gaps do not drift
        if (holding !== wheel || event.timeStamp - wheel.at > WHEEL_RUN_MS) wheel = { at: 0, from: draft };
        wheel.at = event.timeStamp;
        const size = sizeOf(pickedNow(draft)) + (event.deltaY < 0 ? WHEEL_STEP : -WHEEL_STEP);
        const on = stageOf(over);
        change(withPlaces(draft, names, sizedPlaces(pickedNow(wheel.from ?? draft), size, on), on), wheel);
    }

    // ---- the page ----

    // the row of photos: one shows on the page at a time, the row draws their small copies (hud_editor.css)
    function photoRow(veil: HTMLElement): HTMLElement {
        const row = element('div', 'kasp-hud-photos');
        row.setAttribute('role', 'radiogroup');
        row.setAttribute('aria-label', texts().photos);
        const buttons = Object.entries(texts().photoNames).map(([name, words], place) => {
            const made = element('button', 'kasp-hud-photo');
            made.title = words;
            made.setAttribute('role', 'radio');
            made.setAttribute('aria-label', words);
            made.style.setProperty('--kasp-hud-place', String(place));
            feature.onElement(made, 'click', () => {
                photo = name;
                show();
            });
            row.append(made);
            return { name, made };
        });
        const show = (): void => {
            veil.dataset['photo'] = photo;
            for (const { name, made } of buttons) made.setAttribute('aria-checked', String(name === photo));
        };
        show();
        return row;
    }

    // The list of parts: a click on a name picks the part, on the title of a row all of it; the eye shows or hides a part.
    function partList(): PartList {
        const box = element('div', 'kasp-hud-list kasp-hud-scroll');
        box.hidden = true;
        let titles: { readonly row: HudRowName; readonly made: HTMLElement }[] = [];
        const group = (column: HTMLElement, of: HudGroupName) => {
            const names: readonly HudPartName[] = HUD_GROUPS[of];
            const words = texts().groups[of];
            const title = element('h4', '', isRow(of) ? '' : words);
            const [first] = names;
            if (isRow(of) && first !== undefined) {
                const made = hudButton(feature, 'kasp-hud-title', words, () => pick({ name: first, whole: true }));
                made.append(element('span', '', texts().whole));
                title.append(made);
                titles.push({ row: of, made });
            }
            column.append(title);
            return names.map((name) => {
                const row = element('div', 'kasp-hud-row');
                const eye = hudButton(feature, 'kasp-hud-eye', '', () => {
                    if (draft !== null) change(withPart(draft, name, { off: draft.choices.get(name)?.off === true ? undefined : true }));
                });
                eye.title = texts().showOrHide;
                eye.setAttribute('role', 'switch');
                eye.setAttribute('aria-label', `${texts().showOrHide}: ${texts().parts[name]}`);
                eye.hidden = staysOn(name);
                row.append(hudButton(feature, 'kasp-hud-pick', texts().parts[name], () => pick({ name, whole: false })), eye);
                column.append(row);
                return { name, row, eye };
            });
        };
        let rows: ReturnType<typeof group> = [];
        const fill = (of: HudTabName): void => {
            titles = [];
            box.replaceChildren();
            const columns: readonly (readonly HudGroupName[])[] = HUD_TABS[of];
            rows = columns.flatMap((groups) => {
                const column = element('div', '');
                box.append(column);
                return groups.flatMap((one) => group(column, one));
            });
        };
        const show = (from: HudDraft): void => {
            const now = namesOf(picked);
            for (const { row, made } of titles) made.classList.toggle('kasp-hud-on', picked?.whole === true && rowOf(picked.name) === row);
            for (const { name, row, eye } of rows) {
                const off = from.choices.get(name)?.off === true;
                row.classList.toggle('kasp-hud-gone', off);
                row.classList.toggle('kasp-hud-on', now.includes(name));
                eye.setAttribute('aria-checked', String(!off));
            }
        };
        return { box, fill, show };
    }

    function open(): void {
        if (page !== null || root.hasAttribute('data-kasp-at-search')) return;
        const stored = readStored();
        draft ??= stored.saved;
        picked = null;

        const veil = element('div', 'kasp-hud-page');
        veil.setAttribute('role', 'dialog');
        veil.setAttribute('aria-label', texts().title);
        // for the browser's reader, and hud_editor.css: some Russian words need more room
        veil.setAttribute('lang', window.__kaspPage?.language() === 'RU' ? 'ru' : 'en');
        veil.tabIndex = -1;
        const field = element('div', 'kasp-hud-field');
        const parts = new Map(HUD_PART_NAMES.map((name) => [name, drawPart(name)] as const));
        const frame = element('div', 'kasp-hud-frame');
        const label = element('b', '');
        const grips = (Object.keys(HUD_PULLS) as HudPull[]).map((by) => {
            const made = element('i', `kasp-hud-grip kasp-hud-${by.length === 2 ? 'corner' : 'side'}`);
            made.dataset['pull'] = by;
            return [by, made] as const;
        });
        frame.append(label, ...grips.map(([, made]) => made));
        const lines = [element('i', 'kasp-hud-line kasp-hud-line-x'), element('i', 'kasp-hud-line kasp-hud-line-y')] as const;
        const scene = drawScene();
        field.append(scene, ...parts.values(), ...lines, frame);

        const tools = element('div', 'kasp-hud-tools');
        const list = partList();
        const small = (words: string, press: () => void): HTMLButtonElement => hudButton(feature, 'kasp-hud-small', words, press);
        const teams = hudTeams(feature, () => draft, change, released);
        const listButton = small(texts().list, () => openBox(list.box.hidden ? 'list' : null));
        const looks = hudLooks(feature, () => draft, change, () => say(texts().refused));
        const looksButton = small(texts().looks.open, () => (looks.box.hidden ? openLooks() : openBox(null)));
        const undoButton = small(texts().undo, undo);
        const redoButton = small(texts().redo, redo);
        const reset = small(texts().reset, () => change(page?.stored.game ?? stored.game));
        const saveButton = small(texts().save, save);
        saveButton.classList.add('kasp-hud-save');
        const close = small(texts().close, leave);
        close.classList.add('kasp-hud-close');
        const bar = element('div', 'kasp-hud-tier');
        bar.append(photoRow(veil), looksButton, undoButton, redoButton, reset, saveButton, close);
        const tabs = new Map(
            HUD_TAB_NAMES.map((name) => {
                const made = hudButton(feature, 'kasp-hud-tab', texts().tabs[name], () => openTab(name));
                made.setAttribute('role', 'tab');
                return [name, made] as const;
            }),
        );
        const tabRow = element('div', 'kasp-hud-tabs');
        tabRow.setAttribute('role', 'tablist');
        tabRow.append(...tabs.values());
        const second = element('div', 'kasp-hud-tier');
        second.append(tabRow, listButton);
        tools.append(bar, second);
        const said = element('div', 'kasp-hud-said');
        said.setAttribute('role', 'status');
        const words = element('span', '');
        const restart = small(texts().restart, () => window.location.reload());
        said.append(words, restart);
        said.hidden = true;
        const setWhole = (whole: boolean): void => {
            if (picked !== null) pick({ name: picked.name, whole });
        };
        const turn = (next: string): void => {
            turret = next;
            draw();
        };
        const card = hudCard(feature, change, released, setWhole, () => openTab('teams'), turn);
        // the bar and what opens under it, one under the other
        const top = element('div', 'kasp-hud-top');
        top.append(tools, said, list.box, looks.box, teams.box);
        veil.append(field, top, card.box);

        feature.onElement(field, 'pointerdown', onDown);
        feature.onElement(field, 'pointermove', onMove);
        for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) feature.onElement(field, kind, onUp);
        for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick']) {
            feature.onElement(veil, kind, (event) => event.stopPropagation());
        }
        feature.onElement(veil, 'contextmenu', (event) => {
            event.stopPropagation();
            event.preventDefault();
        });
        const removers = [
            ...['keydown', 'keyup', 'keypress'].map((kind) => feature.listen(window, kind, onKey, true)),
            feature.listen(window, 'wheel', onWheel, { capture: true, passive: false }),
            // a frame later the game has worked out its text size for the new window
            feature.listen(window, 'resize', () => feature.frame(() => {
                measure();
                draw();
                placeCard();
            })),
        ];
        page = { veil, field, scene, parts, frame, label, grips, lines, card, tools, list, listButton, looks, looksButton, teams, tabs, undo: undoButton, redo: redoButton, reset, save: saveButton, close, said, restart, words, stored, removers };
        document.body.append(veil);
        root.setAttribute(OPEN, '');
        measure();
        openTab(tab);
        // the keys leave the chat's box, when one is open under the page
        veil.focus({ preventScroll: true });
    }

    // the page alone; what was changed is kept
    function close(): void {
        if (page === null) return;
        const { veil, removers } = page;
        page = null;
        pull = null;
        holding = null;
        for (const remove of removers) remove();
        veil.remove();
        root.removeAttribute(OPEN);
    }

    // the player leaves: what was not saved is dropped, as the button says
    function leave(): void {
        close();
        draft = null;
        steps = hudSteps();
        tab = 'all';
    }

    // ---- the bottom bar's icon: the last item of the game's own list, built as lobby_combos.ts builds its own ----

    const MENU = GAME_CLASS.footerMenu;
    let item: HTMLElement | null = null;

    function footer(bar: Element | null): void {
        const list = bar?.querySelector('ul') ?? null;
        if (list === null) {
            // the lobby has gone: a kept button would keep all of it alive through the battle
            item = null;
            return;
        }
        if (item !== null && item.parentElement === list) return;
        const sample = list.querySelector(dot(GAME_CLASS.clanButton))?.closest('ul > *') ?? list.firstElementChild;
        if (sample === null) return;
        item = document.createElement(sample.tagName);
        const cell = sample.classList.contains(MENU) ? item : item.appendChild(element('div', ''));
        cell.classList.add(MENU, 'kasp-hud-item');
        cell.title = texts().title;
        cell.append(element('div', ''));
        feature.onElement(item, 'click', open);
        list.append(item);
    }

    // Switched off: the page closes and the icon leaves the bar.
    feature.onOff(() => {
        close();
        item?.remove();
        item = null;
    });
    onScreen('lobby-bar', feature.guard(footer));
    onScreen('lobby-gone', feature.guard(close));
    onScreen('called-away', feature.guard(close));
});
