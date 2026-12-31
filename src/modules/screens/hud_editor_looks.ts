// The box under the bar of the editor's page (hud_editor.ts): the themes, another drawing of the whole battle screen (build-plan 52h), the
// ready-made looks and the player's own three (52g). A look is only what it does to the parts, in the saved shape (src/hud_choices.ts): it
// is not saved by its name. Its places hang on the points of the screen, so it fits every window. A click puts one on the photo; the battle
// has it after Save.
// - A ready-made one first puts every part back to the game's, so it always gives the same screen, and leaves the team colours as they are.
// - One of the player's own is the whole screen as it was when he kept it, his team colours too. It is kept at once under a key of its own;
//   Reset all never touches it. Overwrite and Remove ask once, in the place itself, as the battle tab editor's own presets do.
// - A theme is the drawings, a look the places, sizes and colours: any look goes with any theme, and no look changes the theme.
import { element } from '../../dom';
import { THEME_EFFECT } from '../../hud_designs';
import { HUD_SIDES, HUD_THEME_NAMES, isOnPage, readHudChoices, sideColour, themeOf, writeHudChoices } from '../../hud_choices';
import type { HudChoice, HudChoices, HudPartName, HudPoint, HudSavedName, HudSide, HudThemeName } from '../../hud_choices';
import type { KaspBox } from '../core/box';
import { hudButton } from './hud_editor_card';
import { themeSample } from './hud_editor_drawings';
import { HUD_GROUPS, HUD_ROWS, boxOf, placeOf, sameDraft, shapeOf, withTheme } from './hud_editor_sums';
import type { HudDraft, HudGroupName } from './hud_editor_sums';
import { texts } from './hud_editor_texts';

type Part = readonly [name: HudPartName, choice: HudChoice];

// what is said of a part more than once goes together
function look(...parts: readonly Part[]): HudChoices {
    const choices = new Map<HudSavedName, HudChoice>();
    for (const [name, choice] of parts) choices.set(name, { ...choices.get(name), ...choice });
    return choices;
}
const each = (names: readonly HudPartName[], choice: HudChoice): readonly Part[] => names.map((name) => [name, choice]);
const put = (name: HudPartName, at: HudPoint, x: number, y: number, size = 100): Part => [name, { place: { at, x, y, size } }];
// buttons beside one another: the first one's x, and how far it is from one to the next
const row = (names: readonly HudPartName[], at: HudPoint, x: number, step: number, size = 100): readonly Part[] =>
    names.map((name, i) => put(name, at, x + i * step, -58, size));

// A row that was moved closes up no more when the player has not all of its buttons, so the two that many lack stand at its outer end.
const FROM_LEFT = ['emoji', 'nuclear', 'grenade', 'turret', 'hull'] as const satisfies readonly HudPartName[];
const FROM_RIGHT = ['grenade', 'turret', 'hull', 'nuclear', 'emoji'] as const satisfies readonly HudPartName[];

// "Close to the tank": the buttons on both sides of the two bars, this much further out. (x is from the window's middle to the part's own: the
// bars reach 151 from it, the frame a theme draws round them 198.)
const beside = (out: number): readonly Part[] => [...row(FROM_LEFT, 'bottom', -492 - out, 50), put('overdrive', 'bottom', -214 - out, -40), ...row(HUD_ROWS.supplies, 'bottom', 192 + out, 50)];
// "Big": the effects over its bigger bars, this much higher.
const overBars = (up: number): Part => put('effects', 'bottom', 0, -87 - up);
// What of the looks stands beside or over the bars, and the same clear of the frame a theme draws round them.
const AT_BARS = look(...beside(0), overBars(0));
const AT_FRAME = look(...beside(38), overBars(THEME_EFFECT.up));

const [PINK, VIOLET, PALE, SOFT, NIGHT] = ['#ff4fd8', '#8a5cff', '#ffb8f1', '#cbb8ff', '#2b1052'];
// (dark enough for the light signs also over snow, and what is still empty of a ring for its pink)
const GLASS = `${NIGHT}b3`;
const REST = `${NIGHT}d9`;
const KEY = { key: PINK, letter: '#1a0b33' };
const SCREEN_BUTTON = { text: PALE, icon: PALE, ground: GLASS };

export const HUD_LOOKS = {
    // every part back to the game's: a theme alone, as it was drawn (Reset all takes the theme and the team colours off too)
    default: look(),
    clean: look(
        ...each([...HUD_ROWS.you, ...HUD_ROWS.screen], { off: true }),
        ...each(['radar', 'log', ...HUD_ROWS.rates], { solid: 75 }),
        ...each([...HUD_ROWS.supplies, 'grenade', 'emoji', 'overdrive'], { signs: { key: { off: true } } }),
        put('radar', 'top-left', 24, 24),
    ),
    close: look(...beside(0)),
    big: look(
        put('overdrive', 'bottom-left', 26, -40, 140),
        ...row(FROM_RIGHT, 'bottom-left', 160, 70, 140),
        ...row(HUD_ROWS.supplies, 'bottom-right', -376, 70, 140),
        // (over the key signs of the supplies)
        put('fund', 'bottom-right', -26, -176),
        put('radar', 'top-left', 24, 100, 140),
        put('reload', 'bottom', 0, -59, 130),
        put('health', 'bottom', 0, -72, 130),
        overBars(0),
    ),
    // The supplies' pictures keep their colours: they tell one from another in a fight. What warns the player does too: a harmful effect, the
    // target warning, the self-destruct.
    neon: look(
        ...each(HUD_ROWS.supplies, { colours: { ...KEY, count: PALE, wait: SOFT, ground: GLASS } }),
        ['grenade', { colours: { ...KEY, count: PALE, wait: SOFT, icon: PALE, ground: GLASS } }],
        ['nuclear', { colours: { count: PALE, wait: SOFT, ring: PINK, icon: PALE, ground: GLASS } }],
        ...each(['turret', 'hull'], { colours: { icon: PALE, ground: GLASS } }),
        ['emoji', { colours: { ...KEY, wait: SOFT, icon: PALE, ground: GLASS } }],
        ['overdrive', { colours: { ...KEY, ring: PINK, rest: REST, percent: PALE, ground: GLASS } }],
        ...each(['scoreBlue', 'barBlue', 'barRed', 'scoreRed', 'chatBox', 'news'], { colours: { ground: GLASS } }),
        ['clock', { colours: { text: PALE } }],
        ['health', { colours: { fill: PINK, rest: NIGHT } }],
        ['reload', { colours: { fill: VIOLET, rest: NIGHT } }],
        ['effects', { colours: { ring: SOFT, ground: NIGHT } }],
        ['log', { colours: { mark: PALE } }],
        ['name', { colours: { text: PALE } }],
        ['xpBar', { colours: { fill: PINK, rest: `${VIOLET}80` } }],
        ['xpText', { colours: { text: PALE, next: SOFT, icon: PALE } }],
        ...each(HUD_ROWS.screen, { colours: SCREEN_BUTTON }),
        ['chat', { colours: { text: '#ffe3fa', system: PINK } }],
        ['fund', { colours: { text: PALE, ground: GLASS } }],
        ['magnum', { colours: { angle: PINK, power: SOFT, rest: REST, text: PALE } }],
        ['lock', { colours: { target: PINK, ring: SOFT, rest: REST } }],
    ),
} as const satisfies Readonly<Record<string, HudChoices>>;
export type HudLookName = keyof typeof HUD_LOOKS;
export const HUD_LOOK_NAMES = Object.keys(HUD_LOOKS) as readonly HudLookName[];

// The parts that stand where a look has them at the bars, beside or over them or clear of a theme's frame round them, as the draft has a theme or
// not: any look goes with any theme, whichever was picked first.
function besideBars(draft: HudDraft): HudDraft {
    const [from, to] = themeOf(draft.choices) === null ? [AT_FRAME, AT_BARS] : [AT_BARS, AT_FRAME];
    const choices = new Map(draft.choices);
    for (const [name, { place: was }] of from) {
        const own = choices.get(name);
        const is = to.get(name)?.place;
        if (own?.place === undefined || is === undefined || own.place.at !== was?.at || own.place.x !== was.x || own.place.y !== was.y) continue;
        choices.set(name, { ...own, place: { ...own.place, x: is.x, y: is.y } });
    }
    return { ...draft, choices };
}

// A look on the draft, which keeps what of its own the look says nothing of.
function wearing(draft: HudDraft, look: HudChoices, kept: readonly HudSavedName[]): HudDraft {
    const choices = new Map<HudSavedName, HudChoice>(look);
    for (const name of kept) {
        const own = draft.choices.get(name);
        if (own === undefined) choices.delete(name);
        else choices.set(name, own);
    }
    return besideBars({ ...draft, choices });
}
export const withLook = (draft: HudDraft, name: HudLookName): HudDraft => wearing(draft, HUD_LOOKS[name], ['teams', 'theme']);
export const wearingTheme = (draft: HudDraft, theme: HudThemeName | null): HudDraft => besideBars(withTheme(draft, theme));

// ---- the box ----

// the player's own, each the text that `kasp_hud` would have for it; no key, or nothing good in it, is an empty place
export const HUD_OWN_LOOKS = ['kasp_hudlook_1', 'kasp_hudlook_2', 'kasp_hudlook_3'] as const;

export interface HudLooks {
    readonly box: HTMLElement;
    // draws all of it anew, for the draft as it is
    readonly fill: () => void;
    // which of them the photo shows now
    readonly show: (draft: HudDraft) => void;
}

// A small picture of a look: a dot for each part where it stands, those that show only now and then left out.
const DRAWN = (['score', 'radar', 'you', 'rates', 'screen', 'tank', 'left', 'overdrive', 'supplies'] as const satisfies readonly HudGroupName[]).flatMap((group): readonly HudPartName[] => HUD_GROUPS[group]);
const ON_SIDE: { readonly [P in HudPartName]?: HudSide } = { scoreBlue: 'allies', barBlue: 'allies', barRed: 'enemies', scoreRed: 'enemies' };
const WINDOW = { w: 1920, h: 1080, unit: 1 } as const;
function drawn(choices: HudChoices): HTMLElement {
    const made = element('span', 'kasp-hud-mini');
    for (const name of DRAWN) {
        const { off, colours } = choices.get(name) ?? {};
        if (off === true) continue;
        const stage = isOnPage(name) ? { ...WINDOW, edge: true as const } : WINDOW;
        const { x, y, w, h } = boxOf(shapeOf(choices, name, stage), placeOf(choices, name, stage), stage);
        const one = element('i', '');
        one.style.left = `${(x / stage.w) * 100}%`;
        one.style.top = `${(y / stage.h) * 100}%`;
        one.style.width = `${(w / stage.w) * 100}%`;
        one.style.height = `${(h / stage.h) * 100}%`;
        const side = ON_SIDE[name];
        const colour = side === undefined ? (colours?.['fill'] ?? colours?.['key'] ?? colours?.['icon'] ?? colours?.['text']) : (sideColour(choices, side) ?? HUD_SIDES[side]);
        if (colour !== undefined) one.style.background = colour;
        made.append(one);
    }
    return made;
}

// `now`: the draft as it is; `wear` puts another one on the photo; `refused`: the browser did not let us keep one
export function hudLooks(feature: KaspBox, now: () => HudDraft | null, wear: (next: HudDraft) => void, refused: () => void): HudLooks {
    const box = element('div', 'kasp-hud-looks kasp-hud-scroll');
    box.hidden = true;
    const ready = element('div', 'kasp-hud-shelf');
    const own = element('div', 'kasp-hud-shelf');
    const themes = element('div', 'kasp-hud-shelf');
    box.append(element('h4', '', texts().themes.title), themes, element('h4', '', texts().looks.ready), ready, element('h4', '', texts().looks.own), own, element('p', '', texts().looks.note));

    // By its name or its key: the button that puts a look on, with what the photo would then show, and the one that keeps the photo there.
    const worn = new Map<string, { readonly made: HTMLElement; readonly next: (from: HudDraft) => HudDraft }>();
    const keepers = new Map<string, HTMLButtonElement>();

    function wearButton(id: string, look: string, picture: HTMLElement, words: string, line: string, next: (from: HudDraft) => HudDraft): HTMLButtonElement {
        const made = hudButton(feature, look, '', () => {
            const from = now();
            if (from !== null) wear(next(from));
        });
        made.append(picture, element('b', '', words));
        if (line !== '') made.append(element('span', '', line));
        worn.set(id, { made, next });
        return made;
    }
    const lookButton = (id: string, choices: HudChoices, words: string, line: string, next: (from: HudDraft) => HudDraft): HTMLButtonElement => wearButton(id, 'kasp-hud-look', drawn(choices), words, line, next);
    function themeButton(theme: HudThemeName | null): HTMLButtonElement {
        const name = theme ?? 'game';
        return wearButton(`theme ${name}`, 'kasp-hud-theme', themeSample(theme), texts().themes.names[name], texts().themes.lines[name], (from) => wearingTheme(from, theme));
    }

    function ownPlace(key: string, words: string): HTMLElement {
        const made = element('div', 'kasp-hud-own');
        const small = (label: string, press: () => void): HTMLButtonElement => {
            const button = hudButton(feature, 'kasp-hud-small', label, press);
            button.setAttribute('aria-label', `${label}: ${words}`);
            return button;
        };
        const keep = (text: string | null): void => {
            try {
                if (text === null) localStorage.removeItem(key);
                else localStorage.setItem(key, text);
            } catch {
                refused();
            }
            render(null, true);
        };
        const save = (): void => {
            const from = now();
            if (from !== null) keep(writeHudChoices(null, wearingTheme(from, null).choices));
        };
        // `asking`: the question in the place of the buttons; `back`: after one the keyboard is where it was
        const render = (asking: 'overwrite' | 'remove' | null, back = false): void => {
            const choices = readHudChoices(window.__kaspPage?.choice(key) ?? null);
            const empty = choices.size === 0;
            const wearIt = lookButton(key, choices, empty ? `${words} · ${texts().looks.empty}` : words, '', (from) => wearing(from, choices, ['theme']));
            wearIt.disabled = empty;
            // (the photo with nothing changed is not an empty place)
            if (empty) worn.delete(key);
            const row = element('div', 'kasp-hud-tier');
            made.replaceChildren(wearIt, row);
            if (asking !== null) {
                const yes = small(texts().looks.yes, asking === 'overwrite' ? save : () => keep(null));
                row.append(element('span', '', texts().looks[asking]), yes, small(texts().looks.no, () => render(null, true)));
                keepers.delete(key);
                yes.focus();
            } else {
                const keeper = small(empty ? texts().looks.save : texts().looks.again, empty ? save : () => render('overwrite'));
                keepers.set(key, keeper);
                row.append(keeper);
                if (!empty) row.append(small(texts().looks.away, () => render('remove')));
                if (back) keeper.focus();
            }
            const from = now();
            if (from !== null) show(from);
        };
        render(null);
        return made;
    }

    function fill(): void {
        themes.replaceChildren(...[null, ...HUD_THEME_NAMES].map(themeButton));
        ready.replaceChildren(...HUD_LOOK_NAMES.map((name) => lookButton(name, HUD_LOOKS[name], texts().looks.names[name], texts().looks.lines[name], (from) => withLook(from, name))));
        own.replaceChildren(...HUD_OWN_LOOKS.map((key, i) => ownPlace(key, `${texts().looks.mine} ${i + 1}`)));
    }
    function show(draft: HudDraft): void {
        if (box.hidden) return;
        for (const { made, next } of worn.values()) made.setAttribute('aria-pressed', String(sameDraft(draft, next(draft))));
        // (the game's own screen is no look to keep: Reset all has it)
        for (const keeper of keepers.values()) keeper.disabled = withTheme(draft, null).choices.size === 0;
    }
    return { box, fill, show };
}
