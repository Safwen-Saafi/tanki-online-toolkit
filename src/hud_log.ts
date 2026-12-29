// The kill log on the battle screen (build-plan 52d): one picture with a drawing of its own, up to 7 lines that end at its right side. Its
// place and size go through the engine (src/hud_parts.ts) as any part's. Which side its lines stand on and how solid it is are numbers in
// the game's own code, changed once while the game loads, so they cost nothing in battle.
import type { KaspEdit } from './patch_edits';
import { findShape } from './patch_search';
import { HUD_POINTS, HUD_SIDE_NAMES, sideColour, type HudChoice, type HudChoices } from './hud_choices';
import { colourOf, findHudSteps, handOver } from './hud_pictures';

type Warn = (line: string) => void;

// Where the game adds it to the battle screen: the edit, or null: when neither its place nor being off is changed, or (with a warning)
// when this build of the game has other code there.
//     …if(null!=n)return n;Sj("fontInfo")}(this),Oet(this),.024999999,!0),fst(this.mzf()).h11t(Det(this));
export function patchHudLog(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    if (choice?.place === undefined && choice?.off !== true) return null;
    const getter = findShape(code, 'function «get»(t){var n=t.«field»;if(null!=n)return n;«missing»("logHudElement")}');
    const shown =
        getter === null
            ? null
            : findShape(
                  code,
                  'if(null!=n)return n;«missing»("fontInfo")}(this),«icons»(this),.024999999,!0),«find»(this.«world»()).«add»(«get»(this));',
                  { get: getter.names['get'] ?? '' }
              );
    if (getter === null || shown === null) {
        warn('could not find the kill log in this bundle, hud-log hook skipped');
        return null;
    }
    const log = `${getter.names['get']}(this)`;
    return [{ at: shown.at + shown.text.length - `${log});`.length, length: log.length, text: `window.__kaspHud.part("log",${log})` }];
}

// Its lines start at the left when it hangs on the left of the screen, and stand in the middle when it hangs there; on the right they end
// at the right as the game's do, with no edit.
//     var s=i.g1(u),o=t.h29()-iut(t,s);rut(t,s,o,n),n+=35}while(r<e);
export function patchHudLogRows(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    if (choice?.place === undefined || choice.off === true) return null;
    const [across] = HUD_POINTS[choice.place.at];
    if (across === 1) return null;
    const row = findShape(code, '«line»=«lines».«at»(«i»),«from»=t.«wide»()-«lineWide»(t,«line»);«draw»(t,«line»,«from»,n),n+=35}while(');
    if (row === null) {
        warn("could not find the kill log's lines in this bundle, hud-log-rows hook skipped");
        return null;
    }
    const { wide, lineWide, line } = row.names;
    const from = `t.${wide}()-${lineWide}(t,${line})`;
    return [{ at: row.at + row.text.indexOf(from), length: from.length, text: `${across}*(${from})` }];
}

// How solid it is: it asks nobody, so the number goes into the last line of its two shaders, its pictures' and its texts'.
const SHADERS = ['outColor0 = vec4(texel.rgb, v_fadeOutAlpha * texel.a);', 'outColor0 = vec4(col.rgb, col.a * alpha * v_fadeOutAlpha);'] as const;
export function patchHudLogSolid(code: string, choice: HudChoice | undefined, warn: Warn): readonly KaspEdit[] | null {
    if (choice?.solid === undefined || choice.solid === 100 || choice.off === true) return null;
    const share = ` * ${(choice.solid / 100).toFixed(2)}`;
    const edits: KaspEdit[] = [];
    for (const line of SHADERS) {
        const at = code.indexOf(line);
        if (at < 0 || code.includes(line, at + 1)) {
            warn("could not find how the kill log is painted in this bundle, hud-log-solid hook skipped");
            return null;
        }
        edits.push({ at: at + line.length - ');'.length, length: 0, text: share });
    }
    return edits;
}

// Its signs: one sheet with a text beside it that says where each sign is. The game lists the weapons' first, by name; the flags and the
// letters of the two sides, the ranks, the plus and the minus come after them. The edit, or null: with no colour for the weapons nor for a
// side, or (with a warning) when this build of the game has other code there.
//     p9=function(){var t=RS().yq0(OI()),n=DI.p6g(t),i=RS().wq0(LI());return new det(new xC(i),iI([_T(BI(),pE(n,"railgun")),_T(UI(),pE(n,"gauss")),…]),
export function patchHudLogMarks(code: string, choices: HudChoices, warn: Warn): readonly KaspEdit[] | null {
    if (colourOf(choices, 'log', 'mark') === null && HUD_SIDE_NAMES.every((side) => sideColour(choices, side) === null)) return null;
    const made = findShape(
        code,
        '=function(){var t=«files»().«text»(«map»()),n=«parser».«parse»(t),i=«files»().«picture»(«sheet»());' +
            'return new «icons»(new «kind»(i),«list»([«pair»(«weapon»(),«sign»(n,"railgun")),'
    );
    const steps = findHudSteps(code);
    const list = made === null ? '' : code.slice(made.at, code.indexOf(')]),', made.at));
    const names = new Set([...list.matchAll(/\(n,"([^"]+)"\)/g)].map((one) => one[1]));
    if (made === null || steps === null || names.size === 0) {
        warn("could not find the kill log's signs in this bundle, hud-log-marks hook skipped");
        return null;
    }
    const { files, picture, sheet } = made.names;
    const game = `${files}().${picture}(${sheet}())`;
    return [{ at: made.at + made.text.indexOf(game), length: game.length, text: handOver('marks', game, steps, `,t,${JSON.stringify([...names])}`) }];
}
