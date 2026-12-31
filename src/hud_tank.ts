// The parts round the player's tank (build-plan 52d): his own health bar, his reload bar and the row of active effects. The game has two ways
// to show them: on the bottom middle of the screen, or, in its centred layout, round the tank and going with it. These edits hand them to
// the engine (src/hud_parts.ts) where the game makes them, and write the bars' colours and the side the effects' row starts from into the
// game's code, once, while the game loads. The effects' rings get their colours in src/hud_buttons.ts, and their pictures in
// src/hud_pictures.ts.
import type { KaspEdit } from './patch_edits';
import { findShape, instead } from './patch_search';
import { HUD_POINTS, rgbaOf, type HudChoice, type HudChoices } from './hud_choices';
import { THEME_EFFECT } from './hud_designs';
import { colourOf, findHudSteps, handOver } from './hud_pictures';

// ---- the health bar ----

// The player's own health bar. Its two colours are in an object of its own, read by nothing else (the bars over the tanks take the team
// colours from another one), as plain numbers: the bar #33bbff, then its empty part #303030.
//     function kJn(){i$=this,this.k1i5_1=new H$(d$(zTn),null),this.l1i5_1=LC(3390463),this.m1i5_1=LC(3158064),this.n1i5_1=1,this.o1i5_1=2}
const HEALTH_NUMBERS = { fill: '(3390463)', rest: '(3158064)' } as const;
export const healthLooks = (code: string): ReturnType<typeof findShape> =>
    findShape(
        code,
        `function «holder»(){«cell»=this,this.«service»=new «lazy»(«key»(«type»),null),this.«fill»=«colour»${HEALTH_NUMBERS.fill},` +
            `this.«rest»=«colour»${HEALTH_NUMBERS.rest},this.«one»=1,this.«two»=2}function «looks»(){return null==«cell»&&new «holder»,«cell»}`
    );

// The code that makes it.
const healthMade = (code: string, looks: Readonly<Record<string, string>>): ReturnType<typeof findShape> =>
    findShape(
        code,
        'n=new «paint»((t=this).«world»().«engine»(),«looks»().«fill»,«looks»().«rest»,«dots»()),' +
            'r=(i=t.«centred»?new «triple»(«service»(«looks»()).«scaling»(«whole»,0,0),«wide»(),«tall»()):' +
            'new «triple»(«service»(«looks»()).«scaling»(«low»,.5,1),«wider»(),«taller»())).«first»(),e=i.«second»(),u=i.«third»(),' +
            't.«kept»=new «bar»(e,u,n,«blend»()),«pin»(«get»(t),r),«get»(t).«show»(!1),«hudOf»(t).«add»(«get»(t));',
        { looks: looks['looks'] ?? '', fill: looks['fill'] ?? '', rest: looks['rest'] ?? '' }
    );

// how solid each of the two colours is, 0 to 1
const solidOf = (colours: Readonly<Record<string, string>>): { readonly fill: number; readonly rest: number } => {
    const solid = (colour: string | undefined): number => (colour === undefined ? 1 : rgbaOf(colour)[3]);
    return { fill: solid(colours['fill']), rest: solid(colours['rest']) };
};
// a colour as the game's code writes one
const numberOf = (colour: string): string => `(${parseInt(colour.slice(1, 7), 16)})`;

// Its colours: the edits, or null (with a warning) when this build has other code there.
export function patchHudHealthColours(code: string, colours: Readonly<Record<string, string>>, warn: (line: string) => void): readonly KaspEdit[] | null {
    const looks = healthLooks(code);
    if (looks === null) {
        warn("could not find the player's own health bar's colours in this bundle, hud-health-colour hook skipped");
        return null;
    }
    const numbers = (['fill', 'rest'] as const).flatMap((name) => {
        const [colour, number] = [colours[name], HEALTH_NUMBERS[name]];
        return colour === undefined ? [] : [{ at: looks.at + looks.text.indexOf(number), length: number.length, text: numberOf(colour) }];
    });
    const solid = solidOf(colours);
    if (solid.fill === 1 && solid.rest === 1) return numbers;
    const made = healthMade(code, looks.names);
    const start = `new ${made?.names['paint']}(`;
    const from = made?.text.indexOf(start) ?? -1;
    const text = made?.text.slice(from, made.text.indexOf(',r=(i=', from)) ?? '';
    const faint = made === null ? null : faintPaint(code, made.names['paint'] ?? '', text, solid);
    if (made === null || faint === null) {
        warn("could not find how the player's own health bar is painted in this bundle, its colours cannot be seen through");
        return numbers;
    }
    return [...numbers, { at: made.at + from, length: text.length, text: faint }];
}

// The bar's paint takes only red, green and blue from the two colours, and how solid the whole bar is (s) for both. When one of them can be
// seen through, this bar alone gets its own copy of the game's method with that in it: the bars over the tanks have the same paint.
//     y$(Qht).c12x=function(t,n,i,r,e,u,s,o,_,a){…WP(h.u4h_1,c,this.z12w_1.l2r_1,this.z12w_1.m2r_1,this.z12w_1.n2r_1,s),o.v3v(a);…
// The code that makes the paint (`made`) with that method, or null when this build paints a bar another way.
function faintPaint(code: string, paint: string, made: string, { fill, rest }: { readonly fill: number; readonly rest: number }): string | null {
    const method = findShape(
        code,
        '(«paint»).«draw»=function(t,n,i,r,e,u,s,«on»,«view»,a){var h=this.«shader».«ready»();«on».«use»(h);var c=«on».«gl»;' +
            '«two»(h.«size»,c,«view».«screen».«w»(),«view».«screen».«h»()),«one»(h.«part»,c,1),«three»(h.«at»,c,t,n,i),«two»(h.«box»,c,r,e),' +
            '«four»(h.«colour»,c,this.«rest».«r»,this.«rest».«g»,this.«rest».«b»,s),«on».«go»(a);var «in»=e*this.«edge»/2;' +
            '«one»(h.«part»,c,u),«three»(h.«at»,c,t+«in»,n+«in»,i),«two»(h.«box»,c,r-2*«in»,e-2*«in»),' +
            '«four»(h.«colour»,c,this.«fill».«r»,this.«fill».«g»,this.«fill».«b»,s),«on».«go»(a)}',
        { paint }
    );
    if (method === null) return null;
    const { draw, b } = method.names;
    const [first, second, end] = method.text.slice(method.text.indexOf('function(')).split(`.${b},s)`);
    return second === undefined || end === undefined ? null : `Object.assign(${made},{${draw}:${first}.${b},s*${rest})${second}.${b},s*${fill})${end}})`;
}

// The bar itself, where the game makes it and adds it to the battle screen: the edit, or null (with a warning) when this build has other
// code there. The game makes it one way in its normal layout, on the bottom middle, and another in the centred one, where it then follows
// the tank; the yes/no it asks for that goes with the bar.
//     r=(i=t.r17s_1?new SM(gJn(qJn()).e132(Zb,0,0),BYn(),UYn()):new SM(gJn(qJn()).e132(Qb,.5,1),DYn(),LYn())).ab(),e=i.bb(),u=i.un(),
//     t.q17s_1=new hht(e,u,n,KP()),_R(zJn(t),r),zJn(t).e3l(!1),bJn(t).h11t(zJn(t));
export function patchHudHealth(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const looks = healthLooks(code)?.names;
    const shown = looks === undefined ? null : healthMade(code, looks);
    if (shown === null) {
        warn("could not find the player's own health bar in this bundle, hud-health hook skipped");
        return null;
    }
    const bar = `${shown.names.get}(t)`;
    const text = `window.__kaspHud.part("health",${bar},t.${shown.names.centred})`;
    return [{ at: shown.at + shown.text.length - `${bar});`.length, length: bar.length, text }];
}

// ---- the reload bar ----

// The code that makes its paint: the health bar's kind, in a yellow the whole game shares. The layout it asks for is 1 for the centred one.
const reloadMade = (code: string): ReturnType<typeof findShape> =>
    findShape(code, 'switch(t.«kept»=new «paint»(t.«world»().«engine»(),«colours»().«yellow»,«colour»(3158064),«dots»()),«layout»(t).«order»){case 0:case 2:');

// The bar, where the game adds it to the battle screen: the edit, or null (with a warning) when this build has other code there.
//     switch(t.x17s_1=new Qht(t.mzf().j3j(),kC().y2q_1,LC(3158064),GYn()),MLt(t).k3_1){case 0:case 2:…;break;case 1:…}…
//     _R(u,e),u.d12x(n),PLt(t).h11t(u),t.w17s_1=u}
export function patchHudReload(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const made = reloadMade(code);
    const shown = made === null ? null : findShape(code, '«pin»(«bar»,«by»),«bar».«fill»(n),«hudOf»(t).«add»(«bar»),t.«shown»=«bar»}');
    if (made === null || shown === null) {
        warn('could not find the reload bar in this bundle, hud-reload hook skipped');
        return null;
    }
    const { bar, add } = shown.names;
    const before = `(t).${add}(`;
    const text = `window.__kaspHud.part("reload",${bar},${made.names['layout']}(t).${made.names['order']}===1)`;
    return [{ at: shown.at + shown.text.indexOf(`${before}${bar})`) + before.length, length: String(bar).length, text }];
}

// Its colours: the edit, or null (with a warning) when this build has other code there. The shared yellow is not changed: this bar gets a
// colour of its own.
export function patchHudReloadColours(code: string, colours: Readonly<Record<string, string>>, warn: (line: string) => void): readonly KaspEdit[] | null {
    const made = reloadMade(code);
    if (made === null) {
        warn("could not find the reload bar's colours in this bundle, hud-reload-colour hook skipped");
        return null;
    }
    const { paint, colours: shared, yellow, colour } = made.names;
    const from = made.text.indexOf(`new ${paint}(`);
    const game = made.text.slice(from, made.text.indexOf(`,${made.names['layout']}(t)`));
    const [fill, rest] = [colours['fill'], colours['rest']];
    let ours = game;
    if (fill !== undefined) ours = ours.replace(`${shared}().${yellow}`, () => `${colour}${numberOf(fill)}`);
    if (rest !== undefined) ours = ours.replace(`${colour}(3158064)`, () => `${colour}${numberOf(rest)}`);
    const solid = solidOf(colours);
    const faint = solid.fill === 1 && solid.rest === 1 ? ours : faintPaint(code, paint ?? '', ours, solid);
    if (faint === null) warn('could not find how the reload bar is painted in this bundle, its colours cannot be seen through');
    return [{ at: made.at + from, length: game.length, text: faint ?? ours }];
}

// ---- the active effects ----

// Where the game makes them, all of them once a battle: the edits, or null (with a warning) when this build has other code there. Its row
// is laid out anew at each frame, always from its middle; for one that hangs on a side of the screen the row starts or ends there instead,
// but not in the centred layout, whose two rows are laid out by the same code.
//     o=new Mct(n,u.w1(),s.a12j_1,wLt(t,s).uiz_1,s.c133(),wLt(t,s).qiz_1);o.e3l(!1);
//     function dLt(t,n,i,r,e,u,s){for(var o=function(t,n){for(var i=-7,r=n.t();r.u();)r.v().b3l()&&(i+=37);return-i/2}(0,r),…
//     this.i17t_1?this.j17t_1||this.k17v():dLt(0,IN(cLt(i=this)),cLt(i).g29()+FYn(),XD(i.f17t_1,i.e17t_1).b3(),-54,IN(cLt(i)),cLt(i).g29())}
export function patchHudEffects(code: string, choice: HudChoice | undefined, warn: (line: string) => void): readonly KaspEdit[] | null {
    const made = findShape(
        code,
        '«one»=new «effect»(n,«file».«value»(),«type».«ring»,«about»(t,«type»).«kind»,«type».«disc»(),«about»(t,«type»).«blinks»);«one».«show»(!1);'
    );
    const pictures =
        made === null
            ? null
            : findShape(
                  code,
                  '(«effect»).«put»=function(t,n){this.«icon».«at»(t,n,.5),this.«arc».«at»(t+1,n+1,.5),this.«icon».«pointX»=this.«pointX»,this.«icon».«pointY»=this.«pointY»,' +
                      'this.«arc».«pointX»=this.«pointX»,this.«arc».«pointY»=this.«pointY»}',
                  { effect: made.names['effect'] ?? '' }
              );
    const laid = findShape(
        code,
        'this.«centred»?this.«tank»||this.«alone»():«lay»(0,«half»(«screen»(i=this)),«screen»(i).«tall»()+«low»(),«both»(i.«under»,i.«over»).«all»(),-54,«half»(«screen»(i)),«screen»(i).«tall»())}'
    );
    const row =
        laid === null
            ? null
            : findShape(code, 'function «lay»(t,n,i,r,e,u,s){for(var «from»=function(t,n){for(var i=-7,r=n.«all»();r.«more»();)r.«next»().«seen»()&&(i+=37);return-i/2}(0,r),', {
                  lay: laid.names['lay'] ?? '',
              });
    if (made === null || pictures === null || laid === null || row === null) {
        warn('could not find the active effects in this bundle, hud-effects hook skipped');
        return null;
    }
    const { one, type, disc } = made.names;
    const { icon, arc } = pictures.names;
    const call = `window.__kaspHud.effect(${one}.${icon},${one}.${arc},t.${laid.names['centred']},${type}.${disc}());`;
    const edits: KaspEdit[] = [{ at: made.at + made.text.length, length: 0, text: call }];
    const [across] = HUD_POINTS[choice?.place?.at ?? 'bottom'];
    if (across === 0.5 || choice?.off === true) return edits;
    const [call0, start] = [`${laid.names['lay']}(0,`, 'return-i/2}(0,r)'];
    edits.push({ at: laid.at + laid.text.indexOf(call0) + call0.length - '0,'.length, length: 1, text: '1' });
    edits.push({ at: row.at + row.text.indexOf(start), length: start.length, text: `return t?${across === 0 ? '0' : '-i'}:-i/2}(t,r)` });
    return edits;
}

// A theme's bigger icons with their thick ring (THEME_EFFECT): only other numbers where the game makes an effect and where it lays the row out,
// so a battle has nothing more to do. The row keeps its middle, and each icon the side of it that is towards the bars; over the bars at the
// bottom of the screen it stands `up` higher, but not round the tank, where a theme draws nothing round them. An effect with no time
// (the game hides its ring) shows a full one: an empty black round would say it is used up. The edits, or null (with a warning) when this
// build has other code there.
//     function Mct(t,n,i,r,e,u){…oR(this.d134_1,Pct().w134_1.i4t_1,Pct().w134_1.j4t_1),this.u29(this.d134_1.h29()),this.v29(this.d134_1.g29());
//     var s=this.y133_1?0:this.d134_1.g29()/2-3-1;this.c134_1=new jP(s,this.d134_1.g29()/2-1,-3.1415927,3.1415927,i,A$,20,YP(),3,this.y133_1),…
//     case 2:this.c134_1.s60_1=1,this.c134_1.e3l(!1);break;case 1:this.c134_1.s60_1=i/100}
//     for(…){var a=_.v();a.b3l()&&(a.i4o_1=u,a.j4o_1=s,a.e135(n+o-(a.h29()-30)/2,i+e-(a.g29()-30)/2),o+=37)}}
export function patchHudEffectRings(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const made = findShape(
        code,
        '«sized»(this.«icon»,«numbers»().«side».«w»,«numbers»().«side».«h»),this.«setW»(this.«icon».«wide»()),this.«setH»(this.«icon».«tall»());' +
            'var s=this.«disc»?0:this.«icon».«tall»()/2-3-1;this.«arc»=new «ring»(s,this.«icon».«tall»()/2-1,-3.1415927,3.1415927,i,«none»,20,«turned»(),3,this.«disc»)'
    );
    const { icon = '', arc = '', wide = '', tall = '' } = made?.names ?? {};
    const put = made === null ? null : findShape(code, '.«put»=function(t,n){this.«icon».«at»(t,n,.5),this.«arc».«at»(t+1,n+1,.5),', { icon, arc });
    const lasting = made === null ? null : findShape(code, 'case 2:this.«arc».«left»=1,this.«arc».«show»(!1);break;case 1:this.«arc».«left»=i/100}', { arc });
    const row =
        put === null
            ? null
            : findShape(
                  code,
                  'for(var i=-7,r=n.«all»();r.«more»();)r.«next»().«seen»()&&(i+=37);return-i/2}(0,r),«each»=r.«all»();«each».«more»();){var «one»=«each».«next»();' +
                      '«one».«seen»()&&(«one».«x»=u,«one».«y»=s,«one».«put»(n+«from»-(«one».«wide»()-30)/2,i+e-(«one».«tall»()-30)/2),«from»+=37)}}',
                  { put: put.names['put'] ?? '', wide, tall }
              );
    if (made === null || put === null || lasting === null || row === null) {
        warn('could not find how the active effects are drawn in this bundle, hud-theme-effects hook skipped');
        return null;
    }
    const { side, gap, inner, outer, steps, soft, up } = THEME_EFFECT;
    const { numbers, side: sizes, w, h, none, turned } = made.names;
    const { one, from } = row.names;
    const [step, middle] = [side + gap, side / 2 - outer];
    return [
        instead(made, `${numbers}().${sizes}.${w},${numbers}().${sizes}.${h}`, `${side},${side}`),
        instead(made, `this.${icon}.${tall}()/2-3-1`, String(inner)),
        instead(made, `this.${icon}.${tall}()/2-1,`, `${outer},`, `(s,`),
        instead(made, `20,${turned}(),3,`, `${steps},${turned}(),${soft},`, `i,${none},`),
        instead(put, 't+1,n+1', `t+${Number(middle.toFixed(3))},n+${Number(middle.toFixed(3))}`),
        instead(lasting, '(!1)', '(!0)'),
        // (the game's row is 30 wide with one effect in it: its icons stand out of it on both sides)
        instead(row, 'i=-7', `i=${30 - step}`),
        instead(row, 'i+=37', `i+=${step}`),
        // (the line it is laid out from, i, is over the window's lower side, s, at the bottom of the screen, and both are the tank's point round it)
        instead(row, `(${one}.${tall}()-30)/2`, `(e<0?i<s?${side - 31 + up}:${side - 31}:1)`, 'i+e-'),
        instead(row, `${from}+=37`, `${from}+=${step}`),
    ];
}

// What is behind their signs: the edit, or null: with no colour for it, or (with a warning) when this build has other code there. The
// effects over the other tanks are loaded from the same files by the same words, only from `this.`: they stay the game's.
//     o=e.w1(),_=t.c6h(o.r87(),A$,"status "+s.toString());i.g3(u,_)}return i}(t.mzf().j3j().e39_1)
export function patchHudEffectsGround(code: string, choices: HudChoices, warn: (line: string) => void, isThemed = false): readonly KaspEdit[] | null {
    if (!isThemed && colourOf(choices, 'effects', 'ground') === null) return null;
    const made = findShape(
        code,
        '«ready»=t.«load»(«file».«value»(),«none»,"status "+«type».toString());«all».«put»(«key»,«ready»)}return «all»}(t.«world»().«engine»().«pictures»)'
    );
    const steps = findHudSteps(code);
    if (made === null || steps === null) {
        warn("could not find the active effects' pictures in this bundle, hud-effects-ground hook skipped");
        return null;
    }
    const game = `${made.names['file']}.${made.names['value']}()`;
    return [{ at: made.at + made.text.indexOf(game), length: game.length, text: handOver('effect', game, steps) }];
}
