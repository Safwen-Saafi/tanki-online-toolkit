// The Missions screen (build-plan 35e): what the injector changes in the game's code for it, the first page's two cards in a column and the
// clicks that open nothing. Built into js/injector.js (src/injector.ts imports it); test/missions-screen.test.mjs runs it there.
import { allOf, exactlyOne } from './patch_search';
import type { KaspEdit } from './patch_edits';

// The first page has one card for each section the server sends: the season's events, then the ones that are always there (Daily, Weekly,
// Special, Contracts, Trophies in December 2026). The owner wants the first two of the second kind, Daily and Weekly, in one column
// (2026-12-27). Nothing on the page tells the two kinds apart, but the section's data does: an event has an end date (its card counts down
// to it and it goes when the date comes), the others have none (their card counts down to their next missions). So a card of a section with
// no end date gets one more class of ours, and glass_missions.css does the rest; without the "Lobby buttons" switch that class changes
// nothing. In the game's code:
//   +"endDate = "+hr(this.ged_1)+" ")+"hideIfEmpty = "+      the section's data written as text: the name of its end date
//   e.bar("cardImg"),e.npf("box-shadow","0em 0em 0em 2px "+bwi(this)...      the card's own drawing (the battle list's has no such edge)
//   =this.props.category.ied_1;                                              the section in it, a little further on
const REGULAR_SECTION_CLASS = 'kasp-regular-section';
const CARD_RANGE = 1000;

export function patchMissionsSections(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const N = '[\\w$]+';
    const R = String.raw;
    const skip = (what: string): null => {
        warn(`could not find the missions' ${what} in this bundle, the first page of the Missions screen keeps one card in a column`);
        return null;
    };
    const endDate = exactlyOne(code, new RegExp(R`"endDate = "\+${N}\(this\.(${N})\)\+" "\)\+"hideIfEmpty = "`, 'g'));
    if (endDate === null) return skip('end date');
    const card = exactlyOne(code, new RegExp(R`(${N})\.(${N})\("cardImg"\)(?=,\1\.${N}\("box-shadow","0em 0em 0em 2px "\+${N}\(this\))`, 'g'));
    if (card === null) return skip('section card');
    if (!code.slice(card.index, card.index + CARD_RANGE).includes('=this.props.category.')) return skip('section');
    return [
        {
            at: card.index + card[0].length,
            length: 0,
            text: `,null==this.props.category.${endDate[1]}&&${card[1]}.${card[2]}("${REGULAR_SECTION_CLASS}")`,
        },
    ];
}

// A click on a mission that is not ready to collect opened a window with nothing new in it: the same text and rewards, and a button that
// starts a quick battle (or goes to the shop, for a mission that needs a pass). The owner wants no window (2026-12-27): the mouse over a
// mission shows its text, a click on a ready one collects it, and any other click does nothing. The cards and the rows open it at six
// places (in progress, locked, above the player's rank; each in both views), the only ones in the file, all written the same:
//   function(t){return J2t().iat().oas(new YI(new VY(u.props.quest,u.props.categoryId))),Nq}
// The question is asked at the click, so with the "Lobby buttons" switch off the window opens as in the game. The click that collects is
// another line (new TX) and is not touched, nor are the contracts, whose clicks pick them.
export function patchMissionsClick(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const N = '[\\w$]+';
    const R = String.raw;
    const opens = allOf(code, new RegExp(R`return (?=${N}\(\)\.${N}\(\)\.${N}\(new ${N}\(new ${N}\((${N})\.props\.quest,\1\.props\.categoryId\)\)\),)`, 'g'));
    if (opens.length === 0) {
        warn("could not find the clicks that open a mission's window in this bundle, a click on a mission opens it as in the game");
        return null;
    }
    return opens.map((found) => ({ at: found.index + found[0].length, length: 0, text: 'document.documentElement.hasAttribute("data-kasp-lobby-ui")||' }));
}
