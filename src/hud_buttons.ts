// What hangs on the battle screen's buttons, as the player wants it (build-plan 52c): the sign with its key, the number under it, the
// seconds counted down on it, the rings and the overdrive's percent. All of it is done once, when the game makes a button the player
// changed: a sign that is off is taken off the button by the game's own call, and a colour is another colour object on that one picture
// (the game reads it at each draw; some are shared by the whole game, so the old object's numbers are never changed). The only thing that
// runs in battle for it is the bigger or smaller sign's place, and one call for each coloured sign box of the row.
// Used by src/hud_parts.ts, which also keeps a part at its place; built into js/injector.js.
import { findShape } from './patch_search';
import { HUD_PART_NAMES, rgbaOf, type HudChoice, type HudChoices, type HudPartName } from './hud_choices';
import type { Picture } from './hud_parts';

// The kinds of button the game has, each a class with fields of its own. The overdrive and the nuclear charge's ring are here too.
export type HudKind = 'supply' | 'flag' | 'nuclear' | 'emoji' | 'overdrive' | 'ring';

// The fields of a button that hold what hangs on it. `holder`: the picture its sign's box and letter are on, when not the button itself.
interface OnButton {
    readonly holder?: string;
    readonly box?: string;
    readonly letter?: string;
    readonly count?: string;
    readonly wait?: string;
    readonly percent?: string;
    readonly arc?: string;
}

// Where each kind of picture keeps its colour, and the colour's own numbers, 0 to 1 (`a` is how solid it is). `edge` is the dark line round
// a number, a colour of its own. A picture of the batch has none: the batch's method `quad` is given a new white one at each draw.
interface ColourNames {
    readonly r: string;
    readonly g: string;
    readonly b: string;
    readonly a: string;
    readonly text: string;
    readonly edge: string | null;
    readonly arc: { readonly fill: string; readonly rest: string } | null;
    readonly roundBox: string | null;
    readonly batch: { readonly field: string; readonly quad: string } | null;
}

export interface HudLooks {
    readonly on: ReadonlyMap<HudKind, OnButton>;
    readonly colours: ColourNames | null;
}
export const NO_LOOKS: HudLooks = { on: new Map(), colours: null };

// The colours done here, and those of them that are done elsewhere for some parts. The others are painted into the pictures
// (src/hud_pictures.ts), also the box of the emoji button's sign, which is not in the batch; the two bars', the chat's, the lock mark's and
// Magnum's are plain numbers in the game's code (src/hud_tank.ts, src/hud_moments.ts, src/hud_aim.ts).
const COLOURS: readonly string[] = ['key', 'letter', 'count', 'wait', 'ring', 'rest', 'harm', 'percent', 'text'];
const ELSEWHERE: Readonly<Partial<Record<HudPartName, readonly string[]>>> = {
    emoji: ['key'],
    health: ['rest'],
    reload: ['rest'],
    chat: ['text'],
    lock: ['ring', 'rest'],
    magnum: ['rest'],
};
const isHere = (name: HudPartName, colour: string): boolean => COLOURS.includes(colour) && ELSEWHERE[name]?.includes(colour) !== true;
export const hangsChanged = (name: HudPartName, { signs, colours }: HudChoice): boolean => signs !== undefined || Object.keys(colours ?? {}).some((colour) => isHere(name, colour));

// Each class lays out what is on it in one line, or adds it in one: with the names it calls, that line is only there.
const LAYOUTS: Readonly<Record<Exclude<HudKind, 'overdrive'>, string>> = {
    supply:
        '=function(t,n){«mid»(this.«icon»,this),«mid»(this.«wait»,this),«under»(this.«count»,this),«below»(this.«count»,this.«icon»,«gap»()),' +
        '«under»(this.«box»,this),«over»(this.«box»,this,-6),«mid»(this.«letter»,this.«box»),',
    flag: '=function(t,n){«mid»(this.«icon»,this),«under»(this.«box»,this),«over»(this.«box»,this,-6),«mid»(this.«letter»,this.«box»),this.«place»(n,',
    nuclear:
        '=function(t,n){«mid»(this.«ground»,this),«mid»(this.«icon»,this),«mid»(this.«wait»,this),«under»(this.«count»,this),' +
        '«below»(this.«count»,this.«ground»,«gap»())}',
    emoji: '«mid»(this.«icon»,this),«mid»(this.«wait»,this),«under»(this.«box»,this),«over»(this.«box»,this,-6),«mid»(this.«letter»,this.«box»)}',
    ring:
        'this.«arc»=«made»;var «flash»=new «picture»(this.«params».«image»);«scaled»(«flash»,n),' +
        '«size»(«flash»,2.5*«button»().«w»,2.5*«button»().«h»),this.«blink»=«flash»',
};
const DRIVE =
    'this.«add»(this.«ground»),this.«add»(this.«picture»),this.«add»(this.«percent»),this.«add»(this.«arc»),this.«add»(this.«flash»),' +
    '!this.«kind».equals(«touch»())&&«shows»&&this.«add»(this.«holder»),';
const DRIVE_SIGN =
    '«scaled»(«text»,t),this.«letter»=«text»,this.«tall»=i+8;var «round»=new «roundBox»(this.«tall»,4,1.57079635,«none»,1,«none»,s,1,«way»());' +
    '«scaled»(«round»,t),this.«box»=«round»,';

function kindNames(code: string, kind: HudKind): OnButton | null {
    if (kind !== 'overdrive') return findShape(code, LAYOUTS[kind])?.names ?? null;
    const drive = findShape(code, DRIVE)?.names;
    const sign = findShape(code, DRIVE_SIGN)?.names;
    if (drive === undefined || sign === undefined) return null;
    return { holder: drive.holder, percent: drive.percent, arc: drive.arc, box: sign.box, letter: sign.letter };
}

// The overdrive's key sign and the box under its letter, for a theme (src/hud_theme.ts).
export function findDriveSign(code: string): { readonly holder: string; readonly box: string } | null {
    const { holder, box } = kindNames(code, 'overdrive') ?? {};
    return holder === undefined || box === undefined ? null : { holder, box };
}

const KIND_WORDS: Readonly<Record<HudKind, string>> = {
    supply: "the supplies' signs and numbers",
    flag: "the flag and ball button's sign",
    nuclear: "the nuclear charge's number",
    emoji: "the emoji button's sign",
    overdrive: "the overdrive's sign and ring",
    ring: "the nuclear charge's ring",
};

// The kinds of button a changed part needs read: none for the clock, the fund, Magnum's numbers and the effects, their texts and rings are
// handed over as they are. The flag and the ball stand in the grenade's place.
function kindsOf(name: HudPartName, choice: HudChoice): readonly HudKind[] {
    if (name === 'clock' || name === 'fund' || name === 'magnum' || name === 'effects') return [];
    if (name === 'nuclear') return choice.colours?.['ring'] === undefined ? ['nuclear'] : ['nuclear', 'ring'];
    if (name === 'grenade') return ['supply', 'flag'];
    return [name === 'emoji' || name === 'overdrive' ? name : 'supply'];
}

// The names this build of the game gives to all that, looked up only for what the player changed. What is not found is left out alone,
// with a warning: the places and the sizes of the buttons do not need it.
export function findHudLooks(code: string, choices: HudChoices, warn: (line: string) => void): HudLooks {
    const changed = HUD_PART_NAMES.flatMap((name) => {
        const choice = choices.get(name) ?? {};
        return choice.off === true || !hangsChanged(name, choice) ? [] : [[name, choice] as const];
    });
    if (changed.length === 0) return NO_LOOKS;
    const miss = (what: string): null => {
        warn(`could not find ${what} in this bundle, that stays the game's`);
        return null;
    };
    const on = new Map<HudKind, OnButton>();
    for (const kind of new Set(changed.flatMap(([name, choice]) => kindsOf(name, choice)))) {
        const names = kindNames(code, kind) ?? miss(KIND_WORDS[kind]);
        if (names !== null) on.set(kind, names);
    }
    const asked = (part: (name: HudPartName) => boolean, ...colours: readonly string[]): boolean =>
        changed.some(([name, choice]) => part(name) && colours.some((colour) => isHere(name, colour) && choice.colours?.[colour] !== undefined));
    const any = (): boolean => true;
    if (!asked(any, ...COLOURS)) return { on, colours: null };
    const text = findShape(
        code,
        '«set»(i.«at»,r,this.«me».«colour».«r»,this.«me».«colour».«g»,this.«me».«colour».«b»,this.«me».«colour».«a»*this.«me».«solid»()),this.«me».«quads».«go»(t)}'
    );
    if (text === null) return { on, colours: miss("the colour of the battle screen's texts") };
    const { r, g, b, a, solid, colour } = text.names;
    const known = { r, g, b, a, solid };
    // a number that can be seen through needs its dark edge as faint
    const edge = changed.some(([, { colours }]) => rgbaOf(colours?.['count'] ?? colours?.['text'] ?? '#000000')[3] < 1)
        ? findShape(
              code,
              'this.«me».«wide»>0&&(«sums».«limits»(this.«me».«font»,this.«me».«high»,this.«me».«wide»,this.«me».«space»,«it»().«out»),' +
                  '«two»(i.«at»,r,«it»().«out».«low»,«it»().«out».«top»),«set»(i.«in»,r,this.«me».«edge».«r»,this.«me».«edge».«g»,this.«me».«edge».«b»,',
              known
          )?.names ?? miss("the edge of the battle screen's numbers")
        : null;
    const arc = asked(any, 'ring', 'rest', 'harm')
        ? findShape(
              code,
              'var h=this.«arc».«fill»;r.«put»(i.«one»,h.«r»,h.«g»,h.«b»,h.«a»*this.«arc».«solid»());' +
                  'var c=this.«arc».«rest»;r.«put»(i.«two»,c.«r»,c.«g»,c.«b»,c.«a»*this.«arc».«solid»())',
              known
          )?.names ?? miss("the colour of the battle screen's rings")
        : null;
    const roundBox = asked((name) => name === 'overdrive', 'key')
        ? findShape(
              code,
              '«set»(i.«at»,r,this.«me».«colour».«r»,this.«me».«colour».«g»,this.«me».«colour».«b»,this.«me».«colour».«a»*this.«me».«solid»()),' +
                  '«one»(i.«way»,r,this.«me».«turn».equals(',
              known
          )?.names ?? miss("the colour of the overdrive's key sign")
        : null;
    const batch = asked((name) => name !== 'overdrive', 'key')
        ? findShape(
              code,
              'null!=this.«batch»?(this.«place»(t.«screen»,«rect»().«out»),this.«batch».«quad»(«rect»().«out»,' +
                  'this.«left»,this.«top»,this.«right»,this.«low»,new «white»(1,1,1,this.«solid»()),this.«layer»))',
              { solid }
          )?.names ?? miss("the colour of the buttons' key signs")
        : null;
    return {
        on,
        colours: {
            r,
            g,
            b,
            a,
            text: colour,
            edge: edge?.edge ?? null,
            arc: arc === null ? null : { fill: arc.fill, rest: arc.rest },
            roundBox: roundBox?.colour ?? null,
            batch: batch === null ? null : { field: batch.batch, quad: batch.quad },
        },
    };
}

// A picture that is not at the size of its button: it grows from the middle of `from`'s lower (1) or upper (0) edge, where it hangs.
export interface HudGrown {
    readonly picture: Picture;
    readonly from: Picture;
    readonly edge: 0 | 1;
    readonly size: number;
}

// Gives one picture alone another colour: a new object in the old one's place.
function painter({ r, g, b, a, text, edge }: ColourNames) {
    const change = (picture: Picture, field: string, numbers: (old: Record<string, number>) => Record<string, number>): void => {
        const old = picture[field] as Record<string, number>;
        picture[field] = Object.assign(Object.create(Object.getPrototypeOf(old)), old, numbers(old));
    };
    const paint = (picture: Picture | null, field: string, colour: string | undefined): void => {
        if (picture === null || colour === undefined) return;
        const [red, green, blue, solid] = rgbaOf(colour);
        change(picture, field, () => ({ [r]: red / 255, [g]: green / 255, [b]: blue / 255, [a]: solid }));
    };
    // a text with a dark edge, which is as faint as the text
    const write = (picture: Picture | null, colour: string | undefined): void => {
        paint(picture, text, colour);
        const faint = rgbaOf(colour ?? '#000000')[3];
        if (picture !== null && edge !== null && faint < 1) change(picture, edge, (old) => ({ [a]: (old[a] ?? 1) * faint }));
    };
    return { paint, write };
}

// The clock and the fund: their texts in the player's colour.
export function dressTexts(texts: readonly Picture[], { colours }: HudChoice, { colours: names }: HudLooks): void {
    if (names === null) return;
    const { write } = painter(names);
    for (const text of texts) write(text, colours?.['text']);
}

// The ring of an active effect: one that helps is white or grey in the game, one that harms is red, and each has a colour of the player's.
export function dressEffect(ring: Picture, { colours }: HudChoice, { colours: names }: HudLooks): void {
    if (names === null || names.arc === null) return;
    const game = ring[names.arc.fill] as Record<string, number>;
    const harms = (game[names.r] ?? 0) - (game[names.g] ?? 0) > 0.5;
    painter(names).paint(ring, names.arc.fill, colours?.[harms ? 'harm' : 'ring']);
}

type Quad = (rect: unknown, left: unknown, top: unknown, right: unknown, low: unknown, white: Record<string, number>, layer: unknown) => void;

// Takes the signs that are off from a button the game has just made, gives the others their colours, and says which to grow.
export function dressButton(kind: HudKind, button: Picture, { signs, colours = {} }: HudChoice, { on, colours: names }: HudLooks, remove: string): readonly HudGrown[] {
    const fields = on.get(kind);
    if (fields === undefined) return [];
    const get = (from: Picture, field: string | undefined): Picture | null => (field === undefined ? null : (from[field] as Picture | undefined) ?? null);
    const holder = get(button, fields.holder);
    const [box, letter] = [get(holder ?? button, fields.box), get(holder ?? button, fields.letter)];
    const count = get(button, fields.count);

    const grown: HudGrown[] = [];
    const hang = (sign: 'key' | 'count', from: Picture | null, edge: 0 | 1, pictures: readonly (Picture | null)[], off: readonly (Picture | null)[]): void => {
        const { off: gone, size } = signs?.[sign] ?? {};
        for (const one of gone === true ? off : []) if (one !== null) (button[remove] as (child: Picture) => void)(one);
        if (gone === true || size === undefined || from === null) return;
        for (const picture of pictures) if (picture !== null) grown.push({ picture, from, edge, size: size / 100 });
    };
    hang('key', box, 1, [box, letter], holder === null ? [box, letter] : [holder]);
    hang('count', count, 0, [count], [count]);

    if (names === null) return grown;
    const { r, g, b, a } = names;
    const { paint, write } = painter(names);
    paint(letter, names.text, colours['letter']);
    write(count, colours['count']);
    paint(get(button, fields.wait), names.text, colours['wait']);
    paint(get(button, fields.percent), names.text, colours['percent']);
    if (names.arc !== null) {
        const arc = get(button, fields.arc);
        paint(arc, names.arc.fill, colours['ring']);
        // (the overdrive's alone: the empty part of the nuclear charge's ring is not drawn)
        paint(arc, names.arc.rest, colours['rest']);
    }
    const key = kind === 'emoji' ? undefined : colours['key'];
    if (key === undefined || box === null) return grown;
    if (kind === 'overdrive') {
        if (names.roundBox !== null) paint(box, names.roundBox, key);
        return grown;
    }
    // a picture of the batch is drawn white: this one gets a stand-in for its batch, which puts the colour in and hands the call on
    const batch = names.batch === null ? null : get(box, names.batch.field);
    if (names.batch === null || batch === null) return grown;
    const { field, quad } = names.batch;
    const draw = batch[quad] as Quad;
    const [red, green, blue, solid] = rgbaOf(key);
    const standIn = Object.create(batch) as Picture;
    standIn[quad] = ((rect, left, top, right, low, white, layer) => {
        white[r] = red / 255;
        white[g] = green / 255;
        white[b] = blue / 255;
        white[a] = (white[a] ?? 1) * solid;
        draw.call(batch, rect, left, top, right, low, white, layer);
    }) satisfies Quad;
    box[field] = standIn;
    return grown;
}
