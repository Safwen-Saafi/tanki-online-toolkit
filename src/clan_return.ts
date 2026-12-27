// The clan screen opened again without a blink (build-plan 35g): what the injector changes in the game's code for it, and the three small
// functions that code calls. Built into js/injector.js (src/injector.ts imports it); test/clan-return.test.mjs runs it there.
import { allOf, asPattern, exactlyOne } from './patch_search';
import type { KaspEdit } from './patch_edits';

// The clan screen that blinks (owner 2026-12-27; the game's own flaw, measured live over 17 returns). After the player left the screen
// the game still marks the clan as loaded. When he comes back the game asks the server for the clan again, and the server first takes
// the old one away (0.2 to 0.6 s after the ask) and then gives the new one (0.5 to 1.8 s later). The screen opened at once on the old
// mark, went empty when the clan was taken away and was drawn again with the new one. The game's loader already waits for that mark
// (it asks every 100 ms), so after a leave it is only made not to believe the mark before the server has answered:
//   Oq(KCt).sav=function(){this.iat().oas(XP),this.iat().oas(JP)}      the screen's leave: the mark is old from here on
//   function kN(t){this.zr5_1=t}                                       ClanLoaded(isLoaded=...), the server's answer: the mark is right
//   return!t.k1jg_1.g1qk_1||J2t().iat().nas_1.yq2_1.ur3_1}}            the loader's question (three places)
// For CLAN_ANSWER_WAIT_MS after the loader's first question at most: a server that never answers must not leave the player before a
// loader without an end. The screen's class is found through its data's text, State(screenId=..., currentInfo=...: that class, the
// one function that makes it, and the screen made with that function. Always on, no switch.
const CLAN_ANSWER_WAIT_MS = 3000;
let clanMarkOld = false;
let clanAskedAt: number | null = null;
window.__kaspClanLeft = () => {
    clanMarkOld = true;
    clanAskedAt = null;
};
window.__kaspClanAnswered = () => {
    clanMarkOld = false;
};
window.__kaspClanReady = () => {
    if (!clanMarkOld) return true;
    clanAskedAt ??= performance.now();
    return performance.now() - clanAskedAt >= CLAN_ANSWER_WAIT_MS;
};
const CLAN_CLASSES_RANGE = 4000;
const CLAN_SCREEN_RANGE = 20000;

export function patchClanReturn(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const N = '[\\w$]+';
    const R = String.raw;
    const skip = (what: string): null => {
        warn(`could not find the clan screen's ${what} in this bundle, the clan screen may blink when it is opened again soon after leaving it`);
        return null;
    };
    const state = exactlyOne(code, new RegExp(R`\((${N})\)\.toString=function\(\)\{return"State\(screenId="\+${N}\(this\.(${N})\)\+", currentInfo="`, 'g'));
    if (state === null) return skip('data');
    const made = exactlyOne(code, new RegExp(R`function ${asPattern(state[1])}\((${N}),[\w$,]+\)\{this\.${asPattern(state[2])}=\1,`, 'g'));
    if (made === null) return skip('data class');
    const classes = code.slice(made.index, made.index + CLAN_CLASSES_RANGE);
    const maker = exactlyOne(classes, new RegExp(R`function (${N})\(${N},${N},${N}\)\{[^{}]*?return new ${asPattern(state[1])}\(`, 'g'));
    const screen = maker === null ? null : exactlyOne(classes, new RegExp(R`function (${N})\(\)\{${N}\.call\(this,${asPattern(maker[1])}\)\}`, 'g'));
    if (screen === null) return skip('class');
    const send = R`this\.${N}\(\)\.${N}\(${N}\)`;
    const leave = exactlyOne(code.slice(state.index, state.index + CLAN_SCREEN_RANGE), new RegExp(R`\(${asPattern(screen[1])}\)\.${N}=function\(\)\{(?=${send},${send}\})`, 'g'));
    if (leave === null) return skip('leave');
    const answerText = exactlyOne(code, new RegExp(R`return"ClanLoaded\(isLoaded="\+this\.(${N})\+"\)"`, 'g'));
    const answer = answerText === null ? null : exactlyOne(code, new RegExp(R`function ${N}\((${N})\)\{this\.${asPattern(answerText[1])}=\1(?=\})`, 'g'));
    if (answer === null) return skip('answer');
    const mark = exactlyOne(code, new RegExp(R`", hasClan="\+this\.${N}\+", isLoaded="\+this\.(${N})`, 'g'));
    const questions = mark === null ? [] : allOf(code, new RegExp(R`\.${asPattern(mark[1])}(?=\}\})`, 'g'));
    if (questions.length === 0) return skip('loader');
    return [
        { at: state.index + leave.index + leave[0].length, length: 0, text: 'window.__kaspClanLeft(),' },
        { at: answer.index + answer[0].length, length: 0, text: ',window.__kaspClanAnswered()' },
        ...questions.map((found) => ({ at: found.index + found[0].length, length: 0, text: '&&window.__kaspClanReady()' })),
    ];
}
