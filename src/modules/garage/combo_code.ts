// MAIN-world helper: the combo chat code (build-plan 31d2), the one format two players' copies of the extension share, kept in a
// file of its own so test/combo-code.test.mjs can check it (audit F-74). combos.ts imports it; it has no state and starts nothing.
// One combo as a line for the game's chat: `TOTK1 <turret> + <hull>: <code>`. TOTK is the tag and 1 the version; the names are
// for people only (never read back). The code holds the combo's 14 game ids and a check value, nothing else: the receiver's own
// game gives each part's name, family and picture, in its own language. Its letters are the digits 2 to 9 and the small
// consonants but l and y, all sent through a private message unchanged in the owner's chat test (2026-12-02). Small letters only:
// the game's chat turned runs of capitals into small letters (owner, live, 2026-12-02), so a code is also read with its capitals
// made small. No vowels, so no word the chat's filter could star. The 14 ids in CODE_SLOTS' order joined with "-" (an empty slot
// left empty) make the text P; "1" + P read in base 11 ("-" is 10) is written in base 27, then 5 check letters: the first 4 bytes
// of SHA-256(P) as a number, modulo 27^5, in base 27. The line is untrusted (it may come from anyone): the check catches a changed,
// cut or starred letter, not someone who works it out again on purpose; the part checks and the game check keep a bad combo out.
// Load-bearing: codes already posted must keep decoding, so any change here is a new CODE_VERSION, never an edit of version 1.

// a game id: an item's or an augment's id, as text
export const GAME_ID = /^\d{1,20}$/;

const CODE_LETTERS = '23456789bcdfghjkmnpqrstvwxz';
const CODE_BASE = BigInt(CODE_LETTERS.length);
export const CODE_VERSION = 1;
const CODE_CHECK = 5;
const CODE_MAX = 250;
export const CODE_SLOTS = ['turret', 'hull', 'grenade', 'drone', 'paint', 'turretAugment', 'hullAugment', 'turretSkin', 'hullSkin', 'turretShot'] as const;
// the tag, the version, the names (any text but a line break, up to the first ": ") and the code (any run of signs, so a starred or
// changed code is still found, and Add says it is broken)
export const LINE = /TOTK(\d{1,3}) [^\n\r]{0,200}?: ?(\S{1,300})/u;

function toLetters(n: bigint): string {
    let out = '';
    while (n > 0n) {
        out = CODE_LETTERS[Number(n % CODE_BASE)] + out;
        n /= CODE_BASE;
    }
    return out;
}

async function codeCheck(p: string): Promise<string> {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p)));
    const n = BigInt(((hash[0] << 24) | (hash[1] << 16) | (hash[2] << 8) | hash[3]) >>> 0) % CODE_BASE ** BigInt(CODE_CHECK);
    return toLetters(n).padStart(CODE_CHECK, CODE_LETTERS[0]);
}

// the code of 14 ids in CODE_SLOTS' order, then the 4 protections ('' for an empty slot)
export async function encode(ids: readonly string[]): Promise<string> {
    const p = ids.join('-');
    let n = 0n;
    for (const c of '1' + p) n = n * 11n + (c === '-' ? 10n : BigInt(c));
    return toLetters(n) + (await codeCheck(p));
}

// the 14 ids of a code ('' for an empty slot), or null when any letter is wrong, the check fails or the ids are not game ids
export async function decode(said: string): Promise<string[] | null> {
    const code = said.toLowerCase();
    if (code.length <= CODE_CHECK || code.length > CODE_MAX) return null;
    let n = 0n;
    for (const c of code.slice(0, -CODE_CHECK)) {
        const at = CODE_LETTERS.indexOf(c);
        if (at < 0) return null;
        n = n * CODE_BASE + BigInt(at);
    }
    let digits = '';
    while (n > 0n) {
        const d = Number(n % 11n);
        digits = (d === 10 ? '-' : String(d)) + digits;
        n /= 11n;
    }
    if (!digits.startsWith('1')) return null;
    const p = digits.slice(1);
    const ids = p.split('-');
    if (ids.length !== CODE_SLOTS.length + 4 || ids.some((id) => id !== '' && !GAME_ID.test(id))) return null;
    return (await codeCheck(p)) === code.slice(-CODE_CHECK) ? ids : null;
}
