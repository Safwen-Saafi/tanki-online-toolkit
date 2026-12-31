// The figures of a full theme, runes or letters of ice (build-plan 52h). The battle writes all its texts with one font: a grey picture with every letter
// and a table that says where each is. Where the game makes it, once, it is given a copy of that picture with our runes (runes.png) under its
// own letters, and a second font on the same picture whose table has ours in the place of 0 to 9, A to Z and a few signs. The parts that write
// numbers and keys get the second one; the names, the kill log and the chat keep the first. Nothing of this runs while the game draws.
import type { HudThemeStyle } from './hud_theme_choices';
import type { KaspEdit } from './patch_edits';
import { findShape, instead } from './patch_search';
import { findHudSteps, type HudHeld } from './hud_pictures';

type Warn = (line: string) => void;

// runes.png is made as the game's letters are: 64 pixels a letter, and each pixel says how far it is from the letter's edge, 32 pixels from
// black to white. Cells of 74 by 80, 17 in a row, in this order; how far each letter goes on is the theme's to say (`next`, 40 at most), and
// its picture is that and 17 more on each side (the game's numbers are 39 each: ours are about as wide).
const EM = 64;
const REACH = 32;
const LETTERS = '0123456789%:.,-+/ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const [CELL, ROW, COLUMNS, AROUND, HIGH] = [74, 80, 17, 17, 79];

// Our lines for the game's table: a later line of a letter counts, so they go after its own. `top`: where our picture starts in the copy.
// The small letters are the same runes. `steady`: the 1 takes as much room as the other figures and stands in its middle, as in the game's own
// letters, so a text of figures is always as wide.
export function runeLines(top: number, { all, but }: HudThemeStyle['next'], steady = false): string {
    return [...LETTERS]
        .flatMap((letter, n) => {
            const next = but[letter] ?? all;
            const room = steady && letter === '1' ? all - next : 0;
            const where = `x=${(n % COLUMNS) * CELL} y=${top + Math.floor(n / COLUMNS) * ROW} width=${next + 2 * AROUND} height=${HIGH} xoffset=${Math.floor(room / 2) - AROUND} yoffset=2 xadvance=${next + room}`;
            return [...new Set([letter, letter.toLowerCase()])].map((one) => `id=${one.charCodeAt(0)} ${where}\n`);
        })
        .join('');
}

export interface HudRunes {
    // In the place of the game's own making of its font: `picture` its letters, `table` their places, with its steps to a picture's holder and
    // from a canvas to a loaded picture. Gives back the font for everything else.
    readonly font: <P extends object, F extends object>(
        picture: P,
        table: string,
        size: number,
        reach: number,
        open: (picture: P) => HudHeld,
        load: (canvas: HTMLCanvasElement) => P,
        make: (picture: P, table: string) => F,
    ) => F;
    // The font with the runes, for the one the game has; what it got when there are none. `steady`: the clock's, whose figures are all as wide.
    readonly runes: <F extends object>(font: F, steady?: boolean) => F;
}

// `image`: the field of the game's holder with the picture itself. `texture`: the font's field with what the graphics card gets, shared by
// the two fonts, or null when this build of the game has other code there: no runes then.
export function hudRunes(image: string, file: HTMLImageElement | undefined, next: HudThemeStyle['next'], texture: string | null, warn: Warn): HudRunes {
    const fonts = new WeakMap<object, { readonly runes: object; readonly steady: object }>();
    return {
        font(picture, table, size, reach, open, load, make) {
            try {
                if (texture === null) throw new Error("the font's code is another one now");
                if (size !== EM || reach !== REACH) throw new Error(`its letters are made another way now (${size}, ${reach})`);
                if (file === undefined || !file.complete || file.naturalWidth === 0) throw new Error('the file is not loaded');
                const letters = open(picture)[image] as HTMLImageElement;
                const canvas = document.createElement('canvas');
                canvas.width = letters.width;
                canvas.height = letters.height + file.height;
                if (file.width > canvas.width) throw new Error('no room beside its letters');
                // (kept in the normal memory: it goes to the graphics card once)
                const on = canvas.getContext('2d', { willReadFrequently: true });
                if (on === null) throw new Error('no canvas');
                on.drawImage(letters, 0, 0);
                on.drawImage(file, 0, letters.height);
                const both = load(canvas);
                const plain = make(both, table);
                const shared = Object.getOwnPropertyDescriptor(plain, texture);
                if (shared === undefined) throw new Error("the font's picture is not where it was");
                const own = (steady: boolean) => Object.defineProperty(make(both, `${table}\n${runeLines(letters.height, next, steady)}`), texture, shared);
                fonts.set(plain, { runes: own(false), steady: own(true) });
                return plain;
            } catch (error) {
                warn(`the theme's figures could not be used, the game's stay: ${String(error)}`);
                return make(picture, table);
            }
        },
        runes: <F extends object>(font: F, steady = false): F => (fonts.get(font)?.[steady ? 'steady' : 'runes'] as F | undefined) ?? font,
    };
}

const HOOK = 'window.__kaspHudTheme';

// The font's field with what goes to the graphics card.
//     function Qx(t,n,i,r,e){e=e===Os?0:e,this.s64_1=i,this.t64_1=r,this.u64_1=e,this.v64_1=new Oj(t,!1),this.w64_1=new $E;for(…
export const findFontTexture = (code: string): string | null =>
    findShape(code, '(t,n,i,r,e){e=e===«none»?0:e,this.«size»=i,this.«base»=r,this.«reach»=e,this.«texture»=new «kind»(t,!1),this.«letters»=new «table»;for(')?.names['texture'] ?? null;

// Where the game makes its font.
//     var t=RS().wq0(PS()),n=new W6(RS().yq0(MS()),t.b65_1),i=n.i110();return new NS(t,i,n.g110_1,n.g110_1,n.h110_1)}
export function patchThemeFont(code: string, warn: Warn): readonly KaspEdit[] | null {
    const made = findShape(
        code,
        'var t=«files»().«picture»(«letters»()),n=new «reader»(«files»().«text»(«table»()),t.«tall»),i=n.«read»();return new «font»(t,i,n.«size»,n.«size»,n.«reach»)}',
    );
    const steps = findHudSteps(code);
    if (made === null || steps === null) {
        warn('could not find where the game makes its font in this bundle, hud-theme-font hook skipped');
        return null;
    }
    const { font, size, reach } = made.names;
    const { held, make, holder } = steps;
    const own = `new ${font}(t,i,n.${size},n.${size},n.${reach})`;
    const ways = `function(t){return t.${held}()},function(t){return ${make}(new ${holder}(t))},function(t,i){return ${own}}`;
    return [instead(made, own, `${HOOK}.font(t,i,n.${size},n.${reach},${ways})`)];
}

// The parts that get the runes: each asks for the font when it is made, between ‹ and ›, with ¹ after it for the steady
// figures (the row's, as the game has it since December 2026, with the emoji button).
//     r=function(t){var n=t.a12c_1;if(null!=n)return n;Sj("fontTextures")}(t).p65(ZA()),e=t.mzf(),u=q_t().g12c_1,…
//     this.n1hk_1=new hHn(ZGn(),i,u,r.p65(ZA()),n,o,_),…,s=e.ec2_1>0?new fHn(n,this.m1hk_1,r.p65(ZA()),24,16,2,…
//     this.i1hs_1=new XA(this.g1hs_1.p65(ZA()),r,""+n,A$,A$,A$,o,A$,A$,A$,u,s),_R(this.i1hs_1,t),
//     (function(t){var n=t.q121_1;if(null!=n)return n;Sj("fontTextures")}(this).p65(ZA()),function(t){var n=t.r121_1;…Sj("batchedUI")}(this)),
//     new _6t(p$(d$(zTn)).e132(Qb,.5,.5),t.p65(ZA())));
//     return t.q12v(r,n.t1i0_1.p65(ZA()),n.w1i0_1,n.u1i0_1,e,u,n.x1i0_1,n.y1i0_1),
const MARKS = /[‹›¹]/g;
const ASKS = '.«font»(«face»())';
const FONTS = 'function(t){var n=t.«fonts»;if(null!=n)return n;«missing»("fontTextures")}';
const half = (side: string): string => `this.«${side}Half»=new «half»(«${side}»(),i,u,‹r${ASKS}›,n,«bar»,«score»),`;
const PLACES: Readonly<Record<string, string>> = {
    "the row's buttons": `r=‹${FONTS}(t)${ASKS}›,e=t.«scene»(),u=«service»().«kept»,`,
    'the score': `${half('blue')}${half('red')}s=e.«limit»>0?new «timed»(n,this.«clock»,‹r${ASKS}›¹,24,16,2,`,
    'the clock with no time limit': `this.«number»=new «text»(‹this.«fonts»${ASKS}›¹,r,""+n,«none»,«none»,«none»,«bold»,«none»,«none»,«none»,u,s),«scaled»(this.«number»,t),`,
    'the fund': `,‹${FONTS}(this)${ASKS}›,function(t){var n=t.«batched»;if(null!=n)return n;«missing»("batchedUI")}(this)),`,
    "Magnum's numbers": `new «numbers»(«service»(«scales»(«kinds»)).«of»(«kind»,.5,.5),‹«fonts»${ASKS}›)`,
    'the overdrive': `return t.«make»(r,‹n.«fonts»${ASKS}›,n.«a»,n.«b»,e,u,n.«c»,n.«d»),`,
};

export function patchThemeRunes(code: string, warn: Warn): readonly KaspEdit[] | null {
    const edits = Object.entries(PLACES).flatMap(([place, shape]) => {
        const found = findShape(code, shape.replace(MARKS, ''));
        if (found === null) {
            warn(`could not find where the font goes to ${place} in this bundle, the game's figures stay there`);
            return [];
        }
        // the same words as in the game's code, with our signs still in them
        const words = shape.replace(/«(\w+)»/g, (_, role: string) => found.names[role] ?? '');
        return [...words.matchAll(/‹([^›]+)›(¹?)/g)].map(({ index, 1: asks = '', 2: steady }): KaspEdit => ({
            at: found.at + words.slice(0, index).replace(MARKS, '').length,
            length: asks.length,
            text: `${HOOK}.runes(${asks}${steady === '' ? '' : ',!0'})`,
        }));
    });
    return edits.length === 0 ? null : edits;
}
