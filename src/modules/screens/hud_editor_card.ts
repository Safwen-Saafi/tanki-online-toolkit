// The card beside the picked part on the battle screen editor's page (build-plan 52b, hud_editor.ts): on or off, size, how solid, nine
// spots of the screen, X and Y, the part's design (hud_editor_designs.ts), its colours, a button's key sign and number (52c), and back to what the game has. It only shows a
// part and says what the player asks for: `change` gives the page the next draft, with the slider, the colour box or the samples it came
// from, so one pull of a slider is one Undo step; `released` says the pull is over. Where the card stands is the page's (hud_editor_sums.ts, cardSpot).
// For a whole row it shows what its first button has, and what it changes goes on every button that has it: a colour, a sign. The row's
// place and size are those of all its buttons together. What only one button has (the nuclear charge's ring) stays on that one's card.
import { element } from '../../dom';
import { HUD_PARTS, HUD_POINTS, colourThemeOf, isPlaced, staysOn, themeOf } from '../../hud_choices';
import type { HudChoice, HudPartName, HudPoint, HudSignName } from '../../hud_choices';
import { colouredChoices } from '../../hud_theme_choices';
import type { KaspBox } from '../core/box';
import { hudDesigns } from './hud_editor_designs';
import { GAME_COLOURS } from './hud_editor_drawings';
import { LEAST_SIZE, MOST_SIZE, membersOf, namesOf, nudgedPlaces, rowOf, seenOf, sizeOf, sizedPlaces, solidColour, solidOf, spotPlaces, withColour, withDesign, withPart, withPlaces, withSign } from './hud_editor_sums';
import type { HudDraft, HudMember, HudPick, HudStage } from './hud_editor_sums';
import { texts } from './hud_editor_texts';

export interface HudCard {
    readonly box: HTMLElement;
    // `turret`: the one whose lock mark shows
    readonly show: (pick: HudPick, draft: HudDraft, stage: HudStage, turret: string) => void;
}

interface Shown {
    // the part, or all of its row
    readonly names: readonly HudPartName[];
    readonly parts: readonly HudMember[];
    readonly draft: HudDraft;
    readonly stage: HudStage;
}
type Change = { readonly [F in keyof HudChoice]?: HudChoice[F] | undefined };

const isOn = (draft: HudDraft, name: HudPartName): boolean => draft.choices.get(name)?.off !== true;
// the one whose looks the card shows: the first that is on
const firstOf = (draft: HudDraft, names: readonly HudPartName[]): HudPartName | undefined => names.find((name) => isOn(draft, name)) ?? names[0];
const withEach = (draft: HudDraft, names: readonly HudPartName[], change: Change): HudDraft => names.reduce((next, name) => withPart(next, name, change), draft);
const signsOf = (name: HudPartName): readonly HudSignName[] => HUD_PARTS[name].signs;
const coloursOf = (name: HudPartName): readonly string[] => HUD_PARTS[name].colours;
// the colours or the signs a card has: all of a part's own; of a row's, those of more than one button
function shared<T>(lists: readonly (readonly T[])[]): readonly T[] {
    return [...new Set(lists.flat())].filter((one) => lists.length === 1 || lists.filter((list) => list.includes(one)).length > 1);
}

const LEAST_SOLID = 10;
// the colours of a button's sign and of its number stand in their own blocks
const SIGN_COLOURS: Readonly<Record<HudSignName, readonly string[]>> = { key: ['key', 'letter'], count: ['count'] };
const ON_SIGNS = Object.values(SIGN_COLOURS).flat();
// the parts that show a side in its colour
export const SHOWS_SIDES: ReadonlySet<HudPartName> = new Set(['radar', 'scoreBlue', 'barBlue', 'barRed', 'scoreRed', 'log', 'chatBox', 'news', 'chat']);
// a slider the mouse took: the arrow keys go on moving the part. One reached with the Tab key keeps them.
export const HELD = 'kasp-hud-held';

// the name of what is picked
export function pickedWords({ name, whole }: HudPick): string {
    const row = whole ? rowOf(name) : null;
    return row === null ? texts().parts[name] : texts().groups[row];
}

export function hudButton(feature: KaspBox, className: string, words: string, press: () => void): HTMLButtonElement {
    const made = document.createElement('button');
    made.type = 'button';
    made.className = className;
    made.textContent = words;
    feature.onElement(made, 'click', press);
    return made;
}

export function hudCard(feature: KaspBox, change: (next: HudDraft, from?: HTMLElement) => void, released: () => void, setWhole: (whole: boolean) => void, openTeams: () => void, turn: (turret: string) => void): HudCard {
    let now: Shown | null = null;
    const ask = (next: (shown: Shown) => HudDraft, from?: HTMLElement): void => {
        if (now !== null) change(next(now), from);
    };

    function input(type: string): HTMLInputElement {
        const made = document.createElement('input');
        made.type = type;
        return made;
    }

    // a slider and its percent
    function percent(least: number, most: number, next: (value: number, shown: Shown) => HudDraft): { readonly pulled: HTMLInputElement; readonly says: HTMLElement; readonly set: (value: number) => void } {
        const pulled = input('range');
        pulled.min = String(least);
        pulled.max = String(most);
        const says = element('output', '');
        // each step of a pull starts from what was there before it: a size that pushed the part off an edge on its way lets it come back
        let before: Shown | null = null;
        feature.onElement(pulled, 'input', () => ask((shown) => next(pulled.valueAsNumber, (before ??= shown)), pulled));
        feature.onElement(pulled, 'change', () => {
            before = null;
            released();
        });
        // (a slider put back where it was says no 'change')
        feature.onElement(pulled, 'pointerdown', () => {
            before = null;
            pulled.classList.add(HELD);
        });
        feature.onElement(pulled, 'blur', () => pulled.classList.remove(HELD));
        return {
            pulled,
            says,
            set: (value) => {
                pulled.value = String(value);
                says.textContent = `${value}%`;
            },
        };
    }

    function slider(words: string, least: number, most: number, next: (value: number, shown: Shown) => HudDraft): { readonly row: HTMLElement; readonly set: (value: number) => void } {
        const row = element('label', 'kasp-hud-slide');
        const { pulled, says, set } = percent(least, most, next);
        row.append(element('span', '', words), pulled, says);
        return { row, set };
    }

    // From the window's left or top edge to what the player sees of the part, in the game's interface pixels, as the arrow keys move it.
    function side(words: string, which: 'x' | 'y'): { readonly row: HTMLElement; readonly set: (shown: Shown) => void } {
        const at = ({ parts, stage }: Shown): number => Math.round(seenOf(parts, stage)[which] / stage.unit);
        const row = element('label', 'kasp-hud-number');
        const typed = input('number');
        row.append(element('span', '', words), typed);
        const set = (shown: Shown): void => {
            typed.value = String(at(shown));
        };
        feature.onElement(typed, 'change', () => {
            if (now === null) return;
            const by = typed.valueAsNumber - at(now);
            // an empty box, or no number: what was there comes back
            if (!Number.isFinite(by)) return set(now);
            ask(({ names, parts, draft, stage }) => withPlaces(draft, names, nudgedPlaces(parts, which === 'x' ? by : 0, which === 'y' ? by : 0, stage), stage));
        });
        return { row, set };
    }

    // a name with its switch beside it
    function headOf(words: string, next: (shown: Shown) => HudDraft): { readonly row: HTMLElement; readonly title: HTMLElement; readonly onOff: HTMLElement; readonly set: (on: boolean) => void } {
        const row = element('div', 'kasp-hud-head');
        const title = element('b', '', words);
        const onOff = hudButton(feature, 'kasp-hud-switch', '', () => ask(next));
        onOff.title = texts().onOff;
        onOff.setAttribute('role', 'switch');
        row.append(title, onOff);
        return { row, title, onOff, set: (on) => onOff.setAttribute('aria-checked', String(on)) };
    }

    // The sign over a button or the number under it: on or off, its size, its colours; the last two rest while it is off.
    function signBlock(sign: HudSignName): { readonly sign: HudSignName; readonly box: HTMLElement; readonly colours: HTMLElement; readonly set: (shown: Shown) => void } {
        const having = ({ names }: Shown): readonly HudPartName[] => names.filter((name) => signsOf(name).includes(sign));
        const shows = (shown: Shown): boolean => having(shown).some((name) => shown.draft.choices.get(name)?.signs?.[sign]?.off !== true);
        const block = element('div', 'kasp-hud-block');
        const top = headOf(texts().signs[sign], (shown) => withSign(shown.draft, shown.names, sign, { off: shows(shown) ? true : undefined }, shown.stage));
        const pull = slider(texts().size, LEAST_SIZE, MOST_SIZE, (value, { names, draft, stage }) => withSign(draft, names, sign, { size: value === 100 ? undefined : value }, stage));
        const own = element('div', 'kasp-hud-colours');
        const rest = element('div', 'kasp-hud-rest');
        rest.append(pull.row, own);
        block.append(top.row, rest);
        return {
            sign,
            box: block,
            colours: own,
            set: (shown) => {
                const first = firstOf(shown.draft, having(shown));
                const on = shows(shown);
                top.set(on);
                rest.inert = !on;
                pull.set((first === undefined ? undefined : shown.draft.choices.get(first)?.signs?.[sign]?.size) ?? 100);
            },
        };
    }

    const box = element('div', 'kasp-hud-card kasp-hud-scroll');
    const head = headOf('', ({ names, draft }) => withEach(draft, names, { off: names.some((name) => isOn(draft, name)) ? true : undefined }));
    const two = element('div', 'kasp-hud-two');
    two.setAttribute('role', 'radiogroup');
    const choose = [false, true].map((whole) => {
        const made = hudButton(feature, '', whole ? texts().whole : texts().one, () => setWhole(whole));
        made.setAttribute('role', 'radio');
        two.append(made);
        return { whole, made };
    });

    const size = slider(texts().size, LEAST_SIZE, MOST_SIZE, (value, { names, parts, draft, stage }) => withPlaces(draft, names, sizedPlaces(parts, value, stage), stage));
    const solid = slider(texts().solid, LEAST_SOLID, 100, (value, { names, draft }) => withEach(draft, names, { solid: value === 100 ? undefined : value }));

    const spots = element('div', 'kasp-hud-spots');
    spots.title = texts().spots;
    for (const point of Object.keys(HUD_POINTS) as HudPoint[]) {
        const spot = hudButton(feature, '', '', () => ask(({ names, parts, draft, stage }) => withPlaces(draft, names, spotPlaces(parts, point, stage), stage)));
        spot.title = texts().points[point];
        spot.setAttribute('aria-label', texts().points[point]);
        spots.append(spot);
    }
    const sides = [side('X', 'x'), side('Y', 'y')];
    const numbers = element('div', 'kasp-hud-numbers');
    numbers.append(...sides.map(({ row }) => row));
    const place = element('div', 'kasp-hud-place');
    place.append(spots, numbers);

    // (the card stays under the mouse, for the next one he tries)
    const pickDesign = (slots: readonly string[], design: string | undefined): void => {
        ask(({ names, draft, stage }) => names.reduce((next, name) => withDesign(next, name, slots, design, stage), draft), designs.box);
        released();
    };
    const designs = hudDesigns(feature, pickDesign, turn);
    const colours = element('div', 'kasp-hud-colours');
    const blocks = [signBlock('key'), signBlock('count')];
    const signs = element('div', 'kasp-hud-signs');
    // the way to the two colours that are on more than this part
    const teams = hudButton(feature, 'kasp-hud-small', texts().tabs.teams, openTeams);
    const note = element('p', '');
    const themed = element('p', '');
    const back = hudButton(feature, 'kasp-hud-small', texts().back, () => ask(({ names, draft }) => withEach(draft, names, { place: undefined, solid: undefined, off: undefined, signs: undefined, colours: undefined, designs: undefined })));
    box.append(head.row, two, designs.box, size.row, solid.row, place, note, colours, themed, teams, signs, back);

    // the colour boxes and the blocks of the signs, made when something else is picked
    let ofNames = '';
    let boxes: readonly { readonly set: (draft: HudDraft) => void }[] = [];
    function makeFor(names: readonly HudPartName[], words: string | undefined): void {
        ofNames = names.join();
        // a colour's box, then how solid it is
        const rows = shared(names.map(coloursOf)).map((colour) => {
            const having = names.filter((name) => coloursOf(name).includes(colour));
            const games = (name: HudPartName): string => (GAME_COLOURS[name] as Readonly<Record<string, string>>)[colour] ?? '';
            const current = (draft: HudDraft, name: HudPartName): string => draft.choices.get(name)?.colours?.[colour] ?? games(name);
            // on each button, from the colour it has now; the game's own is no change
            const next = (draft: HudDraft, make: (now: string) => string): HudDraft =>
                having.reduce((made, name) => {
                    const value = make(current(draft, name));
                    return withColour(made, name, colour, value === games(name) ? undefined : value);
                }, draft);
            const made = input('color');
            feature.onElement(made, 'input', () => ask(({ draft }) => next(draft, (had) => solidColour(made.value, solidOf(had))), made));
            feature.onElement(made, 'change', released);
            const { pulled, says, set } = percent(0, 100, (value, { draft }) => next(draft, (had) => solidColour(had, value)));
            pulled.title = texts().seeThrough;
            pulled.setAttribute('aria-label', `${texts().colours[colour]}: ${texts().seeThrough}`);
            const label = element('label', '');
            label.append(made, element('span', '', texts().colours[colour]));
            const row = element('div', 'kasp-hud-colour');
            row.dataset['colour'] = colour;
            row.append(label, pulled, says);
            return {
                row,
                colour,
                set: (draft: HudDraft) => {
                    const first = firstOf(draft, having);
                    const now = first === undefined ? '' : current(draft, first);
                    made.value = now.slice(0, 7);
                    set(solidOf(now));
                },
            };
        });
        boxes = rows;
        const fill = (into: HTMLElement, own: (colour: string) => boolean): void => {
            const mine = rows.filter(({ colour }) => own(colour)).map(({ row }) => row);
            into.replaceChildren(...mine);
        };
        fill(colours, (colour) => !ON_SIGNS.includes(colour));
        for (const block of blocks) fill(block.colours, (colour) => SIGN_COLOURS[block.sign].includes(colour));
        const has = shared(names.map(signsOf));
        const shown = blocks.filter(({ sign }) => has.includes(sign));
        signs.replaceChildren(...shown.map((block) => block.box));
        signs.hidden = shown.length === 0;
        note.textContent = words ?? '';
        note.hidden = note.textContent === '';
    }

    function show(pick: HudPick, draft: HudDraft, stage: HudStage, turret: string): void {
        const names = namesOf(pick);
        const parts = membersOf(draft.choices, names, stage);
        now = { names, parts, draft, stage };
        const row = rowOf(pick.name);
        const ofRow = pick.whole ? row : null;
        if (names.join() !== ofNames) makeFor(names, ofRow === null ? texts().notes[pick.name] : texts().rowNotes[ofRow]);
        two.hidden = row === null;
        designs.show(pick.name, colouredChoices(draft.choices), turret);
        // (a theme has its own colours and designs, one of colours only those: the player's are kept, but not seen)
        const isThemed = themeOf(draft.choices) !== null;
        const isTinted = isThemed || colourThemeOf(draft.choices) !== null;
        themed.textContent = isThemed ? texts().themes.card : texts().themes.colours.card;
        themed.hidden = !isTinted || (boxes.length === 0 && (!isThemed || designs.box.hidden));
        if (isThemed) designs.box.hidden = true;
        for (const own of [colours, ...blocks.map((block) => block.colours)]) own.hidden = isTinted || own.children.length === 0;
        teams.hidden = !names.some((name) => SHOWS_SIDES.has(name));
        for (const { whole, made } of choose) made.setAttribute('aria-checked', String(whole === pick.whole));
        head.title.textContent = pickedWords(pick);
        head.onOff.hidden = names.every(staysOn);
        place.hidden = !names.some(isPlaced);
        head.set(names.some((name) => isOn(draft, name)));
        size.set(sizeOf(parts));
        solid.set(draft.choices.get(firstOf(draft, names) ?? pick.name)?.solid ?? 100);
        for (const { set } of [...sides, ...blocks]) set(now);
        for (const one of boxes) one.set(draft);
        back.disabled = !names.some((name) => draft.choices.has(name));
    }
    return { box, show };
}
