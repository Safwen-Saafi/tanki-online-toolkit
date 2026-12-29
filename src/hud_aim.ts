// What the game shows while the player aims with some turrets (build-plan 52f): the mark on the enemy that Striker, Gauss and Terminator
// lock on, with a ring that fills round it, and Magnum's angle and power, two quarters of a ring with a number each, round the middle of the
// screen. Their sizes and colours are numbers where the game makes them, changed once while it loads. Whether they are there and how solid
// they are go through the engine (src/hud_parts.ts), as any part's, and so does the place of Magnum's two.
import type { KaspEdit } from './patch_edits';
import { findShape } from './patch_search';
import { rgbaOf, type HudChoice, type HudChoices } from './hud_choices';
import { colourOf, findHudSteps, handOver } from './hud_pictures';

type Warn = (line: string) => void;
type Found = NonNullable<ReturnType<typeof findShape>>;

// a colour as the game's own code makes one, by its class: red, green, blue and how solid, 0 to 1
const madeOf = (kind: string | undefined, colour: string): string => {
    const [red, green, blue, solid] = rgbaOf(colour);
    return `new ${kind}(${[red / 255, green / 255, blue / 255, solid].map((n) => Number(n.toFixed(4))).join(',')})`;
};
// the edit that puts `text` in the place of `game`, which stands in what was found, the first one after `after`
const instead = (found: Found, game: string, text: string, after = ''): KaspEdit => {
    const from = found.text.indexOf(after) + after.length;
    return { at: found.at + found.text.indexOf(game, from), length: game.length, text };
};

// ---- the lock mark ----

// The three turrets' marks: each its own picture, 100 by 100, with one ring for all three, 50 across and 3 thick, in gold on half a black.
//     function $Jn(){return EJn(),r$}function jJn(){return EJn(),e$}
//     function yJn(t){EJn();var n=RS().wq0(X0());return new t7t(t.c6h(n,A$,"striker aim hud"),100,50,3,$Jn(),jJn())}…
//     function EJn(){u$||(u$=!0,r$=LC(-17399),e$=new CE(0,0,0,.5))}
const LOCKS = ['striker', 'gauss', 'terminator'] as const;
const LOCK_SIZES = [100, 50, 3];
const said = (turret: string): string => `"${turret} aim hud"),`;
const findLock = (code: string): Found | null =>
    findShape(
        code,
        'function «ring»(){return «ready»(),«ringKept»}function «rest»(){return «ready»(),«restKept»}' +
            LOCKS.map(
                (turret) =>
                    `function «${turret}»(«${turret}World»){«ready»();var «${turret}Picture»=«files»().«file»(«${turret}File»());` +
                    `return new «look»(«${turret}World».«load»(«${turret}Picture»,«none»,${said(turret)}${LOCK_SIZES.join()},«ring»(),«rest»())}`,
            ).join('') +
            'function «ready»(){«done»||(«done»=!0,«ringKept»=«colour»(-17399),«restKept»=new «rgba»(0,0,0,.5))}',
    );

// Its size, how solid it is and whether it is there: the edits, or null (with a warning) when this build of the game has other code there.
// It has no place of its own: the game puts its middle on the enemy at each frame, whatever its size.
//     var n=U3t(Z3t()).z11v(nz),i=new xR(t.r1a9_1);PI(i,n,.5,.5),this.m19g_1=i,oR(G3t(this),t.s1a9_1,t.s1a9_1);var r=t.t1a9_1/2;
//     this.n19g_1=new jP(r-t.u1a9_1,r,0,0,t.v1a9_1,t.w1a9_1,20),PI(H3t(this),n,.5,.5),H3t(this).o35_1=MI()}
export function patchHudLock(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const looks = findLock(code);
    const made = findShape(
        code,
        'var «scale»=«scales»(«kinds»()).«of»(«kind»),«mark»=new «sprite»(«look».«picture»);«hang»(«mark»,«scale»,.5,.5),this.«markKept»=«mark»,' +
            '«square»(«markOf»(this),«look».«size»,«look».«size»);var «half»=«look».«across»/2;' +
            'this.«ringKept»=new «ring»(«half»-«look».«thick»,«half»,0,0,«look».«full»,«look».«empty»,20),«hang»(«ringOf»(this),«scale»,.5,.5),«ringOf»(this).«way»=«ways»()}',
    );
    if (looks === null || made === null) {
        warn('could not find the lock mark in this bundle, hud-lock hook skipped');
        return null;
    }
    const share = (choice?.place?.size ?? 100) / 100;
    const sizes = LOCK_SIZES.map((n) => Number((n * share).toFixed(2))).join();
    const edits = share === 1 || choice?.off === true ? [] : LOCKS.map((turret) => instead(looks, LOCK_SIZES.join(), sizes, said(turret)));
    if (choice?.solid === undefined && choice?.off !== true) return edits;
    const calls = [made.names['markOf'], made.names['ringOf']].map((get) => `,window.__kaspHud.part("lock",${get}(this))`).join('');
    return [...edits, { at: made.at + made.text.length - 1, length: 0, text: calls }];
}

// The ring's two colours: the edits, or null: with neither changed, or (with a warning) when this build has other code there.
export function patchHudLockRing(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const [ring, rest] = [choice?.colours?.['ring'], choice?.colours?.['rest']];
    if ((ring === undefined && rest === undefined) || choice?.off === true) return null;
    const looks = findLock(code);
    if (looks === null) {
        warn("could not find the lock mark's ring in this bundle, hud-lock-ring hook skipped");
        return null;
    }
    const { colour, rgba } = looks.names;
    return [
        ...(ring === undefined ? [] : [instead(looks, `${colour}(-17399)`, madeOf(rgba, ring))]),
        ...(rest === undefined ? [] : [instead(looks, `new ${rgba}(0,0,0,.5)`, madeOf(rgba, rest))]),
    ];
}

// Its three pictures in the player's colour: the edits, or null: with none, or (with a warning) when this build has other code there.
export function patchHudLockMarks(code: string, choices: HudChoices, warn: Warn): readonly KaspEdit[] | null {
    if (colourOf(choices, 'lock', 'target') === null) return null;
    const [looks, steps] = [findLock(code), findHudSteps(code)];
    if (looks === null || steps === null) {
        warn("could not find the lock mark's pictures in this bundle, hud-lock-marks hook skipped");
        return null;
    }
    const { look, load } = looks.names;
    return LOCKS.map((turret) => {
        const [picture, file, world] = ['Picture', 'File', 'World'].map((what) => String(looks.names[turret + what]));
        return instead(looks, String(picture), handOver('lock', String(picture), steps), `${file}());return new ${look}(${world}.${load}(`);
    });
}

// ---- Magnum's angle and power ----

// One picture with the four on it: the two numbers, and the two quarters of a ring on their own sides of the middle.
//     function _6t(t,n){II.call(this);var i=new XA(n,22,A$,_B(),A$,A$,.024999999,A$,A$,A$,2,new CE(0,0,0,.5));_R(i,t),this.n1ax_1=i;…
//     var e=new jP(tw.r1ax_1,tw.s1ax_1,1.57079635,3.1415927,LP(162,255,106,255),new CE(0,0,0,.5),tw.v1ax_1);_R(e,t),this.p1ax_1=e;…
const [ANGLE, POWER, EMPTY] = ['(162,255,106,255)', '(255,221,44,255)', '(0,0,0,.5)'];
const findMagnum = (code: string): Found | null => {
    const number = (name: string, side: string): string =>
        `var «${name}»=new «text»(«font»,22,«none»,«${side}»(),«none»,«none»,.024999999,«none»,«none»,«none»,2,new «rgba»${EMPTY});«hang»(«${name}»,«scale»),this.«${name}Kept»=«${name}»;`;
    const quarter = (name: string, from: string, colour: string, end: string): string =>
        `var «${name}»=new «arc»(«sizes».«inner»,«sizes».«outer»,${from},«bytes»${colour},new «rgba»${EMPTY},«sizes».«steps»${end});«hang»(«${name}»,«scale»),this.«${name}Kept»=«${name}»`;
    return findShape(
        code,
        'function «indicator»(«scale»,«font»){«base».call(this);' +
            number('angle', 'start') +
            number('power', 'end') +
            `${quarter('left', '1.57079635,3.1415927', ANGLE, '')};${quarter('right', '-3.1415927,-1.57079635', POWER, ',«turned»()')},«hang»(this,«scale»),`,
    );
};

// Where the game adds it to the battle screen: the edit, or null (with a warning) when this build has other code there. With a colour for
// its numbers, the two go along: the engine paints them as the clock's.
//     new _6t(p$(d$(zTn)).e132(Qb,.5,.5),t.p65(ZA())));n.y1ax(!1),a6t(this).h11t(n),this.g1ay_1=n;
export function patchHudMagnum(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const made = findMagnum(code);
    const shown =
        made === null
            ? null
            : findShape(
                  code,
                  'new «indicator»(«service»(«scales»(«kinds»)).«of»(«kind»,.5,.5),«fonts».«font»(«face»())));«one».«show»(!1),«hudOf»(this).«add»(«one»),this.«kept»=«one»;',
                  { indicator: made.names['indicator'] ?? '' },
              );
    if (made === null || shown === null) {
        warn("could not find Magnum's angle and power in this bundle, hud-magnum hook skipped");
        return null;
    }
    const one = String(shown.names['one']);
    const texts = choice?.colours?.['text'] === undefined ? '' : `,!1,[${one}.${made.names['angleKept']},${one}.${made.names['powerKept']}]`;
    return [instead(shown, one, `window.__kaspHud.part("magnum",${one}${texts})`, `.${shown.names['add']}(`)];
}

// The colours of its two quarters and of what is still empty of them: the edits, or null: with none, or (with a warning) when this build has
// other code there.
export function patchHudMagnumColours(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const [angle, power, rest] = [choice?.colours?.['angle'], choice?.colours?.['power'], choice?.colours?.['rest']];
    if ((angle ?? power ?? rest) === undefined || choice?.off === true) return null;
    const made = findMagnum(code);
    if (made === null) {
        warn("could not find the colours of Magnum's angle and power in this bundle, hud-magnum-colours hook skipped");
        return null;
    }
    const { bytes, rgba } = made.names;
    const edits: KaspEdit[] = [];
    for (const [game, colour] of [[ANGLE, angle], [POWER, power]] as const) {
        if (colour !== undefined) edits.push(instead(made, `${bytes}${game}`, madeOf(rgba, colour)));
        if (rest !== undefined) edits.push(instead(made, `new ${rgba}${EMPTY}`, madeOf(rgba, rest), `${bytes}${game},`));
    }
    return edits;
}
