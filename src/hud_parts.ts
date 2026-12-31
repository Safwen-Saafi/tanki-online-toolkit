// The battle screen's parts as the player wants them (build-plan 52a): their place and size, how solid, or not there. The game draws
// them in the battle's canvas, and writes the methods that place a picture, draw it and add one to another once, on classes all its
// pictures share; it always calls them by name on the picture. So a picture can have a method of its own that hides the shared one:
// when the game makes a part the player changed, one call of ours gives that part's pictures their own. The shared classes are never
// edited, a part that is not changed gets no edit, and a picture that is not ours runs the game's code alone.
// What hangs on a button (its key sign, its number, its rings) and their colours are in src/hud_buttons.ts, the score's edit is in
// src/hud_score.ts, the kill log's are in src/hud_log.ts, the two bars' and the effects' in src/hud_tank.ts, the chat's and the fund's in
// src/hud_moments.ts, the lock mark's and Magnum's in src/hud_aim.ts, and the self-destruct's and the target warning's in
// src/hud_alarms.ts.
// Built into js/injector.js; the game's edited code reaches it as window.__kaspHud.
import type { KaspEdit } from './patch_edits';
import { findShape } from './patch_search';
import { NO_LOOKS, dressButton, dressEffect, dressTexts, hangsChanged, type HudGrown, type HudKind, type HudLooks } from './hud_buttons';
import { HUD_POINTS, acrossOf, gaugesOf, isPlaced, themeOf, type HudChoice, type HudChoices, type HudPartName, type HudPlace } from './hud_choices';
import { THEME_EFFECT } from './hud_designs';

// The names this build of the game gives to what we read and write (they change with the game's updates).
export interface HudNames {
    // the fields of a rectangle on the screen, in pixels (the screen itself is one too)
    readonly x: string;
    readonly y: string;
    readonly width: string;
    readonly height: string;
    // the methods of a picture: place(screen, rectangle) writes its rectangle, tall() is its height before the game's interface size,
    // add(picture) puts one on it, remove(picture) takes it off again, each(action) runs an action on it and on every picture on it,
    // draw() draws it and every picture on it, solid() is how solid it is, 0 to 1
    readonly place: string;
    readonly tall: string;
    readonly add: string;
    readonly remove: string;
    readonly each: string;
    readonly draw: string;
    readonly solid: string;
    // the fields of a picture that follows the tank with the tank's point on the screen, which the game grows it from: null when no such
    // part has another size
    readonly point: { readonly x: string; readonly y: string } | null;
}

type Rect = Record<string, number>;
type Place = (this: Picture, screen: Rect, out: Rect) => void;
type Sum = (screen: Rect, out: Rect) => void;
// Where the game has the whole part, when that is not the rectangle of its first picture: writes it over that one. `scale` is how many
// pixels of the screen one of the game's interface pixels is.
type Fit = (whole: Rect, scale: number, screen: Rect) => void;
type Add = (this: Picture, child: Picture) => void;
type Solid = (this: Picture) => number;
export interface Picture {
    [name: string]: unknown;
}

export interface HudParts {
    // The part the game has just made: its pictures get their own methods when the player changed it. Gives back the picture, always,
    // also after an error of ours: the game goes on with what it gets. `stays` is true when the game moves the part by itself, with the
    // tank: then its place is the game's, and its size grows from the tank. `texts`: those on it that take the part's `text` colour.
    readonly part: (name: HudPartName, picture: Picture, stays?: boolean, texts?: readonly Picture[]) => Picture;
    // The same for a button of the row, by the game's own object for its supply.
    readonly supply: (type: unknown, picture: Picture) => Picture;
    // The same for the ring round the nuclear charge, which the game makes apart from its button.
    readonly ring: (picture: Picture) => Picture;
    // The same for a part of the score, pictures that the game puts on the battle screen one by one: the first is as big as the whole
    // part (the clock has a size of its own, see CLOCK). One that this battle does not have is passed over. `signs`: those of the points
    // that stand beside it or under it, which go along with it.
    readonly score: (name: HudPartName, pictures: readonly (Picture | null | undefined)[], signs?: readonly Picture[]) => void;
    // The same for each of the active effects, which the game makes all at once when a battle starts and shows when they run: its picture
    // and the ring round it. `disc`: it has a disc over its picture in the ring's place, which keeps its colour.
    readonly effect: (icon: Picture, ring: Picture, stays: boolean, disc: boolean) => void;
}

// a button of the row, in the game's interface pixels
const BUTTON = 44;
// The clock is one or two texts round the screen's middle, as wide as their digits: measured by them it would shake each second.
const CLOCK = { wide: 64, high: 30 };
// The kill log's own rectangle is a share of the window: the whole part is only as high as the lines it has room for, 7 at most, each 22
// high with 13 to the next.
const LOG = { line: 22, gap: 13, most: 7 };

// The game's readable names of what the row's buttons are for, and the kind of button each is. The flag and the ball stand in the
// grenade's place while the player carries one; nothing hangs on the devices.
const SUPPLIES: ReadonlyMap<string, readonly [HudPartName, HudKind | null]> = new Map([
    ['FIRST_AID', ['repair', 'supply']],
    ['DOUBLE_ARMOR', ['armour', 'supply']],
    ['DOUBLE_DAMAGE', ['damage', 'supply']],
    ['NITRO', ['speed', 'supply']],
    ['MINE', ['mine', 'supply']],
    ['GOLD_BOX', ['gold', 'supply']],
    ['NUCLEAR', ['nuclear', 'nuclear']],
    ['GRENADE', ['grenade', 'supply']],
    ['FLAG', ['grenade', 'flag']],
    ['BALL', ['grenade', 'flag']],
    ['WEAPON_DEVICE', ['turret', null]],
    ['HULL_DEVICE', ['hull', null]],
]);

// Whether a choice needs a call of ours where the game makes the part; some parts' colours are numbers in the game's code (src/hud_buttons.ts),
// and all of these two is (src/hud_alarms.ts).
const IN_NUMBERS: readonly HudPartName[] = ['destroy', 'alert'];
export const changesParts = (name: HudPartName, choice: HudChoice): boolean =>
    !IN_NUMBERS.includes(name) && ((choice.place ?? choice.solid ?? choice.off) !== undefined || hangsChanged(name, choice));

const nothing = (): void => undefined;

// `theme`: a full theme's own pictures for a part, hung on it before the player's changes, so what he turned off stays off (src/hud_theme.ts).
type Theme = (name: HudPartName, pictures: readonly Picture[], stays: boolean) => void;

export function hudParts(names: HudNames, choices: HudChoices, warn: (line: string) => void, looks: HudLooks = NO_LOOKS, theme: Theme = nothing): HudParts {
    const { x, y, width, height, place, tall, add, remove, each, draw, solid, point } = names;
    // the parts with an error of ours, at the game's own place for good, and those whose signs had one
    const failed = new Set<HudPartName>();
    const undressed = new Set<HudPartName>();

    // Moves and sizes the rectangle the game has just worked out for a picture of the part, by where the game puts the whole part now.
    // The game's interface size is in that rectangle: it is its height over the part's own.
    function move(root: Picture, gamePlace: Place, chosen: HudPlace, fit: Fit | null): Sum {
        const [across, down] = HUD_POINTS[chosen.at];
        const size = chosen.size / 100;
        const ownHeight = root[tall] as (this: Picture) => number;
        let whole: Rect | null = null;
        return (screen, out) => {
            whole ??= Object.create(Object.getPrototypeOf(out)) as Rect;
            gamePlace.call(root, screen, whole);
            const scale = whole[height] / ownHeight.call(root);
            fit?.(whole, scale, screen);
            const left = acrossOf(chosen, screen[width], screen[height]) + chosen.x * scale - whole[width] * size * across + (out[x] - whole[x]) * size;
            const top = screen[height] * down + chosen.y * scale - whole[height] * size * down + (out[y] - whole[y]) * size;
            // (a window of no size has no place for anything: the game's own numbers stay)
            if (!Number.isFinite(left + top)) return;
            out[x] = left;
            out[y] = top;
            out[width] *= size;
            out[height] *= size;
        };
    }

    // In the game's centred layout the part goes with the tank: it grows from the tank's point, as the game's interface size grows it. So the
    // two bars and the effects, each at its own distance from the tank, never lie on each other at the same size.
    function follow(root: Picture, from: { readonly x: string; readonly y: string }, size: number): Sum {
        return (_screen, out) => {
            const [left, top] = [root[from.x] as number, root[from.y] as number];
            out[x] = left + (out[x] - left) * size;
            out[y] = top + (out[y] - top) * size;
            out[width] *= size;
            out[height] *= size;
        };
    }

    // The nuclear charge's ring is only the middle of its button.
    const onButton: Fit = (whole, scale) => {
        const side = BUTTON * scale;
        whole[x] += (whole[width] - side) / 2;
        whole[y] += (whole[height] - side) / 2;
        whole[width] = side;
        whole[height] = side;
    };
    // (the top of its text never changes)
    const asClock: Fit = (whole, scale, screen) => {
        whole[width] = CLOCK.wide * scale;
        whole[height] = CLOCK.high * scale;
        whole[x] = (screen[width] - whole[width]) / 2;
    };

    const asLog: Fit = (whole, scale) => {
        const each = LOG.line + LOG.gap;
        const lines = Math.max(1, Math.min(LOG.most, Math.floor(whole[height] / scale / each)));
        whole[height] = (lines * each - LOG.gap) * scale;
    };

    // Magnum's angle and power stand round the screen's middle, on a picture with no size of its own: their box goes by their design.
    const gauges = gaugesOf(choices).box;
    const asMagnum: Fit = (whole, scale, screen) => {
        whole[width] = gauges.w * scale;
        whole[height] = gauges.h * scale;
        whole[x] = (screen[width] - whole[width]) / 2;
        whole[y] = screen[height] / 2 + gauges.top * scale;
    };

    // The effects' row is as long as the effects that run, so the whole part is only the line it is laid out from: the screen's middle, or
    // its first or last picture's outer edge when it hangs on a side (the pictures stand out of the row, by one pixel or by more under a
    // theme, whose are bigger; patchHudEffects makes the row start or end there).
    const standsOut = themeOf(choices) === null ? 1 : (THEME_EFFECT.side - 30) / 2;
    const asEffects: Fit = (whole, scale, screen) => {
        const [across] = HUD_POINTS[choices.get('effects')?.place?.at ?? 'bottom'];
        whole[x] = screen[width] / 2 + (2 * across - 1) * standsOut * scale;
        whole[width] = 0;
    };

    const FITS: Readonly<Partial<Record<HudPartName, Fit>>> = { log: asLog, magnum: asMagnum };

    // Grows the rectangle the game has just worked out for a sign or a number from the middle of the edge it hangs by. Before `move`, so
    // the button's own size and place count on top.
    function grow({ from, edge, size }: HudGrown, gamePlace: Place): Sum {
        let hung: Rect | null = null;
        return (screen, out) => {
            hung ??= Object.create(Object.getPrototypeOf(out)) as Rect;
            gamePlace.call(from, screen, hung);
            const middle = hung[x] + hung[width] / 2;
            const line = hung[y] + hung[height] * edge;
            out[x] = middle + (out[x] - middle) * size;
            out[y] = line + (out[y] - line) * size;
            out[width] *= size;
            out[height] *= size;
        };
    }

    // The signs, the numbers and the colours of a part as the player wants them; an error of ours leaves them as they are then, and is
    // said once.
    function dress(name: HudPartName, paint: (chosen: HudChoice) => readonly HudGrown[] | void): readonly HudGrown[] {
        const chosen = choices.get(name);
        if (chosen === undefined || chosen.off === true || failed.has(name) || undressed.has(name) || !hangsChanged(name, chosen)) return [];
        try {
            return paint(chosen) ?? [];
        } catch (error) {
            undressed.add(name);
            warn(`the ${name} part's signs and colours could not be changed: ${String(error)}`);
            return [];
        }
    }

    // A picture's own answer to how solid it is, the game's times ours, so the game's fading still shows. Some kinds of picture have an
    // answer of their own in the game's code: one of ours is made for each kind, not for each picture.
    function fade(share: number): (picture: Picture) => Solid {
        const made = new Map<Solid, Solid>();
        return (picture) => {
            const theirs = (Object.getPrototypeOf(picture) as Picture)[solid] as Solid;
            const ours: Solid =
                made.get(theirs) ??
                function () {
                    return theirs.call(this) * share;
                };
            made.set(theirs, ours);
            return ours;
        };
    }

    // Not there: nothing of the part is drawn, and it has no size on the screen, or a click on the empty spot would still use the supply
    // (the game copies a button's rectangle to know where it is clicked). The game's layout never asks these two, so the parts beside it
    // keep their places.
    function hide(picture: Picture): void {
        picture[draw] = (): void => undefined;
        picture[place] = (_screen: Rect, out: Rect): void => {
            out[x] = -1;
            out[y] = -1;
            out[width] = 0;
            out[height] = 0;
        };
    }

    // `more`: the part's other pictures, when the game puts it on the battle screen in pieces
    function change(name: HudPartName, kind: HudKind | null, picture: Picture, stays: boolean, fit: Fit | null, more: readonly Picture[] = []): Picture {
        const chosen = choices.get(name);
        if (chosen === undefined || failed.has(name)) return picture;
        const pieces = [picture, ...more];
        if (chosen.off === true) {
            pieces.forEach(hide);
            return picture;
        }
        const grown = kind === null ? [] : dress(name, () => dressButton(kind, picture, chosen, looks, remove));
        const chosenPlace = !isPlaced(name) || (stays && (point === null || chosen.place?.size === 100)) ? undefined : chosen.place;
        const whole = chosenPlace !== undefined || chosen.solid !== undefined;
        if (!whole && grown.length === 0) return picture;
        let moved: Sum = nothing;
        let adopt: (child: Picture) => void = nothing;
        const sums: { sum: Sum }[] = [];
        // no question is asked at each drawing whether the part still works: after an error its sum is an empty one
        const giveUp = (error: unknown): void => {
            moved = nothing;
            adopt = nothing;
            for (const one of sums) one.sum = nothing;
            failed.add(name);
            warn(`the ${name} part could not be changed, it stays at the game's place: ${String(error)}`);
        };
        try {
            const shared = Object.getPrototypeOf(picture) as Picture;
            const gamePlace = shared[place] as Place;
            const gameAdd = shared[add] as Add;
            const ownPlace: Place = function (screen, out) {
                gamePlace.call(this, screen, out);
                try {
                    moved(screen, out);
                } catch (error) {
                    giveUp(error);
                }
            };
            const grownPlace = (own: { sum: Sum }): Place =>
                function (screen, out) {
                    gamePlace.call(this, screen, out);
                    try {
                        own.sum(screen, out);
                        moved(screen, out);
                    } catch (error) {
                        giveUp(error);
                    }
                };
            // a picture put on the part later (the radar's marks come and go) gets the same
            const ownAdd: Add = function (child) {
                try {
                    adopt(child);
                } catch (error) {
                    giveUp(error);
                }
                gameAdd.call(this, child);
            };
            if (chosenPlace !== undefined) moved = stays && point !== null ? follow(picture, point, chosenPlace.size / 100) : move(picture, gamePlace, chosenPlace, fit);
            const faded = chosen.solid === undefined ? null : fade(chosen.solid / 100);
            if (whole) adopt = (child) =>
                (child[each] as (action: (one: Picture) => void) => void)((one) => {
                    if (chosenPlace !== undefined) one[place] = ownPlace;
                    if (faded !== null) one[solid] = faded(one);
                    one[add] = ownAdd;
                });
            pieces.forEach(adopt);
            for (const one of grown) {
                const own = { sum: grow(one, gamePlace) };
                sums.push(own);
                one.picture[place] = grownPlace(own);
            }
        } catch (error) {
            giveUp(error);
        }
        return picture;
    }

    return {
        part(name, picture, stays = false, texts = []) {
            theme(name, [picture], stays);
            if (texts.length > 0) dress(name, (chosen) => dressTexts(texts, chosen, looks));
            return change(name, name === 'emoji' || name === 'overdrive' ? name : null, picture, stays, FITS[name] ?? null);
        },
        supply(type, picture) {
            const [name, kind] = SUPPLIES.get(String(type)) ?? [];
            return name === undefined ? picture : change(name, kind ?? null, picture, false, null);
        },
        ring: (picture) => change('nuclear', 'ring', picture, false, onButton),
        score(name, pictures, signs = []) {
            const there = pictures.filter((one): one is Picture => one !== null && one !== undefined);
            theme(name, there, false);
            if (name === 'clock') dress(name, (chosen) => dressTexts(there, chosen, looks));
            const [first, ...more] = there;
            if (first !== undefined) change(name, null, first, false, name === 'clock' ? asClock : null, [...more, ...signs]);
        },
        // (its solidity goes on its two pictures only: when an effect is about to end, the game reads the whole effect's and writes it on them)
        effect(icon, ring, stays, disc) {
            if (!disc) dress('effects', (chosen) => dressEffect(ring, chosen, looks));
            change('effects', null, icon, stays, asEffects, [ring]);
        },
    };
}

// The names the parts need, or null (with a warning) when this build of the game has other code there. The picture class's place method
// stands right after its height; the others are on the class it is made from, and how solid a picture is stands right after whether it
// shows, which the draw method asks.
//     (Fm).v29=function(t){this.h4o_1=t},(Fm).g29=function(){return this.h4o_1},(Fm).q4q=function(t,n){this.k4o_1.h4t(t,this,n)}
export function findHudNames(code: string, warn: (line: string) => void): HudNames | null {
    const skip = (what: string): null => {
        warn(`could not find the battle screen's ${what} in this bundle, its parts stay the game's`);
        return null;
    };
    const rect = findShape(code, 'toString=function(){return"HudRectInfo(x="+this.«x»+", y="+this.«y»+", width="+this.«width»+", height="+this.«height»+")"}');
    if (rect === null) return skip('rectangle');
    const picture = findShape(
        code,
        '«proto»(«picture»).«setTall»=function(t){this.«tallField»=t},«proto»(«picture»).«tall»=function(){return this.«tallField»},' +
            '«proto»(«picture»).«place»=function(t,n){this.«scaling».«scale»(t,this,n)}'
    );
    if (picture === null) return skip('place method');
    const { proto } = picture.names;
    const added = findShape(code, '«proto»(«node»).«add»=function(t){var n=t.«parent»;null==n||n.«remove»(t),this.«children».«push»(t),t.«parent»=this}', { proto });
    if (added === null) return skip('add method');
    const walk = findShape(
        code,
        '«proto»(«node»).«each»=function(t){t(this);var n=this.«children»,i=0,r=n.«count»();if(i<r)do{var e=i;i=i+1|0,n.«at»(e).«each»(t)}while(i<r)}',
        { proto, node: added.names.node, children: added.names.children }
    );
    if (walk === null) return skip('walk through a picture');
    const { node, children } = added.names;
    const drawn = findShape(
        code,
        '«proto»(«node»).«draw»=function(t,n){this.«self»(t,n);var i=this.«children»,r=0,e=i.«count»();' +
            'if(r<e)do{var u=r;r=r+1|0;var s=i.«at»(u);s.«seen»()&&s.«draw»(t,n)}while(r<e)}',
        { proto, node, children }
    );
    if (drawn === null) return skip('draw method');
    const opacity = findShape(
        code,
        '«proto»(«node»).«seen»=function(){return this.«seenField»},«proto»(«node»).«setSolid»=function(t){this.«solidField»=t},' +
            '«proto»(«node»).«solid»=function(){return this.«solidField»}',
        { proto, node, seen: drawn.names.seen }
    );
    if (opacity === null) return skip('see-through');
    const { x, y, width, height } = rect.names;
    const { place, tall } = picture.names;
    return { x, y, width, height, place, tall, add: added.names.add, remove: added.names.remove, each: walk.names.each, draw: drawn.names.draw, solid: opacity.names.solid, point: null };
}

// The parts that go with the tank in the game's centred layout. The fields with the tank's point, or null: when none of them has another
// size, or (with a warning) when this build has other code there.
//     y$(CTn).h4t=function(t,n,i){i.o4q(n.p4e()+(this.u1fr_1-1)*(n.p4e()-n.i4o_1)),i.p4q(n.q4e()+(this.u1fr_1-1)*(n.q4e()-n.j4o_1)),…
export function findHudPoint(code: string, choices: HudChoices, warn: (line: string) => void): HudNames['point'] {
    const sized = (['health', 'reload', 'effects'] as const).some((name) => choices.get(name)?.off !== true && (choices.get(name)?.place?.size ?? 100) !== 100);
    if (!sized) return null;
    const scale = findShape(
        code,
        '=function(t,n,i){i.«setX»(n.«x»()+(this.«size»-1)*(n.«x»()-n.«pointX»)),i.«setY»(n.«y»()+(this.«size»-1)*(n.«y»()-n.«pointY»)),' +
            'i.«setW»(n.«w»()*this.«size»),i.«setH»(n.«h»()*this.«size»)}'
    );
    if (scale === null) {
        warn("could not find how a part goes with the tank in this bundle, its size in the centred layout stays the game's");
        return null;
    }
    return { x: scale.names.pointX, y: scale.names.pointY };
}

// The radar, where the game adds it to the battle screen: the edit, or null (with a warning) when this build has other code there.
//     cze=function(){this.n124_1=fst(this.mzf()),Tst(this).h11t(Ist(this));
export function patchHudRadar(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const getter = findShape(code, 'function «get»(t){var n=t.«radar»;if(null!=n)return n;«missing»("radarVisual")}');
    const shown = getter === null ? null : findShape(code, '=function(){this.«hud»=«find»(this.«world»()),«hudOf»(this).«show»(«get»(this));', { get: getter.names.get });
    if (getter === null || shown === null) {
        warn('could not find the radar in this bundle, hud-radar hook skipped');
        return null;
    }
    const radar = `${getter.names.get}(this)`;
    return [{ at: shown.at + shown.text.length - `${radar});`.length, length: radar.length, text: `window.__kaspHud.part("radar",${radar})` }];
}

// The row's buttons, the supplies and the ones on the left: the edit, or null (with a warning) when this build has other code there. The
// game makes them in a loop; each is handed to us with its supply right after it is made. The row still counts every button, so the others keep their places.
//     default:var P="Invalid supply type "+T.oqg_1.toString();throw hj(_j(P))}var M=E;S.g3(T,M)}return S}
export function patchHudSupplies(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const row = findShape(
        code,
        'default:var «bad»="Invalid supply type "+«type».«group».toString();throw «error»(«say»(«bad»))}var «made»=«button»;«row».«put»(«type»,«made»)}return «row»}'
    );
    if (row === null) {
        warn('could not find the supply row in this bundle, hud-supplies hook skipped');
        return null;
    }
    const { made, button, type } = row.names;
    const start = `var ${made}=`;
    return [{ at: row.at + row.text.indexOf(`${start}${button};`) + start.length, length: button.length, text: `window.__kaspHud.supply(${type},${button})` }];
}

// The ring round the nuclear charge, where the game adds it to the battle screen: the edit, or null (with a warning) when this build has
// other code there. The game places it on its own, with its middle always on the button's.
//     n.k12e(),n.e3l(!1),Lat(this).h11t(n),this.c12r_1=n;var i,r=this.mzf()
export function patchHudNuclear(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const shown = findShape(code, '«ring».«wait»(),«ring».«show»(!1),«hudOf»(this).«add»(«ring»),this.«kept»=«ring»;var «first»,«second»=this.');
    if (shown === null) {
        warn("could not find the nuclear charge's ring in this bundle, hud-nuclear hook skipped");
        return null;
    }
    const { ring, add } = shown.names;
    const start = `.${add}(`;
    return [{ at: shown.at + shown.text.indexOf(`${start}${ring})`) + start.length, length: ring.length, text: `window.__kaspHud.ring(${ring})` }];
}

// The emoji button, which the game makes right after the row's others and puts last on the left: the edit, or null (with a warning) when
// this build has other code there (the game has it since December 2026).
//     t.d12c_1=a;var h=a,c=Eot().k12b_1,l=kot(Eot()).z11v(c.n12c_1),f=new Uot(t.w12b_1,_,h,t.mzf());
export function patchHudEmoji(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const getter = findShape(code, '(t){var n=t.«field»;if(null!=n)return n;«missing»("emojiCooldownElement")}');
    const made =
        getter === null
            ? null
            : findShape(
                  code,
                  '.«field»=«made»;var «again»=«made»,«side»=«params»().«low»,«place»=«service»(«params»()).«scaling»(«side».«key»),' +
                      '«row»=new «kind»(t.«centred»,«buttons»,«again»,t.«world»());',
                  { field: getter.names.field }
              );
    if (getter === null || made === null) {
        warn('could not find the emoji button in this bundle, hud-emoji hook skipped');
        return null;
    }
    const button = made.names.made;
    return [{ at: made.at + `.${getter.names.field}=`.length, length: button.length, text: `window.__kaspHud.part("emoji",${button})` }];
}

// The overdrive, where the game adds it to the battle screen: the edit, or null (with a warning) when this build has other code there.
//     Zat(this).h11t(Qat(this)),this.x12t_1.j2h(2),this.x12t_1.j2h(1);var r=this.zzd(),e=function(t){return function(n){var i,r;return i=t,r=n.m11s_1,
export function patchHudOverdrive(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const shown = findShape(
        code,
        '«hudOf»(this).«add»(«get»(this)),this.«state».«on»(2),this.«state».«on»(1);' +
            'var r=this.«messages»(),e=function(t){return function(n){var i,r;return i=t,r=n.«size»,'
    );
    if (shown === null) {
        warn('could not find the overdrive in this bundle, hud-overdrive hook skipped');
        return null;
    }
    const drive = `${shown.names.get}(this)`;
    return [{ at: shown.at + shown.text.indexOf(`(${drive})`) + 1, length: drive.length, text: `window.__kaspHud.part("overdrive",${drive})` }];
}

// The row's parts, for the injector: with none of them changed the row gets no edit.
export const HUD_SUPPLIES: readonly HudPartName[] = [...SUPPLIES.values()].map(([name]) => name);
