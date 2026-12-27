// Isolated-world content script for the extension's tab in the game's settings screen. The tab itself is drawn by the game:
// src/injector.ts adds it to the game's own tab list, bar and panel tables (the settings-tab hook), and for our tab the game
// draws its panel box empty. This script puts our panel in that box while our tab is the open one, and takes it out when
// another tab opens. It never removes or moves anything the game made. A switch whose module applies it only at start-up is
// marked; when settings close and one of those differs from how it was when the page started, the page reloads, once.
// The lists it is drawn from and all their texts are settings_lists.ts; the headings under our tab are settings_headings.ts.
// See blueprint/context/settings-tab.md (the game's settings screen, what was proven on it).
// It runs in a feature box (core/box.ts; called feature here, since box names the game's panel box): switched off, our panel, the
// preview, the big clip and the colours editor go. The tab button (the injector's) stays; opened after that, it shows an empty
// panel until a reload, and closing settings no longer reloads for a start-up switch.
import { element } from '../../dom';
import { GAME_CLASS } from '../../game_classes';
import { kaspRowLooks, TAB_KEYS } from '../battle/battle_tab';
import { kaspBattle } from '../core/battle';
import { startBox } from '../core/box';
import { kaspLanguage } from '../core/language';
import { kaspSwitches } from '../core/switches';
import { kaspTabEditor } from './battle_tab_editor';
import { kaspLoadingScreens } from './loading_screens';
import type { KaspLoadingScreenKey } from './loading_screens';
import { addLoadingPicture, clearLoadingPictures, countLoadingPictures, type KaspLoadingThumb, loadingThumbs, MAX_LOADING_PICTURES, removeLoadingPicture } from './loading_pictures_store';
import { kaspLoadingVideos } from './loading_videos';
import { checkLoadingVideo, getLoadingVideo, removeLoadingVideo, saveLoadingVideo } from './loading_videos_store';
import { type KaspHeading, makeHeadings } from './settings_headings';
import { AIM_COLOUR_SWITCH, AIM_PALETTE, CHOICES, GROUPS, LOADING_PICTURES, optionLabel, RANDOM_PICTURES_SWITCH, SLIDERS, SWITCHES, TAB_COLOURS_SWITCH, TEXT, THEME_PALETTE } from './settings_lists';
import type { ChoiceEntry, ChoiceOption, LoadingEntry, PaletteEntry, SliderEntry, SwitchEntry, Track } from './settings_lists';
import type { KaspRowLook } from '../battle/battle_tab';

startBox('settings-tab', (feature) => {
    'use strict';

    const LOG = '[KI-test][settings_tab]';
    const ROOT_CLASS = GAME_CLASS.settingsContent;
    // The two places the game adds its settings screen to, as a direct child (probe, 2026-11-10): the app's root element in the
    // lobby and the garage, and the battle canvas's box in a battle (itself inside the app's root).
    const APP_ROOT_ID = 'app-root';
    const BATTLE_CANVAS_CLASS = GAME_CLASS.battleCanvas;
    const BOX_CLASS = GAME_CLASS.settingsWindow;
    const ACTIVE_TAB_SELECTOR = `ul > .${GAME_CLASS.settingsActiveTab}`;
    // The name the injector gives our tab; the same in both game languages. The page's text is drawn in capitals by CSS.
    const TAB_LABEL = 'twizzy extension';
    const PANEL_MARK = 'kasp-panel';
    const SWITCH_MARK = 'kasp-row';
    const SWITCH_ON = 'kasp-on';
    // A switch, dropdown or colour square whose switch is off: greyed and locked (owner 2026-11-28).
    const BLOCKED = 'kasp-blocked';
    const HEADING_CLASS = GAME_CLASS.settingsHeadline;
    const FORM_CLASS = GAME_CLASS.settingsForm;
    // The game's own line between two sections of a panel. The game puts it alone in a block of its own, and the line gets its
    // height from that block: on its own it is 0 pixels tall (both measured on the Graphics tab, 2026-11-07).
    const DIVIDER_CLASS = GAME_CLASS.settingsBorderLine;
    const DIVIDER_BLOCK_CLASS = GAME_CLASS.settingsBlock;

    const COLOUR_CHOSEN = 'kasp-chosen';
    // the editor's veil (battle_tab_editor.ts), whose own changes are not the game's
    const TAB_EDITOR_SELECTOR = '.kasp-tab-editor-veil';
    // The mark after the label of a switch that applies after a reload, and in the legend that explains it.
    const RELOAD_MARK = '↻';
    const NOTICE_SHOWN = 'kasp-waiting';

    // Through the switch service (src/modules/core/switches.ts), which knows how a switch is saved and tells the live modules of a
    // change. Without it every switch shows on and nothing can be saved.
    function isOn(key: string): boolean {
        return kaspSwitches.isOn(key);
    }

    // False when it was not saved, so the switch stays where it was.
    function save(key: string, on: boolean): boolean {
        return kaspSwitches.set(key, on);
    }


    // How each reload switch was when the page started, which is when its module read it.
    const atStart = new Map(SWITCHES.filter((entry) => !entry.live).map((entry) => [entry.key, isOn(entry.key)]));

    // The game colour and the aim mark's colour are written into the game's code when it starts (injector.ts), so a new colour waits
    // for the next start too.
    const palettesAtStart = new Map([THEME_PALETTE, AIM_PALETTE].map((entry) => [entry.key, kaspSwitches.getChoice(entry.key)]));

    // The loading pictures, and which screens show their video instead, are read when the page starts (loading_screens.ts,
    // loading_videos.ts), so a change waits for the next start too.
    const picturesAtStart = new Map(
        LOADING_PICTURES.flatMap((entry) => [kaspLoadingScreens.pictureKey(entry.screen), kaspLoadingScreens.videoKey(entry.screen)])
            .map((key) => [key, kaspSwitches.getChoice(key)]),
    );

    // True when closing settings will reload: a reload switch, or the game colour, differs from how it was at start, so flipping
    // one off and on again waits for nothing.
    // The dropdowns read when the game starts, as they were then.
    const choicesAtStart = new Map(CHOICES.filter((entry) => entry.atStart === true).map((entry) => [entry.key, kaspSwitches.getChoice(entry.key)]));

    function reloadWaiting(): boolean {
        for (const [key, value] of choicesAtStart) if (kaspSwitches.getChoice(key) !== value) return true;
        for (const [key, on] of atStart) if (isOn(key) !== on) return true;
        for (const [key, value] of picturesAtStart) if (kaspSwitches.getChoice(key) !== value) return true;
        for (const [key, value] of palettesAtStart) if (kaspSwitches.getChoice(key) !== value) return true;
        return false;
    }

    // Space and Enter do what a click does, as on a real switch or button.
    function onKeys(node: HTMLElement, action: () => void): void {
        node.tabIndex = 0;
        feature.onElement(node, 'keydown', (event) => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            action();
        });
    }

    function onPress(node: HTMLElement, action: () => void): void {
        feature.onElement(node, 'click', action);
        onKeys(node, action);
    }

    // One switch, drawn like the game's own.
    function setSwitch(row: HTMLElement, on: boolean): void {
        row.classList.toggle(SWITCH_ON, on);
        row.setAttribute('aria-checked', String(on));
    }

    // The ↻ mark. After a label it is read out as its meaning; next to text that already says it, it is not read at all.
    function makeMark(meaning?: string): HTMLElement {
        const mark = element('span', 'kasp-mark', RELOAD_MARK);
        if (meaning === undefined) {
            mark.setAttribute('aria-hidden', 'true');
        } else {
            mark.setAttribute('role', 'img');
            mark.setAttribute('aria-label', meaning);
        }
        return mark;
    }

    // A switch shows what is saved when the panel is made, and a flip is saved at once; changed runs after every saved flip.
    function makeSwitch(entry: SwitchEntry, language: KaspLanguageCode, changed: () => void): HTMLElement {
        const row = element('div', `${GAME_CLASS.settingsCheckRow} ${SWITCH_MARK}`);
        row.setAttribute('role', 'switch');
        const box = element('div', GAME_CLASS.checkbox);
        box.appendChild(element('span', 'kasp-pill'));
        const labelBox = element('div', 'kasp-label-box');
        const label = element('span', 'kasp-label', entry.label[language]);
        if (!entry.live) label.appendChild(makeMark(TEXT.afterReload[language]));
        // the small video sign of the ones with a clip in the preview, and the note of the ones with a sound to listen
        // to; only drawn, never read out as part of the switch's name
        const signs: HTMLElement[] = [];
        if (entry.clip !== undefined || entry.media !== undefined) signs.push(element('span', 'kasp-clip-mark'));
        if (entry.track !== undefined) signs.push(element('span', 'kasp-track-mark', '♪'));
        for (const sign of signs) {
            sign.setAttribute('aria-hidden', 'true');
            label.appendChild(sign);
        }
        labelBox.appendChild(label);
        row.append(box, labelBox);
        setSwitch(row, isOn(entry.key));
        const flip = (): void => {
            if (row.classList.contains(BLOCKED)) return;
            const on = !row.classList.contains(SWITCH_ON);
            if (!save(entry.key, on)) return;
            setSwitch(row, on);
            changed();
        };
        // As in the game's rows, only the pill and the text box take the click; the row only takes the keys, for its focus.
        feature.onElement(box, 'click', flip);
        feature.onElement(labelBox, 'click', flip);
        onKeys(row, flip);
        return row;
    }

    interface Choice {
        readonly node: HTMLElement;
        // Shows what is saved again (after RESET ALL).
        readonly refresh: () => void;
    }

    // A choice's picture; one that does not load is hidden, and the label stays.
    function makePicture(): HTMLImageElement {
        const picture = document.createElement('img');
        picture.className = 'kasp-dropdown-picture';
        picture.alt = '';
        feature.onElement(picture, 'error', () => (picture.hidden = true));
        return picture;
    }

    function showPicture(picture: HTMLImageElement, file: string | undefined): void {
        picture.hidden = file === undefined;
        if (file !== undefined) picture.src = file.startsWith('data:') ? file : chrome.runtime.getURL(file);
    }

    function saved(entry: ChoiceEntry): ChoiceOption {
        const value = kaspSwitches.getChoice(entry.key);
        return entry.options.find((option) => option.value === value) ?? entry.options.find((option) => option.value === entry.fallback) ?? entry.options[0];
    }

    // A dropdown drawn like the game's own (its Language choice on the Game tab, measured 2026-11-08): the title, then a box with
    // the chosen value and an arrow. A click on the box opens the list under it; a click on a value saves it and closes the list;
    // a click anywhere else, or Escape, closes it.
    function makeChoice(entry: ChoiceEntry, language: KaspLanguageCode, changed: () => void): Choice {
        const node = element('div', 'kasp-choice');
        const dropdown = element('div', 'kasp-dropdown');
        const control = element('div', 'kasp-dropdown-control');
        control.setAttribute('role', 'button');
        control.setAttribute('aria-haspopup', 'listbox');
        control.setAttribute('aria-label', entry.title[language]);
        const shownPicture = makePicture();
        const shown = element('span', 'kasp-dropdown-text');
        const valueBox = element('div', 'kasp-dropdown-value');
        valueBox.append(shownPicture, shown);
        control.append(valueBox, element('span', 'kasp-dropdown-arrow'));
        const menu = element('div', 'kasp-dropdown-menu');
        menu.setAttribute('role', 'listbox');
        dropdown.append(control, menu);
        node.append(element('h3', 'kasp-choice-title', entry.title[language]), dropdown);

        const items = new Map<string, HTMLElement>();
        const refresh = (): void => {
            const current = saved(entry);
            shown.textContent = optionLabel(current, language);
            showPicture(shownPicture, current.picture);
            for (const [value, item] of items) item.setAttribute('aria-selected', String(value === current.value));
        };

        // the remover of the outside click, while the list is open
        let stopOutside = (): void => undefined;
        const onOutside = (event: Event): void => {
            if (event.target instanceof Node && dropdown.contains(event.target)) return;
            close();
        };
        function close(): void {
            menu.hidden = true;
            control.setAttribute('aria-expanded', 'false');
            stopOutside();
        }
        function open(): void {
            menu.hidden = false;
            control.setAttribute('aria-expanded', 'true');
            stopOutside();
            stopOutside = feature.listen(document, 'pointerdown', onOutside, true);
            // The chosen value is in view when the list opens.
            const chosen = items.get(saved(entry).value);
            if (chosen !== undefined && chosen.offsetTop + chosen.offsetHeight > menu.clientHeight) {
                menu.scrollTop = chosen.offsetTop + chosen.offsetHeight - menu.clientHeight;
            }
        }

        for (const option of entry.options) {
            const item = element('div', 'kasp-dropdown-item');
            item.setAttribute('role', 'option');
            const picture = makePicture();
            showPicture(picture, option.picture);
            item.append(picture, element('span', 'kasp-dropdown-text', optionLabel(option, language)));
            onPress(item, () => {
                // The fallback is saved as no key, so it stays the default if the default ever changes.
                if (!kaspSwitches.setChoice(entry.key, option.value === entry.fallback ? null : option.value)) return;
                refresh();
                changed();
                close();
                control.focus();
            });
            items.set(option.value, item);
            menu.appendChild(item);
        }
        onPress(control, () => {
            if (node.classList.contains(BLOCKED)) return;
            if (menu.hidden) open();
            else close();
        });
        feature.onElement(dropdown, 'keydown', (event) => {
            if (event.key !== 'Escape' || menu.hidden) return;
            event.preventDefault();
            event.stopPropagation();
            close();
            control.focus();
        });
        close();
        refresh();
        return { node, refresh };
    }

    // A row of colour circles: the saved colour has the ring, and a click saves another (a value the row does not know shows the
    // fallback, as the injector reads it). Nothing is repainted now: the injector reads the key when the game starts, so the ↻ notice
    // shows and the game reloads when the settings close. Greyed and locked like a dropdown while the switch it sits under is off.
    function makePalette(entry: PaletteEntry, title: string, language: KaspLanguageCode, onChange: () => void): Choice {
        const node = element('div', 'kasp-palette');
        node.setAttribute('role', 'radiogroup');
        node.setAttribute('aria-label', title);
        const circles = new Map<string, HTMLElement>();
        const refresh = (): void => {
            const saved = kaspSwitches.getChoice(entry.key);
            const current = entry.colours.some((colour) => colour.value === saved) ? saved : entry.fallback;
            for (const [value, circle] of circles) {
                circle.classList.toggle(COLOUR_CHOSEN, value === current);
                circle.setAttribute('aria-checked', String(value === current));
            }
        };
        for (const colour of entry.colours) {
            const circle = element('div', 'kasp-colour');
            circle.dataset['kaspColour'] = colour.value;
            if (colour.sample !== undefined) circle.style.background = colour.sample;
            circle.setAttribute('role', 'radio');
            circle.setAttribute('aria-label', colour.label[language]);
            circle.title = colour.label[language];
            onPress(circle, () => {
                if (node.classList.contains(BLOCKED)) return;
                if (!kaspSwitches.setChoice(entry.key, colour.value === entry.fallback ? null : colour.value)) return;
                refresh();
                onChange();
            });
            circles.set(colour.value, circle);
            node.appendChild(circle);
        }
        refresh();
        return { node, refresh };
    }

    // One colour of the battle tab: its name, as the game titles a dropdown, a square that opens the browser's colour picker, and
    // a Default button that gives the game's own colour back (greyed while it is already that). The battle tab follows while the
    // player moves in the picker (battle_tab.ts applies every change at once). The button sits outside the label, so pressing it
    // does not open the picker.
    // A volume slider in the look of the game's own SOUND tab (its InputRangeComponentStyle, read from the bundle and the owner's
    // screenshot of 2026-11-29): the name with the percent after it in green, then a thin bar filled in the game's yellow up to a
    // flat yellow knob. Each move is saved at once (the fallback 100 as no key).
    function makeSlider(entry: SliderEntry, language: KaspLanguageCode): Choice {
        const node = element('div', 'kasp-choice kasp-slider');
        const title = element('h3', 'kasp-choice-title', `${entry.label[language]} `);
        const percent = element('span', 'kasp-slider-value');
        title.appendChild(percent);
        const input = document.createElement('input');
        input.type = 'range';
        input.className = 'kasp-slider-input';
        input.min = '0';
        input.max = '100';
        input.step = '1';
        input.setAttribute('aria-label', entry.label[language]);
        node.append(title, input);
        const show = (value: number): void => {
            input.value = String(value);
            input.style.setProperty('--kasp-slider-fill', `${value}%`);
            percent.textContent = `(${value}%)`;
        };
        const refresh = (): void => {
            const saved = Number(kaspSwitches.getChoice(entry.key) ?? '100');
            show(Number.isFinite(saved) ? Math.max(0, Math.min(100, Math.round(saved))) : 100);
        };
        feature.onElement(input, 'input', () => {
            const value = Number(input.value);
            kaspSwitches.setChoice(entry.key, value === 100 ? null : String(value));
            show(value);
        });
        refresh();
        return { node, refresh };
    }

    // The battle tab colours card (build-plan 32b; a glass card since 32e): a small live copy of the player's own row in the saved
    // colours, look and effect (a made-up name and score), under it the six saved colours as dots (background, allies, enemies, own
    // row, text, box) and the words (the game's own colours or the player's, then the saved look's name and the effect), and the
    // Edit button that opens the editor window. The row's look and effect are drawn by battle_tab.css's shared rules (the card's
    // preview is a .kasp-tab-preview). While it is greyed the button does nothing. After a Save in the window it shows what is saved.
    function makeTabColours(language: KaspLanguageCode): Choice {
        const node = element('div', 'kasp-choice kasp-tabcard');
        const preview = element('div', 'kasp-tabcard-preview kasp-tab-preview');
        const row = element('div', 'kasp-tabcard-row');
        row.dataset['part'] = 'own';
        row.setAttribute('aria-hidden', 'true');
        row.append(element('span', 'kasp-tabcard-rank'), element('span', 'kasp-tabcard-nick', TEXT.yourName[language]), element('span', 'kasp-tabcard-score', '2 140'));
        const dots = element('span', 'kasp-tabcard-dots');
        dots.setAttribute('aria-hidden', 'true');
        const state = element('span', 'kasp-tabcard-state');
        const meta = element('div', 'kasp-tabcard-meta');
        meta.append(dots, state);
        preview.append(row, meta);
        const edit = element('div', 'kasp-tabcard-edit');
        edit.setAttribute('role', 'button');
        edit.setAttribute('aria-label', TEXT.editColours[language]);
        const space = 'http://www.w3.org/2000/svg';
        const pencil = document.createElementNS(space, 'svg');
        pencil.setAttribute('viewBox', '0 0 24 24');
        pencil.setAttribute('aria-hidden', 'true');
        for (const d of ['M4 20h4L19 9l-4-4L4 16z', 'M13.5 6.5l4 4']) {
            const line = document.createElementNS(space, 'path');
            line.setAttribute('d', d);
            pencil.append(line);
        }
        edit.append(pencil, document.createTextNode(TEXT.edit[language]));
        node.append(preview, edit);
        // the looks file is read once (kaspRowLooks); a later refresh wins over an earlier one still waiting for it
        let asked = 0;
        // The colours come from the editor's summary only, which knows the game's own (audit F-71).
        const refresh = (): void => {
            const summary = kaspTabEditor.summary(language);
            dots.replaceChildren(...summary.swatches.map((colour) => {
                const dot = element('i', '');
                dot.style.setProperty('background', colour);
                return dot;
            }));
            preview.style.setProperty('--kasp-look-own', summary.own);
            preview.style.setProperty('--kasp-tabcard-text', summary.text);
            if (summary.effect === null) delete preview.dataset['kaspTabEffect'];
            else preview.dataset['kaspTabEffect'] = summary.effect;
            const ask = ++asked;
            const draw = (look: KaspRowLook | undefined): void => {
                if (ask !== asked) return;
                preview.style.setProperty('--kasp-tab-look', look?.layers ?? 'none');
                if (look === undefined) delete preview.dataset['kaspTabLook'];
                else preview.dataset['kaspTabLook'] = look.kind;
                const words = [summary.gameOwn ? TEXT.gameColours[language] : TEXT.yourColours[language]];
                if (look !== undefined) words.push(look.name[language]);
                if (summary.effectName !== null) words.push(summary.effectName);
                state.textContent = words.join(' · ');
            };
            draw(undefined);
            const lookId = summary.look;
            if (lookId !== null) kaspRowLooks.load().then(feature.guard((list: readonly KaspRowLook[] | null) => draw(list?.find((look) => look.id === lookId)))).catch(() => undefined);
        };
        onPress(edit, () => {
            if (node.classList.contains(BLOCKED)) return;
            kaspTabEditor.open(language, refresh);
        });
        refresh();
        return { node, refresh };
    }

    // A pick of pictures being made (build-plan 44). It lives here, out of the panel, so leaving the settings does not stop it: the
    // panel opened next shows its progress and fills its strip as the pictures arrive, and the end's summary shows in the open panel,
    // or in the next one opened if none was (owner 2026-12-16). tooMany: the pick did not fit and nothing was made.
    interface PictureUpload {
        running: boolean;
        done: number;
        total: number;
        tooMany: number | null;
        readonly tally: { added: number; notImage: number; tooBig: number; noRoom: number };
    }
    let upload: PictureUpload | null = null;
    // The last panel opened: told after each saved picture and at the end. A closed panel's is told too, which changes nothing seen.
    let uploadView: { saved(key: number, thumb: string): void; show(): void } | null = null;

    // The limit is checked before any picture is made: a pick bigger than the room left adds nothing (owner 2026-12-16). The
    // browser's file picker has no limit of its own, so this is the first moment the count is known.
    async function takePictures(files: File[]): Promise<void> {
        if (upload?.running === true) return;
        const state: PictureUpload = { running: true, done: 0, total: files.length, tooMany: null, tally: { added: 0, notImage: 0, tooBig: 0, noRoom: 0 } };
        upload = state;
        try {
            const left = MAX_LOADING_PICTURES - (await countLoadingPictures());
            if (files.length > left) {
                state.tooMany = Math.max(0, left);
                return;
            }
            uploadView?.show();
            for (const file of files) {
                const made = await kaspLoadingScreens.fromFileWithThumb(file);
                if (made.ok) {
                    try {
                        const key = await addLoadingPicture(made.value, made.thumb);
                        state.tally.added += 1;
                        uploadView?.saved(key, made.thumb);
                    } catch {
                        state.tally.noRoom += files.length - state.done;
                        break;
                    }
                } else {
                    state.tally[made.reason] += 1;
                }
                state.done += 1;
                uploadView?.show();
            }
        } finally {
            state.running = false;
            if (state.tally.added > 0) kaspLoadingScreens.picturesChanged();
            uploadView?.show();
        }
    }

    // The player's pictures for the random loading screens (build-plan 44): Add pictures (the file picker takes several) and Remove
    // all, the strip of their small copies with a × on each, the count, and a line under it: the progress while a pick is made, then
    // how many were added and how many were not taken, by reason. A bad file never stops the good ones of the same pick; a browser
    // with no room stops the rest. While a pick is made the buttons are locked. The screens read the list when they need a picture
    // (loading_screens.ts), so nothing waits for a reload.
    function makeRandomPictures(language: KaspLanguageCode): Choice {
        const fill = (text: string, values: Record<string, number>): string =>
            text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
        const node = element('div', 'kasp-choice kasp-loadpic kasp-randpics');
        const add = element('div', 'kasp-pick-default kasp-loadpic-choose', TEXT.addPictures[language]);
        add.setAttribute('role', 'button');
        const clear = element('div', 'kasp-pick-default', TEXT.removeAllPictures[language]);
        clear.setAttribute('role', 'button');
        const count = element('span', 'kasp-randpics-count');
        const top = element('div', 'kasp-randpics-top');
        top.append(add, clear, count);
        const strip = element('div', 'kasp-randpics-strip');
        const none = element('span', 'kasp-loadpic-none', TEXT.noPicturesYet[language]);
        const message = element('p', 'kasp-loadpic-message');
        message.setAttribute('role', 'status');
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.multiple = true;
        input.hidden = true;
        node.append(element('h3', 'kasp-choice-title', TEXT.yourPictures[language]), element('p', 'kasp-loadpic-hint', TEXT.yourPicturesHint[language]), top, strip, message, input);

        const running = (): boolean => upload?.running === true;
        const locked = (): boolean => node.classList.contains(BLOCKED) || running();
        // the pictures in the strip, in its order
        let shown: KaspLoadingThumb[] = [];
        // the pictures saved since the last read of the list began: one saved while the read is under way may be missing from it
        const extras = new Map<number, string>();
        // nothing is painted before the list's first read, so an empty count never flashes
        let drawn = false;
        const paint = (): void => {
            if (!drawn) return;
            if (shown.length === 0) strip.appendChild(none);
            else none.remove();
            count.textContent = fill(TEXT.picturesCount[language], { n: shown.length, max: MAX_LOADING_PICTURES });
            add.classList.toggle('kasp-at-default', running() || shown.length >= MAX_LOADING_PICTURES);
            clear.classList.toggle('kasp-at-default', running() || shown.length === 0);
        };
        const item = ({ key, thumb }: KaspLoadingThumb): HTMLElement => {
            const box = element('div', 'kasp-randpics-item');
            const picture = document.createElement('img');
            picture.alt = '';
            picture.src = thumb;
            const remove = element('div', 'kasp-randpics-remove', '×');
            remove.setAttribute('role', 'button');
            remove.setAttribute('aria-label', TEXT.removePicture[language]);
            onPress(remove, () => {
                if (!locked()) removeLoadingPicture(key).finally(() => kaspLoadingScreens.picturesChanged(key)).then(draw, draw);
            });
            box.append(picture, remove);
            return box;
        };
        // counts each drawing, so an older read that ends late draws nothing
        let draws = 0;
        const draw = (): void => {
            const drawing = ++draws;
            extras.clear();
            loadingThumbs().then(
                (thumbs) => {
                    if (drawing !== draws) return;
                    const read = new Set(thumbs.map((thumb) => thumb.key));
                    drawn = true;
                    shown = [...thumbs, ...[...extras].filter(([key]) => !read.has(key)).map(([key, thumb]) => ({ key, thumb }))];
                    strip.replaceChildren(...shown.map(item));
                    paint();
                },
                () => undefined,
            );
        };
        const say = (text: string, info: boolean): void => {
            message.textContent = text;
            message.classList.toggle('kasp-info', info);
        };
        // The line for the pick: its progress, or how it ended. An end is shown once: in the panel open then, or else in the next one.
        const show = (opening: boolean): void => {
            const state = upload;
            paint();
            if (state === null) return;
            if (state.running) {
                say(fill(TEXT.makingPictures[language], { n: Math.min(state.done + 1, state.total), max: state.total }), true);
                return;
            }
            if (!opening && !node.isConnected) return;
            upload = null;
            if (state.tooMany !== null) {
                say(fill(TEXT.picturesTooMany[language], { n: state.total, left: state.tooMany, max: MAX_LOADING_PICTURES }), false);
                return;
            }
            const { tally } = state;
            const lines = [fill(TEXT.picturesAdded[language], { n: tally.added })];
            if (tally.notImage > 0) lines.push(fill(TEXT.picturesNotImage[language], { n: tally.notImage }));
            if (tally.tooBig > 0) lines.push(fill(TEXT.picturesTooBig[language], { n: tally.tooBig }));
            if (tally.noRoom > 0) lines.push(fill(TEXT.picturesNoRoom[language], { n: tally.noRoom }));
            say(lines.join(' '), lines.length === 1);
        };
        uploadView = {
            saved(key, thumb) {
                extras.set(key, thumb);
                if (shown.some((picture) => picture.key === key)) return;
                const picture = { key, thumb };
                shown.push(picture);
                strip.appendChild(item(picture));
                paint();
            },
            show: () => show(false),
        };
        feature.onElement(input, 'change', () => {
            const files = [...(input.files ?? [])];
            input.value = '';
            if (files.length > 0) feature.guard(takePictures)(files);
        });
        // every picture at once, with no confirm window, as RESET ALL
        onPress(clear, () => {
            if (locked() || clear.classList.contains('kasp-at-default')) return;
            say('', true);
            clearLoadingPictures().finally(() => kaspLoadingScreens.picturesChanged()).then(draw, draw);
        });
        onPress(add, () => {
            if (!locked() && !add.classList.contains('kasp-at-default')) input.click();
        });
        // a switch flipped or RESET ALL: the list read again, and a finished pick's line cleared
        const refresh = (): void => {
            if (!running()) {
                upload = null;
                say('', true);
            }
            draw();
        };
        show(true);
        draw();
        return { node, refresh };
    }

    // One loading screen's row: its name and a line saying where it shows, a preview of what the screen shows (the picture, or the
    // video's first frame, which plays while the mouse is on it, or "The game's own"), a Choose button that opens the file picker,
    // a Default button that removes the one shown (greyed while there is none), and a Picture / Video switch that picks the one shown
    // (a side is greyed while it has nothing saved). A picture is shrunk by loading_screens.ts, a
    // video is checked by loading_videos_store.ts; a message line under the row says why a file was not taken. While the screen
    // cannot play a video (the start screen is skipped), the button takes pictures only and a saved video stays hidden. A change
    // applies at the next start, so changed (the notice's check) runs after every saved change.
    function makeLoadingScreen(entry: LoadingEntry, language: KaspLanguageCode, changed: () => void): Choice {
        const screen = entry.screen;
        const pictureKey = kaspLoadingScreens.pictureKey(screen);
        const node = element('div', 'kasp-choice kasp-loadpic');
        const preview = element('div', 'kasp-loadpic-preview');
        const picture = document.createElement('img');
        picture.className = 'kasp-loadpic-image';
        picture.alt = '';
        const video = document.createElement('video');
        video.className = 'kasp-loadpic-image';
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'auto';
        const none = element('span', 'kasp-loadpic-none', TEXT.gameOwn[language]);
        preview.append(picture, video, none);
        const choose = element('div', 'kasp-pick-default kasp-loadpic-choose');
        choose.setAttribute('role', 'button');
        const back = element('div', 'kasp-pick-default', TEXT.defaultColour[language]);
        back.setAttribute('role', 'button');
        back.setAttribute('aria-label', `${TEXT.defaultColour[language]}: ${entry.label[language]}`);
        const pick = element('div', 'kasp-loadpic-pick');
        pick.setAttribute('role', 'radiogroup');
        pick.setAttribute('aria-label', entry.label[language]);
        const pickPicture = element('div', 'kasp-loadpic-pick-option', TEXT.picture[language]);
        const pickVideo = element('div', 'kasp-loadpic-pick-option', TEXT.video[language]);
        for (const option of [pickPicture, pickVideo]) option.setAttribute('role', 'radio');
        pick.append(pickPicture, pickVideo);
        const lower = element('div', 'kasp-loadpic-lower');
        lower.append(back, pick);
        const buttons = element('div', 'kasp-loadpic-buttons');
        buttons.append(choose, lower);
        const row = element('div', 'kasp-loadpic-row');
        row.append(preview, buttons);
        const message = element('p', 'kasp-loadpic-message');
        message.setAttribute('role', 'status');
        const input = document.createElement('input');
        input.type = 'file';
        input.hidden = true;
        node.append(element('h3', 'kasp-choice-title', entry.label[language]), element('p', 'kasp-loadpic-hint', entry.hint[language]), row, message, input);

        // what the preview shows now, and the saved video (read from IndexedDB on each refresh)
        let shown: 'picture' | 'video' | null = null;
        let savedVideo: Blob | null = null;
        let videoAddress: string | null = null;
        // counts each refresh, so an older read that ends late draws nothing
        let reads = 0;

        const draw = (): void => {
            const value = kaspSwitches.getChoice(pictureKey);
            const hasPicture = kaspLoadingScreens.isPicture(value);
            const canPlay = kaspLoadingScreens.videoCanPlay(screen);
            // While its switch is on, the row shows what the screen shows then, never the player's file (owner 2026-12-16): the
            // game's own picture for a skipped start screen, the random pictures' switch for the others. The file stays saved.
            const blockedBy = entry.excludedBy !== undefined && isOn(entry.excludedBy) ? entry.excludedBy : undefined;
            none.textContent = blockedBy === undefined || blockedBy === 'kasp_skipstart'
                ? TEXT.gameOwn[language]
                : (switchLabel(blockedBy, language) ?? TEXT.gameOwn[language]);
            shown = blockedBy !== undefined
                ? null
                : canPlay && savedVideo !== null && kaspLoadingScreens.videoFirst(screen) ? 'video' : hasPicture ? 'picture' : null;
            if (shown === 'picture' && value !== null) picture.src = value;
            else picture.removeAttribute('src');
            if (videoAddress !== null) {
                URL.revokeObjectURL(videoAddress);
                videoAddress = null;
            }
            if (shown === 'video' && savedVideo !== null) {
                videoAddress = URL.createObjectURL(savedVideo);
                video.src = videoAddress;
            } else {
                video.removeAttribute('src');
                video.load();
            }
            picture.hidden = shown !== 'picture';
            video.hidden = shown !== 'video';
            preview.classList.toggle('kasp-loadpic-has', shown !== null);
            back.classList.toggle('kasp-at-default', shown === null);
            back.setAttribute('aria-disabled', String(shown === null));
            const sides: ReadonlyArray<[HTMLElement, boolean, boolean]> = [
                [pickPicture, hasPicture, shown === 'picture'],
                [pickVideo, canPlay && savedVideo !== null, shown === 'video'],
            ];
            for (const [option, saved, chosen] of sides) {
                option.classList.toggle('kasp-loadpic-pick-missing', !saved);
                option.classList.toggle('kasp-loadpic-pick-chosen', chosen);
                option.setAttribute('aria-disabled', String(!saved));
                option.setAttribute('aria-checked', String(chosen));
            }
            const label = canPlay ? TEXT.chooseMedia[language] : TEXT.choosePicture[language];
            choose.textContent = label;
            choose.setAttribute('aria-label', `${label}: ${entry.label[language]}`);
            input.accept = canPlay ? 'image/*,video/*' : 'image/*';
        };
        const refresh = (): void => {
            message.textContent = '';
            const read = ++reads;
            const done = (blob: Blob | null): void => {
                if (read !== reads) return;
                savedVideo = blob;
                // a note left from a video the browser no longer has: the picture comes back
                if (blob === null && kaspSwitches.getChoice(kaspLoadingScreens.videoKey(screen)) !== null) {
                    kaspLoadingScreens.putVideoFirst(screen, false);
                    changed();
                }
                draw();
            };
            getLoadingVideo(screen).then(
                (saved) => done(saved?.blob ?? null),
                () => done(null),
            );
        };
        // The video goes first when there is a picture to go before; with none it plays anyway (videoFirst), and no note means no
        // reload is asked for.
        const takeVideo = async (file: File): Promise<void> => {
            message.textContent = TEXT.checkingVideo[language];
            const checked = await checkLoadingVideo(file);
            if (!checked.ok) {
                message.textContent = TEXT[checked.reason][language];
                return;
            }
            try {
                await saveLoadingVideo(screen, checked.video);
            } catch {
                message.textContent = TEXT.noRoomVideo[language];
                return;
            }
            kaspLoadingScreens.putVideoFirst(screen, kaspLoadingScreens.isPicture(kaspSwitches.getChoice(pictureKey)));
            kaspLoadingVideos.changed(screen);
            refresh();
            changed();
        };
        const takePicture = async (file: File, canPlay: boolean): Promise<void> => {
            message.textContent = TEXT.making[language];
            const made = await kaspLoadingScreens.fromFile(file);
            if (!made.ok) {
                message.textContent = made.reason === 'notImage' && canPlay ? TEXT.notMedia[language] : TEXT[made.reason][language];
                return;
            }
            if (!kaspSwitches.setChoice(pictureKey, made.value)) {
                message.textContent = TEXT.noRoom[language];
                return;
            }
            kaspLoadingScreens.putVideoFirst(screen, false);
            refresh();
            changed();
        };
        feature.onElement(input, 'change', () => {
            const file = input.files?.[0];
            input.value = '';
            if (file === undefined) return;
            const canPlay = kaspLoadingScreens.videoCanPlay(screen);
            if (canPlay && file.type.startsWith('video/')) feature.guard(takeVideo)(file);
            else feature.guard(takePicture)(file, canPlay);
        });
        onPress(choose, () => {
            if (!node.classList.contains(BLOCKED)) input.click();
        });
        onPress(back, () => {
            if (node.classList.contains(BLOCKED) || shown === null) return;
            if (shown === 'picture') {
                if (!kaspSwitches.setChoice(pictureKey, null)) return;
                refresh();
                changed();
                return;
            }
            removeLoadingVideo(screen).then(
                () => {
                    kaspLoadingScreens.putVideoFirst(screen, false);
                    kaspLoadingVideos.changed(screen);
                    refresh();
                    changed();
                },
                () => undefined,
            );
        });
        // Picking a side that has nothing saved, or the one shown, does nothing.
        const pickSide = (side: 'picture' | 'video', option: HTMLElement): void => {
            if (node.classList.contains(BLOCKED) || shown === side || option.classList.contains('kasp-loadpic-pick-missing')) return;
            if (!kaspLoadingScreens.putVideoFirst(screen, side === 'video')) return;
            message.textContent = '';
            draw();
            changed();
        };
        onPress(pickPicture, () => pickSide('picture', pickPicture));
        onPress(pickVideo, () => pickSide('video', pickVideo));
        feature.onElement(preview, 'pointerenter', () => {
            if (shown === 'video') video.play().catch(() => undefined);
        });
        feature.onElement(preview, 'pointerleave', () => video.pause());
        refresh();
        return { node, refresh };
    }

    // What the preview shows for one part of the panel.
    interface Hint {
        readonly group: string;
        readonly title: string;
        readonly text: string;
        // a switch's state now
        readonly on?: boolean;
        readonly reload?: boolean;
        // the name of the switch it works only with
        readonly needs?: string;
        // the name of the switch to turn on first, while it is greyed
        readonly turnOn?: string;
        // the name of the switch to turn off first, while it is greyed (a loading picture row while the random pictures are on)
        readonly turnOff?: string;
        // what its clip shows, the clip's description
        readonly clip?: string;
        // its recorded clip in extension/hints/
        readonly media?: string;
        // a sound file of the extension's, played by the player under the text
        readonly track?: Track;
    }

    interface Preview {
        readonly node: HTMLElement;
        // the part of the panel the hint is for (a switch's row, a dropdown, a row of colours or a picture)
        readonly add: (target: HTMLElement, hint: () => Hint) => void;
        // the mouse and the keyboard in the list
        readonly watch: (list: HTMLElement) => void;
        // draws the shown one again (a switch flipped, RESET ALL)
        readonly refresh: () => void;
    }

    const SEEN = 'kasp-seen';
    // How long after the list's last scroll a mouse move still leaves the hint as it is.
    const SCROLL_QUIET_MS = 150;

    // The preview beside the list (owner 2026-11-28, layout B of prototypes/settings-hints.html): while the mouse or the keyboard is on a
    // switch, a dropdown or a row, it shows that part's section and name, its state, its ↻ and the switch it needs, what it does, its
    // clip and its sound. It stays on the last one when the mouse leaves, and it sticks to the top of the scrolling panel,
    // so it is always in view and never covers a switch.
    function makePreview(language: KaspLanguageCode): Preview {
        const node = element('aside', 'kasp-preview');
        // not read out on its own: it changes with every row the mouse passes
        const card = element('div', 'kasp-preview-card');
        node.appendChild(card);
        // Keys pressed in the preview (the player's button and bar) stay in it, so the game's own keys never get them; Escape still
        // reaches the game, which closes its settings with it.
        feature.onElement(node, 'keydown', (event) => {
            if (event.key !== 'Escape') event.stopPropagation();
        });
        const hints = new WeakMap<Element, () => Hint>();
        let shown: HTMLElement | null = null;
        // The player and the clip on the card now: drawn again for the same hint (its switch flipped, RESET ALL), each is put back
        // as it is, so the music goes on and the clip does not start over; the card cleared for another hint takes them off the page,
        // and the browser pauses a sound or a clip taken off the page.
        let player: { readonly file: string; readonly node: HTMLElement } | null = null;
        let media: { readonly file: string; readonly node: HTMLElement } | null = null;

        const draw = (): void => {
            card.textContent = '';
            const get = shown === null ? undefined : hints.get(shown);
            if (get === undefined) {
                card.appendChild(element('p', 'kasp-preview-empty', TEXT.pointAt[language]));
                return;
            }
            const hint = get();
            card.append(element('div', 'kasp-preview-group', hint.group), element('h3', 'kasp-preview-title', hint.title));
            const tags = element('div', 'kasp-preview-tags');
            if (hint.on !== undefined) tags.appendChild(element('span', `kasp-tag ${hint.on ? 'kasp-tag-on' : 'kasp-tag-off'}`, hint.on ? TEXT.on[language] : TEXT.off[language]));
            if (hint.reload === true) tags.appendChild(element('span', 'kasp-tag kasp-tag-reload', TEXT.afterReloadTag[language]));
            if (hint.turnOn !== undefined) tags.appendChild(element('span', 'kasp-tag kasp-tag-needs kasp-tag-blocked', `${TEXT.turnOn[language]}: ${hint.turnOn}`));
            else if (hint.needs !== undefined) tags.appendChild(element('span', 'kasp-tag kasp-tag-needs', `${TEXT.needs[language]}: ${hint.needs}`));
            if (hint.turnOff !== undefined) tags.appendChild(element('span', 'kasp-tag kasp-tag-needs kasp-tag-blocked', `${TEXT.turnOff[language]}: ${hint.turnOff}`));
            if (tags.childElementCount > 0) card.appendChild(tags);
            card.appendChild(element('p', 'kasp-preview-text', hint.text));
            if (hint.track !== undefined) {
                if (player?.file !== hint.track.file) player = { file: hint.track.file, node: makeTrack(hint.track, language) };
                card.appendChild(player.node);
            } else {
                player = null;
            }
            if (hint.media !== undefined) {
                if (media?.file !== hint.media) media = { file: hint.media, node: makeMedia(hint.media, hint.clip ?? hint.title, language) };
                card.appendChild(media.node);
            } else {
                media = null;
            }
        };

        const show = (target: HTMLElement): void => {
            if (shown === target) return;
            shown?.classList.remove(SEEN);
            shown = target;
            target.classList.add(SEEN);
            draw();
        };

        // The hint follows the mouse only when the mouse itself moves (owner 2026-11-28, a trace of the list scrolling: every row that
        // slid under a still mouse redrew the preview and opened its clip, up to 19 clips a second, and half the frames went out late).
        // A move during a scroll, or just after one, changes nothing either; the next move after it shows the row under the mouse.
        const watch = (list: HTMLElement): void => {
            let scrolledAt = -Infinity;
            const find = (event: Event): void => {
                for (let at = event.target instanceof HTMLElement ? event.target : null; at !== null && at !== list; at = at.parentElement) {
                    if (hints.has(at)) {
                        show(at);
                        return;
                    }
                }
            };
            feature.onElement(list, 'scroll', () => (scrolledAt = performance.now()), { capture: true, passive: true });
            feature.onElement(list, 'pointermove', (event) => {
                if (performance.now() - scrolledAt > SCROLL_QUIET_MS) find(event);
            });
            feature.onElement(list, 'focusin', find);
        };

        draw();
        return { node, add: (target, hint) => hints.set(target, hint), watch, refresh: draw };
    }

    // A recorded clip (looping, no sound, no buttons, like a GIF), made only when its hint shows, so nothing is loaded before the
    // mouse is on its switch. A click shows it big (openZoom); the small one waits, paused, while the big one plays, so only one
    // clip plays at a time.
    function makeMedia(file: string, description: string, language: KaspLanguageCode): HTMLElement {
        const box = element('div', 'kasp-media kasp-media-zoom');
        const address = chrome.runtime.getURL(`hints/${file}`);
        const small = makeVideo(address);
        box.setAttribute('role', 'button');
        box.setAttribute('aria-label', `${TEXT.enlarge[language]}: ${description}`);
        box.append(small, element('span', 'kasp-media-badge', `⤢ ${TEXT.enlarge[language]}`));
        onPress(box, () => {
            small.pause();
            openZoom(makeVideo(address), description, language, () => {
                if (small.isConnected) small.play().catch(() => undefined);
            });
        });
        return box;
    }

    // A small sound player (owner 2026-11-28): a round play and pause button, a bar to jump in the track, and the time. It plays the
    // file once at the volume its module plays it, and goes back to the start at the end. Nothing is loaded before the first play but
    // its length.
    function makeTrack({ file, volume }: Track, language: KaspLanguageCode): HTMLElement {
        const box = element('div', 'kasp-track');
        const audio = document.createElement('audio');
        audio.volume = volume;
        audio.src = chrome.runtime.getURL(file);
        const button = element('span', 'kasp-track-button');
        button.setAttribute('role', 'button');
        const bar = document.createElement('input');
        bar.type = 'range';
        bar.className = 'kasp-track-bar';
        bar.min = '0';
        bar.max = '0';
        bar.step = 'any';
        bar.value = '0';
        bar.setAttribute('aria-label', TEXT.listen[language]);
        const time = element('span', 'kasp-track-time');
        const clock = (seconds: number): string => {
            const whole = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
            return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
        };
        let dragging = false;
        const paint = (): void => {
            const playing = !audio.paused;
            box.classList.toggle('kasp-track-playing', playing);
            button.setAttribute('aria-label', playing ? TEXT.pause[language] : TEXT.play[language]);
            const length = Number.isFinite(audio.duration) ? audio.duration : 0;
            bar.max = String(length);
            if (!dragging) bar.value = String(audio.currentTime);
            bar.style.setProperty('--kasp-track-done', `${length > 0 ? (Number(bar.value) / length) * 100 : 0}%`);
            time.textContent = `${clock(Number(bar.value))} / ${clock(length)}`;
        };
        onPress(button, () => {
            if (audio.paused) {
                audio.play().catch((error: unknown) => {
                    console.warn(LOG, `could not play ${file}:`, error instanceof Error ? error.message : error);
                });
            } else {
                audio.pause();
            }
        });
        for (const kind of ['play', 'pause', 'timeupdate', 'loadedmetadata', 'durationchange']) feature.onElement(audio, kind, paint);
        feature.onElement(audio, 'ended', () => {
            audio.currentTime = 0;
            paint();
        });
        // dragging moves the bar and the time; letting go jumps there (a jump on every move stutters)
        feature.onElement(bar, 'input', () => {
            dragging = true;
            paint();
        });
        feature.onElement(bar, 'change', () => {
            dragging = false;
            audio.currentTime = Number(bar.value);
            paint();
        });
        audio.preload = 'metadata';
        box.append(button, bar, time, audio);
        paint();
        return box;
    }

    // A clip that plays like a GIF: looping, no sound, no buttons.
    function makeVideo(address: string): HTMLVideoElement {
        const video = document.createElement('video');
        video.muted = true;
        video.loop = true;
        video.autoplay = true;
        video.playsInline = true;
        video.src = address;
        return video;
    }

    // A clip shown big (owner 2026-11-28: in the card's 320 pixels a 720p clip's text is about 4 pixels tall, so it reads blurry): a
    // click on it shows it in the middle of the screen at up to 1280 pixels wide, over a dark veil, until a click anywhere or Escape.
    // Its clicks and keys stop here, so the game behind (Escape closes its settings) never gets them.
    let zoomed: { readonly veil: HTMLElement; readonly stopKey: () => void; readonly closed: () => void } | null = null;

    function openZoom(shown: HTMLElement, description: string, language: KaspLanguageCode, closed: () => void): void {
        closeZoom();
        const veil = element('div', 'kasp-zoom');
        veil.setAttribute('role', 'dialog');
        veil.setAttribute('aria-label', description);
        veil.append(shown, element('span', 'kasp-zoom-close', TEXT.closeZoom[language]));
        const stop = (event: Event): void => {
            event.stopPropagation();
        };
        for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) feature.onElement(veil, kind, stop);
        feature.onElement(veil, 'click', (event) => {
            event.stopPropagation();
            closeZoom();
        });
        const onKey = (event: KeyboardEvent): void => {
            event.stopImmediatePropagation();
            event.preventDefault();
            if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') closeZoom();
        };
        const stopKey = feature.listen(window, 'keydown', onKey, true);
        zoomed = { veil, stopKey, closed };
        document.body.appendChild(veil);
    }

    function closeZoom(): void {
        if (zoomed === null) return;
        const { veil, stopKey, closed } = zoomed;
        zoomed = null;
        stopKey();
        veil.remove();
        closed();
    }

    // The name of a switch, for the preview's "Needs" tag.
    const switchLabel = (key: string, language: KaspLanguageCode): string | undefined => SWITCHES.find((entry) => entry.key === key)?.label[language];

    // The first switch that is off in the chain a part depends on: the switch itself, then the one it needs, and so on (Drone roasts
    // needs Drone flight, which needs Lobby camera and look). Undefined while the whole chain is on.
    function firstOff(key: string): string | undefined {
        for (let at: string | undefined = key; at !== undefined; at = SWITCHES.find((entry) => entry.key === at)?.needs) {
            if (!isOn(at)) return at;
        }
        return undefined;
    }

    // The preview of the panel on the page now, or null.
    let previewNode: HTMLElement | null = null;
    // How far down our panel was scrolled when last seen (owner 2026-12-16): our tab opens there again until the page reloads. Only
    // in this page's memory, so a reload or a new game starts at the top.
    let panelScroll = 0;
    // The headings of that panel, shown under our tab in the glass look (the "Lobby buttons" switch, whose mark lobby_ui.ts writes).
    let panelHeadings: readonly KaspHeading[] = [];
    const headings = makeHeadings(feature, onPress);
    const inGlass = (): boolean => document.documentElement.hasAttribute('data-kasp-lobby-ui');

    // Our panel, in the classes the game's own panels use inside the box: the legend, one section per group, the game's line between
    // two sections and none above the first, then the notice and RESET ALL. It is made each time our tab opens, so it always shows
    // what is saved. Its preview (previewNode) is made with it.
    function makePanel(): HTMLElement {
        const language = kaspLanguage.get();
        const panel = element('div', `${PANEL_MARK} ${GAME_CLASS.settingsScrollMenu} ${GAME_CLASS.settingsOptions}`);
        const rows: Array<[SwitchEntry, HTMLElement]> = [];
        const choices: Array<[ChoiceEntry, Choice]> = [];
        const palettes: Array<[PaletteEntry, Choice]> = [];
        let tabColours: Choice | null = null;
        const loadings: Array<[KaspLoadingScreenKey, Choice]> = [];
        let randomPictures: Choice | null = null;
        const sliders: Array<[string, Choice]> = [];
        const names: KaspHeading[] = [];

        const legend = element('p', 'kasp-legend');
        legend.append(makeMark(), ` ${TEXT.afterReload[language]}. ${TEXT.reloadsOnClose[language]}.`);
        panel.appendChild(legend);
        // the panel is the game's scrolling box (its settingsScrollMenu class); its own scroll only, not a dropdown list's inside it
        feature.onElement(panel, 'scroll', () => (panelScroll = panel.scrollTop), { passive: true });

        // Shown while closing settings will reload; it keeps its place when hidden, so nothing moves.
        const notice = element('span', 'kasp-notice');
        notice.setAttribute('role', 'status');
        notice.append(makeMark(), ` ${TEXT.notice[language]}`);
        const refreshNotice = (): void => {
            notice.classList.toggle(NOTICE_SHOWN, reloadWaiting());
        };
        refreshNotice();

        // The preview goes on the page, not in the game's box (owner 2026-11-28: in the free space right of the box, as in the mockup):
        // sync puts it there with the panel and takes it out with it.
        const preview = makePreview(language);
        previewNode = preview.node;
        // The parts that work only with a switch on (a switch's `needs`, a dropdown under its switch, the battle tab's colours) and that
        // switch: greyed and locked while it, or one it needs, is off. Their saved values stay as they are.
        const dependents: Array<[HTMLElement, string]> = [];
        // The other way round: the parts greyed and locked while a switch is on (a loading picture row and the random pictures).
        const excluded: Array<[HTMLElement, string]> = [];
        const greyOut = (): void => {
            const parts: Array<[HTMLElement, boolean]> = [
                ...dependents.map(([node, key]): [HTMLElement, boolean] => [node, firstOff(key) !== undefined]),
                ...excluded.map(([node, key]): [HTMLElement, boolean] => [node, isOn(key)]),
            ];
            for (const [node, blocked] of parts) {
                node.classList.toggle(BLOCKED, blocked);
                node.setAttribute('aria-disabled', String(blocked));
                for (const input of node.getElementsByTagName('input')) input.disabled = blocked;
            }
        };
        const turnOn = (key: string): string | undefined => {
            const off = firstOff(key);
            return off === undefined ? undefined : switchLabel(off, language);
        };
        // a flip changes the notice, the greyed parts and the preview's On or Off
        const switched = (): void => {
            refreshNotice();
            greyOut();
            preview.refresh();
            // a loading screen row takes videos only while its screen can play one (the start screen not skipped)
            for (const [, row] of loadings) row.refresh();
        };
        preview.watch(panel);

        GROUPS.forEach((group, index) => {
            if (index > 0) {
                const divider = element('div', DIVIDER_BLOCK_CLASS);
                divider.appendChild(element('div', DIVIDER_CLASS));
                panel.appendChild(divider);
            }
            const groupName = group.heading[language];
            const section = document.createElement('div');
            const heading = element('p', HEADING_CLASS, group.heading[language]);
            // The game colour and the loading pictures apply after a restart, like the switches with the same mark.
            if (group.id === 'colour' || group.id === 'loading') heading.append(' ', makeMark());
            section.appendChild(heading);
            names.push({ name: groupName, node: heading });
            // The switches sit in the game's form box; a switch's dropdowns go right under it, outside that box, and the next
            // switches start a new one.
            let form: HTMLElement | null = null;
            for (const entry of SWITCHES) {
                if (entry.group !== group.id) continue;
                const row = makeSwitch(entry, language, switched);
                rows.push([entry, row]);
                const needs = entry.needs;
                if (needs !== undefined) dependents.push([row, needs]);
                preview.add(row, () => ({
                    group: groupName,
                    title: entry.label[language],
                    text: entry.hint[language],
                    on: isOn(entry.key),
                    reload: !entry.live,
                    needs: needs === undefined ? undefined : switchLabel(needs, language),
                    turnOn: needs === undefined ? undefined : turnOn(needs),
                    clip: entry.clip?.[language],
                    media: entry.media,
                    track: entry.track,
                }));
                if (form === null) {
                    form = element('div', FORM_CLASS);
                    section.appendChild(form);
                }
                form.appendChild(row);
                for (const choiceEntry of CHOICES) {
                    if (choiceEntry.after !== entry.key || choiceEntry.options.length === 0) continue;
                    const choice = makeChoice(choiceEntry, language, refreshNotice);
                    choices.push([choiceEntry, choice]);
                    dependents.push([choice.node, choiceEntry.after]);
                    preview.add(choice.node, () => ({
                        group: groupName,
                        title: choiceEntry.title[language],
                        text: choiceEntry.hint[language],
                        reload: choiceEntry.atStart === true,
                        turnOn: turnOn(choiceEntry.after),
                    }));
                    section.appendChild(choice.node);
                    form = null;
                }
                if (entry.key === AIM_COLOUR_SWITCH) {
                    const aim = makePalette(AIM_PALETTE, TEXT.aimColour[language], language, refreshNotice);
                    palettes.push([AIM_PALETTE, aim]);
                    dependents.push([aim.node, AIM_COLOUR_SWITCH]);
                    preview.add(aim.node, () => ({
                        group: groupName,
                        title: TEXT.aimColour[language],
                        text: TEXT.aimColourHint[language],
                        reload: true,
                        turnOn: turnOn(AIM_COLOUR_SWITCH),
                    }));
                    section.appendChild(aim.node);
                    form = null;
                }
            }
            if (group.id === 'tabColours') {
                const editor = makeTabColours(language);
                tabColours = editor;
                dependents.push([editor.node, TAB_COLOURS_SWITCH]);
                preview.add(editor.node, () => ({
                    group: groupName,
                    title: TEXT.editColours[language],
                    text: TEXT.editHint[language],
                    needs: switchLabel(TAB_COLOURS_SWITCH, language),
                    turnOn: turnOn(TAB_COLOURS_SWITCH),
                }));
                section.appendChild(editor.node);
            }
            for (const entry of SLIDERS) {
                if (entry.group !== group.id) continue;
                const slider = makeSlider(entry, language);
                sliders.push([entry.key, slider]);
                dependents.push([slider.node, entry.needs]);
                preview.add(slider.node, () => ({
                    group: groupName,
                    title: entry.label[language],
                    text: entry.hint[language],
                    needs: switchLabel(entry.needs, language),
                    turnOn: turnOn(entry.needs),
                }));
                section.appendChild(slider.node);
            }
            if (group.id === 'loading') {
                const list = makeRandomPictures(language);
                randomPictures = list;
                dependents.push([list.node, RANDOM_PICTURES_SWITCH]);
                preview.add(list.node, () => ({
                    group: groupName,
                    title: TEXT.yourPictures[language],
                    text: `${TEXT.yourPicturesHint[language]}.`,
                    needs: switchLabel(RANDOM_PICTURES_SWITCH, language),
                    turnOn: turnOn(RANDOM_PICTURES_SWITCH),
                }));
                section.appendChild(list.node);
                for (const entry of LOADING_PICTURES) {
                    const row = makeLoadingScreen(entry, language, refreshNotice);
                    loadings.push([entry.screen, row]);
                    const excludedBy = entry.excludedBy;
                    if (excludedBy !== undefined) excluded.push([row.node, excludedBy]);
                    preview.add(row.node, () => ({
                        group: groupName,
                        title: entry.label[language],
                        text: `${entry.hint[language]}. ${TEXT.mediaHint[language]}.`,
                        reload: true,
                        turnOff: excludedBy !== undefined && isOn(excludedBy) ? switchLabel(excludedBy, language) : undefined,
                    }));
                    section.appendChild(row.node);
                }
            }
            if (group.id === 'colour') {
                const palette = makePalette(THEME_PALETTE, groupName, language, refreshNotice);
                palettes.push([THEME_PALETTE, palette]);
                preview.add(palette.node, () => ({ group: groupName, title: groupName, text: TEXT.colourHint[language], reload: true }));
                section.appendChild(palette.node);
            }
            panel.appendChild(section);
        });

        // RESET ALL removes every key, so every switch is back to its default (on, but off for the few off by default) and every
        // dropdown shows its default; a key the browser refused to
        // remove keeps what it had.
        const resetBox = element('div', GAME_CLASS.settingsButtons);
        const reset = element('div', 'kasp-reset');
        reset.setAttribute('role', 'button');
        reset.appendChild(element('span', '', TEXT.reset[language]));
        onPress(reset, () => {
            for (const [entry, row] of rows) {
                save(entry.key, kaspSwitches.onByDefault(entry.key));
                setSwitch(row, isOn(entry.key));
            }
            for (const [entry, choice] of choices) {
                kaspSwitches.setChoice(entry.key, null);
                choice.refresh();
            }
            for (const [entry, palette] of palettes) {
                kaspSwitches.setChoice(entry.key, null);
                palette.refresh();
            }
            for (const key of Object.values(TAB_KEYS)) kaspSwitches.setChoice(key, null);
            tabColours?.refresh();
            if (randomPictures !== null) {
                const list = randomPictures;
                clearLoadingPictures().finally(() => kaspLoadingScreens.picturesChanged()).then(list.refresh, list.refresh);
            }
            for (const [screen, row] of loadings) {
                kaspSwitches.setChoice(kaspLoadingScreens.pictureKey(screen), null);
                kaspLoadingScreens.putVideoFirst(screen, false);
                const done = (): void => {
                    kaspLoadingVideos.changed(screen);
                    row.refresh();
                };
                removeLoadingVideo(screen).then(done, done);
            }
            for (const [key, slider] of sliders) {
                kaspSwitches.setChoice(key, null);
                slider.refresh();
            }
            switched();
        });
        resetBox.append(notice, reset);

        panel.appendChild(resetBox);
        greyOut();
        panelHeadings = names;
        return panel;
    }

    // A live list, so a check reads the page again only after it changed.
    const roots = document.getElementsByClassName(ROOT_CLASS);
    let settingsOpen = false;

    function setOpen(open: boolean): void {
        if (open === settingsOpen) return;
        settingsOpen = open;
        watch();
    }

    function sync(): void {
        const root = roots[0];
        if (root === undefined) {
            // Settings just closed, in the garage or in a battle (a reload puts the player back in the same battle): every
            // change saved since the page started applies together, in one reload.
            if (settingsOpen && reloadWaiting()) window.location.reload();
            dropPreview();
            headings.drop();
            setOpen(false);
            return;
        }
        setOpen(true);
        const box = Array.from(root.children).find((child) => child.classList.contains(BOX_CLASS));
        if (box === undefined) {
            dropPreview();
            headings.drop();
            return;
        }
        const active = root.querySelector(ACTIVE_TAB_SELECTOR);
        const isOurs = (tab: Element | null): boolean => (tab?.textContent ?? '').trim().toLowerCase() === TAB_LABEL;
        const oursOpen = isOurs(active);
        if (inGlass()) {
            const ours = Array.from(active?.parentElement?.children ?? []).find(isOurs);
            if (ours !== undefined) headings.mark(ours);
        }
        const panel = Array.from(box.children).find((child) => child.classList.contains(PANEL_MARK));
        if (oursOpen) {
            // The game's box is empty for our tab; anything of the game's in it means it has not finished switching yet. With no
            // panel of ours in the box, no preview stays beside it.
            if (panel === undefined) {
                dropPreview();
                if (box.children.length === 0) {
                    const made = makePanel();
                    box.appendChild(made);
                    made.scrollTop = panelScroll;
                    showPreview(made);
                    if (active !== null && inGlass()) headings.put(active, made, panelHeadings);
                }
            }
        } else {
            panel?.remove();
            dropPreview();
            headings.drop();
        }
    }

    // The preview goes in the page's body, out of every box of the game's (their edges cut off what goes past them), and the
    // stylesheet pins it beside our panel (anchor positioning): its top at the panel's top, its left just after the panel's right
    // edge, so it follows the game's box at any window size. It takes the panel's text size, which the game's screen sets.
    function showPreview(panel: HTMLElement): void {
        const node = previewNode;
        if (node === null) return;
        node.style.fontSize = getComputedStyle(panel).fontSize;
        document.body.appendChild(node);
    }

    // The colours editor's window goes with the panel too (build-plan 32b), dropping what it has not saved.
    function dropPreview(): void {
        closeZoom();
        kaspTabEditor.close();
        previewNode?.remove();
        previewNode = null;
    }

    function adds(record: MutationRecord, className: string): boolean {
        for (const node of record.addedNodes) {
            if (node instanceof Element && (node.classList.contains(className) || node.getElementsByClassName(className)[0] !== undefined)) return true;
        }
        return false;
    }

    // While settings are closed, only the two places the settings screen is added to are watched, and only their own children, so
    // a battle's many changes deeper in the page wake nothing. While settings are open, or before the app's root exists, or if a
    // game update renames it, the whole page is watched, so tab switches inside the screen are seen and nothing is missed.
    let watchingPlaces = false;

    function watch(): void {
        observer.disconnect();
        const appRoot = document.getElementById(APP_ROOT_ID);
        watchingPlaces = !settingsOpen && appRoot !== null;
        if (appRoot === null || !watchingPlaces) {
            observer.observe(document.documentElement, { childList: true, subtree: true });
            return;
        }
        observer.observe(appRoot, { childList: true });
        const battle = appRoot.getElementsByClassName(BATTLE_CANVAS_CLASS)[0];
        if (battle !== undefined) observer.observe(battle, { childList: true });
    }

    // The callback runs right after the game changes the page and before the screen is drawn, so our panel goes in, and comes
    // out, in the same frame as the game's change: nothing flashes. While settings are closed only what was added is looked at
    // (the settings screen opens by being added to the page).
    const observer = feature.observer((records) => {
        // The preview's, the big clip's and the colours editor's own changes (a new hint, a playing sound's time) are not the game's:
        // nothing to do.
        const ours = (record: MutationRecord): boolean => previewNode?.contains(record.target) === true || zoomed?.veil.contains(record.target) === true ||
            (record.target instanceof Element && record.target.closest(TAB_EDITOR_SELECTOR) !== null);
        if (records.every(ours)) return;
        if (watchingPlaces) {
            // A battle started: its canvas's box is the second place.
            if (records.some((record) => adds(record, BATTLE_CANVAS_CLASS))) watch();
        } else if (!settingsOpen && document.getElementById(APP_ROOT_ID) !== null) {
            watch();
        }
        if (settingsOpen || records.some((record) => adds(record, ROOT_CLASS))) sync();
    });

    function start(): void {
        watch();
        // A safety net for a battle canvas added deeper than the app's root's own children.
        kaspBattle.onChange(feature.guard(() => {
            if (!settingsOpen) watch();
        }));
        sync();
        console.log(`${LOG} ready`);
    }

    // Switched off by its box: our panel, the preview, the big clip and the editor go, so nothing of ours stays over the game's settings.
    feature.onOff(() => {
        dropPreview();
        headings.clear();
        document.querySelectorAll(`.${PANEL_MARK}`).forEach((panel) => panel.remove());
    });
    if (document.readyState === 'complete') start();
    else feature.listen(window, 'load', start, { once: true });
});
