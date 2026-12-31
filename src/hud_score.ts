// Where the game puts the score on the battle screen (build-plan 52d): one class for every mode, with a half on each side of the clock.
// A half and the clock put their pictures there one by one, once, when the battle starts. One call of ours before that hands the parts
// the player changed to the engine (src/hud_parts.ts); the game's own code there stays as it is.
// With them go the signs of the points (52f), a letter with a ring round it: in Control Points one row beside each half with the points
// its side holds, and one under the clock with the free ones; a mode with one point at a time has only that last row. The game makes a
// sign for each of the eight letters of each row before the score itself, and shows the ones it needs.
import type { KaspEdit } from './patch_edits';
import { findShape } from './patch_search';
import type { HudPartName } from './hud_choices';

// the left half is the blue team's, or the player's own score in deathmatch
export const HUD_SCORE = ['scoreBlue', 'barBlue', 'clock', 'barRed', 'scoreRed'] as const satisfies readonly HudPartName[];

// The edit for these parts, or null (with a warning) when this build of the game has other code there. Each method that puts something on
// the screen stands right before the one that takes it off again, and is found with it.
//     y$(KGn).v1hk=function(t){this.n1hk_1.v1hk(t),this.o1hk_1.v1hk(t),this.p1hk_1.v1hk(t)},y$(KGn).w1hk=function(t){this.n1hk_1.w1hk(t),…
export function patchHudScore(code: string, changed: ReadonlySet<HudPartName>, warn: (line: string) => void): readonly KaspEdit[] | null {
    const parts = HUD_SCORE.filter((name) => changed.has(name));
    if (parts.length === 0) return null;
    const skip = (what: string): null => {
        warn(`could not find ${what} in this bundle, hud-score hook skipped`);
        return null;
    };
    const score = findShape(
        code,
        '«proto»(«score»).«on»=function(t){this.«left».«on»(t),this.«right».«on»(t),this.«clock».«on»(t)},' +
            '«proto»(«score»).«off»=function(t){this.«left».«off»(t),this.«right».«off»(t),this.«clock».«off»(t)}'
    );
    if (score === null) return skip('the score');
    const { proto, on, off, left, right, clock } = score.names;
    const known = { proto, on, off };

    const pictures = new Map<HudPartName, readonly string[]>();
    if (parts.some((name) => name !== 'clock')) {
        const half = findShape(
            code,
            '«proto»(«half»).«on»=function(t){t.«add»(this.«bar»),t.«add»(this.«ground»),t.«add»(this.«number»),t.«add»(this.«sign»);' +
                'var n=this.«flash»;null==n||t.«add»(n),t.«add»(this.«filling»)},«proto»(«half»).«off»=function(t){',
            known
        );
        if (half === null) return skip('the two halves of the score');
        const { bar, ground, number, sign, flash, filling } = half.names;
        for (const [side, field] of [['Blue', left], ['Red', right]] as const) {
            // the ground first: it is as big as the whole part
            pictures.set(`score${side}`, [ground, number, sign, flash].map((one) => `this.${field}.${one}`));
            pictures.set(`bar${side}`, [bar, filling].map((one) => `this.${field}.${one}`));
        }
    }
    if (parts.includes('clock')) {
        // two texts, or one number in a battle with no time limit
        const time = findShape(
            code,
            '«proto»(«time»).«on»=function(t){t.«add»(this.«minutes»),t.«add»(this.«seconds»)},' +
                '«proto»(«time»).«off»=function(t){t.«remove»(this.«minutes»),t.«remove»(this.«seconds»),',
            known
        );
        const count = findShape(code, '«proto»(«count»).«on»=function(t){t.«add»(this.«number»)},«proto»(«count»).«off»=function(t){t.«remove»(this.«number»)}', known);
        if (time === null || count === null) return skip('the clock');
        pictures.set('clock', [time.names['minutes'], time.names['seconds'], count.names['number']].map((one) => `this.${clock}.${one}`));
    }
    // (nothing goes along with a bar)
    const withSigns = parts.some((name) => name !== 'barBlue' && name !== 'barRed');
    const signs = withSigns ? pointSigns(code, score.names) : null;
    if (withSigns && signs === null) warn("could not find the signs of the points in this bundle, they stay at the game's place");
    const calls = parts.map((name) => {
        const row = signs?.rows[name];
        return `window.__kaspHud.score("${name}",[${pictures.get(name)?.join() ?? ''}]${row === undefined ? '' : `,kaspSigns(${row})`});`;
    });
    return [{ at: score.at + score.text.indexOf('{') + 1, length: 0, text: (signs?.list ?? '') + calls.join('') }];
}

// The points' signs, by the names of the score's class: `list` makes a function that gives all of a row's, which the game keeps by their
// letters, and `rows` is the row that goes with each part, nothing in a mode without points. Null when this build has other code there.
//     y$(HGn).m4q=function(t,n){y$(KGn).m4q.call(this,t,n),this.o1hm_1.m4q(this.n1hk_1.c1hq_1,n),this.p1hm_1.m4q(this.o1hk_1.c1hq_1,n),this.q1hm_1.m4q(this.p1hk_1.p1hq(),n)}
function pointSigns(code: string, known: Readonly<Record<string, string>>): { readonly list: string; readonly rows: Readonly<Partial<Record<HudPartName, string>>> } | null {
    const start = '=function(t,n){«proto»(«score»).«lay».call(this,t,n),';
    const free = '.«lay»(this.«clock».«under»(),n)}';
    const three = findShape(
        code,
        `«proto»(«points»).«lay»${start}this.«blue».«lay»(this.«left».«beside»,n),this.«red».«lay»(this.«right».«beside»,n),this.«free»${free}`,
        known
    );
    const one = three === null ? null : findShape(code, `«proto»(«point»).«lay»${start}this.«only»${free}`, { ...known, lay: three.names.lay, under: three.names.under });
    const row = findShape(
        code,
        '«proto»(«row»).«show»=function(t){for(var n=this.«signs».«all»().«walk»();n.«more»();)n.«next»().«seen»(t)},' +
            '«proto»(«row»).«fill»=function(t,n,i){var r=«of»(this.«signs»,new «letter»(t));r.«share»=n,r.«speed»=i}',
        known
    );
    if (three === null || one === null || row === null) return null;
    const { signs, all, walk, more, next } = row.names;
    return {
        list: `var kaspSigns=function(t){var n=[];if(t)for(var i=t.${signs}.${all}().${walk}();i.${more}();)n.push(i.${next}());return n};`,
        rows: { scoreBlue: `this.${three.names.blue}`, scoreRed: `this.${three.names.red}`, clock: `this.${three.names.free}||this.${one.names.only}` },
    };
}
