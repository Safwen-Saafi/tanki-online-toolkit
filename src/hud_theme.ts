// A full theme of the battle screen (build-plan 52h): pictures of our own in the place of the game's. The player picks one in the editor
// (src/hud_theme_choices.ts), and all of them go through here. Four ways, by what the game has there:
// - Swaps: where the game hands on a picture it has loaded, one call of ours gives it ours, so the game draws as many pictures as before and
//   nothing of this runs while it draws. The radar's ground (with the player's arrow on it) and its four marks, the overdrive's plate and what
//   it shows when it is full, the signs with the keys, the score's box and bar, the supplies' buttons, the emoji button.
// - Six pictures the game has none for (the second half of hudTheme, below).
// - Pictures made out of the game's own: the effects, the lock marks, the signs over the map and more (src/hud_theme_paint.ts).
// - The figures (src/hud_runes.ts). And without a picture: the colours (src/hud_theme_choices.ts); the page's parts (src/hud_page.ts).
// Each theme's files are in a folder of its own, extension/hud_editor/<theme>, all with the same names and sizes. Built into js/injector.js; the game's edited code reaches it as window.__kaspHudTheme.
import type { KaspEdit } from './patch_edits';
import { findShape, instead } from './patch_search';
import { findDriveSign } from './hud_buttons';
import { findEmojiPictures, findHudSteps, findRowPictures, findScoreGrounds, handOver, type HudHeld } from './hud_pictures';
import type { HudChoices, HudPartName } from './hud_choices';
import type { HudNames, Picture } from './hud_parts';
import { hudRunes, type HudRunes } from './hud_runes';
import type { HudThemeOn } from './hud_theme_choices';
import { hudThemePaints, THEME_PAINT_FILES, type HudThemePaints } from './hud_theme_paint';

type Warn = (line: string) => void;

// The marks are white: the game puts the side's colour on them, his team colours too.
const SWAPS = ['radar', 'mark', 'mark-above', 'mark-below', 'mark-dead', 'drive', 'drive-full', 'key', 'score-box', 'score-bar', 'buttons', 'ground', 'emoji'] as const;
// Those the game has none for: the jaw round the two bars, the plate behind the clock, the teeth over a score bar, the fund's box and the
// overdrive's wide key.
const NEW = ['jaw', 'clock', 'score-teeth', 'fund', 'key-wide'] as const;
const FILES = [...SWAPS, ...NEW, ...THEME_PAINT_FILES, 'runes'] as const;
export type HudThemePicture = (typeof SWAPS)[number];
type HudNewPicture = (typeof NEW)[number];
// Those the game draws into its one shared sheet, which has room for its own sizes only: ours are painted as big as the game's are.
const IN_SHEET: readonly HudThemePicture[] = ['radar', 'drive', 'key', 'score-box', 'score-bar', 'buttons', 'ground'];
// The parts whose pictures the new ones are drawn with: the game hands them over also when the player changed nothing on them.
export const HUD_THEME_PARTS: readonly HudPartName[] = ['reload', 'barBlue', 'barRed', 'clock', 'fund', 'overdrive'];

export interface HudTheme extends HudRunes {
    // Each gives back ours, or what it got when ours is not there or after an error: `held` for the game's holder of a picture, `picture` for a
    // picture as the game loaded it, with its own steps to the holder in it and back.
    readonly held: (name: HudThemePicture, game: HudHeld) => HudHeld;
    readonly picture: <T extends object>(name: HudThemePicture, game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T) => T;
    // The game's own way to make a picture out of a canvas: the outer call loads the canvas, the inner one gives a new picture of it.
    readonly maker: (load: (canvas: HTMLCanvasElement) => () => Picture) => void;
    // A part the game has just made: the new pictures that go with it. `stays`: it goes with the tank.
    readonly dress: (name: HudPartName, pictures: readonly Picture[], stays: boolean) => void;
    // what it paints out of the game's own pictures, for src/hud_pictures.ts
    readonly paints: HudThemePaints;
}

// Where the new pictures hang: the engine's names, and the fields with the fund's box and with the overdrive's key sign and its box (null
// when this build of the game has other code there).
export interface HudHooks {
    readonly names: HudNames;
    readonly fund: string | null;
    readonly drive: { readonly holder: string; readonly box: string } | null;
}
type Rect = Record<string, number>;
type Place = (this: Picture, screen: Rect, out: Rect) => void;
type Draw = (this: Picture, frame: unknown, renderer: unknown) => void;
type Answer = (this: Picture) => number;

// `image`: the field of the game's holder with the picture itself, `texture`: the one of its font (src/hud_runes.ts). The files are asked for here, while the game loads, long before a battle.
export function hudTheme(image: string, { folder, next, ...style }: HudThemeOn, choices: HudChoices, hooks: HudHooks | null, warn: Warn, texture: string | null = null): HudTheme {
    const files = new Map<(typeof FILES)[number], HTMLImageElement>();
    for (const name of FILES) {
        const file = new Image();
        // (a picture from another address cannot go to the graphics card without this)
        file.crossOrigin = 'anonymous';
        file.src = `${folder}${name}.png`;
        files.set(name, file);
    }
    // each is made once for the page and kept: the game keeps every picture it has drawn, by the object it got
    const holders = new Map<HudThemePicture, HudHeld | null>();
    const pictures = new Map<HudThemePicture, object | null>();
    const fail = (name: HudThemePicture | HudNewPicture, error: unknown): null => {
        warn(`the theme's picture ${name} could not be used, the game's stays: ${String(error)}`);
        return null;
    };

    function fileOf(name: (typeof FILES)[number]): HTMLImageElement {
        const file = files.get(name);
        if (file === undefined || !file.complete || file.naturalWidth === 0) throw new Error('the file is not loaded');
        return file;
    }

    // `as`: the picture whose size it is painted at, its file's own when there is none
    function canvasOf(name: HudThemePicture | HudNewPicture, as?: HTMLImageElement): HTMLCanvasElement {
        const file = fileOf(name);
        const canvas = document.createElement('canvas');
        const size = as ?? file;
        canvas.width = size.width;
        canvas.height = size.height;
        const on = canvas.getContext('2d');
        if (on === null) throw new Error('no canvas');
        on.imageSmoothingQuality = 'high';
        on.drawImage(file, 0, 0, canvas.width, canvas.height);
        return canvas;
    }

    function paint(name: HudThemePicture, game: HudHeld): HudHeld | null {
        try {
            const canvas = canvasOf(name, IN_SHEET.includes(name) ? (game[image] as HTMLImageElement) : undefined);
            return Object.assign(Object.create(Object.getPrototypeOf(game)), game, { [image]: canvas }) as HudHeld;
        } catch (error) {
            return fail(name, error);
        }
    }

    const ours = (name: HudThemePicture, game: HudHeld): HudHeld | null => {
        const before = holders.get(name);
        if (before !== undefined) return before;
        const made = paint(name, game);
        holders.set(name, made);
        return made;
    };

    // ---- the new pictures ----
    // None is put on the battle screen: a picture of the game's, drawn, draws ours too, just before it, just after it or in its own stead
    // (the game paints its loose pictures one over the other in the order they are drawn, over its shared sheet and over the two bars). Ours
    // asks that picture for its place and how solid it is, so it goes, grows, fades and hides with it, also where the player moved it.
    let load: ((canvas: HTMLCanvasElement) => () => Picture) | null = null;
    // (loaded once for the page, as the holders above)
    const loaded = new Map<HudNewPicture, (() => Picture) | null>();
    function newPicture(name: HudNewPicture): Picture | null {
        let make = loaded.get(name);
        if (make === undefined) {
            try {
                if (load === null) throw new Error('the game did not say how it makes one');
                make = load(canvasOf(name));
            } catch (error) {
                make = fail(name, error);
            }
            loaded.set(name, make);
        }
        return make === null ? null : make();
    }

    // `on` is the game's picture whose drawing ours goes with, `by` the one it takes its place from; `lay` turns that one's rectangle into
    // ours, with how many pixels of the screen one interface pixel is.
    function hang({ x, y, width, height, place, tall, draw, solid }: HudNames, name: HudNewPicture, when: 'before' | 'after' | 'instead', on: Picture, by: Picture, lay?: (out: Rect, scale: number) => void): void {
        const game = on[draw] as Draw;
        let own: Picture | null | undefined;
        const first = (): Picture | null => {
            const made = newPicture(name);
            if (made === null) return null;
            made[place] = ((screen, out) => {
                (by[place] as Place).call(by, screen, out);
                lay?.(out, out[height] / (by[tall] as Answer).call(by));
                // (a window of no size has no place for anything)
                if (Number.isFinite(out[x] + out[y] + out[width] + out[height])) return;
                out[x] = out[y] = -1;
                out[width] = out[height] = 0;
            }) satisfies Place;
            made[solid] = () => (on[solid] as Answer).call(on);
            return made;
        };
        const ours = (frame: unknown, renderer: unknown): boolean => {
            if (own === null) return false;
            try {
                own ??= first();
                if (own === null) return false;
                (own[draw] as Draw).call(own, frame, renderer);
                return true;
            } catch (error) {
                own = fail(name, error);
                return false;
            }
        };
        on[draw] = function (frame, renderer) {
            if (when === 'after') game.call(this, frame, renderer);
            const drawn = ours(frame, renderer);
            if (when === 'before' || (when === 'instead' && !drawn)) game.call(this, frame, renderer);
        } satisfies Draw;
    }

    const dressed = ({ names, fund, drive }: HudHooks): Readonly<Partial<Record<HudPartName, (pictures: readonly Picture[], stays: boolean) => void>>> => {
        const { x, y, width, height } = names;
        const teeth = ([bar, filling]: readonly Picture[]): void => {
            if (bar !== undefined && filling !== undefined) hang(names, 'score-teeth', 'after', filling, bar);
        };
        return {
            // The jaw is 396 by 52 round the two bars, 302 by 8 each. The game's picture of a bar is 1 more on every side, 304 by 10, and the
            // jaw starts 46 left of the reload bar's and 26 above it. Round the tank, in the game's centred layout, the bars stand another way:
            // no jaw there yet.
            reload([bar], stays) {
                if (bar === undefined || stays) return;
                hang(names, 'jaw', 'after', bar, bar, (out) => {
                    const one = out[width] / 304;
                    out[x] -= 46 * one;
                    out[y] -= 26 * one;
                    out[width] = 396 * one;
                    out[height] = 52 * one;
                });
            },
            barBlue: teeth,
            barRed: teeth,
            // The plate is 236 by 64, its top 13 over the text's. The clock is two texts, the first ends right after its ":", which stands in the
            // middle; with no time limit it is one number. Each letter has its space after it, 1.2: what is seen is a little further left.
            clock([text, second]) {
                if (text === undefined) return;
                hang(names, 'clock', 'before', text, text, (out, scale) => {
                    const middle = second === undefined ? out[x] + out[width] / 2 - 0.6 * scale : out[x] + out[width] - 4 * scale;
                    out[x] = middle - 118 * scale;
                    out[y] -= 13 * scale;
                    out[width] = 236 * scale;
                    out[height] = 64 * scale;
                });
            },
            // The frame's hole, 118 by 21.5 of its 136 by 36, goes 2 inside the game's box, which is as wide as its number: the frame stands
            // round what the game writes on it.
            fund([part]) {
                const box = fund === null ? undefined : (part?.[fund] as Picture | undefined);
                if (box === undefined) return;
                hang(names, 'fund', 'instead', box, box, (out, scale) => {
                    const [wide, high] = [((out[width] - 4 * scale) * 136) / 118, ((out[height] - 4 * scale) * 36) / 21.5];
                    out[x] += 2 * scale - (wide * 9) / 136;
                    out[y] += 2 * scale - (high * 7.5) / 36;
                    out[width] = wide;
                    out[height] = high;
                });
            },
            // (as big as the game's box)
            overdrive([part]) {
                const box = drive === null ? undefined : ((part?.[drive.holder] as Picture | undefined)?.[drive.box] as Picture | undefined);
                if (box !== undefined) hang(names, 'key-wide', 'instead', box, box);
            },
        };
    };
    const dressing = hooks === null ? {} : dressed(hooks);

    return {
        ...hudRunes(image, files.get('runes'), next, texture, warn),
        paints: hudThemePaints(fileOf, choices, style),
        held: (name, game) => ours(name, game) ?? game,
        picture: <T extends object>(name: HudThemePicture, game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T): T => {
            let picture = pictures.get(name);
            if (picture === undefined) {
                try {
                    const holder = ours(name, open(game));
                    picture = holder === null ? null : make(holder);
                } catch (error) {
                    picture = fail(name, error);
                }
                pictures.set(name, picture);
            }
            return (picture as T | null) ?? game;
        },
        maker(theirs) {
            load = theirs;
        },
        dress(name, pictures, stays) {
            try {
                dressing[name]?.(pictures, stays);
            } catch (error) {
                warn(`the theme's new pictures of the ${name} part could not be hung: ${String(error)}`);
            }
        },
    };
}

// ---- the edits: each a group of its own, or null (with a warning) when this build of the game has other code there ----

const HOOK = 'window.__kaspHudTheme';
type Steps = NonNullable<ReturnType<typeof findHudSteps>>;
const pictureCall = (name: HudThemePicture, game: string, { held, make }: Steps): string => `${HOOK}.picture("${name}",${game},function(t){return t.${held}()},function(t){return ${make}(t)})`;

// The radar's ground, and the four marks of a tank: on the player's level, above it, below it, destroyed.
//     y$(Mst).b126=function(t,n,i,r,e){this.o124_1=r,this.q124_1=n.wji_1;var u=pJ().r87();this.p124_1=new Dst(t,i,u,r,e)}
//     return new Lst(t.c6h(mJ().r87(),A$,"radar same level"),t.c6h(gJ().r87(),A$,"radar above"),t.c6h(bJ().r87(),A$,"radar below"),
//     t.c6h(zJ().r87(),A$,"radar dead"),new wP(12,12).h6h(n),…
export function patchThemeRadar(code: string, warn: Warn): readonly KaspEdit[] | null {
    const radar = findShape(code, 'function «get»(t){var n=t.«radar»;if(null!=n)return n;«missing»("radarVisual")}')?.names['radar'];
    const ground =
        radar === undefined
            ? null
            : findShape(code, '=function(t,n,i,r,e){this.«settings»=r,this.«far»=n.«range»;var «picture»=«file»().«load»();this.«radar»=new «ground»(t,i,«picture»,r,e)}', { radar });
    const mark = (role: string, words: string): string => `t.«keep»(«${role}»().«load»(),«none»,"radar ${words}"),`;
    const marks = findShape(code, `return new «params»(${mark('same', 'same level')}${mark('above', 'above')}${mark('below', 'below')}${mark('dead', 'dead')}`);
    const steps = findHudSteps(code);
    if (ground === null || marks === null || steps === null) {
        warn("could not find the radar's pictures in this bundle, hud-theme-radar hook skipped");
        return null;
    }
    const file = `${ground.names['file']}().${ground.names['load']}()`;
    const own = ([['same', 'mark'], ['above', 'mark-above'], ['below', 'mark-below'], ['dead', 'mark-dead']] as const).map(([role, name]) => {
        const game = `${marks.names[role]}().${marks.names['load']}()`;
        return instead(marks, game, pictureCall(name, game, steps));
    });
    return [instead(ground, file, pictureCall('radar', file, steps)), ...own];
}

// The overdrive's plate, and the picture of the hull's overdrive that it shows when it is full. That one is 80% of the plate in the game:
// ours is the whole plate again, with its eye open.
//     return zYn(),new sht(16,LC(-4608),kC().w2q_1,n.c4m_1.w4s(dYn().q6f()),new xC(pYn()),new xC(mYn().g1(t)))}
//     function rYn(){Ex=this,this.n1i0_1=uy(3),this.o1i0_1=uy(1.5),this.p1i0_1=.05,this.q1i0_1=.075,this.r1i0_1=.8,this.s1i0_1=1.5}
export function patchThemeOverdrive(code: string, warn: Warn): readonly KaspEdit[] | null {
    const made = findShape(
        code,
        '(16,«colour»(-4608),«white»().«is»,n.«batch».«put»(«ground»().«held»()),new «texture»(«ready»()),new «texture»(«full»().«of»(t)))}',
    );
    const size = findShape(code, 'this.«one»=«seconds»(3),this.«two»=«seconds»(1.5),this.«three»=.05,this.«four»=.075,this.«full»=.8,this.«flash»=1.5}');
    const steps = findHudSteps(code);
    if (made === null || size === null || steps === null) {
        warn("could not find the overdrive's pictures in this bundle, hud-theme-overdrive hook skipped");
        return null;
    }
    const plate = `${made.names['ground']}().${made.names['held']}()`;
    const full = `${made.names['full']}().${made.names['of']}(t)`;
    return [instead(made, plate, `${HOOK}.held("drive",${plate})`), instead(made, full, pictureCall('drive-full', full, steps)), instead(size, '=.8,', '=1,')];
}

// The row's buttons: the sheet with all their states, the ground of the three that have one of their own (their icons are the game's, for they
// go by the player's own devices), and what is under the key's letter; and the emoji button's three (the game has that one since December
// 2026). The overdrive's key is on a shape with no picture: it takes a colour (src/hud_theme_choices.ts).
export function patchThemeRow(code: string, warn: Warn): readonly KaspEdit[] | null {
    const row = findRowPictures(code);
    if (row === null) {
        warn("could not find the row's pictures in this bundle, hud-theme-row hook skipped");
        return null;
    }
    const edits = ([['sheet', 'buttons'], ['back', 'ground'], ['sign', 'key']] as const).map(([from, name]) => {
        const game = `${row.names[from]}().${row.names['held']}()`;
        return instead(row, game, `${HOOK}.held("${name}",${game})`);
    });
    const [emoji, steps] = [findEmojiPictures(code), findHudSteps(code)];
    if (emoji === null || steps === null) return edits;
    const { ready, texture, icon, ground, key, load } = emoji.names;
    const own = [[`${icon}().${load}()`, 'emoji'], [`${ground}().${load}()`, 'ground'], [`${key}()`, 'key']] as const;
    // (each is searched after the one before it)
    return [...edits, ...own.map(([game, name], i) => instead(emoji, game, pictureCall(name, game, steps), i === 0 ? `{return ${ready}(),${texture}(` : `${own[i - 1]?.[0]})}`))];
}

// The box behind each score and the ground of each score bar: one picture for the two sides.
export function patchThemeScore(code: string, warn: Warn): readonly KaspEdit[] | null {
    const made = findScoreGrounds(code);
    if (made === null) {
        warn("could not find the score's pictures in this bundle, hud-theme-score hook skipped");
        return null;
    }
    const { barPicture, scorePicture, load, held } = made.names;
    return ([[barPicture, 'score-bar'], [scorePicture, 'score-box']] as const).map(([picture, name]) => {
        const game = `${picture}().${load}().${held}()`;
        return instead(made, game, `${HOOK}.held("${name}",${game})`);
    });
}

// The signs of the points nobody holds stand in a row 6 under the time: with a theme on, this much more, clear of the plate behind the clock
// (the lowest one ends 67 from the window's top, a sign's ring starts 69 from it then; styles/hud_editor_themes.css has it too). The clock is
// two texts, or one number in a battle with no time limit, and each has its own sum for the row.
//     …,uZ(this.g1hr_1,this,n),bP(this.i1hr_1,t),this.i1hr_1.x4r_1=this.f1hr_1.q4e()+this.f1hr_1.g29()+6,this}
//     …,fJ(this.i1hs_1,this),bP(this.j1hs_1,t),this.j1hs_1.x4r_1=this.i1hs_1.q4e()+this.i1hs_1.g29()+6,this}
const UNDER_PLATE = 18;
export function patchThemePoints(code: string, warn: Warn): readonly KaspEdit[] | null {
    const under = (first: string, one: string): ReturnType<typeof findShape> =>
        findShape(code, `«beside»(this.«${first}»,this${first === one ? '' : ',n'}),«by»(this.«row»,t),this.«row».«down»=this.«${one}».«top»()+this.«${one}».«tall»()+6,this}`);
    const [time, count] = [under('seconds', 'minutes'), under('number', 'number')];
    if (time === null || count === null) {
        warn("could not find the row of the free points in this bundle, hud-theme-points hook skipped");
        return null;
    }
    return [time, count].map((made) => instead(made, '+6,this}', `+${6 + UNDER_PLATE},this}`));
}

// Two figures that would touch a theme's frames, which are thicker than the game's plain boxes: the number of a score stands this much further from the
// sign beside it (three figures reached it), and the seconds on a button that is not ready are smaller (two figures reached both sides of the hole).
//     …;var n=this.k1hq_1.h29()/2-2;switch(this.v1hp_1.k3_1){case 0:…
//     …,i.f12g(t,Qot()),16,22,LC(-4205057),r,e)}
const FROM_SIGN = 3;
const SECONDS = 18;
export function patchThemeNumbers(code: string, warn: Warn): readonly KaspEdit[] | null {
    const beside = findShape(code, 'var n=this.«sign».«wide»()/2-2;switch(this.«side».«which»){case 0:');
    const params = findShape(code, 'i.«of»(t,«pressed»()),16,22,«colour»(-4205057),r,e)}');
    if (beside === null || params === null) {
        warn("could not find the score's numbers or the buttons' seconds in this bundle, hud-theme-numbers hook skipped");
        return null;
    }
    return [instead(beside, '/2-2;', `/2-2+${FROM_SIGN};`), instead(params, ',22,', `,${SECONDS},`)];
}

// The signs over the map: the bases, the flags, the balls, the juggernauts. One function makes them all, each with the size it is drawn at:
// both go through our calls (src/hud_pictures.ts), since ours needs room round the sign. The game hangs them by their middle, so the sign
// itself stays where it was and as big as it was.
//     function LLn(t,n){BLn();var i=pE((BLn(),zk),n);return new get(t.c6h(i.g1h4_1.r87(),A$,"hud marker"),i.h1h4_1)}
export function patchThemeMarkers(code: string, warn: Warn): readonly KaspEdit[] | null {
    const made = findShape(code, 'return new «marker»(t.«load»(i.«file».«value»(),«none»,"hud marker"),i.«size»)}');
    const [row, steps] = [findRowPictures(code), findHudSteps(code)];
    if (made === null || row === null || steps === null) {
        warn('could not find the signs over the map in this bundle, hud-theme-markers hook skipped');
        return null;
    }
    const game = `i.${made.names['file']}.${made.names['value']}()`;
    const size = `i.${made.names['size']}`;
    return [
        instead(made, game, handOver('marker', game, steps)),
        instead(made, size, `window.__kaspHudPictures.markerSize(${game},${size},"${row.names['w']}","${row.names['h']}")`, '"hud marker"),'),
    ];
}

// The game's own way to make a loose picture, for the new ones: handed over once, when the game's code is first run, right before one of
// its functions. The names are read where the game makes the flash of a score's sign, and where it makes a picture out of a canvas.
//     var v=rHn(0,f),w=new xR(v,A$,qR());_R(w,e),oR(w,16),w.d3l(0),l=w}
export function patchThemeMaker(code: string, warn: Warn): readonly KaspEdit[] | null {
    const flash = findShape(code, 'var «image»=«flashOf»(0,«mode»),«one»=new «picture»(«image»,«none»,«front»());«scaled»(«one»,e),«side»(«one»,16),«one».«setSolid»(0),«kept»=«one»}');
    const radar = findShape(code, 'function «get»(t){var n=t.«radar»;if(null!=n)return n;«missing»("radarVisual")}');
    const steps = findHudSteps(code);
    if (flash === null || radar === null || steps === null) {
        warn('could not find how the game makes a picture in this bundle, hud-theme-maker hook skipped');
        return null;
    }
    const { holder, make, kind } = steps;
    const text = `${HOOK}&&${HOOK}.maker(function(t){var n=${make}(new ${holder}(t));return function(){return new ${flash.names['picture']}(new ${kind}(n))}});`;
    return [{ at: radar.at, length: 0, text }];
}

// Where the new pictures hang on the parts that are more than one picture; each that is not found is left out, with a warning.
//     p=new lJ(…,cJ());_R(p,i),this.d123_1=p,_R(this,i),this.k3l(this.d123_1),this.k3l(this.z122_1),…,FFn(this)}
export function findHudHooks(code: string, names: HudNames, warn: Warn): HudHooks {
    const box = findShape(
        code,
        '«scaled»(p,i),this.«box»=p,«scaled»(this,i),this.«add»(this.«box»),this.«add»(this.«sign»),this.«add»(this.«colon»),this.«add»(this.«crystal»),this.«add»(this.«number»),«fit»(this)}',
        { add: names.add },
    );
    const drive = findDriveSign(code);
    if (box === null) warn("could not find the fund's box in this bundle, it stays the game's");
    if (drive === null) warn("could not find the overdrive's key sign in this bundle, it stays the game's");
    return { names, fund: box?.names['box'] ?? null, drive };
}
