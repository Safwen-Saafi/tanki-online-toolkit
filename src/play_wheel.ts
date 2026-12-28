// PLAY without the game's screen of 4 tiles (build-plan 51): what the injector adds to the game's code for it, and the small object the
// lobby asks (src/modules/lobby/play_faces.ts). The two tiles that are nowhere else in our lobby, Festive mode and Pro battles, start
// from here with the game's own actions, and only from a player's click; state() says what the game's own tiles would show. Nothing of
// the game is changed: one line is added beside the code that draws those tiles, where the names it needs can be reached. Built into
// js/injector.js (src/injector.ts imports it); test/play-wheel.test.mjs runs it there. Without the hook every answer is null or false,
// and PLAY stays the game's own.
import { findShape } from './patch_search';
import type { KaspEdit } from './patch_edits';

// what the added line hands over, out of the game's own module
interface GameParts {
    store(): Bag;
    // the screen of 4 tiles works out what it shows with this one, from the store
    tiles(store: Bag): Bag;
    festiveMode(): unknown;
    festive(): readonly unknown[];
    pro(): readonly unknown[];
    rankPicture(rank: number): unknown;
}
type Bag = Readonly<Record<string, unknown>>;
// the names this build gives to what is read, by the game's own words for them
interface Names {
    readonly send: string;
    readonly state: string;
    readonly matchmaking: string;
    readonly tiles: Readonly<Record<string, string>>;
    readonly search: Readonly<Record<string, string>>;
    readonly limit: readonly string[];
    readonly picture: string | null;
    readonly time: string | null;
    // the game's own pictures of the Pro battles tile and of the deathmatch mode
    readonly proPicture: string | null;
    readonly deathmatchIcon: string | null;
}
let names: Names | null = null;

const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null;
const bag = (value: unknown): Bag => (isBag(value) ? value : {});
const call = (value: unknown, method: string | null): unknown => {
    const run = method === null ? undefined : bag(value)[method];
    return typeof run === 'function' ? (run as () => unknown).call(value) : null;
};
const words = (list: unknown): readonly string[] => String(list ?? '').match(/\w+/g) ?? [];
const address = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

let parts: GameParts | null = null;
function read(): { readonly parts: GameParts; readonly names: Names; readonly store: Bag; readonly tile: (word: string) => unknown; readonly search: (word: string) => unknown } | null {
    if (names === null || parts === null) return null;
    const now = names;
    const store = parts.store();
    const tiles = parts.tiles(store);
    const search = bag(bag(store[now.state])[now.matchmaking]);
    return { parts, names: now, store, tile: (word) => tiles[now.tiles[word] ?? ''], search: (word) => search[now.search[word] ?? ''] };
}
type Reading = NonNullable<ReturnType<typeof read>>;

// Festive mode is there when the game would let this player start it: the event is on, the rank is high enough (the game's own answer
// holds both), and the server takes groups in the event when he is in one.
const festiveOpen = ({ tile, search }: Reading): boolean => tile('isHolidayEnabled') === true && (tile('isInGroup') !== true || search('groupsInEventMode') === true);
const proOpen = ({ tile }: Reading): boolean =>
    tile('isProBattlesAvailable') === true && tile('isGroupMember') !== true && Number(tile('currentUserRank')) >= Number(tile('minRankForProBattle'));

// The actions of one tile, given to the game's store in the game's order. Not while PLAY is grey or a search runs: the game's own tiles
// do nothing then, or ask first whether to stop the search.
function start(may: (now: Reading) => boolean, actions: (parts: GameParts) => readonly unknown[]): boolean {
    try {
        const now = read();
        if (now === null || now.tile('isPlayButtonActive') !== true || now.tile('isMatchmakingSearchBattle') === true || !may(now)) return false;
        const send = now.store[now.names.send];
        if (typeof send !== 'function') return false;
        for (const action of actions(now.parts)) (send as (action: unknown) => void).call(now.store, action);
        return true;
    } catch {
        return false;
    }
}

window.__kaspPlay = {
    ready: false,
    changed: null,
    // called by the added line as the game's code starts
    game(own) {
        parts = own as GameParts;
        this.ready = true;
        this.changed?.();
    },
    startFestive: () => start((now) => festiveOpen(now) && String(now.parts.festiveMode()) === 'HOLIDAY', (parts) => parts.festive()),
    openPro: () => start(proOpen, (parts) => parts.pro()),
    state() {
        try {
            const now = read();
            if (now === null) return null;
            const { tile, search } = now;
            // the most the player can earn and what he has earned, crystals then XP; all four 0 until the server has sent them
            const limit = now.names.limit.map((name) => Number(bag(tile('proLimit'))[name]));
            const known = limit.every(Number.isFinite) && limit.some((n) => n !== 0);
            const left = (most: number): number | null => (known ? Math.max(0, (limit[most] ?? 0) - (limit[most + 1] ?? 0)) : null);
            const end = Number(String(call(search('eventEndDate'), now.names.time) ?? NaN));
            const rank = Number(tile('minRankForProBattle'));
            // which modes are off is known only once the server has sent its modes
            const sent = words(search('matchmakingModeRanks')).length > 0;
            return {
                rank: Number(tile('currentUserRank')),
                inGroup: tile('isInGroup') === true,
                pro:
                    tile('isProBattlesAvailable') === true
                        ? { rank, rankPicture: address(now.parts.rankPicture(rank)), picture: now.names.proPicture, crystals: left(0), xp: left(2) }
                        : null,
                festive: festiveOpen(now)
                    ? { name: String(search('holidayTitle') ?? ''), picture: address(call(search('eventBigTile'), now.names.picture)), end: Number.isFinite(end) ? end : null }
                    : null,
                modesOff: sent ? words(search('disabledModes')) : null,
                deathmatchIcon: now.names.deathmatchIcon,
            };
        } catch {
            return null;
        }
    },
    // the mode the game searches a battle for, by the game's own name (HOLIDAY for Festive mode); set by the step that starts the search,
    // and kept after it. Null when it cannot be read.
    searching() {
        try {
            const mode = read()?.search('mode');
            return isBag(mode) ? String(mode) : null;
        } catch {
            return null;
        }
    },
};

// The game's code, as main.ee3e6f05 writes it (every name changes with a build, the words in quotes do not):
// - PLAY, the lobby's own button: the only place that opens the screen of 4 tiles; it gives the store;
// - FESTIVE, the Festive tile's click: choose the mode, search for it, close the 4 tiles (ours leaves the last out, none are open);
// - PRO, the Pro battles tile's click: go to that screen, the present one kept for the way back;
// - TILES, the function that works out what the 4 tiles show, and the texts of its answer and of the search's state, which name each part;
// - LIMIT, the four numbers of the Pro battles tile; RANK, the picture of the rank it needs; END and TIME, the event's end; PICTURE, the
//   address of the event's picture. The game's own files (the Pro battles picture, the deathmatch icon) by their names in the code.
const PLAY = '("PLAY",«n»)),«store»().«get»().«send»(new «Open»(«screen»())),«unit»}';
const FESTIVE = '«t».«get»().«send»(new «Select»(«n»)),«t».«get»().«send»(new «Play»(«n»,«cross»(),«source»())),«t».«get»().«send»(«close»)}(«i»,«mode»()),«unit»}';
const PRO = '"BattlePick.PRO_BATTLES",«x»(«i»))),function(«t»){if(«t».«own».«busy»)return «t».«get»().«send»(new «Open»(new «Ask»(function(«t»){return function(){return «t».«get»().«send»(«stop»),«unit»}}(«t»)))),«unit»;«t».«get»().«send»(new «GoTo»(«screen»()))}(«i»),';
const TILES = 'function «f»(«t»,«n»,«i»){var «r»=«t».«state»,«e»=«r».«matchmaking»,«u»=«e».«searching»&&!«e».«loading»,';
const LIMIT = '=«t».«own».«limit»,«f»=(«l».«crystals»-«l».«crystalsUsed»|0)<=0,«v»=(«l».«xp»-«l».«xpUsed»|0)<=0,';
const RANK = '«e».«node»().«src»(«icons».«of»(«i»)),«n».«child»(«e».«made»())}}(';
const END = 'var «f»=«t».«get»().«state».«matchmaking».«end»;if(null==«f»);else{';
const TIME = '(«f».«time»(),«now»().«time»())';
const PICTURE = 'null==«i»||«set»(«n»,"url("+«i».«url»()+")")';
const TILES_TEXT = '{return"State(currentUserRank=';
const SEARCH_TEXT = '{return"MatchmakingState(';
// how far after its start a tile's drawing (the four numbers, the event's end) and the tiles' function go
const TILE_RANGE = 4000;
const TILES_RANGE = 1500;
const TILES_WORDS = ['currentUserRank', 'minRankForProBattle', 'isGroupMember', 'isMatchmakingSearchBattle', 'isPlayButtonActive', 'isHolidayEnabled', 'isInGroup', 'proLimit', 'isProBattlesAvailable'];
const SEARCH_WORDS = ['matchmakingModeRanks', 'disabledModes', 'matchmakingAndLoadingBattleInProgress', 'startLoadingBattle', 'holidayTitle', 'eventBigTile', 'groupsInEventMode', 'eventEndDate'];

// The parts of one of the game's data classes, out of the text it writes of itself ("State(rank="+this.a+", ..."): the game's word for
// each and the name it has in this build. Null when the text is not there once, or a wanted word is missing.
function partsOf(code: string, text: string, wanted: readonly string[]): { readonly at: number; readonly parts: Readonly<Record<string, string>> } | null {
    const at = code.indexOf(text);
    if (at < 0 || code.indexOf(text, at + 1) >= 0) return null;
    const written = code.slice(at, code.indexOf('+")"}', at));
    const parts: Record<string, string> = {};
    for (const [, word, name] of written.matchAll(/(\w+)="\+(?:[\w$]+\()?this\.([\w$]+)/g)) if (word !== undefined && name !== undefined) parts[word] = name;
    return wanted.every((word) => parts[word] !== undefined) ? { at, parts } : null;
}

export function patchPlayWheel(code: string, borderBetween: (code: string, from: number, to: number) => boolean, warn: (line: string) => void): readonly KaspEdit[] | null {
    names = null;
    const skip = (what: string): null => {
        warn(`could not find ${what} in this bundle, PLAY opens the game's 4 tiles as in the game`);
        return null;
    };
    const play = findShape(code, PLAY);
    if (play === null) return skip("PLAY's click");
    const { store, get, send, unit } = play.names as Record<'store' | 'get' | 'send' | 'unit', string>;
    const festive = findShape(code, FESTIVE, { get, send, unit });
    if (festive === null) return skip("the Festive tile's click");
    const pro = findShape(code, PRO, { get, send, unit });
    if (pro === null) return skip("the Pro battles tile's click");
    const tilesText = partsOf(code, TILES_TEXT, TILES_WORDS);
    if (tilesText === null) return skip("the 4 tiles' data");
    const searchText = partsOf(code, SEARCH_TEXT, SEARCH_WORDS);
    if (searchText === null) return skip("the search's data");
    const dataClass = /\(([\w$]+)\)\.toString=function\(\)$/.exec(code.slice(Math.max(0, tilesText.at - 200), tilesText.at))?.[1];
    const tiles = findShape(code, TILES, { searching: searchText.parts['matchmakingAndLoadingBattleInProgress'] ?? '', loading: searchText.parts['startLoadingBattle'] ?? '' });
    if (dataClass === undefined || tiles === null || !code.slice(tiles.at, tiles.at + TILES_RANGE).includes(`return new ${dataClass}(`)) return skip("the 4 tiles' own reading");
    // every name the added line uses must mean there what it means where it was read: all of it in one module of the game's file
    const places = [play.at, festive.at, pro.at, tiles.at];
    if (borderBetween(code, Math.min(...places), Math.max(...places))) return skip('the 4 tiles in one module');

    const own = pro.names['own'] ?? '';
    const limit = findShape(code.slice(pro.at, pro.at + TILE_RANGE), LIMIT, { own, limit: tilesText.parts['proLimit'] ?? '' });
    if (limit === null) return skip('the numbers of Pro battles');
    // the pictures and the event's end are only shown: without them the rest still works
    const rank = findShape(code.slice(pro.at, pro.at + TILE_RANGE), RANK);
    const base = /\.p="(https:\/\/[a-z0-9.-]*tankionline\.com\/)"/.exec(code)?.[1];
    const file = (path: RegExp): string | null => {
        const found = path.exec(code)?.[1];
        return base === undefined || found === undefined ? null : base + found;
    };
    const drawn = code.slice(festive.at, festive.at + TILE_RANGE);
    const { state, matchmaking } = tiles.names as Record<'state' | 'matchmaking', string>;
    const end = findShape(drawn, END, { get, state, matchmaking, end: searchText.parts['eventEndDate'] ?? '' });
    const time = end === null ? null : findShape(drawn, TIME, { f: end.names['f'] ?? '' });
    const picture = findShape(drawn, PICTURE);
    names = {
        send,
        state,
        matchmaking,
        tiles: tilesText.parts,
        search: searchText.parts,
        limit: ['crystals', 'crystalsUsed', 'xp', 'xpUsed'].map((role) => limit.names[role] ?? ''),
        picture: picture?.names['url'] ?? null,
        time: time?.names['time'] ?? null,
        proPicture: file(/"(static\/images\/battle_main_pick_pro_battles\.[0-9a-f]{6,}\.\w+)"/),
        deathmatchIcon: file(/"(static\/images\/dm_mode\.[0-9a-f]{6,}\.svg)"/),
    };
    const { Select, Play, cross, source, mode } = festive.names as Record<'Select' | 'Play' | 'cross' | 'source' | 'mode', string>;
    return [
        {
            at: tiles.at,
            length: 0,
            text:
                `window.__kaspPlay.game({store:function(){return ${store}().${get}()},tiles:function(s){return ${tiles.names['f']}(s,null,null)},` +
                `festiveMode:function(){return ${mode}()},festive:function(){return[new ${Select}(${mode}()),new ${Play}(${mode}(),${cross}(),${source}())]},` +
                `pro:function(){return[new ${pro.names['GoTo']}(${pro.names['screen']}())]},` +
                `rankPicture:function(${rank === null ? '){return null' : `r){return ${rank.names['icons']}.${rank.names['of']}(r)`}}});`,
        },
    ];
}
