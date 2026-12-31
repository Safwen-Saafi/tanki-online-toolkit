// The two alarms of the battle screen (build-plan 52f): the stripes that run along its top and its bottom while the player's tank destroys
// itself, and the row of signs that warn him of each enemy whose turret is locking on him. All of it is numbers and pictures that are changed
// once, while the game loads: no call of ours is left in a battle, but one at each beep of the warning with a theme (hudBeat).
import type { KaspEdit } from './patch_edits';
import { findShape, instead } from './patch_search';
import { HUD_POINTS, type HudChoice, type HudChoices, type HudPlace } from './hud_choices';
import { colourOf, findHudSteps, handOver } from './hud_pictures';

type Warn = (line: string) => void;
type Found = NonNullable<ReturnType<typeof findShape>>;

const short = (n: number): string => String(Number(n.toFixed(4)));
const isGone = (choice: HudChoice | undefined): boolean => choice?.off === true;
// how solid it is as a share, null for as the game has it
const shareOf = (choice: HudChoice | undefined): string | null => (choice?.solid === undefined || choice.solid === 100 ? null : short(choice.solid / 100));

// How the game shows and fades the four pictures of the stripes: the words for it are the same on every picture it has.
//     function pyt(t,n){cyt(t).e3l(n),lyt(t).e3l(n),fyt(t).e3l(n),vyt(t).e3l(n)}function myt(t,n){cyt(t).d3l(n),lyt(t).d3l(n),fyt(t).d3l(n),vyt(t).d3l(n)}
const findStripes = (code: string): Found | null => {
    const all = (method: string): string => ['shadeUp', 'stripesUp', 'shadeLow', 'stripesLow'].map((one) => `«${one}»(t).«${method}»(n)`).join();
    const getter = findShape(code, 'function «get»(t){var n=t.«kept»;if(null!=n)return n;«missing»("topStripes")}');
    if (getter === null) return null;
    return findShape(code, `function «show»(t,n){${all('seen')}}function «fade»(t,n){${all('solid')}}`, { stripesUp: getter.names['get'] ?? '' });
};

// ---- the self-destruct stripes ----

// Their height (a share of the window's; the shade behind them is twice as high, and how long a stripe is goes with it), how solid they are
// and whether they are there: the edits, or null: with none changed, or (with a warning) when this build of the game has other code there.
//     this.o15t_1=0,this.p15t_1=.05,…   this.p15t_1=dO(s,"Stripes height",this.p15t_1,0,1)
//     t.q15t_1=n,pyt(t,!0),myt(t,0),t.l15t_1=0,…   this.l15t_1=Pj(this.l15t_1,1,this.m15t_1*jT(n)),myt(this,this.l15t_1)}
export function patchHudDestroy(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const size = choice?.place?.size ?? 100;
    const share = shareOf(choice);
    if (size === 100 && share === null && !isGone(choice)) return null;
    const four = findStripes(code);
    const { show = '', fade = '' } = four?.names ?? {};
    const slide = findShape(code, '«slide»(«on»,"Stripes height",this.«height»,0,1)');
    const height = slide === null ? null : findShape(code, ',this.«run»=0,this.«height»=.05,', { height: slide.names['height'] ?? '' });
    const start = four === null ? null : findShape(code, 't.«since»=n,«show»(t,!0),«fade»(t,0),', { show, fade });
    const frame = four === null ? null : findShape(code, '=«toward»(this.«gone»,1,this.«speed»*«seconds»(n)),«fade»(this,this.«gone»)}', { fade });
    if (height === null || start === null || frame === null) {
        warn('could not find the self-destruct stripes in this bundle, hud-destroy hook skipped');
        return null;
    }
    if (isGone(choice)) return [instead(start, '!0', '!1')];
    const gone = `${fade}(this,this.${frame.names['gone']}`;
    return [
        ...(size === 100 ? [] : [instead(height, '.05', short((0.05 * size) / 100))]),
        ...(share === null ? [] : [instead(frame, gone, `${gone}*${share}`)]),
    ];
}

// Their two pictures in the player's colours, the stripe and the shade behind it: the edits, or null: with none, or (with a warning) when
// this build has other code there. The game opens both by one function: which one it has is asked by the name of its file.
//     this.j15t_1=wyt(this,yO()),this.k15t_1=wyt(this,SO());   function ayt(t){var n=t.j15t_1;if(null!=n)return n;Sj("stripesTexture")}
//     function wyt(t,n){var i=RS().wq0(n);return t.mzf().j3j().e39_1.c6h(i,!1,"suicide image")}
export function patchHudDestroyPictures(code: string, choices: HudChoices, warn: Warn, isThemed = false): readonly KaspEdit[] | null {
    if (!isThemed && colourOf(choices, 'destroy', 'stripes') === null && colourOf(choices, 'destroy', 'glow') === null) return null;
    const opened = findShape(code, 'function «open»(t,n){var «picture»=«files»().«file»(n);return t.«world»().«view»().«loader».«load»(«picture»,!1,"suicide image")}');
    const getter = findShape(code, '(t){var n=t.«stripes»;if(null!=n)return n;«missing»("stripesTexture")}');
    const made =
        opened === null || getter === null
            ? null
            : findShape(code, 'this.«stripes»=«open»(this,«stripe»()),', { open: opened.names['open'] ?? '', stripes: getter.names['stripes'] ?? '' });
    const steps = findHudSteps(code);
    if (opened === null || made === null || steps === null) {
        warn("could not find the self-destruct stripes' pictures in this bundle, hud-destroy-pictures hook skipped");
        return null;
    }
    const picture = String(opened.names['picture']);
    return [instead(opened, picture, handOver('destroy', picture, steps, `,n===${made.names['stripe']}()`), `.${opened.names['load']}(`)];
}

// ---- the target warning ----

// A sign is 72 by 72 with 10 to the next, in the window's own pixels: the game draws it by its middle, and its interface size changes
// nothing on it. The page has room for four of them (hud_editor_sums.ts).
const [SIGN, STEP] = [72, 82];

// Where the row stands, in the game's code: the point its signs are laid out from. In the middle of the screen that is the row's own middle;
// on the left side it is the middle of its first sign, on the right one of its last, so a row put there starts or ends there. `middle` and
// `high`: the middle of the window across and how high it is, as that code has them.
function rowAt({ at, x, y, size, edge }: HudPlace, middle: string, high: string): { readonly across: string; readonly down: string } {
    const [from, under] = HUD_POINTS[at];
    const sign = (SIGN * size) / 100;
    // (how far the game's own sides are from the window's: sideOf, src/hud_choices.ts)
    const side = edge === true ? '0' : `Math.max(0,${middle}-${high}*8/9)`;
    const across = from === 0.5 ? middle : from === 0 ? side : `${middle}*2-${side}`;
    return { across: `${across}+(${short(x + sign * (0.5 - from))})`, down: `${high}*${under}+(${short(y + sign * (0.5 - under))})` };
}

// Its place and size, how solid it is and whether it is there: the edits, or null: with none changed, or (with a warning) when this build has
// other code there (the game has the warning since December 2026). Its sound is not touched.
//     var e=r;e.u29(72),e.v29(72);var u=t.q14t_1,s=n.d14u_1,o=new Lzt(n.e14u_1,e);return u.g3(s,o),t.n14t_1.k3l(e),w$}
//     for(var n=IN(Nzt(t)),i=Nzt(t).g29()-t.u14t_1,r=0,e=t.q14t_1.b3().t();e.u();){var u=e.v(),s=r;r=s+1|0;var o=vj(s);
//     u.w14t_1.o4q(n+82*o-82*(t.q14t_1.b3().e1()-1|0)*.5),u.w14t_1.p4q(i)}
export function patchHudAlert(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const share = shareOf(choice);
    const place = choice?.place;
    if (place === undefined && share === null && !isGone(choice)) return null;
    const four = findStripes(code);
    const sign = findShape(
        code,
        '«one».«setWide»(72),«one».«setHigh»(72);var «signs»=t.«all»,«key»=n.«id»,«made»=new «alert»(n.«kind»,«one»);return «signs».«put»(«key»,«made»),t.«row».«add»(«one»),',
    );
    const row = findShape(
        code,
        'for(var «x»=«middle»(«box»(t)),«y»=«box»(t).«tall»()-t.«over»,«next»=0,«each»=t.«all».«values»().«walk»();«each».«more»();){' +
            'var «one»=«each».«take»(),«now»=«next»;«next»=«now»+1|0;var «count»=«number»(«now»);' +
            '«one».«sign».«setX»(«x»+82*«count»-82*(t.«all».«values»().«size»()-1|0)*.5),«one».«sign».«setY»(«y»)}',
    );
    if (four === null || sign === null || row === null) {
        warn('could not find the target warning in this bundle, hud-alert hook skipped');
        return null;
    }
    const { one, setWide, setHigh } = sign.names;
    const { seen, solid } = four.names;
    const [wideCall, highCall] = [`${one}.${setWide}(72)`, `${one}.${setHigh}(72)`];
    if (isGone(choice)) return [instead(sign, highCall, `${highCall},${one}.${seen}(!1)`)];
    const size = place?.size ?? 100;
    const side = short((SIGN * size) / 100);
    const more = share === null ? '' : `,${one}.${solid}(${share})`;
    const signs = size === 100 && more === '' ? [] : [instead(sign, `${wideCall},${highCall}`, `${one}.${setWide}(${side}),${one}.${setHigh}(${side})${more}`)];
    if (place === undefined) return signs;
    // (the box is the whole window, from 0)
    const { x, middle, box, tall, over, count } = row.names;
    const [center, high] = [`${middle}(${box}(t))`, `${box}(t).${tall}()`];
    const { across, down } = rowAt(place, center, high);
    const step = short((STEP * size) / 100);
    const [from] = HUD_POINTS[place.at];
    return [
        ...signs,
        instead(row, center, across),
        instead(row, `${high}-t.${over}`, down),
        ...(size === 100 ? [] : [instead(row, `${x}+82*${count}-82*(`, `${x}+${step}*${count}-${step}*(`)]),
        ...(from === 0.5 ? [] : [instead(row, '-1|0)*.5', `-1|0)*${from}`)]),
    ];
}

// Its signs in the player's colours: the edits, or null: with none, or (with a warning) when this build has other code there. They come from
// the game's server, one with a frame and one without for each kind of turret, and the game loads them in two loops when a battle starts.
//     for(var o=t.y87(),…,h=o.t();h.u();){var c=h.v(),l=_T(c.ql6_1,this.mzf().j3j().e39_1.c6h(c.rl6().r87()));a.g3(l.ya_1,l.za_1)}this.w14s_1=a;
//     for(…){var b=g.v(),z=_T(b.ql6_1,this.mzf().j3j().e39_1.c6h(RC(b.ol6_1).r87()));m.g3(z.ya_1,z.za_1)}this.x14s_1=m;
export function patchHudAlertPictures(code: string, choices: HudChoices, warn: Warn, isThemed = false): readonly KaspEdit[] | null {
    if (!isThemed && colourOf(choices, 'alert', 'icon') === null && colourOf(choices, 'alert', 'ground') === null) return null;
    const loop = (picture: string): Found | null =>
        findShape(
            code,
            `;«each».«more»();){var «one»=«each».«next»(),«both»=«pair»(«one».«kind»,this.«world»().«view»().«loader».«load»(${picture}));` +
                '«all».«put»(«both».«first»,«both».«second»)}this.«kept»=«all»;',
        );
    const framed = loop('«one».«icon»().«picture»()');
    const plain = loop('«need»(«one».«icon»).«picture»()');
    const steps = findHudSteps(code);
    if (framed === null || plain === null || steps === null) {
        warn("could not find the target warning's pictures in this bundle, hud-alert-pictures hook skipped");
        return null;
    }
    const [a, b] = [framed.names, plain.names];
    const [first, second] = [`${a['one']}.${a['icon']}().${a['picture']}()`, `${b['need']}(${b['one']}.${b['icon']}).${b['picture']}()`];
    return [instead(framed, first, handOver('alert', first, steps)), instead(plain, second, handOver('alert', second, steps))];
}

// ---- the warning's beat, with a theme ----

// The game beeps faster and faster while an enemy locks on, and its sign stands still until the lock is complete. A theme's sign beats with the
// beep: its red face is hot for a moment and dark until the next one (the game's two pictures of it, src/hud_theme_paint.ts). A complete lock
// blinks by the game's own code. The game's beeps tell it all: nothing of ours runs at each frame.
const HOT_MS = 90;

export interface HudBeat {
    // the game made a sign in this battle: how to give one its hot picture or its dark one
    readonly made: (battle: object, enemy: unknown, show: (enemy: unknown, isHot: boolean) => void) => void;
    // the game beeps for this enemy, and does it again after this many seconds
    readonly beep: (battle: object, enemy: unknown, seconds: number) => void;
}

export function hudBeat(warn: Warn): HudBeat {
    // (held by the battle: with it, all of it goes)
    const signs = new WeakMap<object, (enemy: unknown, isHot: boolean) => void>();
    let isBroken = false;
    const safely = (what: () => void): void => {
        if (isBroken) return;
        try {
            what();
        } catch (error) {
            isBroken = true;
            warn(`the target warning no longer beats with the beep: ${String(error)}`);
        }
    };
    const beep = (battle: object, enemy: unknown, seconds: number): void =>
        safely(() => {
            const show = signs.get(battle);
            if (show === undefined) return;
            show(enemy, true);
            setTimeout(() => safely(() => show(enemy, false)), Math.min(HOT_MS, seconds * 500));
        });
    return {
        made: (battle, enemy, show) => {
            signs.set(battle, show);
            beep(battle, enemy, 1);
        },
        beep,
    };
}

// The edits, or null (with a warning) when this build has other code there.
//     var r=i.v(),e=r.w1(),u=.001*Izt(this).fl6_1,s=u+(.001*Izt(this).gl6_1-u)*e.g14t_1,o=uy(s);
//     sy(t,$y(e.d14t_1,o))>0&&(e.d14t_1=t,this.mzf().tzc(e.h14t_1.xy())),…
//     var e=r.v();e.w1().x14t_1&&i.g3(e.v1(),e.w1())}for(var u=i.u1().t();u.u();){var s=u.v().w1(),
//     o=(t.s14t_1?Pzt(t):Mzt(t)).z2(s.v14t_1);null!=o&&(s.w14t_1.k4x_1=o)}t.s14t_1=!t.s14t_1}(this)
//     var u=t.q14t_1,s=n.d14u_1,o=new Lzt(n.e14u_1,e);return u.g3(s,o),t.n14t_1.k3l(e),w$}
export function patchHudAlertBeat(code: string, warn: Warn): readonly KaspEdit[] | null {
    const beep = findShape(
        code,
        'var «entry»=«each».«take»(),«alert»=«entry».«value»(),«slow»=.001*«data»(this).«longest»,«period»=«slow»+(.001*«data»(this).«shortest»-«slow»)*«alert».«far»,«time»=«seconds»(«period»);' +
            '«after»(t,«plus»(«alert».«last»,«time»))>0&&(«alert».«last»=t,this.«world»().«play»(«alert».«pool».«one»())),',
    );
    const blink = findShape(
        code,
        'var «entry»=«walk».«take»();«entry».«value»().«blinks»&&«list».«put»(«entry».«key»(),«entry».«value»())}for(var «each»=«list».«entries»().«iterator»();«each».«more»();){' +
            'var «one»=«each».«take»().«value»(),«next»=(t.«turn»?«framed»(t):«plain»(t)).«get»(«one».«kind»);null!=«next»&&(«one».«sign».«texture»=«next»)}t.«turn»=!t.«turn»}(this)',
    );
    const { framed = '', plain = '', get = '', put = '', key = '', kind = '', sign = '', texture = '', blinks = '' } = blink?.names ?? {};
    const made = blink === null ? null : findShape(code, 'var «signs»=t.«all»,«enemy»=n.«id»,«alert»=new «Alert»(n.«kind»,«one»);return «signs».«put»(«enemy»,«alert»),t.«row».«add»(«one»),', { put });
    if (beep === null || blink === null || made === null) {
        warn("could not find the target warning's beep in this bundle, hud-alert-beat hook skipped");
        return null;
    }
    const { entry, alert, last, world, period } = beep.names;
    const { signs, all, enemy, alert: added } = made.names;
    const [kept, noted] = [`${signs}.${put}(${enemy},${added}),`, `${alert}.${last}=t,`];
    const show = `function(n,i){var r=t.${all}.${get}(n);if(null!=r&&!r.${blinks}){var e=(i?${framed}(t):${plain}(t)).${get}(r.${kind});null!=e&&(r.${sign}.${texture}=e)}}`;
    return [
        instead(made, kept, `${kept}window.__kaspHudBeat.made(t.${world}(),${enemy},${show}),`),
        instead(beep, noted, `${noted}window.__kaspHudBeat.beep(this.${world}(),${entry}.${key}(),${period}),`),
    ];
}
