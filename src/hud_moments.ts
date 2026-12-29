// The parts of the battle screen that are there only now and then (build-plan 52f): the messages of the chat, and the fund of a valuable
// pro battle. Their places and sizes go through the engine (src/hud_parts.ts) as any part's. The rest is changed in the game's own code
// once, while the game loads, so it costs nothing in battle: the emojis' place in their line, how solid the chat is, its two colours and
// the fund's background.
import type { KaspEdit } from './patch_edits';
import { findShape } from './patch_search';
import { rgbaOf, type HudChoice } from './hud_choices';
import type { HudNames } from './hud_parts';

type Warn = (line: string) => void;
type Found = NonNullable<ReturnType<typeof findShape>>;

const decimal = (n: number): string => n.toFixed(2);

// Where the chat draws an emoji (the game has them since December 2026). Its words and its rank signs are drawn from the chat's rectangle
// on the screen, as big as it is; an emoji from the picture's own two numbers.
//     t.o1gw_1.q4q(i.w36_1,xDn().r1gw_1);for(var u=xDn().r1gw_1.z4r_1/t.o1gw_1.g29(),s=24*u,o=t.o1gw_1.p4e()-s,
//     _=t.o1gw_1.a1gw_1*i.w36_1.g29()+t.o1gw_1.z1gv_1*u,…;){…l=_-23*u*h.k1gx_1;SI(…),VP(…),n.x3v(FC(),r.c4k_1,h.i1gx_1,n.t3b_1),YE(r.d4k_1,e,1),
const findEmojis = (code: string): Found | null =>
    findShape(
        code,
        't.«chat».«place»(i.«screen»,«own»().«rect»);for(var «unit»=«own»().«rect».«high»/t.«chat».«tall»(),«side»=24*«unit»,«from»=t.«chat».«left»()-«side»,' +
            '«base»=t.«chat».«low»*i.«screen».«tall»()+t.«chat».«down»*«unit»,«all»=t.«chat».«emojis».«each»();«all».«more»();){' +
            'var «one»=«all».«next»(),«x»=«from»+«one».«right»*«unit»,«y»=«base»-23*«unit»*«one».«line»;' +
            '«size»(r.«inScreen»,e,i.«screen».«wide»(),i.«screen».«tall»()),«box»(r.«inBox»,e,«x»,«y»,«side»),' +
            'n.«picture»(«slot»(),r.«inPicture»,«one».«emoji»,n.«smooth»),«number»(r.«inSolid»,e,1),',
    );

// The chat, where the game adds it to the battle screen, and its emojis: the edits, or null: when neither its place nor being off is
// changed, or (with a warning) when this build of the game has other code there. With one of the two not found the chat stays the game's:
// its emojis must not stay behind.
//     …callableName="onChatRebuild",n)),fst(this.mzf()).h11t(GOn(this));
export function patchHudChat(code: string, choice: HudChoice | undefined, names: Pick<HudNames, 'x' | 'y' | 'height'>, warn: Warn): readonly KaspEdit[] | null {
    if (choice?.place === undefined && choice?.off !== true) return null;
    const getter = findShape(code, 'function «get»(t){var n=t.«field»;if(null!=n)return n;«missing»("battleChatHudElement")}');
    const shown = getter === null ? null : findShape(code, '="onChatRebuild",n)),«find»(this.«world»()).«add»(«get»(this));', { get: getter.names['get'] ?? '' });
    const emojis = choice.off === true ? null : findEmojis(code);
    if (getter === null || shown === null || (emojis === null && choice.off !== true)) {
        warn('could not find the chat of the battle in this bundle, hud-chat hook skipped');
        return null;
    }
    const chat = `${getter.names['get']}(this)`;
    const part = { at: shown.at + shown.text.length - `${chat});`.length, length: chat.length, text: `window.__kaspHud.part("chat",${chat})` };
    if (emojis === null) return [part];
    const { chat: picture, own, rect, left, side, low, screen, tall } = emojis.names;
    const box = `${own}().${rect}`;
    const instead = (game: string, text: string): KaspEdit => ({ at: emojis.at + emojis.text.indexOf(game), length: game.length, text });
    return [part, instead(`t.${picture}.${left}()-${side}`, `${box}.${names.x}-${side}`), instead(`t.${picture}.${low}*i.${screen}.${tall}()`, `(${box}.${names.y}+${box}.${names.height})`)];
}

// How solid it is: it asks nobody, so the number goes into the last line of its two shaders, its words' and its rank signs', and in the
// place of the 1 an emoji is drawn with.
const WORDS = 'outColor0 = vec4(texel.rgb * v_textColor, texel.a);';
const SIGNS = 'outColor0 = texture(u_texture, v_uv);';
const onlyPlace = (code: string, text: string): number | null => {
    const at = code.indexOf(text);
    return at < 0 || code.includes(text, at + 1) ? null : at;
};
export function patchHudChatSolid(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    if (choice?.solid === undefined || choice.solid === 100 || choice.off === true) return null;
    const share = decimal(choice.solid / 100);
    const [words, signs, emojis] = [onlyPlace(code, WORDS), onlyPlace(code, SIGNS), findEmojis(code)];
    if (words === null || signs === null || emojis === null) {
        warn('could not find how the chat of the battle is painted in this bundle, hud-chat-solid hook skipped');
        return null;
    }
    return [
        { at: words + WORDS.length - ');'.length, length: 0, text: ` * ${share}` },
        { at: signs + SIGNS.length - ';'.length, length: 0, text: ` * vec4(1.0, 1.0, 1.0, ${share})` },
        { at: emojis.at + emojis.text.length - '1),'.length, length: 1, text: share },
    ];
}

// Its two colours: `text` is what a player says to all, white, and `system` the game's own lines, gold. (A name and what is said to the
// team have the side's colour.) A letter's colour is three numbers with no room for how solid it is. So a colour that can be seen through
// is written with much more red than there is, another much for each of the two, and the words' shader takes it off again and draws the
// letter fainter.
//     y$($Dn).f1gw=function(t){vDn(this);var n=LC(16759817);_Dn(this,t.k1gy_1,n),oDn(this)}
//     …_Dn(this,": ",n),_Dn(this,t.d1gy_1,kC().w2q_1),oDn(this)}
//     function $ut(t,n,i,r,e,u,s,o,_){return n[i]=r,…,n[i+4|0]=o.l2r_1,n[i+5|0]=o.m2r_1,n[i+6|0]=o.n2r_1,n[i+7|0]=_,8}
const MARKS = { system: 4.5, text: 2.5 } as const;
export function patchHudChatColours(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const picked = (['system', 'text'] as const).flatMap((name) => {
        const colour = choice?.colours?.[name];
        return colour === undefined ? [] : [{ name, colour: rgbaOf(colour) }];
    });
    if (picked.length === 0 || choice?.off === true) return null;
    const skip = (): null => {
        warn('could not find the colours of the chat of the battle in this bundle, hud-chat-colours hook skipped');
        return null;
    };
    const system = findShape(code, '=function(t){«start»(this);var n=«colour»(16759817);«write»(this,t.«words»,n),«end»(this)}');
    if (system === null) return skip();
    const { colour: made, write, end } = system.names;
    const text = findShape(code, '«write»(this,": ",n),«write»(this,t.«words»,«colours»().«white»),«end»(this)}', { write: write ?? '', end: end ?? '' });
    if (text === null) return skip();
    const faint = picked.filter(({ colour }) => colour[3] < 1);
    const letter =
        faint.length === 0
            ? null
            : findShape(
                  code,
                  '{return n[i]=r,n[i+1|0]=«b»,n[i+2|0]=«c»,n[i+3|0]=«d»,n[i+4|0]=«tint».«red»,n[i+5|0]=«tint».«green»,n[i+6|0]=«tint».«blue»,n[i+7|0]=«line»,8}',
              );
    const words = faint.length === 0 ? null : onlyPlace(code, WORDS);
    if (faint.length > 0 && (letter === null || words === null)) return skip();
    const red = letter?.names['red'];

    const game = { system: `${made}(16759817)`, text: `${text.names['colours']}().${text.names['white']}` };
    const found = { system, text };
    const edits: KaspEdit[] = picked.map(({ name, colour: [r, g, b, solid] }) => {
        const whole = `${made}(${r * 65536 + g * 256 + b})`;
        return {
            at: found[name].at + found[name].text.indexOf(game[name]),
            length: game[name].length,
            text: solid === 1 ? whole : `Object.assign(${whole},{${red}:${(MARKS[name] + r / 255).toFixed(4)}})`,
        };
    });
    if (words === null) return edits;
    const taken = faint.map(({ name, colour }) => `if (own.r > ${decimal(MARKS[name] - 0.5)}) { own.r -= ${decimal(MARKS[name])}; seen = ${decimal(colour[3])}; }`);
    const [tint, solid] = ['v_textColor', 'texel.a'];
    return [
        ...edits,
        { at: words, length: 0, text: `vec3 own = v_textColor; float seen = 1.0; ${taken.join(' else ')} ` },
        { at: words + WORDS.indexOf(tint), length: tint.length, text: 'own' },
        { at: words + WORDS.indexOf(solid), length: solid.length, text: `${solid} * seen` },
    ];
}

// The fund, where the game adds it to the battle screen: the edit, or null (with a warning) when this build has other code there. With a
// colour for its number, that text goes along: the engine paints it as the clock's.
//     est(this).h11t(ust(this)),ust(this).e3l(sst(this)),ust(this).e123(this.x121_1);
//     var a=new XA(r,this.x122_1.j123_1,A$,A$,A$,this.x122_1.o123_1,.049999997);_R(a,i),this.c123_1=a;
export function patchHudFund(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const getter = findShape(code, 'function «get»(t){var n=t.«field»;if(null!=n)return n;«missing»("fundVisual")}');
    const shown =
        getter === null
            ? null
            : findShape(code, '«hudOf»(this).«add»(«get»(this)),«get»(this).«show»(«seen»(this)),«get»(this).«write»(this.«sum»);', { get: getter.names['get'] ?? '' });
    if (getter === null || shown === null) {
        warn('could not find the fund of the battle in this bundle, hud-fund hook skipped');
        return null;
    }
    const fund = `${getter.names['get']}(this)`;
    let texts = '';
    if (choice?.colours?.['text'] !== undefined && choice.off !== true) {
        const number = findShape(
            code,
            'var «made»=new «kind»(r,this.«look».«high»,«none»,«none»,«none»,this.«look».«paint»,.049999997);«scaled»(«made»,i),this.«number»=«made»;',
        );
        if (number === null) warn("could not find the fund's number in this bundle, its colour stays the game's");
        else texts = `,!1,[${fund}.${number.names['number']}]`;
    }
    return [{ at: shown.at + shown.text.indexOf(`(${fund})`) + 1, length: fund.length, text: `window.__kaspHud.part("fund",${fund}${texts})` }];
}

// Its background, a number in the game's code and how solid it is beside it.
//     return UFn(),new ast(154,32,70,16,ZD(1710618,255),.75,6,4,LP(0,212,255),…
export function patchHudFundGround(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    const colour = choice?.colours?.['ground'];
    if (colour === undefined || choice?.off === true) return null;
    const made = findShape(code, ',new «look»(154,32,70,16,«colour»(1710618,255),.75,6,4,');
    if (made === null) {
        warn("could not find the fund's background in this bundle, hud-fund-ground hook skipped");
        return null;
    }
    const [r, g, b, solid] = rgbaOf(colour);
    const game = `${made.names['colour']}(1710618,255),.75`;
    return [{ at: made.at + made.text.indexOf(game), length: game.length, text: `${made.names['colour']}(${r * 65536 + g * 256 + b},255),${decimal(solid)}` }];
}
