// MAIN-world content script, the only one allowed to touch the page's own JavaScript. It holds back the game's main
// bundle, fetches it, adds one call to the constructor of six of the game's classes and one to a handler, and runs the
// patched copy. TankUserActionLog's call (window.__kaspSendAction) posts the nickname of each battle log action, which is how
// change_counter.ts learns who changed equipment. TankDestroyActionLog's call (window.__kaspSendKill) posts each kill of
// the game's kill feed, which is how kill_sounds.ts learns who killed whom. BattleStatistics's call
// (window.__kaspSendBattleTime) posts the battle's time, which is how battle_music.ts knows the end is near. The
// handler's call (window.__kaspSendGrenadeThrow) posts each throw of the player's own grenade, for grenade_sounds.ts.
// Three more say which turret the player has, for weapon_sounds.ts, which answers with the turret:
// GarageItem's (window.__kaspSendGarageItem, from the garage), SetUserId's (window.__kaspSendUserId, the player's own id)
// and SetTankInfo's (window.__kaspSendTankInfo, the battle's list of tanks, of which the player's own is used).
// A last, separate part follows the page's own XMLHttpRequest (through the one request wrapper, wrapRequests), Response and
// decodeAudioData so that the game decodes the owner's file instead of some of its weapon sound files (kasp:sound-swap from
// weapon_sounds.ts), and rewrites the game's decoded lock sounds while the player's turret has its own (kasp:late-sounds and
// kasp:turret) and the far shot files the game names through its getters (window.__kaspFarSound) with the owner's far sounds
// (kasp:far-sounds). Each hook is found and skipped on its own. When anything goes wrong the game's own bundle is run without the hook that failed (or
// unpatched), so the extension can lose a hook but never the game. One more part patches nothing: it reads each garage card's
// name, rank and picture address from the game's React data for the hidden augment cards (kasp:cards-request from augments.ts).
// Another part swaps the game's augment pictures for the old ones bundled in the extension, as the game assigns their addresses (kasp:old-pictures from old_pictures.ts).
// The chat translation hook posts each other player's battle chat message (window.__kaspChat, kasp:chat) for chat_translation.ts
// and writes its answer into the game's own message, then redraws the game's chat (window.__kaspChatView).
// The game colour part paints the game's blue look in the colour saved under kasp_theme, by rewriting the colours in the game's
// code once before it runs; a new colour applies at the next start.
// The showroom part edits the garage's 3D code at start so it calls window.__kaspShowroom (src/modules/garage/showroom.ts) every frame.
// The aim mark part puts the picked mark (src/aim_marks.ts) in place of the game's aim helper dot at start, and its hit flash
// pictures load with the game's HUD pictures (window.__kaspAimTextures), for the flash the game will draw in the dot (in steps).
// The damage total part makes the game's own damage number show one running total per enemy (kasp_dmgtotal), in the game's code.
// Every patch finds its spots in the game's original code and reports them as edits; patchBundle joins them all at once
// (src/patch_edits.ts, build-plan 34g), refusing both of two patches that want the same spot.
import { joinEdits, type KaspEdit, type KaspEditGroup } from './patch_edits';
import { allOf, asPattern, exactlyOne, findShape } from './patch_search';
import { GAME_CLASS, dot } from './game_classes';
import { colouredKeys } from './container_kinds';
import { hidesAddress, inClan, keep as keepPrivate, sendTo, listFor, onChange as onPrivateChange, setListMaker, setView, talksByLast, viewOf, type ChatFields } from './private_chat';
import { aimColour, aimFlashPicture, aimMarkId, aimMarkPicture, DAMAGE_HEATS, damageHeatId } from './aim_marks';

(function () {
    'use strict';

    const LOG = '[KI-test][injector]';
    // The game replaces the page's console functions with empty ones, and this script shares the page's console. The real
    // ones are kept from before any game script runs, so a failure of the hook is still reported.
    const log = console.log.bind(console);
    const warn = console.warn.bind(console);
    const error = console.error.bind(console);
    // The address suffix the network rule (extension/rules/game_file.json, build-plan 34h) lets through: our own download of the
    // game's file and every start of its original carry it, or the rule would send them to js/game_file.js again. src/game_file.ts
    // and the game update check's stand-in write the same text (a rule test checks all three).
    const ORIGINAL = '?kasp-original';
    // A download that hangs would leave the game waiting, so after this long the original script address is used instead.
    const BUNDLE_TIMEOUT_MS = 30000;
    // The page's world's reader of the extension's saved settings (audit 2026-11-30, F-77). switches.ts is the one place that knows
    // how a switch is saved, but it runs in the extension's world, out of this world's reach, so this world's scripts each copied its
    // rule by hand; they all read it here now (this is the first script of this world, so every later one finds it):
    // - isOn(key): a switch, by the rule of switches.ts: off is the exact text 0 under its key; on is no key, any other value, or a
    //   storage that cannot be read. The few switches off by default (OFF_BY_DEFAULT, the same list as switches.ts's, change both
    //   together) are on only at the exact text 1.
    // - choice(key): the text under a key (a dropdown's pick), null with no key or no storage: the reader's own default.
    // - volume(key): a volume slider, 0 to 100 (no key: 100), heard as the square of its share, so 50% sounds about half as loud.
    // - language(): the game's language as language.ts settled it and wrote it on <html> (data-kasp-language); English until then.
    const OFF_BY_DEFAULT: ReadonlySet<string> = new Set(['kasp_lobbybanners', 'kasp_lobbymuteaway', 'kasp_protectioncompact']);

    function choice(key: string): string | null {
        try {
            return localStorage.getItem(key);
        } catch {
            return null;
        }
    }

    function isOn(key: string): boolean {
        const offByDefault = OFF_BY_DEFAULT.has(key);
        let value: string | null;
        try {
            value = localStorage.getItem(key);
        } catch {
            return !offByDefault;
        }
        return offByDefault ? value === '1' : value !== '0';
    }

    function volume(key: string): number {
        const saved = choice(key);
        const p = saved === null ? 100 : Number(saved);
        const share = Number.isFinite(p) ? Math.max(0, Math.min(100, p)) / 100 : 1;
        return share * share;
    }

    const language = (): KaspLanguageCode => (document.documentElement.getAttribute('data-kasp-language') === 'RU' ? 'RU' : 'EN');

    window.__kaspPage = { isOn, choice, volume, language };

    // What this script did to the game's code (build-plan 34e), for the owner's __kaspStatus() (core/status.ts); loadBundle fills it.
    const injectorRecord: KaspInjectorRecord = { hooks: [], patchMs: null, original: false, caughtBy: null, gameFile: null, keyPictures: [] };
    window.__kaspInjector = injectorRecord;

    // The parts that look at the page's own requests (wrapRequests, below, the one wrapper of each): set by their parts when they
    // start, null while a part is off or could not start.
    const requestParts: {
        // the old augment pictures: an address, or the old file's address in its place
        picture: ((address: string) => string) | null;
        // the weapon sounds: notes a weapon sound file's address with its data once the request has loaded
        sound: ((request: XMLHttpRequest, address: string) => void) | null;
    } = { picture: null, sound: null };

    // Every message posted on the page reaches every message listener of this world, the game's own messages too (its coroutines
    // post one for each batch of work), so this world has one listener for the extension's messages: it drops anything that is
    // not an object with a type at once and hands the rest to the one part that reads that type. A part that throws changes
    // nothing for the game.
    const messageParts = new Map<string, (data: Record<string, unknown>) => void>();

    function onMessage(type: string, read: (data: Record<string, unknown>) => void): void {
        messageParts.set(type, read);
    }

    window.addEventListener('message', (e: MessageEvent) => {
        if (e.source !== window) return;
        const data: unknown = e.data;
        if (!isObject(data) || typeof data['type'] !== 'string') return;
        const read = messageParts.get(data['type']);
        if (read === undefined) return;
        try {
            read(data);
        } catch {
            // a message that cannot be read leaves things as they were
        }
    });

    // The shader journal of the removed battle speed-ups (build-plan 36, removed in 43): the game's shader texts it kept in the
    // game site's storage, deleted at start (nothing when it is already gone). Can leave once every player has started this version.
    try {
        if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase('kasp-shader-journal');
    } catch {
        // storage the browser refuses here: nothing to delete
    }

    // What the game prints for a kill, from its Kotlin data classes (the nickname and the clan tag are plain text):
    // TankDestroyActionLog(userLabelData=UserLabelData(userId=1, uid=a, rank=31, hasPremium=false, clanTag=null, teamRelation=ALLY),
    // destroyedUserLabelData=UserLabelData(...), damageType=SMOKY, isCritical=false, type=KILL). Reading the text instead of the
    // object means a renamed minified property cannot swap the killer and the victim.
    const LABEL = 'UserLabelData\\(userId=(-?\\d+), uid=(.*?), rank=-?\\d+, hasPremium=(?:true|false), clanTag=(.*?), teamRelation=(\\w+)\\)';
    const KILL_PATTERN = new RegExp(`^TankDestroyActionLog\\(userLabelData=${LABEL}, destroyedUserLabelData=${LABEL}, damageType=(\\w+), isCritical=(true|false), type=(\\w+)\\)$`);

    function parseKillText(text: string): KaspKillEvent | null {
        const match = KILL_PATTERN.exec(text);
        if (match === null) return null;
        const player = (first: number): KaspKillPlayer => ({
            userId: match[first],
            uid: match[first + 1],
            clanTag: match[first + 2] === 'null' ? null : match[first + 2],
            teamRelation: match[first + 3],
        });
        return { killer: player(1), victim: player(5), damageType: match[9], critical: match[10] === 'true', kind: match[11] };
    }

    let warnedKill = false;

    // Called from inside the game's code, so it must never throw into it.
    window.__kaspSendKill = function (_className: string, obj: unknown): void {
        try {
            const text = String(obj);
            const detail = parseKillText(text);
            if (detail === null) {
                if (!warnedKill) {
                    warnedKill = true;
                    warn(`${LOG} a kill event was not understood, its sound is skipped: ${text.slice(0, 300)}`);
                }
                return;
            }
            const message: KaspKillMessage = { type: 'kasp:kill', detail };
            window.postMessage(message, window.location.origin);
        } catch {
            // a missed event only means one missed sound
        }
    };

    // What the game prints for a player's action in the battle log, in the same form (the nickname is plain text, digits only
    // too: owner 2026-12-15, a nickname of "2093" was skipped for the clan tag when the nickname was guessed as the first string
    // with a letter): TankUserActionLog(userLabelData=UserLabelData(userId=1, uid=a, ...), type=CHANGE_EQUIPMENT).
    const ACTION_PATTERN = new RegExp(`^TankUserActionLog\\(userLabelData=${LABEL}, type=(\\w+)\\)$`);
    let warnedAction = false;

    // Called from inside the game's code, so it must never throw into it.
    window.__kaspSendAction = function (_className: string, obj: unknown): void {
        try {
            const text = String(obj);
            const match = ACTION_PATTERN.exec(text);
            if (match === null) {
                if (!warnedAction) {
                    warnedAction = true;
                    warn(`${LOG} a battle log action was not understood, its change marker is skipped: ${text.slice(0, 300)}`);
                }
                return;
            }
            const message: KaspUserActionMessage = { type: 'kasp:useraction', uid: match[2], action: match[5] };
            window.postMessage(message, window.location.origin);
        } catch {
            // a missed action only means one marker is not lit
        }
    };

    // BattleStatistics holds the time left of the battle (remainingTimeInSec), whether the battle is running
    // (roundStarted) and whether it is loaded (battleLoaded). Its fields are minified, but its toString names them
    // ("remainingTimeInSec=" + this.eq2_1), so the source of toString is read once to learn which property holds which
    // value, and after that each copy is three plain property reads. The game makes a copy on every update of the
    // battle, so a message is posted only when one of the three values changed. The time left is sent once, when the
    // player joins, and then stays the same in every copy, so it is the receiver's job to count down from it.
    interface BattleTimeFields {
        readonly remaining: string;
        readonly started: string;
        readonly loaded: string;
    }

    const battleTimeFields = new WeakMap<object, BattleTimeFields | null>();
    let lastBattleTime = '';
    let warnedBattleTime = false;

    function battleTimeFieldsOf(obj: object): BattleTimeFields | null {
        const method = (obj as { toString?: unknown }).toString;
        if (typeof method !== 'function') return null;
        if (battleTimeFields.has(method)) return battleTimeFields.get(method) ?? null;
        const labels = new Map<string, string>();
        for (const match of Function.prototype.toString.call(method).matchAll(/\b([A-Za-z]+)=.{0,35}?this\.([\w$]+)/g)) {
            labels.set(match[1], match[2]);
        }
        const remaining = labels.get('remainingTimeInSec');
        const started = labels.get('roundStarted');
        const loaded = labels.get('battleLoaded');
        const fields = remaining !== undefined && started !== undefined && loaded !== undefined ? { remaining, started, loaded } : null;
        battleTimeFields.set(method, fields);
        return fields;
    }

    // Called from inside the game's code, so it must never throw into it.
    window.__kaspSendBattleTime = function (_className: string, obj: unknown): void {
        try {
            if (obj === null || typeof obj !== 'object') return;
            const fields = battleTimeFieldsOf(obj);
            if (fields === null) {
                if (!warnedBattleTime) {
                    warnedBattleTime = true;
                    warn(`${LOG} the battle time fields were not found in BattleStatistics, the battle music is skipped`);
                }
                return;
            }
            const remaining: unknown = Object.getOwnPropertyDescriptor(obj, fields.remaining)?.value;
            const roundStarted: unknown = Object.getOwnPropertyDescriptor(obj, fields.started)?.value;
            const battleLoaded: unknown = Object.getOwnPropertyDescriptor(obj, fields.loaded)?.value;
            if (typeof remaining !== 'number' || typeof roundStarted !== 'boolean' || typeof battleLoaded !== 'boolean') return;
            const key = `${remaining}|${roundStarted}|${battleLoaded}`;
            if (key === lastBattleTime) return;
            lastBattleTime = key;
            const message: KaspBattleTimeMessage = { type: 'kasp:battle-time', detail: { remaining, roundStarted, battleLoaded } };
            window.postMessage(message, window.location.origin);
        } catch {
            // a missed update only means the music may start late or not at all
        }
    };

    // Called from inside the game's code, so it must never throw into it. The argument is the reload time the event
    // carries, a number of SECONDS (25 at the owner's grenade level, 15.496 for the time left); it is posted in milliseconds,
    // 0 when it cannot be read.
    window.__kaspSendGrenadeThrow = function (reload?: unknown): void {
        try {
            const seconds = Number(String(reload));
            const reloadMs = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0;
            const message: KaspGrenadeThrowMessage = { type: 'kasp:grenade-throw', reloadMs };
            window.postMessage(message, window.location.origin);
        } catch {
            // a missed throw only means one missed sound
        }
    };

    // The battle loading screen and the start screen tell when they open and close (patchLoadingScreens), for the player's own loading
    // videos (loading_videos.ts). Called from inside the game's code, so it must never throw into it.
    // The plain loading screen reports its state at each of its updates, so only a change is posted.
    const loadingShown = new Map<string, boolean>();
    window.__kaspLoadingScreen = function (screen: unknown, open: unknown): void {
        try {
            if (screen !== 'battle' && screen !== 'start' && screen !== 'plain') return;
            const shown = open === true;
            if (loadingShown.get(screen) === shown) return;
            loadingShown.set(screen, shown);
            const message: KaspLoadingScreenMessage = { type: 'kasp:loading-screen', screen, open: shown };
            window.postMessage(message, window.location.origin);
        } catch {
            // a missed message only means a video that does not start or stop
        }
    };

    // The game builds a GarageItem for each item of the garage (a turret, a hull, a paint) when the garage is first opened
    // (not at load) and again whenever one changes, and each carries its name, its category and whether it is mounted. A mounted
    // turret is announced once (and again only when it is another turret), so a receiver learns the player's turret at load
    // and at every change in the garage. The property names are the game's own, found by the patch (patchGarageItem) and passed in.
    let mountedTurretId = '';
    // The last announcement, said again whenever a receiver asks (kasp:mounted-request), because the game builds its items at
    // load and may do it before the receiver is listening.
    let announcedTurret: KaspMountedMessage | null = null;

    onMessage('kasp:mounted-request', () => {
        if (announcedTurret !== null) window.postMessage(announcedTurret, window.location.origin);
    });

    // Called from inside the game's code, so it must never throw into it.
    window.__kaspSendGarageItem = function (obj: unknown, idProp: string, nameProp: string, categoryProp: string, mountedProp: string): void {
        try {
            const item = obj as Record<string, unknown>;
            if (item[mountedProp] !== true || String(item[categoryProp]) !== 'WEAPON') return;
            announceMounted(String(item[nameProp]), String(item[idProp]));
        } catch {
            // a missed announcement only means the lock sounds stay as they were
        }
    };

    // A mounted turret is announced once, and again only when it is another turret.
    function announceMounted(name: string, id: string, baseId?: string): void {
        if (mountedTurretId === id) return;
        mountedTurretId = id;
        const message: KaspMountedMessage = baseId === undefined ? { type: 'kasp:mounted', name, id } : { type: 'kasp:mounted', name, id, baseId };
        announcedTurret = message;
        window.postMessage(message, window.location.origin);
    }

    // The player's own user id, from the game's SetUserId at load (the constructor of that class holds a function, so patchUserId
    // adds the call at the end of it).
    let ownUserId = '';

    // Called from inside the game's code, so it must never throw into it.
    window.__kaspSendUserId = function (obj: unknown, idProp: string): void {
        try {
            const value = (obj as Record<string, unknown>)[idProp];
            ownUserId = value === null || value === undefined ? '' : String(value);
        } catch {
            // without the id the battle's tank list cannot be read, and the garage still says the turret
        }
    };

    // The lobby chat's private talks (build-plan 45b): every new chat message the game takes in passes here (patchPrivateChat);
    // private_chat.ts keeps the private ones, one talk per player. Called from inside the game's code, so it must never throw into it.
    let chatFields: ChatFields | null = null;
    // the game's store's list of the parts it feeds (a field), the list's iterator(), hasNext(), next(), and the call that tells a part
    interface StoreFeed {
        readonly subscribers: string;
        readonly iterator: string;
        readonly hasNext: string;
        readonly next: string;
        readonly notify: string;
    }
    window.__kaspChatIn = function (message: unknown, makeList: unknown): void {
        try {
            if (chatFields === null) return;
            setListMaker(makeList);
            keepPrivate(message, chatFields, ownUserId);
        } catch {
            // a message we could not read stays where the game put it
        }
    };
    // The list the chat window shows (the state maker, patchChatTimes, which hands over the game's store too): private_chat.ts's
    // listFor (GENERAL without private messages, PRIVATE the picked talk, the clan chat as it is). With the lobby interface's mark off
    // (switched off in this session: no bar to see the talks), and on any error, the game's own list.
    // the game's store, and how its list of the parts it feeds is read and told of a change (patchPrivateChat)
    let chatStore: Record<string, unknown> | null = null;
    let storeFeed: StoreFeed | null = null;
    // the kind of the chat's messages part (its prototype), learned from any of its asks made as its own method (all but the first
    // ask of each opened chat), so the redraw tells that part alone
    let chatKind: object | null = null;
    window.__kaspLobbyChatList = function (this: unknown, list: unknown, clanChat: unknown, store?: unknown): unknown {
        try {
            if (chatFields === null || !document.documentElement.hasAttribute('data-kasp-lobby-ui')) return list;
            if (storeFeed !== null && isObject(store) && isObject(store[storeFeed.subscribers])) chatStore = store;
            if (chatKind === null && storeFeed !== null && isObject(this) && typeof this[storeFeed.notify] === 'function') chatKind = Object.getPrototypeOf(this) as object;
            return listFor(list, clanChat, chatFields);
        } catch {
            return list;
        }
    };
    // A view change redraws the chat the way any change of the game's store does: the store's own call on the chat's messages part
    // (it asks for its list again on the next frame and redraws). Found among the parts the store feeds by its kind, never kept as
    // one part: the game's first ask, when the chat opens, is not made as the part's method, so a part kept from it would be the old,
    // closed chat (owner's live check, 2026-12-17). Every part is told only until the kind is known (each chat row and name is a
    // part too: hundreds, each checking itself again).
    function redrawChat(): void {
        const store = chatStore;
        const feed = storeFeed;
        if (store === null || feed === null) return;
        const parts: unknown[] = [];
        const walker = callMethod(store[feed.subscribers], feed.iterator);
        while (callMethod(walker, feed.hasNext) === true) parts.push(callMethod(walker, feed.next));
        const kind = chatKind;
        const known = kind !== null && parts.some((part) => isObject(part) && Object.getPrototypeOf(part) === kind);
        for (const part of parts) {
            if (known && !(isObject(part) && Object.getPrototypeOf(part) === kind)) continue;
            const tell = isObject(part) ? part[feed.notify] : undefined;
            if (typeof tell === 'function') (tell as (store: unknown) => unknown).call(part, store);
        }
    }

    function callMethod(target: unknown, method: string): unknown {
        const fn = isObject(target) ? target[method] : undefined;
        return typeof fn === 'function' ? (fn as () => unknown).call(target) : undefined;
    }

    // For the switch bar (lobby_ui.ts), there once both chat hooks are in: the talks and the view, and a view change.
    function startPrivateChat(fields: ChatFields, feed: StoreFeed): void {
        chatFields = fields;
        storeFeed = feed;
        onPrivateChange(() => window.dispatchEvent(new Event('kasp-private-chat')));
        window.__kaspPrivateChat = {
            talks: () => talksByLast().map((talk) => ({ partner: talk.partner, unread: talk.unread })),
            view: viewOf,
            clan: inClan,
            show(partner) {
                setView(partner);
                redrawChat();
            },
        };
        // the chat box's address (patchChatAddress), only while the lobby interface's mark is on
        const lobbyUi = (): boolean => document.documentElement.hasAttribute('data-kasp-lobby-ui');
        window.__kaspChatTo = () => {
            try {
                return lobbyUi() ? sendTo() : null;
            } catch {
                return null;
            }
        };
        window.__kaspChatHide = (uid, mode) => {
            try {
                return lobbyUi() && hidesAddress(uid, mode);
            } catch {
                return false;
            }
        };
    }

    // When the player enters a battle the game says, for every tank in it, what is mounted on it, in the text
    // SetTankInfo(user=3074457415728181208, info=TankInfoCC [hullBaseId = 921009707333 hullDeviceId = 1931010007813
    // hullId = 921009707339 weaponBaseId = 920009631151 weaponDeviceId = 1931009801096 weaponId = 920009631157 ]).
    // The text is read, not the object, so a renamed minified property cannot swap the fields. Only the player's own tank is used,
    // and its turret ids are announced: the same ids the garage's item carries for the same turret.
    const TANK_INFO = /^SetTankInfo\(user=(-?\d+), info=TankInfoCC \[hullBaseId = \d+ hullDeviceId = \S+ hullId = \d+ weaponBaseId = (\d+) weaponDeviceId = \S+ weaponId = (\d+) \]\)$/;
    let warnedTankInfo = false;
    // The game's own turret list (readTurretList, read when the game's code is patched): each turret's id before its upgrades
    // (weaponBaseId) -> its plain name ("vulcan"). Empty when the list could not be read.
    let turretKinds: Readonly<Record<string, string>> = {};

    // The player's turret, for every part that needs it (window.__kaspTurret): its id before its upgrades and its plain name,
    // '' when the game's list has no such id.
    function noteOwnTurret(baseId: string): void {
        const plain = Object.prototype.hasOwnProperty.call(turretKinds, baseId) ? (turretKinds[baseId] ?? '') : '';
        window.__kaspTurret = { id: baseId, plain };
    }

    // Called from inside the game's code, so it must never throw into it.
    window.__kaspSendTankInfo = function (_className: string, obj: unknown): void {
        try {
            const text = String(obj);
            const match = TANK_INFO.exec(text);
            if (match === null) {
                if (!warnedTankInfo) {
                    warnedTankInfo = true;
                    warn(`${LOG} a tank info was not understood, the turret is not read from the battle: ${text.slice(0, 300)}`);
                }
                return;
            }
            if (ownUserId === '' || match[1] !== ownUserId) return;
            noteOwnTurret(match[2]);
            announceMounted('', match[3], match[2]);
        } catch {
            // a missed announcement only means the lock sounds stay as they were
        }
    };

    // Replacing a weapon's sound. The game loads each weapon sound from an address like
    // /0/16723/73/217/31345722114416/sound.mp3 (four numbers that name the resource, then a version number) and decodes
    // the file with decodeAudioData. The address of each loaded file is remembered by the data object the loader produced
    // (the same object reaches decodeAudioData), and when the address holds a resource number from the list that
    // weapon_sounds.ts sent, the game decodes the owner's file for that number (each file has its own numbers, so each
    // distance of a shot can have its own sound), instead. The game still plays the result where it
    // always played the sound. Until the list and the files arrive (kasp:sound-swap) nothing is touched.
    const SOUND_FILE = /\/sound\.(?:mp3|wav|ogg)(?:\?|$)/;
    const RESOURCE_NUMBER = /^\d+(?:\/\d+){1,5}$/;
    const MAX_SWAP_BYTES = 2 * 1024 * 1024;
    const MAX_SWAP_FILES = 10;
    const MAX_SWAP_NUMBERS = 50;

    interface SoundReplacement {
        readonly data: ArrayBuffer;
        readonly numbers: readonly string[];
    }

    interface SoundSwap {
        readonly replacements: readonly SoundReplacement[];
    }

    let soundSwap: SoundSwap | null = null;
    let warnedSwap = false;

    function isNumberList(value: unknown): value is string[] {
        return (
            Array.isArray(value) &&
            value.length <= MAX_SWAP_NUMBERS &&
            value.every((item) => typeof item === 'string' && RESOURCE_NUMBER.test(item))
        );
    }

    function readReplacement(value: unknown): SoundReplacement | null {
        if (!value || typeof value !== 'object') return null;
        const { data, numbers } = value as Partial<Record<'data' | 'numbers', unknown>>;
        if (!(data instanceof ArrayBuffer) || data.byteLength === 0 || data.byteLength > MAX_SWAP_BYTES) return null;
        if (!isNumberList(numbers) || numbers.length === 0) return null;
        return { data, numbers };
    }

    // The swap in a message, or null when it is not a valid one: a bad file or number list makes the whole message
    // invalid, so the game's sounds are never half replaced by a message that was not understood. The game's own scripts
    // share this window, so every field is checked.
    function readSwapMessage(data: unknown): SoundSwap | null {
        if (!data || typeof data !== 'object' || (data as { type?: unknown }).type !== 'kasp:sound-swap') return null;
        const { replacements } = data as { replacements?: unknown };
        if (!Array.isArray(replacements) || replacements.length > MAX_SWAP_FILES) return null;
        const read = replacements.map(readReplacement);
        const valid = read.filter((item): item is SoundReplacement => item !== null);
        if (valid.length !== read.length || valid.length === 0) return null;
        return { replacements: valid };
    }

    // What decodeAudioData should be given instead of the game's data for this address, or null to leave it alone.
    function swappedData(address: string | undefined): ArrayBuffer | null {
        if (soundSwap === null || address === undefined) return null;
        // the first file that lists a matching number wins, and each decode gets its own copy
        for (const replacement of soundSwap.replacements) {
            if (replacement.numbers.some((number) => address.includes(`/${number}/`))) return replacement.data.slice(0);
        }
        return null;
    }

    // Sounds that depend on the mounted turret. The lock sounds are shared by several turrets (the Gauss and the Striker use the
    // same three files), and the game loads and decodes them before it says which turret the player has, so they cannot be
    // swapped as the game decodes them. Instead, the audio buffer the game made from such a file is rewritten in place (the game
    // plays the same buffer every time) with the owner's sound while the mounted turret is the one the sound is for, and the
    // buffer's own samples are put back for any other turret. weapon_sounds.ts sends the files (kasp:late-sounds) and the turret
    // it made out of the game's announcement (kasp:turret).
    interface LateGroup {
        readonly turret: string;
        readonly data: ArrayBuffer;
        readonly numbers: readonly string[];
    }

    const NUMBERS_OF_ADDRESS = /\/(\d+(?:\/\d+){3})\/\d+\/sound\.(?:mp3|wav|ogg)(?:\?|$)/;
    const TURRET_NAME = /^[a-z][a-z0-9-]*$/;
    let lateGroups: readonly LateGroup[] = [];
    let activeTurret = '';
    let warnedLate = false;
    let decodeWithoutSwap: ((this: BaseAudioContext, data: ArrayBuffer) => Promise<AudioBuffer>) | null = null;
    // the game's own buffers, by the numbers of the sound file they were decoded from
    const decodedByNumbers = new Map<string, WeakRef<AudioBuffer>>();
    const ownSamples = new WeakMap<AudioBuffer, Array<Float32Array<ArrayBuffer>>>();
    // the owner's file now written into a game buffer (a lock sound or a far shot file)
    const appliedData = new WeakMap<AudioBuffer, ArrayBuffer>();
    // the owner's files decoded, by file and sample rate
    const decodedFiles = new WeakMap<ArrayBuffer, Map<number, Promise<AudioBuffer>>>();
    let applying: Promise<void> = Promise.resolve();

    function readLateMessage(data: unknown): LateGroup[] | null {
        if (!data || typeof data !== 'object' || (data as { type?: unknown }).type !== 'kasp:late-sounds') return null;
        const { groups } = data as { groups?: unknown };
        if (!Array.isArray(groups) || groups.length === 0 || groups.length > MAX_SWAP_FILES) return null;
        const read: LateGroup[] = [];
        for (const value of groups) {
            if (!value || typeof value !== 'object') return null;
            const { turret, data: bytes, numbers } = value as Partial<Record<'turret' | 'data' | 'numbers', unknown>>;
            if (typeof turret !== 'string' || !TURRET_NAME.test(turret)) return null;
            if (!(bytes instanceof ArrayBuffer) || bytes.byteLength === 0 || bytes.byteLength > MAX_SWAP_BYTES) return null;
            if (!isNumberList(numbers) || numbers.length === 0) return null;
            read.push({ turret, data: bytes, numbers });
        }
        return read;
    }

    function scheduleApply(): void {
        applying = applying.then(applyLateSounds).catch((e: unknown) => {
            if (!warnedLate) {
                warnedLate = true;
                warn(`${LOG} the lock or far shot sounds could not be changed, the game's own stay:`, e instanceof Error ? e.message : e);
            }
        });
    }

    // The owner's file a decoded game sound should hold now: a far shot file always has its weapon's far sound, a lock sound has
    // the mounted turret's own. null when the game's own samples belong in it, undefined when no file of ours is for it.
    function wantedData(numbers: string): ArrayBuffer | null | undefined {
        for (const group of farGroups) if (farNumbers.get(group.weapon)?.has(numbers) === true) return group.data;
        const groups = lateGroups.filter((group) => group.numbers.includes(numbers));
        if (groups.length === 0) return undefined;
        return groups.find((group) => group.turret === activeTurret)?.data ?? null;
    }

    // Called for every sound the game decodes; only the ones a file of ours is for are of interest.
    function rememberDecoded(address: string, buffer: AudioBuffer): void {
        const match = NUMBERS_OF_ADDRESS.exec(address);
        if (match === null) return;
        decodedByNumbers.set(match[1], new WeakRef(buffer));
        if (wantedData(match[1]) !== undefined) scheduleApply();
    }

    // The owner's file decoded at the buffer's sample rate, so the samples can be copied as they are.
    function replacementFor(data: ArrayBuffer, rate: number, channels: number): Promise<AudioBuffer> {
        let byRate = decodedFiles.get(data);
        if (byRate === undefined) decodedFiles.set(data, (byRate = new Map()));
        let loading = byRate.get(rate);
        if (loading === undefined) {
            if (decodeWithoutSwap === null) return Promise.reject(new Error('the page has no audio decoder to use'));
            loading = decodeWithoutSwap.call(new OfflineAudioContext(channels, 1, rate), data.slice(0));
            byRate.set(rate, loading);
        }
        return loading;
    }

    async function applyLateSounds(): Promise<void> {
        for (const [numbers, reference] of decodedByNumbers) {
            const buffer = reference.deref();
            if (buffer === undefined) {
                decodedByNumbers.delete(numbers);
                continue;
            }
            const wanted = wantedData(numbers);
            if (wanted === undefined || wanted === (appliedData.get(buffer) ?? null)) continue;
            const channels = buffer.numberOfChannels;
            if (wanted === null) {
                const own = ownSamples.get(buffer);
                if (own !== undefined) for (let channel = 0; channel < channels; channel++) buffer.copyToChannel(own[channel], channel);
                appliedData.delete(buffer);
                continue;
            }
            if (!ownSamples.has(buffer)) {
                ownSamples.set(buffer, Array.from({ length: channels }, (_unused, channel) => buffer.getChannelData(channel).slice()));
            }
            const replacement = await replacementFor(wanted, buffer.sampleRate, channels);
            for (let channel = 0; channel < channels; channel++) {
                const source = replacement.getChannelData(Math.min(channel, replacement.numberOfChannels - 1));
                const samples = new Float32Array(buffer.length);
                samples.set(source.subarray(0, buffer.length));
                buffer.copyToChannel(samples, channel);
            }
            appliedData.set(buffer, wanted);
        }
    }

    // The far shot files. Another tank's shot from farther than 8000 game units (about 80 m) is not its normal shot file turned
    // down: the game plays a separate far file at full volume, with no fade by distance (its farShotParams: refDistance 1,
    // rolloff 0), so the far file itself must sound far. The Gauss has three (powerShotFarSound1 to 3, taken in turn by each
    // tank's shot counter), the Magnum one (farShotSound, for a shot charged over half). Their numbers are not in the list:
    // patchFarSounds makes the game's getter of each hand its sound resource to window.__kaspFarSound, whose info prints as
    // ResourceInfo(type=..., subType=..., id=<64-bit id>, version=..., isLazy=...). The address numbers are that id in base 8,
    // the way the game builds the address: id>>32 / (low>>>16 & 65535) / (low>>>8 & 255) / (low & 255).
    // weapon_sounds.ts sends a far sound of the owner's for each weapon switched on (kasp:far-sounds), and it is written into every
    // far file of that weapon the game has named, the same way as the lock sounds (applyLateSounds), whichever comes first.
    const RESOURCE_INFO = /^ResourceInfo\(.*?\bid=(\d{1,20}),/;
    const MAX_FAR_GROUPS = 4;
    interface FarGroup {
        readonly weapon: string;
        readonly data: ArrayBuffer;
    }
    let farGroups: readonly FarGroup[] = [];
    const farNumbers = new Map<string, Set<string>>();     // weapon -> the numbers of its far files the game has named
    const seenFarResources = new WeakSet<object>();
    let warnedFar = false;
    let warnedFarMessage = false;

    // The far sounds in a message, or null when it is not a valid one (a bad group makes the whole message invalid).
    function readFarMessage(data: unknown): FarGroup[] | null {
        if (!data || typeof data !== 'object' || (data as { type?: unknown }).type !== 'kasp:far-sounds') return null;
        const { groups } = data as { groups?: unknown };
        if (!Array.isArray(groups) || groups.length === 0 || groups.length > MAX_FAR_GROUPS) return null;
        const read: FarGroup[] = [];
        for (const value of groups) {
            if (!value || typeof value !== 'object') return null;
            const { weapon, data: bytes } = value as Partial<Record<'weapon' | 'data', unknown>>;
            if (typeof weapon !== 'string' || !TURRET_NAME.test(weapon)) return null;
            if (!(bytes instanceof ArrayBuffer) || bytes.byteLength === 0 || bytes.byteLength > MAX_SWAP_BYTES) return null;
            read.push({ weapon, data: bytes });
        }
        return read;
    }

    function numbersOfId(id: string): string | null {
        const value = BigInt(id);
        if (value >= 1n << 64n) return null;
        const low = value & 0xffffffffn;
        return [value >> 32n, (low >> 16n) & 0xffffn, (low >> 8n) & 0xffn, low & 0xffn].map((part) => part.toString(8)).join('/');
    }

    // The address numbers of a game sound resource, read from the text of its info object, or null.
    function resourceNumbers(resource: object): string | null {
        for (const value of Object.values(resource)) {
            if (!value || typeof value !== 'object') continue;
            const match = RESOURCE_INFO.exec(String(value));
            if (match !== null) return numbersOfId(match[1]);
        }
        return null;
    }

    // Called from inside the game's code (each far sound getter), so it must never throw into it.
    window.__kaspFarSound = function (weapon: string, resource: unknown): void {
        try {
            if (!resource || typeof resource !== 'object' || seenFarResources.has(resource)) return;
            seenFarResources.add(resource);
            const numbers = resourceNumbers(resource);
            if (numbers === null) {
                if (!warnedFar) {
                    warnedFar = true;
                    warn(`${LOG} a far shot sound of the ${weapon} has no id to read, far shots keep the game's own sound`);
                }
                return;
            }
            let known = farNumbers.get(weapon);
            if (known === undefined) farNumbers.set(weapon, (known = new Set()));
            if (known.has(numbers)) return;
            known.add(numbers);
            log(`${LOG} far shot file of the ${weapon}: ${numbers}`);
            if (farGroups.some((group) => group.weapon === weapon)) scheduleApply();
        } catch {
            // a missed far file only keeps the game's own far sound for it
        }
    };

    function installSoundSwap(): void {
        const addressOfData = new WeakMap<object, string>();

        onMessage('kasp:sound-swap', (data) => {
            const next = readSwapMessage(data);
            if (next !== null) {
                soundSwap = next;
            } else if (!warnedSwap) {
                warnedSwap = true;
                warn(`${LOG} a sound swap message was not understood, the game's own sounds stay`);
            }
        });

        onMessage('kasp:late-sounds', (data) => {
            const groups = readLateMessage(data);
            if (groups !== null) {
                lateGroups = groups;
                scheduleApply();
            } else if (!warnedLate) {
                warnedLate = true;
                warn(`${LOG} a turret sound message was not understood, the game's own lock sounds stay`);
            }
        });
        onMessage('kasp:far-sounds', (data) => {
            const groups = readFarMessage(data);
            if (groups !== null) {
                farGroups = groups;
                scheduleApply();
            } else if (!warnedFarMessage) {
                warnedFarMessage = true;
                warn(`${LOG} a far shot sound message was not understood, far shots keep the game's own sound`);
            }
        });
        onMessage('kasp:turret', (data) => {
            const turret = data['turret'];
            if (typeof turret === 'string' && (turret === '' || TURRET_NAME.test(turret))) {
                activeTurret = turret;
                scheduleApply();
            }
        });

        requestParts.sound = (request, address) => {
            if (!SOUND_FILE.test(address)) return;
            request.addEventListener('load', () => {
                try {
                    const response: unknown = request.response;
                    if (response instanceof ArrayBuffer) addressOfData.set(response, address);
                } catch {
                    // the swap must never break the game's loading
                }
            });
        };

        if (typeof Response !== 'undefined') {
            const originalArrayBuffer = Response.prototype.arrayBuffer;
            Response.prototype.arrayBuffer = function (this: Response): Promise<ArrayBuffer> {
                const address = this.url;
                const result = originalArrayBuffer.call(this);
                if (SOUND_FILE.test(address)) {
                    result.then((data) => addressOfData.set(data, address), () => undefined);
                }
                return result;
            };
        }

        if (typeof BaseAudioContext !== 'undefined') {
            const originalDecode = BaseAudioContext.prototype.decodeAudioData;
            decodeWithoutSwap = originalDecode as unknown as typeof decodeWithoutSwap;
            BaseAudioContext.prototype.decodeAudioData = function (
                this: BaseAudioContext,
                data: ArrayBuffer,
                success?: DecodeSuccessCallback | null,
                failure?: DecodeErrorCallback | null,
            ): Promise<AudioBuffer> {
                let source = data;
                try {
                    source = swappedData(addressOfData.get(data)) ?? data;
                } catch {
                    source = data;
                }
                const result = originalDecode.call(this, source, success, failure);
                try {
                    const address = addressOfData.get(data);
                    if (address !== undefined && result && typeof result.then === 'function') {
                        result.then((buffer) => rememberDecoded(address, buffer), () => undefined);
                    }
                } catch {
                    // the turret sounds must never break the game's decoding
                }
                return result;
            };
        }
    }

    try {
        installSoundSwap();
    } catch (e: unknown) {
        warn(`${LOG} the sound swap could not start, the game's own sounds stay:`, e instanceof Error ? e.message : e);
    }

    interface Hook {
        readonly className: string;
        // The window function the game's constructor calls, and the name the log uses for it.
        readonly call: '__kaspSendAction' | '__kaspSendKill' | '__kaspSendBattleTime' | '__kaspSendTankInfo';
        readonly label: string;
    }

    const HOOKS: readonly Hook[] = [
        { className: 'TankUserActionLog', call: '__kaspSendAction', label: 'change-counter' },
        { className: 'TankDestroyActionLog', call: '__kaspSendKill', label: 'kill-sounds' },
        { className: 'BattleStatistics', call: '__kaspSendBattleTime', label: 'battle-music' },
        { className: 'SetTankInfo', call: '__kaspSendTankInfo', label: 'tank-info' },
    ];

    // The code with the hook added to the class's constructor, or null when the bundle no longer looks the way the two
    // patterns expect. The first pattern finds the name of the property the game prints first in the class's text, which
    // names the constructor's first field; the second finds the constructor that assigns it.
    function patchClass(code: string, hook: Hook): readonly Edit[] | null {
        const property = new RegExp(`return"${hook.className}\\(\\w+="\\+(?:[\\w$]+\\()?this\\.(\\w+)`).exec(code);
        if (property === null) {
            warn(`${LOG} could not find the ${hook.className} property name in this bundle, ${hook.label} hook skipped`);
            return null;
        }
        const propName = property[1];
        const constructorPattern = new RegExp(`(function [\\w$]+\\([^)]{1,150}\\)\\{[^{}]{0,800}?this\\.${propName}=[\\w$]+(?:,this\\.[\\w$]+=[\\w$]+){0,30})\\}`);
        const found = constructorPattern.exec(code);
        if (found === null) {
            warn(`${LOG} could not find the ${hook.className} constructor for property "${propName}", ${hook.label} hook skipped`);
            return null;
        }
        // right before the constructor's closing brace
        return [{ at: found.index + found[1].length, length: 0, text: `, window.${hook.call}("${hook.className}", this)` }];
    }

    // The game keeps a cooldown for each of the player's own supplies, and one handler of that system runs when the
    // player's grenade starts its reload (the reload event carries the full reload time, above zero only after a throw;
    // dying or joining sends none, and other players' tanks have no such handler). The event also comes again, with the
    // time that is left, when the game adds the grenade to the battle again during a reload, so the receiver must tell
    // a throw from a repeat (grenade_sounds.ts does, by the time the event carries). The handler has no readable name,
    // but it sits just before the readable text of the data class ResetCooldownHudMessage, so the last handler of this
    // shape inside the 4000 characters before that text is the one:
    //   return Ex(n.j15g_1,Cx(0))>0&&ext(t,tR(),n.j15g_1),Lq
    // and the call in front of its last part becomes (window.__kaspSendGrenadeThrow(n.j15g_1),ext(t,tR(),n.j15g_1)).
    const COOLDOWN_ANCHOR = 'return"ResetCooldownHudMessage(supplyType=';
    const COOLDOWN_RANGE = 4000;
    const RELOAD_HANDLER = /return [\w$]+\(([\w$]+)\.([\w$]+),[\w$]+\(0\)\)>0&&([\w$]+\([\w$]+,[\w$]+\(\),\1\.\2\))/g;

    function patchGrenadeThrow(code: string): readonly Edit[] | null {
        const anchor = code.indexOf(COOLDOWN_ANCHOR);
        if (anchor < 0) {
            warn(`${LOG} could not find the supply cooldown in this bundle, grenade-sounds hook skipped`);
            return null;
        }
        const start = Math.max(0, anchor - COOLDOWN_RANGE);
        const matches = [...code.slice(start, anchor).matchAll(RELOAD_HANDLER)];
        const last = matches[matches.length - 1];
        if (last === undefined) {
            warn(`${LOG} could not find the grenade reload handler in this bundle, grenade-sounds hook skipped`);
            return null;
        }
        const [whole, object, field, call] = last;
        const callAt = start + last.index + whole.length - call.length;
        return [{ at: callAt, length: call.length, text: `(window.__kaspSendGrenadeThrow(${object}.${field}),${call})` }];
    }

    // The game's GarageItem has about fifty fields and its constructor assigns them in one flat list, which is too long for
    // patchClass. The text the game builds for it names the property that holds each field (id=, name=, category=,
    // mounted=), and the call goes right after the mounted assignment, when the first twelve fields are set:
    //   this.bra_1=t,this.cra_1=n, ... ,this.mra_1=c   ->   ..., this.mra_1=c,window.__kaspSendGarageItem(this,"bra_1",...)
    const GARAGE_ITEM_TEXT = /return"GarageItem\(id="\+(?:[\w$]+\()?this\.([\w$]+)[^]{0,60}?", name="\+(?:[\w$]+\()?this\.([\w$]+)[^]{0,60}?", category="\+(?:[\w$]+\()?this\.([\w$]+)[^]{0,1200}?", mounted="\+(?:[\w$]+\()?this\.([\w$]+)/;

    function patchGarageItem(code: string): readonly Edit[] | null {
        const text = GARAGE_ITEM_TEXT.exec(code);
        if (text === null) {
            warn(`${LOG} could not find the garage item's fields in this bundle, mounted-turret hook skipped`);
            return null;
        }
        const [, id, name, category, mounted] = text;
        const assignments = new RegExp(`(this\\.${id}=[\\w$]+(?:,this\\.[\\w$]+=[\\w$]+){0,30}?,this\\.${mounted}=[\\w$]+)`, 'g');
        const found = [...code.matchAll(assignments)];
        const only = found[0];
        if (only === undefined || found.length !== 1) {
            warn(`${LOG} could not find the garage item constructor in this bundle, mounted-turret hook skipped`);
            return null;
        }
        const call = `window.__kaspSendGarageItem(this,"${id}","${name}","${category}","${mounted}")`;
        return [{ at: only.index + only[0].length, length: 0, text: `,${call}` }];
    }

    // SetUserId's constructor holds a function, which patchClass cannot step over, so the call goes at the end of it:
    //   this.etd_1=t}   ->   this.etd_1=t,window.__kaspSendUserId(this,"etd_1")}
    function patchUserId(code: string): readonly Edit[] | null {
        const text = /return"SetUserId\(userId="\+[\w$]*\(?this\.([\w$]+)/.exec(code);
        if (text === null) {
            warn(`${LOG} could not find the user id class in this bundle, the battle's turret hook and the chat translation are skipped`);
            return null;
        }
        const property = text[1];
        const tail = new RegExp(`this\\.${property}=([\\w$]+)\\}`, 'g');
        const found = [...code.matchAll(tail)];
        const only = found[0];
        if (only === undefined || found.length !== 1) {
            warn(`${LOG} could not find the user id constructor in this bundle, the battle's turret hook and the chat translation are skipped`);
            return null;
        }
        // right before the constructor's closing brace
        return [{ at: only.index + only[0].length - 1, length: 0, text: `,window.__kaspSendUserId(this,"${property}")` }];
    }

    // The game's own turret list, read (nothing is edited) when the game's code is patched, so the player's turret is known from his
    // first battle on, with no garage step and no list of ours: a new turret comes in with the game's own file. The battle tab draws
    // each tank's turret picture from its turret id before upgrades (TankInfoCC's weaponBaseId) by comparing it with each fixed id
    // of the game's turret table, one branch per turret (main.01e07fd1.js):
    //   h=null==a?null:a.zl8_1;null==h||ga(_,new ma(pa((u=Yt(e=h,cn().m1q2_1)?En():Yt(e,cn().n1q2_1)?Cn():...:an(),_n.yps(u)
    // The table and the pictures come from two other modules of the game, through the module's imports (cn=k.$_$.g1, En=z.$_$.bh):
    //   the table:    t.$_$.g1=function(){return null==Np&&new FYn,Np}   function FYn(){Np=this,this.m1q2_1=new _$(-1725502949,449),...
    //   a picture:    t.$_$.bh=Xx   function Xx(){return Hj(),Db}   function Hj(){...,Db=new Vj("tsunamiResistance",375),...
    // so each id (a Long: low and high 32 bits) gets the picture's name, which gives the turret's plain name. All the branches are
    // read, or none: a branch that could not be followed means the game changed this code.
    const TURRET_WORDS: Readonly<Record<string, string>> = { rocketLauncher: 'striker', artillery: 'magnum', scorpio: 'scorpion' };
    // A module of the game's bundle in its Kotlin form: 21300:(t,n,i)=>{!function(t,n,i,r,...){...}(t.exports,i(69103),...)}
    const MODULE_HEAD = ':(t,n,i)=>{!function(';
    // (the biggest module of 01e07fd1 imports 505 modules, its parameter list is 2111 characters long)
    const MODULE_TAIL = /\}\(t\.exports((?:,i\(\d+\))*)\)\}/g;

    function readTurretList(code: string): Readonly<Record<string, string>> | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find ${what} in this bundle, the game's turret list is not read (no turret for the assist mark)`);
            return null;
        };
        const esc = (name: string): string => name.replace(/\$/g, '\\$');
        // The module that holds this spot (or the one with this id): its text, and the module id behind each of its parameters.
        const moduleAt = (at: number): { readonly text: string; readonly imports: Readonly<Record<string, string>> } | null => {
            const start = code.lastIndexOf(MODULE_HEAD, at);
            if (start < 0) return null;
            MODULE_TAIL.lastIndex = at;
            const tail = MODULE_TAIL.exec(code);
            const params = /^\(([\w$,]+)\)/.exec(code.slice(start + MODULE_HEAD.length - 1, start + MODULE_HEAD.length + 20000))?.[1];
            if (tail === null || params === undefined) return null;
            const ids = ['', ...[...(tail[1] ?? '').matchAll(/i\((\d+)\)/g)].map((found) => found[1] ?? '')];
            const imports: Record<string, string> = {};
            params.split(',').forEach((param, k) => {
                if (k > 0 && ids[k] !== undefined) imports[param] = ids[k] ?? '';
            });
            return { text: code.slice(start, tail.index + tail[0].length), imports };
        };
        // each module is found once: every turret picture comes from the same one
        const modules = new Map<string, ReturnType<typeof moduleAt>>();
        const moduleById = (id: string): ReturnType<typeof moduleAt> => {
            if (modules.has(id)) return modules.get(id) ?? null;
            const at = code.search(new RegExp(String.raw`[,{]${id}${esc(MODULE_HEAD).replace(/[(){}]/g, '\\$&')}`));
            const module = at < 0 ? null : moduleAt(at + 1 + id.length + MODULE_HEAD.length);
            modules.set(id, module);
            return module;
        };
        // What a name a module imports is in the module it comes from: name=z.$_$.key -> t.$_$.key=<that> there.
        const imported = (from: NonNullable<ReturnType<typeof moduleAt>>, name: string): { readonly module: NonNullable<ReturnType<typeof moduleAt>>; readonly value: string } | null => {
            const bound = new RegExp(String.raw`[,;{ ]${esc(name)}=([\w$]+)\.\$_\$\.([\w$]+)[,;]`).exec(from.text);
            const id = bound === null ? undefined : from.imports[bound[1] ?? ''];
            const module = id === undefined ? null : moduleById(id);
            if (bound === null || module === null) return null;
            const exported = new RegExp(String.raw`t\.\$_\$\.${esc(bound[2] ?? '')}=(function\(\)\{[^{}]*\}|[\w$]+)[,;}]`).exec(module.text);
            return exported === null ? null : { module, value: exported[1] ?? '' };
        };

        const tankInfo = /"TankInfoCC \[";return\([^]{0,600}?weaponBaseId = "\+(?:[\w$]+\()?this\.([\w$]+)/.exec(code);
        if (tankInfo === null) return skip("the tank info's turret id");
        const field = tankInfo[1] ?? '';
        // Its plain text first (a pattern tried at every spot of the 10 MB file takes over a second), then the whole head around it.
        const marker = `.${field};null==`;
        const shape = new RegExp(String.raw`([\w$]+)=null==[\w$]+\?null:[\w$]+\.${esc(field)};null==\1\|\|[\w$]+\([\w$]+,new [\w$]+\([\w$]+\(\([\w$]+=`, 'y');
        const heads: { readonly index: number; readonly id: string; readonly end: number }[] = [];
        for (let found = code.indexOf(marker); found >= 0 && heads.length < 5; found = code.indexOf(marker, found + 1)) {
            // the head starts at most 120 characters before: h=null==a?null:a
            const start = code.lastIndexOf('=null==', found);
            const name = start < 0 ? null : /([\w$]+)$/.exec(code.slice(Math.max(0, start - 40), start));
            if (name === null || found - start > 120) continue;
            shape.lastIndex = start - (name[1] ?? '').length;
            const head = shape.exec(code);
            if (head !== null) heads.push({ index: head.index, id: head[1] ?? '', end: head.index + head[0].length });
        }
        const head = heads[0];
        if (head === undefined || heads.length !== 1) return skip("the battle tab's turret picture");
        const id = head.id;
        // The chain, branch by branch, from right after its head: Yt(e=h,cn().m1q2_1)?En():Yt(e,cn().n1q2_1)?Cn():...:an(),
        let at = head.end;
        const first = new RegExp(String.raw`([\w$]+)\(([\w$]+)=${esc(id)},([\w$]+)\(\)\.([\w$]+)\)\?([\w$]+)\(\):`, 'y');
        first.lastIndex = at;
        const opened = first.exec(code);
        if (opened === null) return skip("the battle tab's turret branches");
        const [, equals = '', subject = '', table = '', firstKey = '', firstPicture = ''] = opened;
        const branches: [string, string][] = [[firstKey, firstPicture]];
        at = first.lastIndex;
        const next = new RegExp(String.raw`${esc(equals)}\(${esc(subject)},${esc(table)}\(\)\.([\w$]+)\)\?([\w$]+)\(\):`, 'y');
        for (let found = (next.lastIndex = at, next.exec(code)); found !== null && branches.length < 100; found = next.exec(code)) {
            branches.push([found[1] ?? '', found[2] ?? '']);
            at = next.lastIndex;
        }
        // the last branch (no turret: an() here), then the chain's value goes on: an(),_n.yps(u)
        const end = /[\w$]+\(\),/y;
        end.lastIndex = at;
        if (!end.test(code)) return skip("the battle tab's turret branches' end");

        const tab = moduleAt(head.index);
        if (tab === null) return skip("the battle tab's module");
        // The table's ids: its export makes it once (return null==Np&&new FYn,Np), its constructor sets each id.
        const tableExport = imported(tab, table);
        const maker = tableExport === null ? undefined : /^function\(\)\{return null==([\w$]+)&&new ([\w$]+),\1\}$/.exec(tableExport.value)?.[2];
        const body = tableExport === null || maker === undefined ? undefined : new RegExp(String.raw`function ${esc(maker)}\(\)\{([^{}]*)\}`).exec(tableExport.module.text)?.[1];
        if (body === undefined) return skip("the game's turret table");
        const ids: Record<string, string> = {};
        for (const [, key = '', low = '0', high = '0'] of body.matchAll(/this\.([\w$]+)=new [\w$]+\((-?\d+),(-?\d+)\)/g)) {
            ids[key] = ((BigInt(high) << BigInt(32)) + (BigInt(low) & BigInt(0xffffffff))).toString();
        }
        // Each picture's name: function Xx(){return Hj(),Db}, and in Hj: Db=new Vj("vulcanResistance",379
        const kinds: Record<string, string> = {};
        for (const [key, picture] of branches) {
            const source = imported(tab, picture);
            // the export is the getter's name, or the getter itself
            const getterText = source === null ? '' : /^[\w$]+$/.test(source.value) ? (new RegExp(String.raw`function ${esc(source.value)}\(\)\{[^{}]*\}`).exec(source.module.text)?.[0] ?? '') : source.value;
            const getter = /^function(?: [\w$]+)?\(\)\{return ([\w$]+)\(\),([\w$]+)\}$/.exec(getterText);
            const init = source === null || getter === null ? -1 : source.module.text.indexOf(`function ${getter[1] ?? ''}(){`);
            const made = source === null || getter === null || init < 0 ? null : new RegExp(String.raw`[,;]${esc(getter[2] ?? '')}=new [\w$]+\("([A-Za-z]{2,40})",\d+`).exec(source.module.text.slice(init, source.module.text.indexOf('}', init)));
            const word = (made?.[1] ?? '').replace(/Resistance$/, '');
            const turret = (TURRET_WORDS[word] ?? word).toLowerCase();
            const turretId = ids[key];
            if (turretId === undefined || !/^[a-z]{2,40}$/.test(turret)) return skip(`the turret picture of the table's ${key}`);
            kinds[turretId] = turret;
        }
        return kinds;
    }

    // The far shot sounds (see window.__kaspFarSound). Each is read through a getter of one shape, the field's name in its error:
    //   if(null!=t)return t;Fn("powerShotFarSound1")}   ->   if(null!=t)return window.__kaspFarSound("gauss",t),t;Fn(...)}
    // All four must be found exactly once, or none goes in.
    const FAR_SOUND_GETTERS: ReadonlyArray<{ readonly field: string; readonly weapon: string }> = [
        { field: 'powerShotFarSound1', weapon: 'gauss' },
        { field: 'powerShotFarSound2', weapon: 'gauss' },
        { field: 'powerShotFarSound3', weapon: 'gauss' },
        { field: 'farShotSound', weapon: 'magnum' },
    ];

    function patchFarSounds(code: string): readonly Edit[] | null {
        const edits: Edit[] = [];
        for (const { field, weapon } of FAR_SOUND_GETTERS) {
            const getter = new RegExp(`if\\(null!=([\\w$]+)\\)return \\1;[\\w$]+\\("${field}"\\)\\}`, 'g');
            const found = [...code.matchAll(getter)];
            const only = found[0];
            if (only === undefined || found.length !== 1) {
                warn(`${LOG} could not find the game's ${field} in this bundle, far-sounds hook skipped (far shots keep the game's own sound)`);
                return null;
            }
            const variable = only[1];
            const at = only.index + `if(null!=${variable})return `.length;
            edits.push({ at, length: variable.length, text: `window.__kaspFarSound("${weapon}",${variable}),${variable}` });
        }
        return edits;
    }

    // The battle's files (about 680: its screen icons, pictures, fonts and small models) are opened by the game only when a search
    // or a battle starts, which kept the page busy for about 1.8 s at the first search (owner's trace 2026-11-28: all from the disk
    // cache, so nothing is downloaded, the time is the opening). The game keeps that load behind a one-time start, and one of its
    // two callers is the step for Fight(battleId=..., battleTeam=...), where the file's name for the load is read:
    //   t instanceof Vtt?(Fx().kep(),i=n)          and at the file's top          Fx=g.$_$.zj
    // That top line becomes Fx=(window.__kaspStartBattleFiles=function(){Fx().kep()},g.$_$.zj), which hangar_files.ts calls while
    // the game loads its hangar (the loading screen), so the first search finds them open. A second start does nothing, so the
    // game's own starts stay as they are.
    const FIGHT_TEXT = /\(([\w$]+)\)\.toString=function\(\)\{return"Fight\(battleId="/g;

    function patchBattleFiles(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the ${what} in this bundle, battle-files hook skipped (the first search loads them)`);
            return null;
        };
        const fight = exactlyOne(code, FIGHT_TEXT);
        if (fight === null) return skip('Fight action');
        const start = exactlyOne(code, new RegExp(`instanceof ${asPattern(fight[1])}\\?\\(([\\w$]+)\\(\\)\\.([\\w$]+)\\(\\),`, 'g'));
        if (start === null) return skip('battle files start');
        const [, getter, method] = start;
        const declaration = new RegExp(`(?<=[,;\\s])${asPattern(getter)}=([\\w$]+\\.\\$_\\$\\.[\\w$]+)(?=[,;])`, 'g');
        const tops = [...code.slice(0, start.index).matchAll(declaration)];
        const top = tops[tops.length - 1];
        if (top === undefined) return skip('battle files name');
        const text = `${getter}=(window.__kaspStartBattleFiles=function(){${getter}().${method}()},${top[1]})`;
        return [{ at: top.index, length: top[0].length, text }];
    }

    // The extension's own tab in the game's settings screen (build-plan 17, see blueprint/context/settings-tab.md). The game
    // builds that screen from three fixed tables: the list of tabs, the place of the yellow bar for each tab, and the panel for
    // each tab. Four edits put our tab in all three, so the game draws it, selects it, slides its own bar to it and remembers it
    // like its own tabs; for our tab it draws an empty panel box, which settings_tab.ts fills. All four or none: when one place
    // is not found, the game keeps its own tabs. The places are found by their shape, as in this build (names change per build):
    //   tabs:  JS([new aMi(RNi().o1s3(),AQ()), ...])          the entry class is the one whose text is "MenuItem(key=..., category=..."
    //   name:  _.fap(t.yat(i.q1s6_1))                         the tab's text, from its name key
    //   bar:   Z$(a,function(t,n,i){switch(n.k3_1){case 3:return Zq(i); ... default:return Zq(-1e3)}}(0,<open tab>,e))
    //   panel: switch(...k3_1){case 3:default:o=Ny(AAi);break; ... case 8:o=Ny(nOi)} ... c.kap(o,JPi)
    const SETTINGS_TAB_LABEL = 'Twizzy extension';
    // A number none of the game's tabs has (the game's own are 0 to 8).
    const SETTINGS_TAB_NUMBER = 99;
    const SETTINGS_TAB_ANCHOR = 'CONTROL';
    const SETTINGS_ITEM_TEXT = /\(([\w$]+)\)\.toString=function\(\)\{return"MenuItem\(key="\+[\w$]*\(?this\.([\w$]+)\)?\+", category="\+this\.([\w$]+)\.toString\(\)/g;
    const SETTINGS_BAR = /function\(([\w$]+),([\w$]+),([\w$]+)\)\{switch\(\2\.([\w$]+)\)\{(?:case \d:return ([\w$]+)\(\3(?:\+\d+\|0)?\);)+default:return \5\(-1e3\)\}\}\(0,([\w$.]+),[\w$]+\)/g;
    // The loop that draws the tabs, a little before the bar: for(var o=r.t();o.u();)cMi(this,s,o.v())
    const SETTINGS_LOOP = /for\(var ([\w$]+)=([\w$]+)\.([\w$]+)\(\);\1\.([\w$]+)\(\);\)[\w$]+\(this,[\w$]+,\1\.([\w$]+)\(\)\)/g;
    const SETTINGS_LOOP_RANGE = 1500;
    let settingsTabWarned = false;

    // One change to the game's script: the text at `at` (an index in the original code), `length` characters long, becomes `text`.
    type Edit = KaspEdit;

    // What the patched list calls: puts our tab right after CONTROLS (or last, when CONTROLS is not in the list). Our entry is
    // made by the game's own entry class, with CONTROLS' name key, which our tab never shows (it has its own text).
    function addSettingsTab(items: unknown[], make: (key: unknown) => unknown, keyField: string, categoryField: string): unknown[] {
        try {
            const at = items.findIndex((item) => isObject(item) && String(item[categoryField]) === SETTINGS_TAB_ANCHOR);
            const anchor = items[at < 0 ? items.length - 1 : at];
            if (!isObject(anchor)) return items;
            if (at < 0 && !settingsTabWarned) {
                settingsTabWarned = true;
                warn(`${LOG} no ${SETTINGS_TAB_ANCHOR} tab in the settings list, the extension's tab goes last`);
            }
            items.splice(at < 0 ? items.length : at + 1, 0, make(anchor[keyField]));
        } catch (e: unknown) {
            warn(`${LOG} could not add the extension's settings tab:`, e instanceof Error ? e.message : e);
        }
        return items;
    }

    function patchSettingsTab(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the settings ${what} in this bundle, settings-tab hook skipped`);
            return null;
        };
        const item = exactlyOne(code, SETTINGS_ITEM_TEXT);
        if (item === null) return skip('tab entry');
        const [, itemClass, keyField, categoryField] = item;

        const list = exactlyOne(code, new RegExp(`\\(\\[new ${asPattern(itemClass)}\\([^\\[\\]]*?\\)(?:,new ${asPattern(itemClass)}\\([^\\[\\]]*?\\))*\\]\\)`, 'g'));
        if (list === null) return skip('tab list');
        const name = exactlyOne(code, new RegExp(`([\\w$]+)\\.([\\w$]+)\\(([\\w$]+)\\.${asPattern(keyField)}\\)`, 'g'));
        if (name === null) return skip('tab name');
        const bar = exactlyOne(code, SETTINGS_BAR);
        if (bar === null) return skip('bar position');
        const [, , , , numberField, size, openTab] = bar;
        const loop = exactlyOne(code.slice(Math.max(0, bar.index - SETTINGS_LOOP_RANGE), bar.index), SETTINGS_LOOP);
        if (loop === null) return skip('tab loop');
        const [, , listVar, iterate, hasNext, next] = loop;
        const count = new RegExp(`8===${asPattern(listVar)}\\.([\\w$]+)\\(\\)\\?-15:-10`).exec(code.slice(Math.max(0, bar.index - SETTINGS_LOOP_RANGE), bar.index));
        if (count === null) return skip('tab count');
        const panel = exactlyOne(code, new RegExp(`\\.${asPattern(numberField)}\\)\\{(case 3:default:([\\w$]+)=([\\w$]+)\\([\\w$]+\\);break;(?:case \\d:\\2=\\3\\([\\w$]+\\);break;)*case \\d:\\2=\\3\\([\\w$]+\\)\\})`, 'g'));
        if (panel === null) return skip('panel choice');
        const panelVar = panel[2];
        const panelEnd = panel.index + panel[0].length;
        const draw = new RegExp(`([\\w$]+)\\.([\\w$]+)\\(${asPattern(panelVar)},([\\w$]+)\\)`).exec(code.slice(panelEnd, panelEnd + 200));
        if (draw === null) return skip('panel drawing');

        // Our tab's category: what the game keeps as the open tab. The game compares categories as the same object, reads their
        // number, and calls these three on them.
        const category: Record<string, unknown> = {
            [numberField]: SETTINGS_TAB_NUMBER,
            equals(other: unknown) { return this === other; },
            hashCode() { return SETTINGS_TAB_NUMBER; },
            toString() { return 'TWIZZY'; },
        };
        window.__kaspSettingsTab = category;
        window.__kaspSettingsTabAdd = addSettingsTab;

        const ours = 'window.__kaspSettingsTab';
        return [
            {
                at: list.index,
                length: list[0].length,
                text: `((window.__kaspSettingsTabAdd||function(a){return a})(${list[0].slice(1, -1)},function(k){return new ${itemClass}(k,${ours})},"${keyField}","${categoryField}"))`,
            },
            {
                at: name.index,
                length: name[0].length,
                text: `(${name[3]}.${categoryField}===${ours}?"${SETTINGS_TAB_LABEL}":${name[0]})`,
            },
            {
                at: bar.index,
                length: bar[0].length,
                text: `function(c){for(var k=0,w=${listVar}.${iterate}();w.${hasNext}();k=k+1|0)if(w.${next}().${categoryField}===c)return ${size}(5*(k-${listVar}.${count[1]}()+5));return ${size}(-1e3)}(${openTab})`,
            },
            {
                at: panel.index + numberField.length + 3,
                length: 0,
                text: `case ${SETTINGS_TAB_NUMBER}:${panelVar}=null;break;`,
            },
            {
                at: panelEnd + draw.index,
                length: draw[0].length,
                text: `null!=${panelVar}&&${draw[0]}`,
            },
        ];
    }

    // Shared by the battle tab hooks below. Each element of the game's tables is made by a small function that builds one
    // element class with no attributes, and the game gives an element its attributes with one helper, as it does for the alt
    // text of the rank picture. A hook that puts our own attributes on an element swaps the game's maker for a function that
    // builds the same class with that helper. As in this build (names change per build):
    //   made:        function Dk(t){return new ki(Xn(),t)}
    //   attributes:  new Ch(Vn(["alt",null,"src",n]),...)
    const ATTRIBUTE_LIST = /new [\w$]+\(([\w$]+)\(\["alt",/g;
    const GAME_MODULE_RANGE = 20000;
    // The attribute helper is found from the nearest pictures with an alt text, which in this build sit up to 22000
    // characters from the count's icon; every one of them in reach must use the same helper.
    const GAME_ATTRIBUTE_RANGE = 30000;

    function elementMaker(factory: string): RegExp {
        return new RegExp(`function ${asPattern(factory)}\\(([\\w$]+)\\)\\{return new ([\\w$]+)\\([\\w$]+\\(\\),\\1\\)\\}`, 'g');
    }

    function around(code: string, at: number, range: number): string {
        return code.slice(Math.max(0, at - range), at + range);
    }

    // The one name the pattern's first group finds in the text, or null when it finds none or more than one.
    function onlyName(text: string, pattern: RegExp): string | null {
        const names = new Set([...text.matchAll(pattern)].map((found) => found[1]));
        const [name] = names;
        return names.size === 1 && name !== undefined ? name : null;
    }

    // The class the game's maker `factory` builds, when exactly one such maker is in reach of the place.
    function elementClassNear(code: string, at: number, factory: string): string | null {
        const made = [...around(code, at, GAME_MODULE_RANGE).matchAll(elementMaker(factory))];
        return made.length === 1 ? made[0][2] ?? null : null;
    }

    function attributeHelperNear(code: string, at: number): string | null {
        return onlyName(around(code, at, GAME_ATTRIBUTE_RANGE), ATTRIBUTE_LIST);
    }

    // The code that replaces the game's maker: the same element class, with our attributes (a list of name, value pairs).
    function makerWithAttributes(element: string, attributes: string, list: string): string {
        return `function(kaspChild){return new ${element}(${attributes}([${list}]),kaspChild)}`;
    }

    // The change column of the battle tab (build-plan 18a, see blueprint/context/battle-stats-table.md). The game builds each team
    // table from a list of header cells, and draws each player row with one function that adds the row's cells in order, the
    // kills/deaths cell last. Two edits make the game draw one more column itself: a header after the skull, drawn by the game's
    // own header icon method with our picture, and one more cell after kills/deaths that carries the player's nickname, which
    // change_counter.ts marks. Both or none: when one place is not found, the game keeps its own table. The places are found by
    // their shape, as in this build (names change per build):
    //   headers:  r.columns=function(t,n){... return ku([r,e,u,s,o,new $_(ni,ni,mm(t))])}(t,n),r.keys=i,r.elementClass=Ln(Jk)
    //   header:   function(t){return function(n){return t.j1u9(n,v),On}}(t)
    //   row end:  var S=Xk,C=Nn.nut(S);C.juv().zp7(zk().y1u9()); ... T.tao(t.props.itemKey.h1u8_1+"/"+...),C.sao(T.s9k()),n.sao(C.s9k())}
    //   cell:     function Xk(t){return new Ch(Xn(),t)}, with attributes given the way the rank picture's are: Vn(["alt",null,"src",n])
    //   nickname: the row data's text, "UserBattleStatistic(userId="+... +", uid="+this.a1u8_1
    const BATTLE_TAB_CELL_ATTRIBUTE = 'data-kasp-change';
    const BATTLE_TAB_HEADERS = /\.columns=function\(([\w$]+),[\w$]+\)\{([^]{0,2000}?)return ([\w$]+)\(\[([^[\]]{1,300})\]\)\}\([\w$]+,[\w$]+\),[\w$]+\.keys=[\w$]+,[\w$]+\.elementClass=/g;
    const BATTLE_TAB_HEADER_ICON = /function\(([\w$]+)\)\{return function\(([\w$]+)\)\{return \1\.([\w$]+)\(\2,[\w$]+\),([\w$]+)\}\}\(\1\)/;
    const BATTLE_TAB_LAST_HEADER = /new ([\w$]+)\(([\w$]+),\2,[\w$]+\([\w$]+\)\)$/;
    const BATTLE_TAB_ROW_END = /([\w$]+)\.([\w$]+)\(([\w$]+)\.props\.itemKey\.[\w$]+\+"\/"\+\3\.props\.itemKey\.[\w$]+\),([\w$]+)\.([\w$]+)\(\1\.([\w$]+)\(\)\),([\w$]+)\.\5\(\4\.\6\(\)\)\}/g;
    const BATTLE_TAB_NICKNAME = /"UserBattleStatistic\(userId="[^]{0,200}?", uid="\+(?:[\w$]+\()?this\.([\w$]+)/g;
    const BATTLE_TAB_CELL_RANGE = 800;
    const BATTLE_TAB_FACTORY_RANGE = 3000;
    const BATTLE_TAB_ROW_RANGE = 10000;

    function patchBattleTab(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the battle tab ${what} in this bundle, battle-tab hook skipped`);
            return null;
        };
        const headers = exactlyOne(code, BATTLE_TAB_HEADERS);
        if (headers === null) return skip('header list');
        const [, table, body, , list] = headers;
        const icon = BATTLE_TAB_HEADER_ICON.exec(body);
        if (icon === null) return skip('header icon');
        const [, , , iconMethod, unit] = icon;
        const last = BATTLE_TAB_LAST_HEADER.exec(list);
        if (last === null) return skip('last header');
        const [, columnClass, absent] = last;

        const row = exactlyOne(code, BATTLE_TAB_ROW_END);
        if (row === null) return skip('row end');
        const [, , , component, cell, append, build, rowBuilder] = row;
        const cellCode = new RegExp(`var ([\\w$]+)=([\\w$]+),${asPattern(cell)}=([\\w$]+)\\.([\\w$]+)\\(\\1\\);${asPattern(cell)}\\.([\\w$]+)\\(\\)\\.([\\w$]+)\\(([\\w$]+)\\(\\)\\.([\\w$]+)\\(\\)\\)`)
            .exec(code.slice(Math.max(0, row.index - BATTLE_TAB_CELL_RANGE), row.index));
        if (cellCode === null) return skip('kills/deaths cell');
        const [, , factory, builder, make, css, addStyle, styles, style] = cellCode;
        const element = elementMaker(factory).exec(code.slice(row.index, row.index + BATTLE_TAB_FACTORY_RANGE));
        if (element === null) return skip('cell element');
        const attributeLists = [...code.slice(Math.max(0, row.index - BATTLE_TAB_ROW_RANGE), row.index).matchAll(ATTRIBUTE_LIST)];
        if (attributeLists.length !== 1) return skip('attribute list');
        const attributes = attributeLists[0][1];
        const nickname = exactlyOne(code, BATTLE_TAB_NICKNAME);
        if (nickname === null) return skip('nickname field');

        const listEnd = headers.index + headers[0].indexOf(`[${list}]`) + 1 + list.length;
        const header = `,new ${columnClass}(${absent},${absent},function(h){return ${table}.${iconMethod}(h,window.__kaspChangeHeader||""),${unit}})`;
        const rowEnd = row.index + row[0].length - 1;
        const maker = makerWithAttributes(element[2], attributes, `"${BATTLE_TAB_CELL_ATTRIBUTE}",String(${component}.props.itemKey.${nickname[1]})`);
        const kaspCell = `;var kaspCell=${builder}.${make}(${maker});`
            + `kaspCell.${css}().${addStyle}(${styles}().${style}());${rowBuilder}.${append}(kaspCell.${build}())`;
        return [{ at: listEnd, length: 0, text: header }, { at: rowEnd, length: 0, text: kaspCell }];
    }

    // The protection colours of the battle tab (build-plan 18c, see blueprint/context/battle-stats-table.md). The game draws each
    // protection icon as a stencil of its turret's picture filled with one colour (red for the protection against the player's
    // own turret), in two places: a slot of a player row and an item of the count under the tables. The page cannot tell which
    // turret an icon is for, so the game is made to write it on the element that holds the icon: the type's own name
    // (RAILGUN_RESISTANCE...) in data-kasp-protection, and data-kasp-own="1" where it draws red; battle_tab.css does the rest.
    // Both or none. The places, as in this build (names change per build):
    //   icon:  ze(c,i.bl4_1.equals(t.props.itemKey.t1u8_1)&&!t.props.itemKey.v1u8_1?pi().k1i3_1:pi().g1hz_1),C_(c,"url("+S_.uuq(i.bl4_1)+")")
    //          ze(h,i.equals(t.pas_1.o1u5_1)?pi().k1i3_1:pi().g1hz_1),C_(h,"url("+S_.uuq(i)+")")
    //   slot:  function $k(t,n,i){var r=Dk,e=Nn.nut(r), ...   function em(t,n,i,r){var e=qm,u=Nn.nut(e), ...
    const PROTECTION_ICON = /([\w$]+)\(([\w$]+),([^?;{}]{1,200})\?[\w$]+\(\)\.[\w$]+:[\w$]+\(\)\.[\w$]+\),[\w$]+\(\2,"url\("\+([\w$]+)\.([\w$]+)\(([\w$.]+)\)\+"\)"\)/g;
    const PROTECTION_SLOT = /function [\w$]+\(([\w$,]*)\)\{var ([\w$]+)=([\w$]+),[\w$]+=([\w$]+)\.([\w$]+)\(\2\)/g;
    const PROTECTION_SLOT_RANGE = 1500;

    // The names of the row data's fields that tell an enemy, read from the text the game builds for it:
    // "UserBattleStatistic(userId="+... +", isLocalUser="+this.z1u7_1+ ... +", team="+this.i1u8_1.toString()+ ...
    interface RowFields {
        readonly isLocalUser: string;
        readonly team: string;
        readonly isTeamMode: string;
        readonly currentUserTeam: string;
    }

    function rowFieldsOf(code: string): RowFields | null {
        const at = code.indexOf('"UserBattleStatistic(userId="');
        if (at < 0 || code.indexOf('"UserBattleStatistic(userId="', at + 1) >= 0) return null;
        // Only the row data's own text, which ends with its function: the next class's text names fields too.
        const end = code.indexOf('}', at);
        if (end < 0) return null;
        const text = code.slice(at, end);
        const field = (name: string): string | null =>
            new RegExp(`", ${name}="\\+(?:[\\w$]+\\()?this\\.([\\w$]+)`).exec(text)?.[1] ?? null;
        const isLocalUser = field('isLocalUser');
        const team = field('team');
        const isTeamMode = field('isTeamMode');
        const currentUserTeam = field('currentUserTeam');
        if (isLocalUser === null || team === null || isTeamMode === null || currentUserTeam === null) return null;
        return { isLocalUser, team, isTeamMode, currentUserTeam };
    }

    function patchProtectionColours(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the protection ${what} in this bundle, protection-colours hook skipped`);
            return null;
        };
        const icons = allOf(code, PROTECTION_ICON);
        if (icons.length !== 2 || icons[0][4] !== icons[1][4] || icons[0][5] !== icons[1][5]) return skip('icons');
        const row = rowFieldsOf(code);
        if (row === null) return skip('row fields');
        const edits: Edit[] = [];
        for (const icon of icons) {
            const [, , , condition, , , type] = icon;
            const before = code.slice(Math.max(0, icon.index - PROTECTION_SLOT_RANGE), icon.index);
            const slots = [...before.matchAll(PROTECTION_SLOT)];
            const slot = slots[slots.length - 1];
            if (slot === undefined) return skip('slot');
            const [whole, params, slotVar, factory, builder, make] = slot;
            // The added code reads the icon's own names (i, t...), so the slot must be the icon's own function: no other
            // function starts in between, and every name the type and the colour test start with is one of its inputs.
            const inputs = new Set(params.split(','));
            const used = [...`${type} ${condition}`.matchAll(/(?<![\w$.])([\w$]+)\./g)].map((found) => found[1]);
            if (/\}function [\w$]+\(/.test(before.slice(slot.index)) || used.some((name) => !inputs.has(name))) return skip('slot');
            const element = elementClassNear(code, icon.index, factory);
            if (element === null) return skip('slot element');
            const attributes = attributeHelperNear(code, icon.index);
            if (attributes === null) return skip('attribute list');
            // A row slot belongs to one player, an enemy or not; the count under the tables only counts enemies.
            const owner = /([\w$]+)\.props\.itemKey\./.exec(condition);
            let enemy = '"1"';
            if (type.includes('.')) {
                if (owner === null) return skip('row owner');
                const p = `${owner[1]}.props.itemKey`;
                enemy = `(!${p}.${row.isLocalUser}&&(!${p}.${row.isTeamMode}||!${p}.${row.team}.equals(${p}.${row.currentUserTeam})))?"1":null`;
            }
            const call = `${builder}.${make}(${slotVar})`;
            edits.push({
                at: Math.max(0, icon.index - PROTECTION_SLOT_RANGE) + slot.index + whole.length - call.length,
                length: call.length,
                text: `${builder}.${make}(${makerWithAttributes(element, attributes, `"data-kasp-protection",String(${type}),"data-kasp-own",(${condition})?"1":null,"data-kasp-enemy",${enemy}`)})`,
            });
        }
        return edits;
    }

    // The battle tab's own colours (owner, 2026-11-11): every player row of the Tab screen that is an ally's (the player's own, or a
    // teammate's in a team battle) gets data-kasp-ally="1", so battle_tab.css colours the allies' and the enemies' rows with a
    // plain attribute and nothing has to be checked while the table is open. The row is made by the row component's own maker,
    // found by the row's key text, as in this build (names change per build):
    //   An(Jk).jap=function(t){var n=Sk,i=Nn.nut(n);i.cap("BattleTabStatisticRow_"+this.props.itemKey.y1u7_1.toString());
    // The maker is replaced by the same element class with the attribute; the row data is read right there (this.props.itemKey),
    // with the row fields read from the row data's text, as for the enemies' protection icons.
    // The row's element maker sits further from the row's code than other makers (about 69000 characters in this build); it
    // must still be the only one of its name and shape in reach.
    const BATTLE_TAB_ROW_ELEMENT_RANGE = 120000;
    const BATTLE_TAB_ROW = /var ([\w$]+)=([\w$]+),([\w$]+)=([\w$]+)\.([\w$]+)\(\1\);\3\.[\w$]+\("BattleTabStatisticRow_"\+this\.props\.itemKey\./g;

    function patchBattleTabRows(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the battle tab row ${what} in this bundle, the allies' rows keep the enemies' colour`);
            return null;
        };
        const rows = [...code.matchAll(BATTLE_TAB_ROW)];
        if (rows.length !== 1) return skip('maker');
        const [whole, factoryVar, factory, , builder, make] = rows[0];
        const fields = rowFieldsOf(code);
        if (fields === null) return skip('fields');
        const made = [...around(code, rows[0].index, BATTLE_TAB_ROW_ELEMENT_RANGE).matchAll(elementMaker(factory))];
        const element = made.length === 1 ? made[0][2] : undefined;
        if (element === undefined) return skip('element');
        const attributes = attributeHelperNear(code, rows[0].index);
        if (attributes === null) return skip('attribute list');
        const p = 'this.props.itemKey';
        const ally = `${p}.${fields.isLocalUser}||${p}.${fields.isTeamMode}&&${p}.${fields.team}!=null&&${p}.${fields.team}.equals(${p}.${fields.currentUserTeam})`;
        // Read here, where this is the row, and handed to the maker, which runs later.
        const maker = `function(kaspAlly){return ${makerWithAttributes(element, attributes, '"data-kasp-ally",kaspAlly')}}((${ally})?"1":null)`;
        const call = `${builder}.${make}(${factoryVar})`;
        const at = rows[0].index + whole.indexOf(call);
        return [{ at, length: call.length, text: `${builder}.${make}(${maker})` }];
    }

    // The battle tab rows without the game's hover state (build-plan 42). Each row keeps State(overed=...): its mouseover handler
    // sets it, its mouseout handler clears it, and each change draws the row again, which restyled the whole page about 26 times
    // a second with Tab held and the mouse moving (owner's trace, 2026-12-09). The state only changes the visibility and width of
    // four cells (protections, GS or levels, turret, hull), and battle_tab.css forces all of them visible at fixed widths, so the
    // re-draw changed nothing on screen. Both handler calls are taken out, both or none, and every row stays "not hovered".
    // As in build 01e07fd1 (names change per build):
    //   state: Tn(yk).y7k=function(t){return new yk(t)},Tn(yk).toString=function(){return"State(overed="+this.d1uw_1+")"}
    //   row:   Tn(rq).rar=function(t){var n=Rk,i=Pn.yv2(n);i.kar("BattleTabStatisticRow_"+this.props.itemKey.w1ut_1.toString()); ...
    //          var e,u=i.iar();Pa(u,(e=this,function(t){return e.yau(e.xau_1.y7k(!0)),Mn})),
    //          Ma(u,function(t){return function(n){return t.yau(t.xau_1.y7k(!1)),Mn}}(this)),Ik(this,i,this.xau_1.d1uw_1),t.aar(i.x9m())}
    const BATTLE_TAB_HOVER_STATE = '«Tn»(«S»).«copy»=function(«t»){return new «S»(«t»)},«Tn»(«S»).toString=function(){return"State(overed="+this.«overed»+")"}';
    const BATTLE_TAB_HOVER_HANDLERS =
        'var «e»,«u»=«i».«attrs»();«over»(«u»,(«e»=this,function(«t»){return «e».«set»(«e».«state».«copy»(!0)),«unit»})),' +
        '«out»(«u»,function(«a»){return function(«b»){return «a».«set»(«a».«state».«copy»(!1)),«unit»}}(this)),«cells»(this,«i»,this.«state».«overed»),';
    const BATTLE_TAB_ROW_KEY = '"BattleTabStatisticRow_"';
    const BATTLE_TAB_HOVER_RANGE = 1500;

    function patchBattleTabHover(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the battle tab row ${what} in this bundle, the rows keep the game's hover`);
            return null;
        };
        const state = findShape(code, BATTLE_TAB_HOVER_STATE);
        if (state === null) return skip('hover state');
        const key = code.indexOf(BATTLE_TAB_ROW_KEY);
        if (key < 0 || code.indexOf(BATTLE_TAB_ROW_KEY, key + 1) >= 0) return skip('render');
        // only the row render's own code, just after its key text
        const render = code.slice(key, key + BATTLE_TAB_HOVER_RANGE);
        const known = { copy: state.names['copy'] ?? '', overed: state.names['overed'] ?? '' };
        const found = findShape(render, BATTLE_TAB_HOVER_HANDLERS, known);
        if (found === null) return skip('hover handlers');
        const h = found.names;
        const over = `${h['over']}(${h['u']},(${h['e']}=this,function(${h['t']}){return ${h['e']}.${h['set']}(${h['e']}.${h['state']}.${known.copy}(!0)),${h['unit']}})),`;
        const out = `${h['out']}(${h['u']},function(${h['a']}){return function(${h['b']}){return ${h['a']}.${h['set']}(${h['a']}.${h['state']}.${known.copy}(!1)),${h['unit']}}}(this)),`;
        const overAt = found.text.indexOf(over);
        const outAt = found.text.indexOf(out);
        if (overAt < 0 || outAt < 0) return skip('hover handlers');
        return [
            { at: key + found.at + overAt, length: over.length, text: '' },
            { at: key + found.at + outAt, length: out.length, text: '' },
        ];
    }

    // The turret colours of the battle tab (build-plan 18c). A row's turret cell starts with the turret's icon, which the game
    // draws as a white picture (a CSS background) chosen by the turret's id through a chain of id tests; it is the same picture
    // as that turret's protection. Two edits, both or none: the icon element gets data-kasp-turret with the turret's id, and the
    // game also sets the same picture as the icon's stencil (mask-image), which looks exactly the same until battle_tab.css
    // takes the white picture away and puts the turret's colour behind the stencil. As in this build:
    //   var e,u,s=Ik,o=Nn.nut(s),_=o.juv(),h=t.props.itemKey.w1u8_1,a=null==h?null:h.rl3_1;null==a||wh(_,new vh(lh((u=Jt(e=a,...)?In():...:cn(),an.ipl(u)))))
    // The hull cell is drawn the same way just after it; only the first one, the turret's, is edited.
    const TURRET_ICON = /var ([\w$]+),([\w$]+),([\w$]+)=([\w$]+),([\w$]+)=([\w$]+)\.([\w$]+)\(\3\),([\w$]+)=\5\.([\w$]+)\(\),([\w$]+)=([\w$]+)\.props\.itemKey\.([\w$]+),([\w$]+)=null==\10\?null:\10\.([\w$]+);null==\13\|\|([\w$]+)\(\8,new ([\w$]+)\(([\w$]+)\(\(\2=/g;
    const TURRET_CHAIN_RANGE = 3000;
    // The game's function that sets an element's stencil (mask-image): C_(c,"url("+...
    const STENCIL_SETTER = /([\w$]+)\([\w$]+,"url\("\+/g;

    function patchTurretColours(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the turret ${what} in this bundle, turret-colours hook skipped`);
            return null;
        };
        const cells = [...code.matchAll(TURRET_ICON)];
        if (cells.length !== 2) return skip('icon cells');
        const turret = cells[0];
        const [whole, , picture, factoryVar, factory, , builder, make, css, , , component, tank, , field] = turret;
        // The picture call must end inside the turret icon's own statement: the hull icon's statement after it ends with the
        // same call, and edits split across the two would leave the game's script broken.
        const after = code.slice(turret.index + whole.length, turret.index + whole.length + TURRET_CHAIN_RANGE);
        const statementEnd = after.indexOf(';');
        if (statementEnd < 0) return skip('icon picture');
        const chainEnd = new RegExp(`,([\\w$]+)\\.([\\w$]+)\\(${asPattern(picture)}\\)\\)\\)\\)\\)`).exec(after.slice(0, statementEnd));
        if (chainEnd === null) return skip('icon picture');
        const element = elementClassNear(code, turret.index, factory);
        if (element === null) return skip('icon element');
        const attributes = attributeHelperNear(code, turret.index);
        const mask = onlyName(around(code, turret.index, GAME_ATTRIBUTE_RANGE), STENCIL_SETTER);
        if (attributes === null || mask === null) return skip('attribute list or stencil setter');

        const tankInfo = `${component}.props.itemKey.${tank}`;
        const call = `${builder}.${make}(${factoryVar})`;
        const callAt = turret.index + whole.indexOf(call);
        const drawAt = turret.index + whole.lastIndexOf('||') + 2;
        const endAt = turret.index + whole.length + chainEnd.index + chainEnd[0].length;
        return [
            { at: endAt, length: 0, text: `,${mask}(${css},"url("+${chainEnd[1]}.${chainEnd[2]}(${picture})+")"))` },
            { at: drawAt, length: 0, text: '(' },
            {
                at: callAt,
                length: call.length,
                text: `${builder}.${make}(${makerWithAttributes(element, attributes, `"data-kasp-turret",String(null==${tankInfo}?null:${tankInfo}.${field})`)})`,
            },
        ];
    }

    // The augment numbers of the battle tab (build-plan 18d). A row's turret cell and hull cell each end with the icon of the
    // player's augment, which the game draws from the augment's number in the player's tank data. Both icons get that number
    // in data-kasp-augment, so augments.ts can show the augment's text when the mouse is on it. Both or none. As in this build:
    //   var c=Ak,f=Nn.nut(c),l=f.juv(),v=t.props.itemKey.w1u8_1,w=null==v?null:v.sl3_1;wh(l,new vh(lh(gh(null==w?new mr(-1,-1):w))))
    // and the same with Mk and v.pl3_1 for the hull's augment.
    const AUGMENT_ICON = /var ([\w$]+)=([\w$]+),([\w$]+)=([\w$]+)\.([\w$]+)\(\1\),([\w$]+)=\3\.([\w$]+)\(\),([\w$]+)=([\w$]+)\.props\.itemKey\.([\w$]+),([\w$]+)=null==\8\?null:\8\.([\w$]+);[\w$]+\(\6,new [\w$]+\([\w$]+\([\w$]+\(null==\11\?new [\w$]+\(-1,-1\):\11\)\)\)\)/g;

    function patchAugmentIcons(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the augment ${what} in this bundle, augment-icons hook skipped`);
            return null;
        };
        const icons = [...code.matchAll(AUGMENT_ICON)];
        if (icons.length !== 2) return skip('icons');
        const edits: Edit[] = [];
        for (const icon of icons) {
            const [whole, factoryVar, factory, , builder, make, , , , component, tank, , field] = icon;
            const element = elementClassNear(code, icon.index, factory);
            if (element === null) return skip('icon element');
            const attributes = attributeHelperNear(code, icon.index);
            if (attributes === null) return skip('attribute list');
            const tankInfo = `${component}.props.itemKey.${tank}`;
            const call = `${builder}.${make}(${factoryVar})`;
            edits.push({
                at: icon.index + whole.indexOf(call),
                length: call.length,
                text: `${builder}.${make}(${makerWithAttributes(element, attributes, `"data-kasp-augment",String(null==${tankInfo}?null:${tankInfo}.${field})`)})`,
            });
        }
        return edits;
    }

    // The address of the column's header picture, from change_counter.ts (only the isolated world can ask the extension for
    // it). Checked before the game's code reads it: an extension address of an SVG picture, nothing else.
    function listenChangeHeader(): void {
        onMessage('kasp:change-header', (data) => {
            const address = data['address'];
            if (typeof address !== 'string' || address.length > 300 || !/^chrome-extension:\/\/[a-z]+\/[\w/-]+\.svg$/.test(address)) return;
            window.__kaspChangeHeader = address;
        });
    }

    listenChangeHeader();

    // The chat translation (build-plan 19, reworked by 28, see blueprint/context/chat-translation.md). The translation is written
    // into the game's own message, and the game draws it in its own chat. Two edits, both or neither:
    //   add:     every battle chat message the game adds to its chat list goes through one function, right before the readable
    //            text "BattleChat": function ict(t,n){n instanceof Ret&&n.c11q_1||t.r12z_1.y(n);var i=t.q12z_1;null==i||i.jz9(n)}
    //            A call at its start (window.__kaspChat) sees the message before the game draws it.
    //   display: the game's chat display is made with a callback named "onChatRebuild" as its fifth argument, keeps it in a field
    //            and ends its constructor by calling its redraw function, which asks that callback for the last messages again
    //            and draws them:  new $Nn(i,r,e,u,(t=this,(n=function(n){...}).callableName="onChatRebuild",n))
    //            function $Nn(t,n,i,r,e){...,this.m1gh_1=e,...;oNn(this)}   function oNn(t){...;t.m1gh_1(t.z1gh_1)}
    //            A call at the end of the constructor (window.__kaspChatView) keeps the display and its redraw function.
    // Each other player's message is posted (kasp:chat) to chat_translation.ts, which asks Google and answers by number
    // (kasp:chat-answer); the answer is written into the message as "[RU] text" and the display is redrawn. While the text is
    // surely in another language, "..." is written at once, before the game draws it. The ` key (kasp:chat-settings, original)
    // writes every kept message back to its original or its translation. The player's own messages are never touched.
    const CHAT_TEXT_MAX = 1000;
    const CHAT_ANSWER_MAX = 2000;
    // The game's chat draws at most this many letters of a message (its line drawing takes the first 170).
    const CHAT_DRAW_MAX = 170;
    // The game's chat shows its last 8 messages; more are kept so a redraw never shows a message we can no longer switch.
    const CHAT_KEPT = 20;
    const CHAT_DOTS = '...';
    // Answers that come close together give one redraw.
    const CHAT_REDRAW_MS = 50;
    const CHAT_SENDER = /^UserLabelData\(userId=(-?\d+), uid=/;
    const CHAT_LANGUAGE = /^[a-z]{2,3}(-[A-Z]{2})?$/;
    const CHAT_FROM = /^[a-z]{2,3}(-[a-z]{2,4})?$/i;
    const CHAT_BATTLE = dot(GAME_CLASS.battleCanvas);
    // The letters of a chosen language's own script: a message with any other letter is surely in another language, so its dots
    // show at once. Latin for every language not named here.
    const CHAT_SCRIPTS: Readonly<Record<string, RegExp>> = {
        ru: /\p{Script=Cyrillic}/u,
        uk: /\p{Script=Cyrillic}/u,
        bg: /\p{Script=Cyrillic}/u,
        ar: /\p{Script=Arabic}/u,
        'zh-CN': /\p{Script=Han}/u,
        ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
        ko: /[\p{Script=Hangul}\p{Script=Han}]/u,
    };
    const CHAT_LATIN = /\p{Script=Latin}/u;
    const CHAT_LETTERS = /\p{L}/gu;

    interface ChatEntry {
        readonly id: number;
        readonly message: Record<string, unknown>;
        // the message's text field and the text the sender typed
        readonly key: string;
        readonly original: string;
        // the text last written into the message (the original until something else is written)
        written: string;
        // "[RU] text" once Google answered with a translation, "" when there is nothing to show, null while waiting
        translated: string | null;
    }

    interface ChatSettings {
        readonly translate: boolean;
        readonly language: string;
        readonly original: boolean;
    }

    const seenChat = new WeakSet<object>();
    const chatEntries: ChatEntry[] = [];
    let chatId = 0;
    // Null until chat_translation.ts says its settings; nothing is posted before that.
    let chatSettings: ChatSettings | null = null;
    // The game's latest chat display and its redraw function (a new display is made when the battle's screen is built again).
    let chatDisplay: object | null = null;
    let chatRedrawFn: ((display: object) => void) | null = null;
    let chatRedrawTimer = 0;

    function surelyForeign(text: string, language: string): boolean {
        const own = CHAT_SCRIPTS[language] ?? CHAT_LATIN;
        for (const letter of text.matchAll(CHAT_LETTERS)) if (!own.test(letter[0])) return true;
        return false;
    }

    // What the message should say now: the translation in the translated view, "..." while waiting for a text surely in another
    // language, else the original.
    function chatShown(entry: ChatEntry): string {
        const settings = chatSettings;
        if (settings === null || !settings.translate || settings.original) return entry.original;
        if (entry.translated === null) return surelyForeign(entry.original, settings.language) ? CHAT_DOTS : entry.original;
        return entry.translated === '' ? entry.original : entry.translated;
    }

    // Writes what the message should say; true when its text changed. A message whose text is no longer the one written last
    // (the game changed it), or one that cannot be written, is left alone.
    function chatWrite(entry: ChatEntry): boolean {
        const text = chatShown(entry);
        if (text === entry.written || entry.message[entry.key] !== entry.written) return false;
        try {
            entry.message[entry.key] = text;
        } catch {
            return false;
        }
        if (entry.message[entry.key] !== text) return false;
        entry.written = text;
        return true;
    }

    // Redraws the game's chat once, shortly after, while a battle is on the page. Never throws into the game.
    function chatRedrawSoon(): void {
        if (chatRedrawTimer !== 0) return;
        chatRedrawTimer = window.setTimeout(() => {
            chatRedrawTimer = 0;
            const display = chatDisplay;
            const redraw = chatRedrawFn;
            if (display === null || redraw === null || document.querySelector(CHAT_BATTLE) === null) return;
            try {
                redraw(display);
            } catch {
                // the chat keeps the texts it drew; the next message draws them again
            }
        }, CHAT_REDRAW_MS);
    }

    // Called from inside the game's code, so it must never throw into it. Nothing is posted while the player's own id is unknown
    // (the user id hook was not added): the player's own messages could not be told apart, and they must never reach Google
    // except through a translation button.
    window.__kaspChat = function (event: unknown): void {
        try {
            const settings = chatSettings;
            if (settings === null || !settings.translate || ownUserId === '' || !isObject(event) || seenChat.has(event)) return;
            seenChat.add(event);
            let key: string | null = null;
            let sender: string | null = null;
            for (const name of Object.keys(event)) {
                const value = event[name];
                if (typeof value === 'string') {
                    if (key === null) key = name;
                } else if (isObject(value) && sender === null) {
                    sender = CHAT_SENDER.exec(String(value))?.[1] ?? null;
                }
            }
            if (key === null || sender === null || sender === ownUserId) return;
            const text = event[key] as string;
            if (text.trim() === '' || text.length > CHAT_TEXT_MAX) return;
            const entry: ChatEntry = { id: ++chatId, message: event, key, original: text, written: text, translated: null };
            chatEntries.push(entry);
            // A message pushed out of the kept list gets its original back (it may still show its dots).
            const dropped = chatEntries.length > CHAT_KEPT ? chatEntries.shift() : undefined;
            if (dropped !== undefined && dropped.message[dropped.key] === dropped.written) dropped.message[dropped.key] = dropped.original;
            // The dots go in before the game draws the message, so no redraw is needed for them.
            chatWrite(entry);
            const message: KaspChatMessage = { type: 'kasp:chat', detail: { id: entry.id, text } };
            window.postMessage(message, window.location.origin);
        } catch {
            // a missed message only means one line is not translated
        }
    };

    // Called from the end of the game's chat display constructor, so it must never throw into it.
    window.__kaspChatView = function (display: unknown, redraw: unknown): void {
        if (!isObject(display) || typeof redraw !== 'function') return;
        chatDisplay = display;
        chatRedrawFn = redraw as (display: object) => void;
    };

    // Translation off, or another language: every answer is forgotten and every message gets its original back. The view
    // alone changing (the ` key) writes the translations or the originals.
    onMessage('kasp:chat-settings', (data) => {
        const translate = data['translate'];
        const language = data['language'];
        const original = data['original'];
        if (typeof translate !== 'boolean' || typeof original !== 'boolean' || typeof language !== 'string' || !CHAT_LANGUAGE.test(language)) return;
        const before = chatSettings;
        chatSettings = { translate, language, original };
        if (before !== null && (before.translate !== translate || before.language !== language)) {
            for (const entry of chatEntries) entry.translated = '';
        }
        let changed = false;
        for (const entry of chatEntries) changed = chatWrite(entry) || changed;
        if (changed) chatRedrawSoon();
    });

    // Only a message still waiting takes an answer, so an answer in a language no longer chosen is dropped.
    onMessage('kasp:chat-answer', (data) => {
        const id = data['id'];
        const text = data['text'];
        const from = data['from'];
        const entry = chatEntries.find((e) => e.id === id);
        if (entry === undefined || entry.translated !== null) return;
        const valid = typeof text === 'string' && text !== '' && text.length <= CHAT_ANSWER_MAX && typeof from === 'string' && CHAT_FROM.test(from);
        const line = valid ? `[${from.split('-')[0].toUpperCase()}] ${text}` : '';
        // The game draws only the first CHAT_DRAW_MAX letters of a line; a longer one ends with … so the cut shows (never in the
        // middle of a two-part letter such as an emoji).
        let cut = CHAT_DRAW_MAX - 1;
        if (line.length > CHAT_DRAW_MAX && /[\uD800-\uDBFF]/.test(line[cut - 1])) cut--;
        entry.translated = line.length > CHAT_DRAW_MAX ? `${line.slice(0, cut)}…` : line;
        if (chatWrite(entry)) chatRedrawSoon();
    });

    // chat_translation.ts sends its settings when it starts and again when asked here, so they arrive whichever script runs first.
    window.postMessage({ type: 'kasp:chat-settings-request' }, window.location.origin);

    const CHAT_ANCHOR = '="BattleChat",';
    const CHAT_ADD = /function ([\w$]+)\(([\w$]+),([\w$]+)\)\{(?=\3 instanceof [\w$]+&&\3\.[\w$]+\|\|\2\.[\w$]+\.[\w$]+\(\3\);)/g;
    const CHAT_REBUILD = 'callableName="onChatRebuild"';
    // The display's constructor call, with the callback as its fifth argument, a little before that name.
    const CHAT_DISPLAY_NEW = /new ([\w$]+)\([\w$]+,[\w$]+,[\w$]+,[\w$]+,\(/g;
    const CHAT_DISPLAY_RANGE = 600;
    const CHAT_FUNCTION_END = '}function ';

    // The place of the call in the add message function, and the message's name there.
    function findChatAdd(code: string): { readonly at: number; readonly message: string } | null {
        const anchor = code.indexOf(CHAT_ANCHOR);
        if (anchor < 0) return null;
        const start = Math.max(0, anchor - 3000);
        const before = code.slice(start, anchor);
        let last: RegExpExecArray | null = null;
        CHAT_ADD.lastIndex = 0;
        for (let m = CHAT_ADD.exec(before); m !== null; m = CHAT_ADD.exec(before)) last = m;
        return last === null ? null : { at: start + last.index + last[0].length, message: last[3] };
    }

    // The end of the display's constructor and the name of its redraw function. The constructor's body runs to its first
    // "}function " and must end by calling one function with this; that function is the redraw only when some function of that
    // name calls the field the constructor filled from its fifth argument. The call put in passes the same name from the same
    // place, so it is the function the constructor itself calls.
    function findChatDisplay(code: string): { readonly at: number; readonly redraw: string } | null {
        const marker = code.indexOf(CHAT_REBUILD);
        if (marker < 0 || code.indexOf(CHAT_REBUILD, marker + 1) >= 0) return null;
        const made = [...code.slice(Math.max(0, marker - CHAT_DISPLAY_RANGE), marker).matchAll(CHAT_DISPLAY_NEW)];
        if (made.length === 0) return null;
        const name = asPattern(made[made.length - 1][1]);
        const start = exactlyOne(code, new RegExp(`function ${name}\\(([\\w$]+),([\\w$]+),([\\w$]+),([\\w$]+),([\\w$]+)\\)\\{`, 'g'));
        if (start === null) return null;
        const bodyStart = start.index + start[0].length;
        const end = code.indexOf(CHAT_FUNCTION_END, bodyStart);
        if (end < 0) return null;
        const body = code.slice(bodyStart, end);
        const field = new RegExp(`this\\.([\\w$]+)=${asPattern(start[5])}[,;]`).exec(body);
        const tail = /([\w$]+)\(this\)$/.exec(body);
        if (field === null || tail === null) return null;
        const redraws = [...code.matchAll(new RegExp(`function ${asPattern(tail[1])}\\(([\\w$]+)\\)\\{`, 'g'))].filter((m) => {
            const from = m.index + m[0].length;
            const to = code.indexOf(CHAT_FUNCTION_END, from);
            return to > 0 && code.slice(from, to).includes(`${m[1]}.${field[1]}(`);
        });
        return redraws.length === 1 ? { at: end, redraw: tail[1] } : null;
    }

    function patchChat(code: string): readonly Edit[] | null {
        const add = findChatAdd(code);
        if (add === null) {
            warn(`${LOG} could not find the chat's add message function in this bundle, chat-translation hook skipped`);
            return null;
        }
        const display = findChatDisplay(code);
        if (display === null) {
            warn(`${LOG} could not find the chat display in this bundle, chat-translation hook skipped`);
            return null;
        }
        return [
            { at: add.at, length: 0, text: `window.__kaspChat&&window.__kaspChat(${add.message});` },
            { at: display.at, length: 0, text: `;window.__kaspChatView&&window.__kaspChatView(this,${display.redraw})` },
        ];
    }

    // ---- the daily offer quick buying (build-plan 24, see blueprint/context/shop-quick-buy.md) ----
    // After every shop purchase the game draws a "Purchase successful" dialog. For a purchase made by clicking a card of the
    // showcase (the daily offer) the patched click function leaves a note, window.__kaspShopSkipUntil (a time, a few seconds
    // ahead). The dialog's render and mount functions read it: while the note holds, or for a dialog already skipped, the dialog
    // draws nothing, and when it mounts the note is used up and the game's own close function runs, as if the player had pressed
    // Enter. A dialog that mounts with no note (every other purchase) is untouched. Nothing watches the page: the game's own code
    // calls these functions when it clicks and when it draws, and no timer is started. As in this build (names change per build):
    //   click:  .onClick=function(t,n,i){return function(){var t;return t=n,z0(i)&&!p2t().aar().faq_1.apw_1.et6()&&p2t().aar().gaq(new n0(t)),jq}}
    //   render: xq(ZHi).jap=function(t){var n=!CHi(this);if(this.pas_1.z1so_1.r())return jq;var i=Mq(LYt);t.yao(i,BHi(this,n))}
    //   mount:  xq(ZHi).componentDidMount=function(){return this.k1hu()}
    //   close:  (u=function(){return EHi(e),jq}).callableName="close"   (inside BHi, the builder the render calls)
    //   card:   xq(xXi).jap=function(t){var n=aXi,i=Dq.nut(n),r=i.juv();sXi().r1sx(r),this.props.card.xq4_1||T0(this.props.card)?(...
    // The click edit puts the note in front of the game's buy action, after the game's own checks (a card that is sold, or a
    // purchase still waiting for its answer, never leaves a note). The fourth edit gives the showcase card, which has no mount
    // function, one that calls window.__kaspShopCard (shop_quick_buy.ts), which adds the Buy all button once to the cards' grid.
    // The game reuses that grid element for the other shop tabs (Keys, Tankoins and so on), and what we add to it is not React's, so
    // it would stay there: the card also gets an unmount function that calls window.__kaspShopCardGone, which takes the button out.
    // The edits are made all or none (the card's two functions count as one).
    const SHOP_NOTE_MS = 8000;
    const SHOP_CLOSE_RANGE = 1500;
    const skippedDialogs = new WeakSet<object>();

    function shopNoteHolds(): boolean {
        const until = window.__kaspShopSkipUntil;
        return typeof until === 'number' && Date.now() < until;
    }

    // Called from inside the game's code, so these must never throw into it.
    window.__kaspShopHide = function (dialog: object): boolean {
        try {
            return skippedDialogs.has(dialog) || shopNoteHolds();
        } catch {
            return false;
        }
    };

    window.__kaspShopMounted = function (dialog: object, close: () => void): void {
        try {
            if (!skippedDialogs.has(dialog)) {
                if (!shopNoteHolds()) return;
                skippedDialogs.add(dialog);
                window.__kaspShopSkipUntil = 0;
                // Tells a running Buy all (shop_quick_buy.ts) that the purchase went through.
                window.__kaspShopDialogShown?.();
            }
            // A microtask runs before the browser paints, so the dialog is never seen, and the game's mounting is over by then.
            queueMicrotask(() => {
                try {
                    close();
                } catch (e: unknown) {
                    // The game's close could not run: show the dialog as the game drew it, so it is never left hidden and stuck.
                    warn(`${LOG} the shop dialog could not be closed, it is shown:`, e instanceof Error ? e.message : e);
                    skippedDialogs.delete(dialog);
                    const redraw = (dialog as { forceUpdate?: unknown }).forceUpdate;
                    if (typeof redraw === 'function') redraw.call(dialog);
                }
            });
        } catch {
            // an error here leaves the game's dialog as it is
        }
    };

    function patchShopQuickBuy(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the shop ${what} in this bundle, shop quick buying skipped`);
            return null;
        };
        const N = '[\\w$]+';
        const click = exactlyOne(code, new RegExp(`\\.onClick=function\\(${N},${N},${N}\\)\\{return function\\(\\)\\{var (${N});return \\1=${N},${N}\\(${N}\\)&&!${N}\\(\\)\\.${N}\\(\\)\\.${N}\\.${N}\\.${N}\\(\\)&&(${N}\\(\\)\\.${N}\\(\\)\\.${N}\\(new ${N}\\(\\1\\)\\)),(${N})\\}\\}`, 'g'));
        if (click === null) return skip('card click');
        const render = exactlyOne(code, new RegExp(`(${N})\\((${N})\\)\\.${N}=function\\(t\\)\\{var n=!${N}\\(this\\);if\\(this\\.${N}\\.${N}\\.r\\(\\)\\)return (${N});var i=${N}\\(${N}\\);t\\.${N}\\(i,(${N})\\(this,n\\)\\)\\}`, 'g'));
        if (render === null) return skip('success dialog render');
        const [, classWrapper, dialogClass, unit, builder] = render;
        const mount = exactlyOne(code, new RegExp(`${asPattern(classWrapper)}\\(${asPattern(dialogClass)}\\)\\.componentDidMount=function\\(\\)\\{return this\\.(${N})\\(\\)\\}`, 'g'));
        if (mount === null) return skip('success dialog mount');
        const builderAt = code.indexOf(`function ${builder}(t,n){`);
        const close = builderAt < 0 ? null : new RegExp(`\\(${N}=function\\(\\)\\{return (${N})\\(${N}\\),${asPattern(unit)}\\}\\)\\.callableName="close"`).exec(code.slice(builderAt, builderAt + SHOP_CLOSE_RANGE));
        if (close === null) return skip('success dialog close');

        const card = exactlyOne(code, new RegExp(`(${N})\\((${N})\\)\\.${N}=function\\(t\\)\\{var n=${N},i=${N}\\.${N}\\(n\\),r=i\\.${N}\\(\\);${N}\\(\\)\\.${N}\\(r\\),this\\.props\\.card\\.${N}\\|\\|${N}\\(this\\.props\\.card\\)\\?`, 'g'));
        if (card === null) return skip('card render');
        const [, cardWrapper, cardClass] = card;
        if (new RegExp(`${asPattern(cardWrapper)}\\(${asPattern(cardClass)}\\)\\.componentDidMount=`).test(code)) return skip('card mount (the card has one already)');
        if (new RegExp(`${asPattern(cardWrapper)}\\(${asPattern(cardClass)}\\)\\.componentWillUnmount=`).test(code)) return skip('card unmount (the card has one already)');

        const call = click[2];
        const callAt = click.index + click[0].lastIndexOf(`&&${call},`) + 2;
        return [
            { at: callAt, length: call.length, text: `(window.__kaspShopSkipUntil=Date.now()+${SHOP_NOTE_MS},${call})` },
            {
                at: render.index + render[0].indexOf('function(t){') + 'function(t){'.length,
                length: 0,
                text: `if(window.__kaspShopHide&&window.__kaspShopHide(this))return ${unit};`,
            },
            {
                at: card.index,
                length: 0,
                text: `${cardWrapper}(${cardClass}).componentDidMount=function(){window.__kaspShopCard&&window.__kaspShopCard()},${cardWrapper}(${cardClass}).componentWillUnmount=function(){window.__kaspShopCardGone&&window.__kaspShopCardGone()},`,
            },
            {
                at: mount.index,
                length: mount[0].length,
                text: `${classWrapper}(${dialogClass}).componentDidMount=function(){var $kr=this.${mount[1]}(),$ks=this;window.__kaspShopMounted&&window.__kaspShopMounted($ks,function(){${close[1]}($ks)});return $kr}`,
            },
        ];
    }

    // ---- the showroom garage (build-plan 25, see blueprint/context/garage-restyle-research.md) ----
    // Four edits, all or none, so the garage's 3D looks and moves like the official skins preview page; the work itself is in
    // src/modules/garage/showroom.ts (window.__kaspShowroom). Every name is read from this bundle by its shape, as in this build:
    //   settings: "TankPreviewSettings(cameraHeight="+this.aah_1+", distanceToTank="+this.bah_1+", lookAtZOffset="+this.cah_1+...
    //   camera:   Gr(ph).gai=function(t,n,i,r,e,u,s,o){var _=-r/i*Math.sin(n),h=r/i*Math.cos(n),a=-e/i,c=1/i/s,f=this.sah_1.bah_1*c,...
    //             this.qah_1.h38(_,h,this.vah_1.t35_1.h20_1+this.sah_1.cah_1+a)   (the scene, once per frame: angle n, sideways pan r,
    //             photo mode turn u, null outside photo mode)
    //   drone:    Gr(S_).nac=function(t){var n=Ie(),i=x_().uab_1.f20_1,...,s=10*Math.sin(u);t&&(s*=-1,e*=-1),this.t35_1.f20_1=this.mac_1.f20_1+i,...
    //   update:   Gr(Q_).n36=function(t){var n=this.nae_1;null==n||n.nac(!1);var i=this.oae_1;null==i||i.nac(!0),this.faf_1.n36(t)}
    //   shown:    Gr(ph).fai=function(t){var n=this.vah_1.nae_1;null==n||n.p3k(t)}
    //   light:    function lh(t,n,i,r){var e,u;if(t=t===Wr?xu(100,100,100):t,n=n===Wr?xu(200,200,200):n,...  (TankPreviewLightSettings)
    // The camera edit asks showroom.ts for the lens, distance, heights, angle and pan and reads them in place of the four settings for
    // that frame only: the settings are never written, since the main lobby's own 3D tank uses this same code (showroom.ts answers
    // only while the garage is open, so that tank keeps the game's camera). The update edit moves the
    // drone and its mirror copy after the game placed them (the copy's height is turned over) and shows them only on the Drones tab;
    // the light edit makes the defaults a studio light (owner 2026-12-07: a real-looking tank, in place of the flat light first
    // built): a cool ambient light at about 0.45 and a warm main light at about 0.72, which the scene applies once at strength 1.
    // The Grenades screen (25f1) adds an optional part, all of it or none of it (the four edits above never wait for it):
    //   picture:  Sq(bNn,"GarageGrenadePreviewComponentStyle",...)  and  xq(yNn).jap=function(t){...(null==ud&&new bNn,ud).d1oy()...
    //   screen:   if(t.k1iw_1.v1ov_1.equals(fy())){var s=Nq(yNn);...   (the garage screen draws the still picture for grenades only)
    //   switch:   switch(t.k1iw_1.v1ov_1.k3_1){case 0:case 1:case 8:case 7:case 2:!function(t){if(!t.z1ov_1){t.z1ov_1=!0;var n=new nE(
    //             hNn().f1iy());E2t().aar().gaq(new iE(n))}}(t);break;default:FPn(t)}   (show the tank, or hide it: FPn)
    //   turret:   var g=this.vah_1.rae_1,m=null==g?null:g.u35_1;null==m||(m.h20_1=o)   (in the camera function: the turret and its turn)
    //   grenade:  var l=t.pae_1;if(null==l)return te;var v,w=l,...;w.e24(b.i4e_1);var k=w.t35_1;k.h20_1=k.h20_1+15;  (the "fmnt" point)
    // The switch also sends the grenades category down the "show" branch, so the game's own state keeps the tank shown there; the
    // camera call also passes the tank model and the field names, so showroom.ts can turn the camera to the grenade.
    // The Supplies screen (25f4) rides on that part, found the same way (if it is missing, Supplies keeps the game's look):
    //   picture:  Sq(xOn,"GarageSuppliesPreviewComponentStyle",...)  and  xq(EOn).jap=function(t){...(null==_d&&new xOn,_d).d1oy()...
    //   screen:   if(t.k1iw_1.v1ov_1.equals(py())){var u=Nq(EOn);...   (the still picture, for supplies only)
    // The switch sends the supplies category down the "show" branch too, and the field names say so (supplies: true), so
    // showroom.ts marks the page for styles/showroom_supplies.css.
    const SHOWROOM_CAMERA_RANGE = 1500;
    // The garage's studio light (owner 2026-12-07): the ambient light a little cool, the main light a little warm.
    const SHOWROOM_AMBIENT = '(110,116,128)';
    const SHOWROOM_LIGHT = '(188,182,170)';
    const SHOWROOM_SWITCH_RANGE = 5000;
    interface ShowroomGrenade {
        readonly edits: Edit[];
        readonly parts: KaspShowroomParts;
    }
    function findShowroomGrenade(code: string, model: string, place: string, axes: readonly [string, string, string], cameraBody: string): ShowroomGrenade | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the garage grenade ${what} in this bundle, the Grenades screen keeps the game's look`);
            return null;
        };
        const N = '[\\w$]+';
        const [x, y, z] = axes;
        // The category a still picture belongs to: the garage screen draws the picture only when its category equals what the getter
        // returns. Each search starts on fixed text, so it does not try every name in the 10 MB bundle.
        const pictureCategory = (sheetName: string): { readonly index: number; readonly category: string; readonly getter: string } | null => {
            const sheetAt = code.indexOf(sheetName);
            const sheet = sheetAt < 0 || code.includes(sheetName, sheetAt + 1) ? null : new RegExp(`${N}\\((${N}),$`).exec(code.slice(Math.max(0, sheetAt - 80), sheetAt));
            if (sheet === null) return null;
            const picture = exactlyOne(code, new RegExp(`\\((${N})\\)\\.${N}=function\\(t\\)\\{[^{}]{0,200}?\\(null==(${N})&&new ${asPattern(sheet[1])},\\2\\)`, 'g'));
            if (picture === null) return null;
            const found = exactlyOne(code, new RegExp(`\\.equals\\((${N})\\(\\)\\)\\)\\{var ${N}=${N}\\(${asPattern(picture[1])}\\)`, 'g'));
            const owner = found === null ? null : new RegExp(`(${N}\\.${N}\\.${N})$`).exec(code.slice(Math.max(0, found.index - 80), found.index));
            return found === null || owner === null ? null : { index: found.index, category: owner[1], getter: found[1] };
        };
        const screen = pictureCategory('"GarageGrenadePreviewComponentStyle"');
        if (screen === null) return skip('picture');
        const { category, getter } = screen;
        const shows = exactlyOne(code, new RegExp(`switch\\(${asPattern(category).replace(/\./g, '\\.')}\\.(${N})\\)\\{((?:case \\d+:)+)!function\\((${N})\\)\\{if\\(!\\3\\.(${N})\\)\\{\\3\\.\\4=!0;var (${N})=new ${N}\\(${N}\\(\\)\\.${N}\\(\\)\\);${N}\\(\\)\\.${N}\\(\\)\\.${N}\\(new ${N}\\(\\5\\)\\)\\}\\}\\(${N}\\);break;default:${N}\\(${N}\\)\\}`, 'g'));
        if (shows === null || shows.index <= screen.index || shows.index - screen.index > SHOWROOM_SWITCH_RANGE) return skip('show switch');
        const firstCase = /case (\d+):/.exec(shows[2]);
        if (firstCase === null) return skip('show switch');
        const turret = new RegExp(`var (${N})=this\\.${asPattern(model)}\\.(${N}),(${N})=null==\\1\\?null:\\1\\.(${N});null==\\3\\|\\|\\(\\3\\.${asPattern(z)}=${N}\\)`).exec(cameraBody);
        if (turret === null) return skip('turret');
        if (!code.includes('"fmnt"')) return skip('mount point');
        const grenade = exactlyOne(code, new RegExp(`var (${N})=t\\.(${N});if\\(null==\\1\\)return ${N};var ${N},(${N})=\\1,[\\s\\S]{0,400}?\\3\\.${N}\\(${N}\\.${N}\\);var (${N})=\\3\\.${asPattern(place)};\\4\\.${asPattern(z)}=\\4\\.${asPattern(z)}\\+15;`, 'g'));
        if (grenade === null) return skip('place');
        const switchHead = `switch(${category}.${shows[1]})`;
        const supplies = pictureCategory('"GarageSuppliesPreviewComponentStyle"');
        const withSupplies = supplies !== null && supplies.category === category && Math.abs(shows.index - supplies.index) <= SHOWROOM_SWITCH_RANGE;
        if (!withSupplies) warn(`${LOG} could not find the garage supplies picture in this bundle, the Supplies screen keeps the game's look`);
        // the Combos screen (build-plan 31b) is the empty INVISIBLE category: it keeps the tank shown too
        const shown = `${category}.equals(${getter}())${withSupplies ? `||${category}.equals(${supplies.getter}())` : ''}||(window.__kaspCombosTab?window.__kaspCombosTab.shows(${category}):!1)`;
        return {
            edits: [{ at: shows.index, length: switchHead.length, text: `switch(${shown}?${firstCase[1]}:${category}.${shows[1]})` }],
            parts: { turret: turret[2], grenade: grenade[2], turn: turret[4], place, x, y, z, supplies: withSupplies },
        };
    }

    function patchShowroom(code: string): { readonly edits: readonly Edit[]; readonly grenades: boolean; readonly supplies: boolean } | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the garage ${what} in this bundle, the showroom garage is skipped`);
            return null;
        };
        const N = '[\\w$]+';
        const settings = exactlyOne(code, new RegExp(`"TankPreviewSettings\\(cameraHeight="\\+this\\.(${N})\\+", distanceToTank="\\+this\\.(${N})\\+", lookAtZOffset="\\+this\\.(${N})\\+", lookAtXOffset="\\+this\\.${N}\\+", cameraFov="\\+this\\.(${N})\\+"`, 'g'));
        if (settings === null) return skip('camera settings');
        const [, heightField, distanceField, lookField, fovField] = settings;
        const camera = exactlyOne(code, new RegExp(`=function\\((${N}),(${N}),(${N}),(${N}),${N},(${N}),${N},${N}\\)\\{var ${N}=-\\4/\\3\\*Math\\.sin\\(\\2\\),${N}=\\4/\\3\\*Math\\.cos\\(\\2\\),[^;]{0,80}?=this\\.(${N})\\.${asPattern(distanceField)}\\*`, 'g'));
        if (camera === null) return skip('camera function');
        // The sixth argument is the tank's turn in the game's photo mode, null outside it.
        const [, , angle, , pan, photoTurn, settingsField] = camera;
        const tank = new RegExp(`this\\.(${N})\\.(${N})\\.(${N})\\+this\\.${asPattern(settingsField)}\\.${asPattern(lookField)}\\+`).exec(code.slice(camera.index, camera.index + SHOWROOM_CAMERA_RANGE));
        if (tank === null) return skip('tank place');
        const [, modelField, placeField, heightAxis] = tank;
        const drone = exactlyOne(code, new RegExp(`\\.(${N})=function\\((${N})\\)\\{var (${N})=${N}\\(\\),(${N})=${N}\\(\\)\\.${N}\\.(${N}),(${N})=${N}\\(\\)\\.${N}\\.(${N}),(${N})=${N}\\(\\)\\.${N}\\.(${N}),(${N})=\\3/1e3,(${N})=10\\*Math\\.sin\\(\\10\\);\\2&&\\(\\11\\*=-1,\\8\\*=-1\\),this\\.(${N})\\.\\5=this\\.(${N})\\.\\5\\+\\4,`, 'g'));
        if (drone === null) return skip('drone');
        const [, place, , , , xAxis, , yAxis, , zAxis, , , dronePlace] = drone;
        const update = exactlyOne(code, new RegExp(`\\.(${N})=function\\((${N})\\)\\{var (${N})=this\\.(${N});null==\\3\\|\\|\\3\\.${asPattern(place)}\\(!1\\);var (${N})=this\\.(${N});null==\\5\\|\\|\\5\\.${asPattern(place)}\\(!0\\),this\\.${N}\\.${N}\\(\\2\\)\\}`, 'g'));
        if (update === null) return skip('model update');
        const [, updateName, , droneVar, droneField, mirrorVar] = update;
        // The camera function ends by calling the model's update; the four settings it reads are swapped only up to there.
        const bodyAt = camera.index + camera[0].indexOf('{') + 1;
        const bodyEnd = code.indexOf(`this.${modelField}.${updateName}(${camera[1]})}`, bodyAt);
        if (bodyEnd < 0 || bodyEnd - bodyAt > SHOWROOM_CAMERA_RANGE) return skip('camera function end');
        const reads: Edit[] = [];
        for (const [field, key] of [[distanceField, 'distance'], [heightField, 'height'], [lookField, 'look'], [fovField, 'fov']]) {
            const read = `this.${settingsField}.${field}`;
            const found = [...code.slice(bodyAt, bodyEnd).matchAll(new RegExp(`${asPattern(read).replace(/\./g, '\\.')}(?![\\w$])`, 'g'))];
            if (found.length === 0) return skip(`camera ${key}`);
            for (const one of found) reads.push({ at: bodyAt + (one.index ?? 0), length: read.length, text: `($kaspCam?$kaspCam.${key}:${read})` });
        }
        const shows = exactlyOne(code, new RegExp(`=function\\((${N})\\)\\{var (${N})=this\\.${asPattern(modelField)}\\.${asPattern(droneField)};null==\\2\\|\\|\\2\\.(${N})\\(\\1\\)\\}`, 'g'));
        if (shows === null) return skip('drone switch');
        const show = shows[3];
        const lightText = exactlyOne(code, /"TankPreviewLightSettings\(ambientColor="/g);
        const lightClass = lightText === null ? null : /[\w$]+\(([\w$]+)\)\.toString=function\(\)\{return$/.exec(code.slice(lightText.index - 60, lightText.index));
        if (lightClass === null) return skip('light settings');
        const light = exactlyOne(code, new RegExp(`function ${asPattern(lightClass[1])}\\((${N}),(${N}),${N},${N}\\)\\{var ${N},${N};if\\(\\1=\\1===(${N})\\?(${N})\\(100,100,100\\):\\1,\\2=\\2===\\3\\?\\4\\(200,200,200\\):\\2,`, 'g'));
        if (light === null) return skip('light colours');

        // The tank model's parts (build-plan 31, the combo equip animation): the hull, turret and drone, each with its copy under the
        // floor, found by the shape their three setters share (drop the old part and its copy, keep the new data). The drone's is the
        // update's drone; the turret's the camera's turret when the grenade part found it, else the setter after the hull's (the game's
        // order). Each frame, after the drone moved, the model and these names go to showroom.ts (window.__kaspShowroom.parts). Missing:
        // no animation, the rest of the showroom stays.
        const setters = [...code.matchAll(new RegExp(String.raw`\.${N}=function\(t\)\{if\(${N}\(this\.${N},t\)\)return ${N};(?:this\.${N}=null;)?var n=this\.(${N});null==n\|\|\(this\.${N}\.${N}\(\),this\.(${N})\(n\)\);var i=this\.(${N});null==i\|\|this\.\2\(i\),this\.${N}=t;`, 'g'))]
            .filter((s) => !borderBetween(code, Math.min(s.index ?? 0, update.index), Math.max(s.index ?? 0, update.index)))
            .map((s) => {
                // the setter's floor copy is turned over by its size: <copy>.<size>.<z> = -1 * <copy>.<size>.<z>, the size field's name
                const after = code.slice((s.index ?? 0) + s[0].length, (s.index ?? 0) + s[0].length + 800);
                const size = new RegExp(String.raw`(${N})=${N}\.(${N});\1\.${asPattern(zAxis)}=-1\*\1\.${asPattern(zAxis)}`).exec(after);
                return { part: s[1], mirror: s[3], size: size?.[2] };
            });
        const droneSetter = setters.find((s) => s.part === droneField);
        const others = setters.filter((s) => s !== droneSetter);
        const move = (part: string, sign: string): string =>
            `${part}&&(${part}.${dronePlace}.${xAxis}+=$kaspDrone.x,${part}.${dronePlace}.${yAxis}+=$kaspDrone.y,${part}.${dronePlace}.${zAxis}${sign}=$kaspDrone.z,${part}.${show}($kaspDrone.shown))`;
        const grenade = findShowroomGrenade(code, modelField, placeField, [xAxis, yAxis, zAxis], code.slice(bodyAt, bodyEnd));
        const turretSetter = others.find((s) => s.part === grenade?.parts.turret) ?? (grenade === null && others.length === 2 ? others[1] : undefined);
        const hullSetter = others.length === 2 ? others.find((s) => s !== turretSetter) : undefined;
        // a part's turn: the camera function turns the turret every frame (<turret>.<turn>.<z> = the turret's angle)
        const turning = new RegExp(String.raw`var (${N})=this\.${asPattern(modelField)}\.(${N}),(${N})=null==\1\?null:\1\.(${N});null==\3\|\|\(\3\.${asPattern(zAxis)}=${N}\)`).exec(code.slice(bodyAt, bodyEnd));
        const size = hullSetter?.size;
        const modelNames: KaspShowroomModel | null =
            setters.length === 3 && droneSetter !== undefined && turretSetter !== undefined && hullSetter !== undefined && turning !== null && turning[2] === turretSetter.part && size !== undefined && turretSetter.size === size
                ? { hull: hullSetter.part, hullMirror: hullSetter.mirror, turret: turretSetter.part, turretMirror: turretSetter.mirror, drone: droneSetter.part, droneMirror: droneSetter.mirror, place: dronePlace, turn: turning[4], size, x: xAxis, y: yAxis, z: zAxis }
                : null;
        if (modelNames === null) warn(`${LOG} could not find the garage tank's parts in this bundle, the combo equip animation is off`);
        // known at once (not only after the garage's first frame): the lobby equip show's spring (31c2, lobby.ts) sizes the lobby tank's
        // nodes by the same node fields
        else window.__kaspShowroomModel = modelNames;
        const partsCall = modelNames === null ? '' : `;window.__kaspShowroom&&window.__kaspShowroom.parts&&window.__kaspShowroom.parts(this,window.__kaspShowroomModel||(window.__kaspShowroomModel=${JSON.stringify(modelNames)}))`;
        // With the grenade part, the camera also gets the tank model and the field names (one object, made on the first frame).
        const grenadeArguments = grenade === null ? '' : `,this.${modelField},window.__kaspShowroomParts||(window.__kaspShowroomParts=${JSON.stringify(grenade.parts)})`;
        const edits: Edit[] = [
            ...(grenade === null ? [] : grenade.edits),
            {
                at: bodyAt,
                length: 0,
                text: `var $kaspCam=window.__kaspShowroom&&window.__kaspShowroom.camera(this.${modelField}.${placeField}.${heightAxis},null!=${photoTurn}${grenadeArguments});$kaspCam&&(${angle}=$kaspCam.angle,${pan}=${pan}+$kaspCam.side);`,
            },
            ...reads,
            {
                at: update.index + update[0].length - 1,
                length: 0,
                text: `;var $kaspDrone=window.__kaspShowroom&&window.__kaspShowroom.drone();$kaspDrone&&(${move(droneVar, '+')},${move(mirrorVar, '-')})${partsCall}`,
            },
            { at: light.index + light[0].indexOf('(100,100,100)'), length: '(100,100,100)'.length, text: SHOWROOM_AMBIENT },
            { at: light.index + light[0].indexOf('(200,200,200)'), length: '(200,200,200)'.length, text: SHOWROOM_LIGHT },
        ];
        return { edits, grenades: grenade !== null, supplies: grenade !== null && grenade.parts.supplies };
    }

    // The garage's studio light (owner 2026-12-07: a real-looking tank), an optional part of the showroom (the showroom never waits
    // for it). Read from this bundle by its shape, as in this build:
    //   key:      ...n=n===Hr?xu(200,200,200):n,i===Hr){var s=new Ce(0,-.1,-1);s.c25(),...   (TankPreviewLightSettings: the main
    //             light's default direction, straight down and a little back; normalized by the game, so any length works)
    //   settings: f=t.pag_1.z3r(new Ge(!1,!1,h.ha5(),!1,!1,c,!0)),...,d=new He(f,r,v,_,w,u,Hr,s,l);d.y42_1=!0;   (the garage tank's
    //             material: shader settings Config(useSpecular, useShadow, animated, useColorTransform, dead, useSkinning,
    //             useAdditionalMainLights), then the material with no specular texture, Hr; the wheels' material the same way)
    //   module:   ...,Ge=e.$_$.ef,He=e.$_$.df,...   (the garage tank's module takes the shader settings from the engine's module)
    //   texture:  t.$_$.s7=function(t,n,i){var r,e=new WC(xE(t,n,(r=i,function(t,n){return r.w1()})));return pu.g6g(e)}   (the
    //             engine's own one-colour texture: every pixel's red, green, blue and alpha bytes from the colour's w1() number,
    //             in the engine's texture format)  and  t.e39_1.c6h(e,Ij,"tank part specular")   (the battle's texture maker)
    //   sharp:    this.g73_1=this.n3i("specularPower",...)  and  Qc(r.g73_1,e,this.n72_1)   (the material's shine sharpness, 128)
    //   rim:      "#define USE_ADDITIONAL_MAIN_LIGHTS "+(this.x72_1.a74_1?1:0)   (the tank shader; only the garage tank's settings
    //             turn those lights on, the battle's never do)  and  directionalLight += specularLight;   (the shine line)
    // The key light comes from above, in front of the main camera pose and left of it (the game's tank front is +y, the camera at
    // 53.4 degrees), so the side the camera sees is lit and the far side shaded. The shine is the game's own specular light,
    // switched on for the garage tank with an even grey specular texture made by the engine's own helper (the first try passed the
    // game's specular picture's address to the texture maker, which takes texture data, and the garage drew no tank; owner
    // 2026-12-07), a little softer than the game's 128 so the highlights spread over the metal parts; the game keeps it off the
    // painted parts. The engine's helpers reach the page as window.__kaspShowroomTextures, set where the garage tank's module
    // takes its shader settings; without them the shine stays off and the rest of the garage is untouched. The rim is a cool
    // light on the tank's upper edges, the parts seen almost side-on, as a back light in a photo studio gives; it sits inside the
    // shader's shine part, so it shows only where the shine is on. Every number here (and the two colours in patchShowroom) is the
    // owner's pick from a live light panel built for the tuning and then taken out (2026-12-07).
    const SHOWROOM_KEY_LIGHT = '(-.76,-.184,-1)';
    // The shine texture's grey, the same in every byte (0x99: 0.6 of full shine), and the shine's sharpness.
    const SHOWROOM_SHINE_GREY = 0x99999999;
    const SHOWROOM_SHINE_POWER = 48;
    const SHOWROOM_RIM = ' vec3 kaspView = normalize(cameraPosition - v_fragmentWorldPosition); vec3 kaspNormal = normalize(v_normal);'
        + ' float kaspRim = pow(1.0 - max(dot(kaspNormal, kaspView), 0.0), 3.0) * smoothstep(-0.2, 0.8, kaspNormal.z);'
        + ' directionalLight += vec3(0.62, 0.74, 1.0) * 0.5 * kaspRim;';
    // How far after the shader settings the garage tank's materials are made, and how far before the shine line the shader's
    // specular switch may be.
    const SHOWROOM_SHINE_RANGE = 700;
    const SHOWROOM_SHADER_RANGE = 20000;

    function patchShowroomLight(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the garage ${what} in this bundle, the garage tank keeps a plain light`);
            return null;
        };
        const N = '[\\w$]+';
        const R = String.raw;
        const key = exactlyOne(code, new RegExp(R`\(200,200,200\):${N},${N}===${N}\)\{var ${N}=new ${N}(\(0,-\.1,-1\));`, 'g'));
        if (key === null) return skip('main light direction');
        const keyEdit: Edit = { at: key.index + key[0].lastIndexOf(key[1]), length: key[1].length, text: SHOWROOM_KEY_LIGHT };
        // Past here a miss keeps the key light and skips the shine and the rim.
        const plain = (what: string): readonly Edit[] => {
            warn(`${LOG} could not find the garage ${what} in this bundle, the garage tank gets no shine`);
            return [keyEdit];
        };
        const config = exactlyOne(code, new RegExp(R`,(${N})=(${N})\.(${N})\.${N}\(new (${N})\(!1,!1,${N}\.${N}\(\),!1,!1,${N},!0\)\)`, 'g'));
        if (config === null) return plain('tank shader settings');
        const [, settings, owner, renderer, settingsClass] = config;
        const after = code.slice(config.index, config.index + SHOWROOM_SHINE_RANGE);
        const materials = [...after.matchAll(new RegExp(R`((${N})=new ${N}\(${asPattern(settings)}(?:,${N}){5},)(${N})(?:,${N}){2}\);\2\.${N}=!0`, 'g'))];
        const none = materials[0]?.[3];
        if (materials.length !== 2 || materials.some((m) => m[3] !== none) || none === undefined) return plain('tank materials');
        // the engine's module, as the garage tank's module names it (the last import of the settings class before the settings)
        const imports = [...code.matchAll(new RegExp(R`[,{ ]${asPattern(settingsClass)}=(${N})\.\$_\$\.(${N})(?=[,;])`, 'g'))].filter((m) => (m.index ?? 0) < config.index);
        const engineImport = imports[imports.length - 1];
        if (engineImport === undefined || borderBetween(code, engineImport.index ?? 0, config.index)) return plain('engine module');
        const [, engine, settingsKey] = engineImport;
        const configText = exactlyOne(code, /\(([\w$]+)\)\.toString=function\(\)\{return"Config\(useSpecular="/g);
        const helper = exactlyOne(code, new RegExp(R`t\.\$_\$\.(${N})=function\(t,n,i\)\{var r,e=new ${N}\(${N}\(t,n,\(r=i,function\(t,n\)\{return r\.(${N})\(\)\}\)\)\);return ${N}\.${N}\(e\)\}`, 'g'));
        const exported = configText === null ? null : exactlyOne(code, new RegExp(R`t\.\$_\$\.${asPattern(settingsKey)}=${asPattern(configText[1])}(?=[,;])`, 'g'));
        if (helper === null || exported === null || borderBetween(code, Math.min(helper.index, exported.index), Math.max(helper.index, exported.index))) return plain('texture helper');
        const [, helperKey, colourMethod] = helper;
        const loader = exactlyOne(code, new RegExp(R`${N}\.(${N})\.(${N})\(${N},${N},"tank part specular"\)`, 'g'));
        if (loader === null) return plain('texture maker');
        const uniform = exactlyOne(code, new RegExp(R`this\.(${N})=this\.${N}\("specularPower",`, 'g'));
        const power = uniform === null ? null : exactlyOne(code, new RegExp(R`\(${N}\.${asPattern(uniform[1])},${N},this\.(${N})\)`, 'g'));
        if (power === null || exactlyOne(code, new RegExp(R`this\.${asPattern(power[1])}=128[,;]`, 'g')) === null) return plain('shine sharpness');
        const extra = exactlyOne(code, new RegExp(R`#define USE_ADDITIONAL_MAIN_LIGHTS "\+\(this\.(${N})\.(${N})\?1:0\)`, 'g'));
        const shineLine = exactlyOne(code, /directionalLight \+= specularLight;/g);
        if (extra === null || shineLine === null) return plain('tank shader');
        const [, shaderSettings, extraLights] = extra;
        if (!code.slice(shineLine.index - SHOWROOM_SHADER_RANGE, shineLine.index).includes(`#define USE_SPECULAR "+(this.${shaderSettings}.`)) return plain('tank shader');

        const helpers = 'window.__kaspShowroomTextures';
        const own = `${owner}.${renderer}`;
        const texture = `(${helpers}?${own}.$kaspShine||(${own}.$kaspShine=${own}.${loader[1]}.${loader[2]}(${helpers}.${helperKey}(4,4,{${colourMethod}:function(){return ${SHOWROOM_SHINE_GREY}}}),!0,"tank part specular")):${none})`;
        const importAt = (engineImport.index ?? 0) + engineImport[0].indexOf('=') + 1;
        const edits: Edit[] = [
            keyEdit,
            // the engine's helpers, kept where the garage tank's module takes its shader settings
            { at: importAt, length: 0, text: `(${helpers}=${engine}.$_$,` },
            { at: importAt + `${engine}.$_$.${settingsKey}`.length, length: 0, text: ')' },
            // useSpecular, the first of the settings: on when the helpers are there
            { at: config.index + config[0].indexOf('(!1,!1,') + 1, length: 2, text: `!!${helpers}` },
        ];
        for (const m of materials) {
            const at = config.index + (m.index ?? 0);
            edits.push({ at: at + m[1].length, length: none.length, text: texture });
            edits.push({ at: at + m[0].length, length: 0, text: `,${m[2]}.${power[1]}=${SHOWROOM_SHINE_POWER}` });
        }
        edits.push({ at: shineLine.index + shineLine[0].length, length: 0, text: `"+(this.${shaderSettings}.${extraLights}?${JSON.stringify(SHOWROOM_RIM)}:"")+"` });
        return edits;
    }

    // The lobby (build-plan 26a, see blueprint/context/lobby-restyle-research.md). The game's hangar system has one per-frame update
    // (the one that draws its "Controls" debug window, with "Move camera" and "Disable tank rotation"); it gets a call to
    // window.__kaspLobby.frame(this) as its first statement, so lobby.ts writes the camera and light before the game's own code in
    // that update reads them. Every game name lobby.ts needs is read here from the game's code, each anchored on the game's own
    // strings (its lateinit error texts "cameraComponent" and "platformMesh", the hangar's node names "cam0", "cam_t0" and "tnk_base",
    // the ShadowSettings text and the renderer's "Depth bias: " console line) or on a code shape next to them, and the names two places
    // give must agree. One missing or doubtful name skips the whole lobby: the game keeps its own lobby.
    // How far after the start of the hangar's update its "Disable tank rotation" text may be.
    const LOBBY_UPDATE_RANGE = 2000;
    // The names patchLobby found, handed to lobby.ts once the patched bundle is about to run.
    let lobbyNames: KaspLobbyNames | null = null;

    function patchLobby(code: string): { readonly edits: readonly Edit[]; readonly names: KaspLobbyNames } | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the lobby ${what} in this bundle, the lobby look is skipped`);
            return null;
        };
        const N = '[\\w$]+';
        const R = String.raw;
        const one = (pattern: string): RegExpExecArray | null => exactlyOne(code, new RegExp(pattern, 'g'));
        // The game has several "cameraComponent" getters; the hangar's sits between its "garageResource" and "platformMesh" ones.
        const lateinit = (label: string): string => R`function ${N}\(t\)\{var n=t\.(${N});if\(null!=n\)return n;${N}\("${label}"\)\}`;
        const getters = one(lateinit('garageResource') + lateinit('cameraComponent') + lateinit('platformMesh'));

        const update = one(R`\.${N}=function\(t,n\)\{(?:var [\w$,]+;)?this\.${N}\(\)\.${N}\(\)&&this\.${N}\(\)\.${N}&&function\(t\)\{var n=t\.${N}\(\)\.${N}\(\),i="Controls"`);
        if (update === null || !code.slice(update.index, update.index + LOBBY_UPDATE_RANGE).includes('"Disable tank rotation"')) return skip('frame update');
        if (getters === null) return skip('camera or platform');
        const [, , cameraComponent, platform] = getters;
        const points = one(R`case"cam0":t\.(${N})\.(${N})\(u\.(${N})\);break;case"cam_t0":t\.(${N})\.\2\(u\.\3\);break;default:if\("tnk_base"===${N}\)\{t\.(${N})\.\2\(u\.\3\);var (${N})=t\.\5;\6\.(${N})=\6\.\7\+u\.${N}\(\)\.${N},t\.(${N})=u\}`);
        if (points === null || points[8] !== platform) return skip('camera points');
        const [, cam, , , target, base, , z] = points;
        const wobbleCode = one(R`function\(t,n\)\{if\(t\.${N}\)\{t\.(${N})=${N}\(t\.\1,n\);var i=t\.\1,r=t\.(${N}),e=${N}\(\.3,i\)\+0;r\.(${N})=30\*Math\.sin\(e\);var u=t\.\2,s=${N}\(\.1,i\)\+\.3;u\.(${N})=30\*Math\.sin\(s\);var ${N}=t\.\2,${N}=${N}\(\.2,i\)\+\.6;${N}\.(${N})=30\*Math\.sin\(${N}\),${N}\(t\)\.(${N})\.${N}\(t\.(${N}),t\.\2\),${N}\(t\)\.${N}\(t\.(${N})\)\}\}`);
        if (wobbleCode === null || wobbleCode[5] !== z || wobbleCode[7] !== cam || wobbleCode[8] !== target) return skip('breathing');
        const [, , wobble, x, y, , cameraPlace] = wobbleCode;
        const light = one(R`"freeCameraEntity"\)\}function ${N}\(t\)\{t\.(${N})\(\)\.(${N})\(\)\.(${N})\.(${N})\.${N}\.${N}\(t\.(${N})\)\}function ${N}\(t,n\)\{var i=${N}\(t\)\.(${N});i\.(${N})=i\.\7\+n\}`);
        if (light === null || light[7] !== z) return skip('light direction');
        const [, world, renderer, lighting, key, lightDir, rotation] = light;
        const start = one(R`\.(${N})\(0,0,0,1\);var i=n\.(${N});i\.(${N})\.${N}\(${N}\(200,200,200\)\),i\.(${N})\.(${N})\.${N}\(${N}\(\)\.${N}\),i\.\4\.(${N})=1,`);
        if (start === null || start[2] !== lighting || start[4] !== key) return skip('lights');
        const [, colourSet, , ambient, , keyColour, keyStrength] = start;
        const colour = one(R`\.${asPattern(colourSet)}=function\(t,n,i,r\)\{this\.(${N})=t,this\.(${N})=n,this\.(${N})=i,this\.(${N})=r\}`);
        if (colour === null) return skip('colour');
        const [, red, green, blue, alpha] = colour;
        const lamps = one(R`for\(var i=t\.${N}\.${N}\(\);i\.${N}\(\);\)\{var r=i\.${N}\(\)\.(${N});r\.(${N})=r\.\2\+${N}\(t\.(${N}),n\)\}`);
        if (lamps === null || lamps[1] !== rotation || lamps[2] !== x) return skip('lamps');
        const lampSpeed = lamps[3];
        const sharpnessCode = one(R`\.(${N})=function\(t\)\{this\.(${N})\.(${N})!==t&&${N}\(\)\.${N}\.${N}\(t\)&&\(this\.\2=this\.\2\.${N}\(t\)\)\}`);
        if (sharpnessCode === null) return skip('sharpness');
        const [, setSharpness, state, sharpness] = sharpnessCode;
        const shadowsFlag = one(R`this\.${asPattern(sharpness)}=t,this\.(${N})=n,this\.${N}=i,this\.${N}=r,this\.${N}=e,this\.${N}=u,this\.${N}=s,this\.${N}=${N}\}`);
        if (shadowsFlag === null) return skip('shadows switch');
        const shadowsOn = shadowsFlag[1];
        // the shadows switch: on only where the graphics card can (optional; without it the look keeps the game's own switch)
        const shadowsSet = one(R`\.(${N})=function\(t\)\{var n=t&&${N}\(\)\.${N}\(\);this\.${asPattern(state)}=this\.${asPattern(state)}\.${N}\(${N},n\)\}`);
        const shadowText = one(R`${N}\((${N})\)\.toString=function\(\)\{return"ShadowSettings\(shadowTextureSize="\+this\.(${N})\+", shadowFullDistance="\+this\.(${N})\+", shadowFadeDistance="\+this\.(${N})\+", shadowStrength="\+this\.(${N})\+", shadowDepthBias="\+this\.(${N})\+", blurSize="\+this\.(${N})\+", normalBias="\+this\.(${N})\+", viewBias="\+this\.(${N})\+", slopeBias="\+this\.(${N})\+"\)"\}`);
        if (shadowText === null) return skip('shadow settings');
        const [, shadowClass, ...shadowFields] = shadowText;
        const shadowCopyCode = one(R`${N}\(${asPattern(shadowClass)}\)\.(${N})=function\(t,n,i,r,e,u,s,${N},${N},${N}\)\{return t=t===${N}\?this\.${asPattern(shadowFields[0])}:t,`);
        const shadowPlace = one(R`"Depth bias: "\+${N}\.${N}\(\)\.${asPattern(renderer)}\(\)\.(${N})\.${asPattern(shadowFields[4])}`);
        if (shadowCopyCode === null || shadowPlace === null) return skip('shadow settings');
        const fovCode = one(R`\.call\(this\),this\.(${N})=3\.1415927\/3,this\.(${N})=new ${N},this\.${N}=new ${N}\}`);
        if (fovCode === null || fovCode[2] !== cameraPlace) return skip('lens');

        const names: KaspLobbyNames = {
            cam, target, base, platform, cameraComponent, wobble, lightDir, lampSpeed,
            x, y, z, rotation, fov: fovCode[1],
            world, renderer,
            lighting, ambient, key, keyColour, keyStrength,
            colourSet, red, green, blue, alpha,
            state, shadowsOn, sharpness, setSharpness, ...(shadowsSet !== null ? { setShadows: shadowsSet[1] } : {}),
            shadow: shadowPlace[1], shadowCopy: shadowCopyCode[1], shadowFields,
        };
        const at = update.index + update[0].indexOf('{') + 1;
        return { edits: [{ at, length: 0, text: 'window.__kaspLobby&&window.__kaspLobby.frame(this);' }], names };
    }

    // The lobby's picture pass (build-plan 26f1). Its game names: the renderer's frame call that draws the whole picture (it keeps a
    // ring of frame times: (i + 1) % length, then 1e3 * the time), the field where the renderer keeps the GL wrapper it draws with, the
    // wrapper's raw context (the one it asks for "EXT_color_buffer_float"), the camera's view-projection matrix (the 4th matrix the
    // camera class makes, after its 3.1415927/3 lens), the world's scene root (a node named "/") and the world's camera next to it, a
    // scene node's name, shown flag, show switch and children (the node class that starts with name "" and shown true), the
    // children list's size and item calls, a mesh's bounds (the call before the one the hangar's drag test reads off the platform),
    // the box class's six fields (from its two-corner setter) and a node's place (the one the hangar copies its camera points from).
    // One missing or doubtful name skips only the pass; the camera, light and drone stay.
    function patchLobbyPass(code: string, names: KaspLobbyNames): KaspLobbyPassNames | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the lobby picture pass ${what} in this bundle, the picture pass is skipped`);
            return null;
        };
        const N = '[\\w$]+';
        const R = String.raw;
        const one = (pattern: string): RegExpExecArray | null => exactlyOne(code, new RegExp(pattern, 'g'));
        // Every match gives the same names (one shape used in several places).
        const agreed = (pattern: string): RegExpExecArray | null => {
            const found = [...code.matchAll(new RegExp(pattern, 'g'))];
            if (found.length === 0) return null;
            const first = found[0].slice(1).join(' ');
            return found.every((m) => m.slice(1).join(' ') === first) ? found[0] : null;
        };
        const p = asPattern;
        const frame = one(R`\.(${N})=function\(t,n\)\{if\(this\.${N}\.${N}\(\),this\.(${N})=\(this\.\2\+1\|0\)%this\.(${N})\.length\|0,this\.\3\[this\.\2\]=1e3\*`);
        if (frame === null) return skip('frame call');
        // (the game build of 2026-11-27 put one more call before the first one; up to one such call is allowed)
        const holder = one(R`\.${N}=function\(t\)\{var n,i;(?:[^;{}]{0,80}?\),)?this\.${N}\.${N}\(\),this\.(${N})=t,this\.${N}=\(n=${N}\(1e3,`);
        if (holder === null) return skip('GL wrapper');
        const context = one(R`function ${N}\(t\)\{var n;if\(this\.(${N})=t,[^;]{0,600}?this\.\1\.getExtension\("EXT_color_buffer_float"\)`);
        if (context === null) return skip('GL context');
        const matrix = one(R`this\.(${N})=3\.1415927\/3;var t=this\.\1\/2;this\.${N}=Math\.tan\(t\),this\.${N}=${N}\(\),this\.${N}=${N}\(\),this\.${N}=${N}\(\),this\.(${N})=${N}\(\)`);
        if (matrix === null) return skip('camera matrix');
        const root = one(R`var (${N})=new ${N};\1\.(${N})="\/",this\.(${N})=\1,this\.${N}=new ${N}\(this\.${N}\),this\.${N}=new ${N},this\.(${N})=new ${N},this\.${N}=null`);
        if (root === null) return skip('scene root');
        const [, , nodeName, sceneRoot, worldCamera] = root;
        const node = one(R`\.call\(this\),this\.${p(nodeName)}="",this\.(${N})=!0,this\.(${N})=1,[^}]{0,300}?this\.(${N})=new ${N}\}`);
        if (node === null) return skip('scene node');
        const [, shown, alphaField, children] = node;
        const show = one(R`\.(${N})=function\(t\)\{this\.${p(shown)}=t\}`);
        // A node's see-through amount and its setter (26g1, the weaker sunbeams of the rainy looks); without them the sunbeams are
        // only shown or hidden.
        const alphaSet = one(R`\.(${N})=function\(t\)\{this\.${p(alphaField)}=t\}`);
        if (alphaSet === null) warn(`${LOG} could not find the lobby node see-through setter in this bundle, the sunbeams are only shown or hidden`);
        const list = agreed(R`var n=this\.${p(children)},i=0,r=n\.(${N})\(\);if\(i<r\)do\{var e=i;i=i\+1\|0,n\.(${N})\(e\)\.`);
        if (show === null || list === null) return skip('node show switch or children');
        const getters = one(R`${N}\("cameraComponent"\)\}function (${N})\(t\)\{var n=t\.${p(names.platform)};if\(null!=n\)return n;${N}\("platformMesh"\)\}`);
        if (getters === null) return skip('platform getter');
        const drag = one(R`,${p(getters[1])}\(t\)\.(${N})\(\)\)>0\}`);
        if (drag === null) return skip('platform drag test');
        const bounds = one(R`\.(${N})=function\(\)\{return this\.(${N})\.${N}\},${N}\(${N}\)\.${p(drag[1])}=function\(\)\{return this\.\2\.${N}\}`);
        if (bounds === null) return skip('bounds');
        const [x, y, z] = [p(names.x), p(names.y), p(names.z)];
        const corners = one(R`t\.${x}<n\.${x}\?\(this\.(${N})=t\.${x},this\.(${N})=n\.${x}\):\(this\.\1=n\.${x},this\.\2=t\.${x}\),t\.${y}<n\.${y}\?\(this\.(${N})=t\.${y},this\.(${N})=n\.${y}\):\(this\.\3=n\.${y},this\.\4=t\.${y}\),t\.${z}<n\.${z}\?\(this\.(${N})=t\.${z},this\.(${N})=n\.${z}\)`);
        if (corners === null) return skip('box');
        const place = one(R`case"cam0":t\.${p(names.cam)}\.${N}\(u\.(${N})\);break;`);
        if (place === null) return skip('node place');
        return {
            frame: frame[1],
            glHolder: holder[1],
            glContext: context[1],
            viewProjection: matrix[2],
            root: sceneRoot,
            worldCamera,
            nodeName,
            setShown: show[1],
            ...(alphaSet === null ? {} : { alpha: { field: alphaField, set: alphaSet[1] } }),
            children,
            size: list[1],
            at: list[2],
            bounds: bounds[1],
            boxMin: [corners[1], corners[3], corners[5]],
            boxMax: [corners[2], corners[4], corners[6]],
            position: place[1],
        };
    }

    // The drone flight (build-plan 26c). The lobby drone system's per-frame update (it copies the hangar's drone place, bobs the drone
    // with 10*Math.sin and tilts it with 5*.017453292*Math.cos, then lets a press grab and turn it) gets a call to
    // window.__kaspLobby.drone(this) as its last statement, so the turn, lean and hello tilt lobby.ts writes there come after the
    // game's own. The hangar's drone place is the one its "Drone position" debug line traces. Checked against the names patchLobby
    // found; one missing or doubtful name skips only the drone.
    const LOBBY_DRONE_RANGE = 4000;
    function patchLobbyDrone(code: string, names: KaspLobbyNames): { readonly edits: readonly Edit[]; readonly drone: KaspLobbyDroneNames } | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the lobby drone ${what} in this bundle, the drone flight is skipped`);
            return null;
        };
        const N = '[\\w$]+';
        const R = String.raw;
        const one = (pattern: string): RegExpExecArray | null => exactlyOne(code, new RegExp(pattern, 'g'));
        const home = one(R`"Drone position",\[t\.(${N})\]`);
        if (home === null) return skip('place');
        const update = one(R`\.${N}=function\(t,n\)\{var i=this\.${N};null==i\|\|\(i\.${N}\(this\.(${N})\),this\.(${N})\.(${N})\(this\.\1\.${N}\)\),(${N})\(this\)\.(${N})\.\3\(this\.\2\);var r=${N}\(t\),e=10\*Math\.sin\(r\),u=\4\(this\)\.\5;u\.(${N})=u\.\6\+e;var s=\4\(this\)\.(${N}),${N}=${N}\(t\);if\(s\.(${N})=5\*\.017453292\*Math\.cos\(${N}\),this\.${N}\(\)\.${N}\.${N}\(${N}\(\)\)\)if\(this\.(${N})\)\{if\(this\.(${N})\)\{`);
        if (update === null || update[6] !== names.z || update[7] !== names.rotation || update[8] !== names.x) return skip('update');
        const [, , place, , getter, , , , , pressed, grabbed] = update;
        const mesh = one(R`\{this\.${N}=t,this\.(${N})=n\.${N}\(\),${asPattern(getter)}\(this\)\.${N}=!0,`);
        if (mesh === null) return skip('mesh');
        const open = update.index + update[0].indexOf('{');
        const close = closingBrace(code, open, LOBBY_DRONE_RANGE);
        // A return inside would skip our call at the end.
        if (close < 0 || code.slice(open, close).includes('return')) return skip('update end');
        return {
            edits: [{ at: close, length: 0, text: ';window.__kaspLobby&&window.__kaspLobby.drone(this)' }],
            drone: { home: home[1], place, pressed, grabbed, mesh: mesh[1] },
        };
    }

    // The index of the } that closes the { at open, at most limit characters on, or -1; text in quotes is skipped.
    function closingBrace(code: string, open: number, limit: number): number {
        let depth = 0;
        const end = Math.min(code.length, open + limit);
        for (let i = open; i < end; i++) {
            const ch = code[i];
            if (ch === '"' || ch === "'") {
                for (i++; i < end && code[i] !== ch; i++) if (code[i] === '\\') i++;
            } else if (ch === '{') {
                depth++;
            } else if (ch === '}' && --depth === 0) {
                return i;
            }
        }
        return -1;
    }

    // The lobby's mode tiles (build-plan 26d1, src/modules/lobby/lobby_ui.ts): one click starts a battle mode the way the game's own Modes
    // screen does, without opening any screen (owner, 2026-11-23: nothing may flash). On that screen a mode card's press runs, in this
    // build (names change per build):
    //   function(t,n){t.aar().gaq(new xq(n,$q(),jq())),t.aar().gaq(new oq(mq()))}
    // that is: the component's store gets the game's "search for this mode" action (the mode and two fixed values of the screen), then
    // the step back to the lobby. The cards are made by one function (myt) called once per mode by the screen with the mode's getter:
    //   myt(t,u,KA()),myt(t,u,YA()),...
    // The store itself comes from one of the game's small store holders in the same module, each only the store and its getter, which
    // the game itself calls hundreds of times (in this build):
    //   function C2t(){af=this,this.d1iy_1=new My(Ny(PS),null)}function E2t(){return null==af&&new C2t,af}
    //   xy(C2t).aar=function(){var t=Cy;return this.d1iy_1.e2b(this,Ey("store",1,t,function(t){return t.aar()},null))}
    // (the first try looked for the store on the lobby's own components, which have none: probe of 2026-11-23).
    // A small function is added to the game's code right before that card maker, in the same module, so it can reach those names:
    // window.__kaspModeStart(names) gives the store the same action for the mode whose name (QUICK_BATTLE, TDM_ONLY ...) is in names.
    // Only the first action: the player is in the lobby already. It never runs by itself, only from a tile's click; any error answers
    // false, and the tile then takes the game's screens as before.
    const MODE_PRESS = /function\(([\w$]+),([\w$]+)\)\{\1\.([\w$]+)\(\)\.([\w$]+)\(new ([\w$]+)\(\2,([\w$]+)\(\),([\w$]+)\(\)\)\),\1\.\3\(\)\.\4\(new [\w$]+\([\w$]+\(\)\)\)\}/g;
    const MODE_MAKER_RANGE = 20000;
    // The game's store getter and its "send an action" method, found by shape, never by their short names (independent review
    // 2026-11-26: they were written in as this build's names). The getter is the method every store holder defines lazily under the
    // name "store" (all of them the same name, else no answer); the sender is the method called on it with a new action, the clear
    // majority of those calls (this build: 671 of 671).
    const STORE_GETTER = /\.([\w$]+)=function\(\)\{var [\w$]+=[\w$]+;return this\.[\w$]+\.[\w$]+\(this,[\w$]+\("store",/g;
    function storeNames(code: string): { readonly get: string; readonly dispatch: string } | null {
        const gets = new Set([...code.matchAll(STORE_GETTER)].map((m) => m[1]));
        if (gets.size !== 1) return null;
        const [get] = gets;
        const counts = new Map<string, number>();
        for (const m of code.matchAll(new RegExp(`\\.${asPattern(get)}\\(\\)\\.([\\w$]+)\\(new `, 'g'))) counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
        const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
        const total = ranked.reduce((sum, [, n]) => sum + n, 0);
        if (ranked.length === 0 || ranked[0][1] < total * 0.9) return null;
        return { get, dispatch: ranked[0][0] };
    }
    // a store holder class (its getter, given): the class name is captured
    const storeHolder = (get: string): RegExp =>
        new RegExp(`\\(([\\w$]+)\\)\\.${asPattern(get)}=function\\(\\)\\{var [\\w$]+=[\\w$]+;return this\\.[\\w$]+\\.[\\w$]+\\(this,[\\w$]+\\("store",`, 'g');
    const MODULE_BORDER = /[},]\s*\d{2,6}:(?:\([\w$],[\w$],[\w$]\)=>|function\([\w$],[\w$],[\w$]\))\{/g;
    // Whether a module border lies whole between `from` and `to` (none when `to` is not after `from`). The file's borders are
    // listed once (one search, about 8 ms) and looked up: a search between the two places went through up to 2.6 MB each time
    // (the game's biggest module), and the combos reader asks 612 times, about 340 ms (saved game file, 2026-12-08).
    let borders: { readonly code: string; readonly starts: readonly number[]; readonly ends: readonly number[] } | null = null;
    function borderBetween(code: string, from: number, to: number): boolean {
        if (to <= from) return false;
        if (borders?.code !== code) {
            const found = [...code.matchAll(MODULE_BORDER)];
            borders = { code, starts: found.map((m) => m.index), ends: found.map((m) => m.index + m[0].length) };
        }
        // the first border that starts at `from` or after
        const { starts, ends } = borders;
        let low = 0;
        let high = starts.length;
        while (low < high) {
            const mid = (low + high) >> 1;
            if ((starts[mid] ?? 0) < from) low = mid + 1;
            else high = mid;
        }
        return low < starts.length && (ends[low] ?? Infinity) <= to;
    }

    function patchLobbyModes(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the battle modes' ${what} in this bundle, the lobby's mode tiles go through the game's screens`);
            return null;
        };
        const presses = [...code.matchAll(MODE_PRESS)];
        if (presses.length !== 1 || presses[0].index === undefined) return skip('press');
        const press = presses[0];
        const pressAt = press.index ?? 0;
        const [, , , store, dispatch, action, source, kind] = press;
        const from = Math.max(0, pressAt - MODE_MAKER_RANGE);
        const makers = [...code.slice(from, pressAt).matchAll(/function ([\w$]+)\([\w$]+,[\w$]+,[\w$]+\)\{/g)];
        const maker = makers[makers.length - 1];
        if (maker === undefined || maker.index === undefined) return skip('card maker');
        const makerAt = from + maker.index;
        const calls = [...code.matchAll(new RegExp(`(?<![\\w$.])${asPattern(maker[1])}\\([\\w$]+,[\\w$]+,([\\w$]+)\\(\\)\\)`, 'g'))];
        if (calls.length < 8) return skip('list');
        const last = Math.max(...calls.map((c) => c.index ?? 0));
        const first = Math.min(...calls.map((c) => c.index ?? 0));
        if (borderBetween(code, Math.min(makerAt, first), Math.max(makerAt, last))) return skip('module');
        // a store holder in the same module, with its getter
        let holder: string | null = null;
        for (const found of code.matchAll(storeHolder(store))) {
            const at = found.index ?? 0;
            if (borderBetween(code, Math.min(at, makerAt), Math.max(at, makerAt))) continue;
            const getter = new RegExp(`function ([\\w$]+)\\(\\)\\{return null==([\\w$]+)&&new ${asPattern(found[1])},\\2\\}`).exec(code);
            if (getter !== null) {
                holder = getter[1];
                break;
            }
        }
        if (holder === null) return skip('store');
        const getters = calls.map((c) => `${c[1]}()`).join(',');
        const text =
            `window.__kaspModeStart=function(w){try{var s=${holder}().${store}(),l=[${getters}];` +
            `for(var k=0;k<l.length;k++)if(w.indexOf(String(l[k]))>=0){s.${dispatch}(new ${action}(l[k],${source}(),${kind}()));return!0}` +
            `}catch(e){}return!1};`;
        return [{ at: makerAt, length: 0, text }];
    }

    // The real opening of the 3D containers (build-plan 47c step 4 and 47d, owner 2026-12-21). The key in its hole opens the containers the
    // way the game's own "Open more" button does it on its rewards screen (read in main.3c2ed6ee.js), without its screen:
    //   r.onClick=function(t,n,i){return function(){var r=t.v1nn_1;return null==r||r.j1nf(),W2t().iat().oas(ZL),W2t().iat().oas(new EL),
    //   W2t().iat().oas(new IL(n,i)),Nj}}(t,n,i)
    // with its amount from the game's own sum of the keys: var _=this.f1jg_1.o1nn_1,o=cC(this.f1jg_1.p1nn_1,_);if(o>0){var a=Tsn(_,o)
    //   function Tsn(t,n){switch(Rsn(),t.k3_1){case 1:return n;case 3:return 1;default:return n>=15?15:n}}
    // EL clears the rewards and IL is OpenContainer(amount, type), whose controller sends the game's own open to its server; ZL marks a
    // reopen, which only stops the game's opening screen (not drawn here) from sending a second one, so it is left out. The screen's state
    // is read where the rewards screen reads it:
    //   function Yen(t,n,i){var r=t.nas_1.dq3_1,e=t.nas_1.dq3_1.ws1_1,u=t.nas_1.dq3_1.xs1_1,s=!t.nas_1.dq3_1.bs2_1.r();return new Ken(r.as2_1,...
    // Added beside that reader: window.__kaspContainerOpen(kind) opens the picked container of that kind (its number in the game's order,
    // STANDARD 0, RARE 1, EPIC 2, LEGENDARY 3) and answers the amount, 0 when it is not the picked one or has no keys, -1 on an error;
    // window.__kaspContainerState() answers the store's rewards list and its own description (which says openingFailed). Nothing runs by
    // itself: only the key in its hole calls it.
    function patchContainerOpen(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const skip = (what: string): null => {
            warn(`${LOG} could not find the containers' ${what} in this bundle, the 3D key cannot open containers`);
            return null;
        };
        const press = exactlyOne(
            code,
            new RegExp(R`return null==${N}\|\|${N}\.${N}\(\),(${N})\(\)\.(${N})\(\)\.(${N})\(${N}\),\1\(\)\.\2\(\)\.\3\(new (${N})\),\1\(\)\.\2\(\)\.\3\(new (${N})\(${N},${N}\)\),${N}\}`, 'g'),
        );
        if (press === null || press.index === undefined) return skip('Open more button');
        const [, holder, get, dispatch, clear, open] = press;
        const sumAt = code.slice(Math.max(0, press.index - 800), press.index);
        const sumCall = new RegExp(R`var (${N})=this\.${N}\.${N},(${N})=(${N})\(this\.${N}\.${N},\1\);if\(\2>0\)\{var ${N}=(${N})\(\1,\2\)`).exec(sumAt);
        if (sumCall === null) return skip('key count');
        const [, , , keysOf, sum] = sumCall;
        const sumBody = exactlyOne(code, new RegExp(R`function ${asPattern(sum)}\(t,n\)\{switch\(${N}\(\),t\.(${N})\)\{case 1:return n;case 3:return 1;default:return n>=\d+\?\d+:n\}\}`, 'g'));
        if (sumBody === null) return skip('amount sum');
        const ordinal = sumBody[1];
        const reader = exactlyOne(
            code,
            new RegExp(R`function ${N}\(t,n,i\)\{var r=t\.(${N})\.(${N}),e=t\.\1\.\2\.(${N}),u=t\.\1\.\2\.(${N}),s=!t\.\1\.\2\.${N}\.${N}\(\);return new ${N}\(r\.(${N}),`, 'g'),
        );
        if (reader === null || reader.index === undefined) return skip('state');
        const [, top, part, type, keys, rewards] = reader;
        if (borderBetween(code, Math.min(reader.index, press.index), Math.max(reader.index, press.index))) return skip('module');
        // The loudness of the game's own opening show (owner 2026-12-22: our opening sounds follow it), where the show sets it on its sound:
        //   var r=$8t(t).nas_1.dq4_1,e=r.wtm_1/100*(r.vtm_1/100),u=C8t(t);null==u||(u.volume=e,u.muted=r.ctn_1);
        // the store's sound settings: uiVolume x masterVolume, muted by mute. Only field names are taken, so no module border matters.
        const loudness = exactlyOne(
            code,
            new RegExp(R`var (${N})=${N}\(t\)\.${asPattern(top)}\.(${N}),${N}=\1\.(${N})\/100\*\(\1\.(${N})\/100\),${N}=${N}\(t\);null==${N}\|\|\(${N}\.volume=${N},${N}\.muted=\1\.(${N})\)`, 'g'),
        );
        if (loudness === null) warn(`${LOG} could not find the containers show's loudness in this bundle, the 3D containers stay silent`);
        const [, , sound, ui, master, mute] = loudness ?? [];
        const text =
            `window.__kaspContainerOpen=function(k){try{var s=${holder}().${get}(),c=s.${top}.${part},t=c.${type};if(t.${ordinal}!==k)return 0;` +
            `var n=${keysOf}(c.${keys},t);if(!(n>0))return 0;var a=${sum}(t,n);s.${dispatch}(new ${clear});s.${dispatch}(new ${open}(a,t));return a}catch(e){return-1}};` +
            `window.__kaspContainerState=function(){try{var c=${holder}().${get}().${top}.${part};return{rewards:c.${rewards},text:String(c)}}catch(e){return null}};` +
            (loudness === null
                ? ''
                : `window.__kaspContainerVolume=function(){try{var o=${holder}().${get}().${top}.${sound};return o.${mute}?0:o.${ui}/100*(o.${master}/100)}catch(e){return-1}};`);
        return [{ at: reader.index, length: 0, text }];
    }

    // Friends over the lobby (26d, owner 2026-11-25, step 1, a TEST: friends to go in the lobby's dock with the news and the chat).
    // The game draws one screen at a time (read in its code, build of 2026-11-22): its root draws either the lobby (w2n: the main menu,
    // PLAY, the tiles, the bottom bar) or the screen switcher (R2n), which draws exactly one other screen from the store's current
    // screen (t.faq_1.ppu_1.xpz_1): garage, shop, settings, friends (mIn, its own header, the FRIENDS and FRIEND REQUESTS tabs, the
    // list), and so on. Going to friends took the lobby off the page. Two edits:
    // 1. beside the switcher, in its module: window.__kaspFriendsScreen() says whether the store's current screen is the friends one;
    // 2. in the root, where it draws the switcher: while that is true, the lobby first, so it is the root's same child in the same place
    //    as in the lobby and the game keeps it on the page (never built again), the friends screen drawn after it.
    // Every other screen is drawn as before. The switcher's friends branch is told by the component it draws, the one whose page shows
    // the friends count as " [online/total]".
    function patchFriendsOverLobby(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the friends screen's ${what} in this bundle, friends stays its own screen`);
            return null;
        };
        const R = String.raw;
        const N = '[\\w$]+';
        const one = (pattern: string): RegExpExecArray | null => exactlyOne(code, new RegExp(pattern, 'g'));
        // the friends screen component: its page writes the count as " [online/total]"
        const friends = one(R`${N}\((${N})\)\.(${N})=function\(t\)\{var n=${N},i=${N}\.${N}\(n\);[^]{0,1600}?return" \["\+`);
        if (friends === null) return skip('component');
        // the switcher: its page picks one component by the class of its current screen; the friends branch draws that component
        const switcher = one(R`${N}\((${N})\)\.${asPattern(friends[2])}=function\(t\)\{var n,i=this\.${N}\.${N};if\(i instanceof ${N}\)\{[^]{0,1500}?else if\(i instanceof (${N})\)\{var ${N}=${N}\(${asPattern(friends[1])}\);`);
        if (switcher === null || switcher.index === undefined) return skip('switcher');
        const [, switcherClass, friendsScreen] = switcher;
        // where the switcher reads the store's current screen
        const mapper = one(R`function ${asPattern(switcherClass)}\(\)\{${N}\.call\(this,(${N})\)\}`);
        if (mapper === null) return skip('switcher state');
        const path = one(R`function ${asPattern(mapper[1])}\(t,n,i\)\{return new ${N}\(t\.(${N})\.(${N})\.(${N})\)\}`);
        if (path === null) return skip('current screen');
        // the store, through the getter the switcher's module uses (the bottom bar's buttons: E2t().aar().gaq(...), names by shape)
        const names = storeNames(code);
        if (names === null) return skip('store names');
        const { get, dispatch } = names;
        const switcherAt = switcher.index;
        let holder: string | null = null;
        const call = new RegExp(`([\\w$]+)\\(\\)\\.${asPattern(get)}\\(\\)\\.${asPattern(dispatch)}\\(`, 'g');
        for (const found of allOf(code.slice(Math.max(0, switcherAt - 2000000), switcherAt), call)) holder = found[1];
        if (holder === null) return skip('store');
        const holderAt = code.lastIndexOf(`${holder}().${get}().${dispatch}(`, switcherAt);
        if (borderBetween(code, holderAt, switcherAt)) return skip('store module');
        // the root, where it draws the lobby (St(Rt) with Mu) or the switcher (St(It) with Du)
        const root = one(R`var (${N})=(${N})\((${N})\);n\.(${N})\(\1,(${N})\)\}\}else if\(function\(t,n\)\{return!!\(n instanceof ${N}(?:\|\|n instanceof ${N})*\)\|\|n instanceof ${N}\}\(0,i\)\)if\(t\.${N}\.${N}\)\{var ${N}=\2\(${N}\);n\.\4\(${N},${N}\)\}else\{`);
        if (root === null || root.index === undefined) return skip('root');
        const [, , make, lobby, add, lobbyProps] = root;
        // 3. the 3D view shows its canvas and runs its scene only on the screens it lists (the lobby's and the garage's: probe of
        //    2026-11-25, lobby-friends-over-probe.js, the hangar's frames 181 a second, then 0 and the canvas hidden with friends
        //    open); the friends screen is added to that list, so the hangar stays alive under it
        const view = one(R`var r=t\.${asPattern(path[1])}\.${asPattern(path[2])}\.${asPattern(path[3])},[^;]{0,200}?,${N}=r instanceof ${N}\|\|r instanceof ${N}`);
        if (view === null || view.index === undefined) return skip('3D view');
        const check =
            `window.__kaspFriendsScreen=function(){try{return ${holder}().${get}().${path[1]}.${path[2]}.${path[3]} instanceof ${friendsScreen}}catch(e){return!1}},`;
        const draw = `if(window.__kaspFriendsScreen&&window.__kaspFriendsScreen()){var kaspLobby=${make}(${lobby});n.${add}(kaspLobby,${lobbyProps})}`;
        return [
            { at: switcherAt, length: 0, text: check },
            { at: root.index + root[0].length, length: 0, text: draw },
            { at: view.index + view[0].length, length: 0, text: `||r instanceof ${friendsScreen}` },
        ];
    }

    // Invite a friend to the group from the friends list (owner 2026-11-25, option 1). A press on a friend opens the game's player
    // menu, to which the friends screen adds its own item, "Remove friend" (read in its code, build of 2026-11-22). The game invites
    // only from its group's invite window: there a friend is ticked (one action to the store with the player's id) and INVITE sends
    // the invites to every ticked player and clears the ticks; the window's close clears them too; and the window, as it opens, first
    // asks the server to start a group when the player has none. So one more item, the game's own word INVITE, only for a friend who
    // is online: it starts the group if there is none, clears the ticks, ticks that friend and sends, the very same actions of the
    // game, then closes the menu the way the menu closes. The game refuses an invite it would not allow (a search on, the group
    // full) as from its own window. Every name is read from the game's code; one missing skips only this item.
    function patchFriendsInvite(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the friends invite's ${what} in this bundle, the friends menu stays the game's own`);
            return null;
        };
        const R = String.raw;
        const N = '[\\w$]+';
        const one = (pattern: string): RegExpExecArray | null => exactlyOne(code, new RegExp(pattern, 'g'));
        // the friends menu's own list of items ("Remove friend"), in the friend row's code
        const menu = one(R`if\(t\.(${N})\.(${N})\)\{var i=(${N})\(\),r=t\.(${N})\(\(null==(${N})&&new (${N}),\5\)\.(${N})\(\)\);i\.(${N})\(new (${N})\(r,\(u=t,function\(\)\{var t=u\.\1,n=u\.\1\.(${N});return u\.(${N})\(t\.(${N})\((${N}),n,\13,\13,\13,\13,!0\)\),(${N})\}\),!0\)\);`);
        if (menu === null || menu.index === undefined) return skip('menu');
        const [, pas, , , mat, , , , add, item, friend, setState, newState, unset] = menu;
        const near = code.slice(menu.index, menu.index + 3000);
        const online = new RegExp(R`var r=t\.${asPattern(pas)}\.${asPattern(friend)}\.(${N}),e=null==r\?null:r\.(${N});return i\.isOnline=null!=e&&e`).exec(near);
        if (online === null) return skip('online state');
        // a friend already in a group cannot be invited (owner 2026-11-26: INVITE showed for them; the game's own invite window lets
        // no one in a group be ticked): the friend's battle state (the game's BattleNotifierData: inBattle, inGroup, proBattle),
        // its inGroup field read from the class's own text form, its holder on the friend from the friends row's "(in group)" word
        const inGroup = one(R`"BattleNotifierData \[";return t=\(t=\(t=t\+"inBattle = "\+this\.${N}\+" "\)\+"inGroup = "\+this\.(${N})\+`);
        if (inGroup === null) return skip('group state');
        const groupHolder = one(R`var (${N})=${N}\.(${N}),${N}=!0===\(null==\1\?null:\1\.${asPattern(inGroup[1])}\)\?" \("`);
        if (groupHolder === null) return skip('group state holder');
        // the group's invite window: the tick (by the player's id field), the clear, the send, the word INVITE
        const tick = one(R`t\.state\.selectedUsersSendInvite\.${N}\(r\.(${N})\)[^]{0,2500}?\((${N})=r,function\(t\)\{return (${N})\(\)\.(${N})\(\)\.(${N})\(new (${N})\(\2\.\1\)\)`);
        if (tick === null || tick.index === undefined) return skip('tick');
        const [, idField, , store, getStore, dispatch, tickClass] = tick;
        const clear = one(R`t\.props\.onSendInviteHandler\(\),(${N})\(\),`);
        const send = one(R`\.onSendInviteHandler=function\(t\)\{return function\(\)\{return t\.${asPattern(getStore)}\(\)\.${asPattern(dispatch)}\((${N})\(\)\),${N}\}\}`);
        const words = [...code.matchAll(new RegExp(R`\.text=i\.${asPattern(mat)}\((${N})\(\)\.(${N})\(\)\),r\.buttonKey=${N}\(\),r\.onClick=function\(t\)\{return function\(\)\{return t\.props\.onSendInviteHandler\(\),`, 'g'))];
        if (clear === null || send === null || words.length === 0 || words.some((w) => w[1] !== words[0][1] || w[2] !== words[0][2])) return skip('invite window');
        // the window's own first step, when it opens: "no group yet (no members): ask the server to start one" (owner 2026-11-25:
        // the invite to a free player did nothing, lobby-friends-invite-probe.js: the player had no group, members=[]; the server
        // takes no invite without one). The action is the window's, sent the moment it is put on the page, right before its page.
        const open = one(R`\.${N}=function\(\)\{this\.${asPattern(getStore)}\(\)\.${asPattern(dispatch)}\((${N})\)\},${N}\(${N}\)\.${N}=function\(t\)\{[^]{0,600}?\.onSendInviteHandler=function\(t\)\{return function\(\)\{return t\.${asPattern(getStore)}\(\)\.${asPattern(dispatch)}\(${asPattern(send[1])}\(\)\)`);
        if (open === null || open.index === undefined) return skip('window open');
        // the group itself: the T button, pressed with no group, first sends "start a group if there is none" and only then opens the
        // window; with no group the server takes no invite (owner 2026-11-25, lobby-friends-invite-probe.js comparing the game's
        // invite with ours: the game's sent that start and its invite was accepted, ours did not and nothing came).
        // Everything is sent at once, the invite right behind the start, never after the group has come: the game watches a new
        // group with one rule, "the invite window closed, the player alone and no invite pending: close the group", and a group that
        // came before our invite was pending was closed the moment it came (the probe: the new group, then gW and kW at once). The
        // invite is pending in the game the moment it is sent, so the group stays; the server gets the start, then the invite.
        const start = one(R`function\(t\)\{t\.${asPattern(getStore)}\(\)\.${asPattern(dispatch)}\((${N})\(\)\),t\.${asPattern(getStore)}\(\)\.${N}\.${N}\.${N} instanceof ${N}\|\|t\.${asPattern(getStore)}\(\)\.${asPattern(dispatch)}\(new ${N}\(${N}\(\)\)\)\}\(t\)`);
        if (start === null || start.index === undefined) return skip('group start');
        // all in the friends menu's module, so the names reach it
        for (const at of [tick.index, clear.index ?? 0, send.index ?? 0, words[0].index ?? 0, open.index, start.index]) {
            if (borderBetween(code, Math.min(at, menu.index), Math.max(at, menu.index))) return skip('module');
        }
        // The player menu draws its own items first and the screen's extra items ("Remove friend") last, after its other parts. The
        // invite goes first (owner 2026-11-25): it is marked (__kaspFirst), the menu draws marked items right after the player's name
        // and skips them in its last loop. Its word is the game's own, as a sentence (Invite, Пригласить), like the menu's others.
        const loop = one(R`function\(t,n\)\{var i=t\.props\.additionalItems;if\(null==i\);else for\(var r=i\.(${N})\(\);r\.(${N})\(\);\)\{var e=r\.(${N})\(\),u=(${N})\((${N})\);n\.(${N})\(u,(${N})\(e\)\)\}\}\(this,t\)`);
        if (loop === null || loop.index === undefined) return skip('menu items');
        const [loopText, iter, hasNext, next, element, itemView, addChild, itemProps] = loop;
        // the menu's draw method: the nearest method before the loop whose body really holds the loop (found by its braces, never by
        // its short name: independent review 2026-11-26)
        const MENU_SEARCH = 20000;
        const defs = [...code.slice(Math.max(0, loop.index - MENU_SEARCH), loop.index).matchAll(/\.[\w$]+=function\(t\)\{/g)];
        let menuStart = -1;
        for (let k = defs.length - 1; k >= 0; k--) {
            const open = Math.max(0, loop.index - MENU_SEARCH) + (defs[k].index ?? 0) + defs[k][0].length - 1;
            if (closingBrace(code, open, MENU_SEARCH * 2) > loop.index) {
                menuStart = open;
                break;
            }
        }
        const afterName = menuStart < 0 ? -1 : code.indexOf(')(this,t),', menuStart);
        if (menuStart < 0 || afterName < 0 || afterName > loop.index) return skip('menu name');
        // the marked items first; wrapped in try, so a fault in ours never stops the game's own menu
        const firstItems =
            `(function(t,n){try{var i=t.props.additionalItems;if(null!=i)for(var r=i.${iter}();r.${hasNext}();){var e=r.${next}();` +
            `e.__kaspFirst&&n.${addChild}(${element}(${itemView}),${itemProps}(e))}}catch(e){}})(this,t),`;
        // a replacement function, so a $ in the game's names is never read as a replacement pattern
        const lastItems = loopText.replace(`{var e=r.${next}(),`, () => `{var e=r.${next}();if(e.__kaspFirst)continue;var `);
        const text =
            `(function(){try{var f=t.${pas}.${friend},o=f.${online[1]},q=f.${groupHolder[2]};if(null!=o&&o.${online[2]}&&!(null!=q&&!0===q.${inGroup[1]})){` +
            `var w=String(t.${mat}(${words[0][1]}().${words[0][2]}())),g=new ${item}(w.charAt(0).toUpperCase()+w.slice(1).toLowerCase(),function(){` +
            `try{var s=${store}().${getStore}();s.${dispatch}(${start[1]}());s.${dispatch}(${open[1]});` +
            `${clear[1]}();s.${dispatch}(new ${tickClass}(f.${idField}));s.${dispatch}(${send[1]}())}catch(e){}` +
            `t.${setState}(t.${pas}.${newState}(${unset},${unset},${unset},!1,null))},!1);g.__kaspFirst=!0;i.${add}(g)}}catch(e){}})();`;
        return [
            { at: menu.index + menu[0].length, length: 0, text },
            { at: afterName + ')(this,t),'.length, length: 0, text: firstItems },
            { at: loop.index, length: loopText.length, text: lastItems },
        ];
    }

    // The answer box on the right (a friend joins or refuses the group, read in the game's code, build of 2026-11-22): each time its
    // part is drawn again it gives the box a new key from a counter that goes up by one on every drawing, so React throws the box away
    // and builds it again, and its slide-in plays again. That part is drawn again whenever the data of the player in the box changes,
    // which happens right after a friend accepts (they join the group, their state changes: lobby-invite-answer-probe.js, 2026-11-25,
    // one answer, one box, both changes within 25 ms), so the box came in twice (owner 2026-11-25). The box now keeps its key for as
    // long as it shows the same answer (the key is kept on the answer itself); a new answer still gets a new one and comes in.
    function patchAnswerBoxKey(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const found = exactlyOne(code, new RegExp(String.raw`\((${N})=this,(${N})=r,function\(t\)\{var r=(${N})\.(${N});return \3\.\4=r\+1\|0,t\.(${N})\(r\.toString\(\)\),`, 'g'));
        if (found === null || found.index === undefined) {
            warn(`${LOG} could not find the answer box's key in this bundle, it keeps the game's own`);
            return null;
        }
        const [whole, self, answer, counter, field, setKey] = found;
        const text =
            `(${self}=this,${answer}=r,function(t){var r=${answer}.__kaspKey;null==r&&(r=${counter}.${field},${counter}.${field}=r+1|0,${answer}.__kaspKey=r);` +
            `return t.${setKey}(r.toString()),`;
        return [{ at: found.index, length: whole.length, text }];
    }

    // The lobby chat's Tab key (owner 2026-12-15). The game gives the key to one small part, drawn on every screen out of a battle
    // and drawn anew after each battle; it checks only that the chat is allowed, never the screen, and its key handler stops the
    // browser's own Tab and opens or closes the chat:
    //   function Cyt(t){return t.preventDefault(),G2t().iat().oas(HA()),Mq}function Eyt(t){return Mq}
    //   function Tyt(){H2t(Syt,this),this.l1l7_1=new Wq(Vq(Hq),null),this.m1l7_1=yyt(this).q2l(),this.n1l7_1=Cyt}
    //   Nq(Tyt).o1l7=function(t,n){t.g1l7_1!==n.g1l7_1&&(t.g1l7_1?yyt(this).t2l(this.m1l7_1,YA(),Pq,Pq,Pq,Pq,this.n1l7_1):this.m1l7_1.m2l())
    //   Nq(Tyt).rar=function(t){if(!this.a1jg_1.g1l7_1||...
    // Two changes:
    // - Main lobby only (Tab opened the chat on every screen: the garage, the settings, Containers): the chat opens or closes only with
    //   PLAY on the page (page_marks.ts writes data-kasp-at-play, whatever the switches); off it the key does nothing (the browser's
    //   own Tab stays stopped, so no focus ring jumps between the buttons).
    // - Right after a battle (Tab did nothing for many presses, probe of 2026-12-15: "the game's chat Tab is not switched on"): the
    //   part switches its key on only when the chat goes from not allowed to allowed (o1l7, on a state change). Drawn anew after a
    //   battle with the chat already allowed, it never saw that change, so the key stayed off until the chat dropped and came back.
    //   Its constructor now switches the key on when the chat is already allowed, with the game's own line; a later change still
    //   switches it off and on as before (off takes every key of the part away, so it is never on twice).
    function patchChatTabKey(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const skip = (what: string): null => {
            warn(`${LOG} could not find the lobby chat's ${what} in this bundle, Tab opens the chat on every screen and can stay dead after a battle`);
            return null;
        };
        const found = exactlyOne(
            code,
            new RegExp(
                R`function (${N})\(t\)\{return t\.preventDefault\(\),(${N}\(\)\.${N}\(\)\.${N}\(${N}\(\)\)),(${N})\}function ${N}\(t\)\{return \3\}` +
                    R`function (${N})\(\)\{${N}\(${N},this\),this\.${N}=new ${N}\(${N}\(${N}\),null\),this\.${N}=${N}\(this\)\.${N}\(\),this\.${N}=\1\}`,
                'g',
            ),
        );
        if (found === null || found.index === undefined) return skip('Tab key');
        const [whole, , toggle, , part] = found;
        const partName = part.replace(/\$/g, '\\$');
        const onChange = exactlyOne(
            code,
            new RegExp(
                R`${N}\(${partName}\)\.${N}=function\(t,n\)\{t\.(${N})!==n\.\1&&\(t\.\1\?(${N}\(this\)\.${N}\(this\.${N},${N}\(\),${N},${N},${N},${N},this\.${N}\)):this\.${N}\.${N}\(\)\)`,
                'g',
            ),
        );
        if (onChange === null) return skip('Tab switch');
        const [, allowed, switchOn] = onChange;
        const drawn = exactlyOne(code, new RegExp(R`${N}\(${partName}\)\.${N}=function\(t\)\{if\(!this\.(${N})\.${allowed}\|\|`, 'g'));
        if (drawn === null) return skip('state');
        const state = drawn[1];
        return [
            { at: found.index + whole.indexOf(toggle), length: 0, text: 'document.documentElement.hasAttribute("data-kasp-at-play")&&' },
            { at: found.index + whole.length - 1, length: 0, text: `,this.${state}.${allowed}&&${switchOn}` },
        ];
    }

    // The lobby chat's message times (build-plan 45a, owner 2026-12-17). Each message carries its time, and the game draws it (HH:mm,
    // in -timeContainer after the text) only while the chat state's showDate is on, which it sets only for the clan chat. The chat
    // window's state is made in one place, its first and third values both "the clan chat is open":
    //   return new zyt(s,r,s,!s,e.iqv_1)   (State(clanChatOpened, messages, showDate, showClan, currentChannel))
    // The third becomes !0, so every channel shows the times; the clan chat, where it was already on, is unchanged. The state's class
    // is found by its toString text, never by its minified name. Always on, no switch (owner 2026-12-17).
    function patchChatTimes(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const skip = (what: string): null => {
            warn(`${LOG} could not find the lobby chat's ${what} in this bundle, the chat keeps its messages without times`);
            return null;
        };
        const state = exactlyOne(code, new RegExp(R`${N}\((${N})\)\.toString=function\(\)\{return"State\(clanChatOpened="`, 'g'));
        if (state === null) return skip('state');
        const made = exactlyOne(code, new RegExp(R`return new ${asPattern(state[1])}\((${N}),(${N}),\1,!\1,`, 'g'));
        if (made === null || made.index === undefined) return skip('state maker');
        const [whole, open, messages] = made;
        // the list goes through window.__kaspLobbyChatList (the private talks, patchPrivateChat), which is there only with that hook in;
        // the state maker's first value is the game's store, handed over for the switch bar's redraw, with the chat's messages part
        // (it runs as that part's method, but for its first ask)
        return [{ at: made.index, length: whole.length, text: `return new ${state[1]}(${open},window.__kaspLobbyChatList?window.__kaspLobbyChatList.call(this,${messages},${open},arguments[0]):${messages},!0,!${open},` }];
    }

    // The possible rewards of a container, asked once (owner 2026-12-20). On every switch of container the game asks its server for that
    // container's possible rewards and keeps only the last answer, so a switch shows the old container's icons until the answer is there,
    // and their pictures load after it. The possible rewards change only when the game resets them (about every three weeks), and a reload
    // asks again. Opening does not need this ask: its own request names the container. Read in main.3c2ed6ee (2026-12-20), the container
    // part's network class: its server half asks with one value, the container's type, and its client half takes the answer by the
    // name of its reader, which stays in the code:
    //   li(ml).rb0=function(){var t,n;this.bez_1=(t=this,n=or(li(bl)),bl.call(n),n.sez_1=t,...
    //   ...else if(sr(t,this.fez_1)){var r=function(t){var n=t.gez_1;if(null!=n)return n;mi("_setPossibleRewards_rewardsCodec")}(this).m7j(n);this.jez(...)}
    //   li(bl).tez=function(t){this.nez_1.l7j(this.lez_1,t);...}
    //   ...this.jez(null!=r&&Ii(r,Ti)?r:di())
    // Two changes: the ask goes first to window.__kaspRewardsAsk, which may answer from memory instead; the answer goes first to
    // window.__kaspRewardsCame, which keeps it and may hold it back (an answer for a container the player has already left). It is
    // also given the game's empty list maker (di above), so that leaving the containers can empty the list the game keeps.
    function patchContainerRewards(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const skip = (what: string): null => {
            warn(`${LOG} could not find the containers' ${what} in this bundle, each switch of container asks the server again`);
            return null;
        };
        const came = exactlyOne(
            code,
            new RegExp(R`var (${N})=function\(t\)\{var n=t\.${N};if\(null!=n\)return n;${N}\("_setPossibleRewards_rewardsCodec"\)\}\(this\)\.${N}\(n\);this\.(${N})\(`, 'g'),
        );
        if (came === null || came.index === undefined) return skip('answer');
        const [cameWhole, list, method] = came;
        // the server half is made in the client half's start, the last class made before the answer's reader
        const made = [...code.slice(Math.max(0, came.index - 3000), came.index).matchAll(new RegExp(R`${N}\(${N}\((${N})\)\),\1\.call\(n\)`, 'g'))].pop();
        if (made === undefined) return skip('server half');
        const ask = exactlyOne(code, new RegExp(R`${N}\(${asPattern(made[1])}\)\.${N}=function\((${N})\)\{`, 'g'));
        if (ask === null || ask.index === undefined) return skip('ask');
        const [askWhole, type] = ask;
        const empty = new RegExp(R`^null!=${asPattern(list)}&&${N}\(${asPattern(list)},${N}\)\?${asPattern(list)}:(${N})\(\)\)`).exec(
            code.slice(came.index + cameWhole.length),
        );
        if (empty === null) warn(`${LOG} could not find the containers' empty list, the last container's rewards show for a moment on the next visit`);
        const emptyArg = empty === null ? '' : `,${empty[1]}`;
        return [
            { at: ask.index + askWhole.length, length: 0, text: `if(window.__kaspRewardsAsk&&!window.__kaspRewardsAsk(${type},this))return;` },
            { at: came.index + cameWhole.length - method.length - 6, length: 0, text: `if(window.__kaspRewardsCame&&!window.__kaspRewardsCame(${list},this,"${method}"${emptyArg}))return;` },
        ];
    }

    // The lobby chat's private talks (build-plan 45b and 45c, owner 2026-12-17). The game takes in new chat messages in one loop,
    // filing each under its channel, or under the open one when it has none (a private message has none: live proof, 2026-12-17):
    //   for(var a=Dg(_),h=n,c=im(),f=h.t();f.u();){var l,v=f.v(),w=v.oia_1,d=null==w?o:w,...
    // Each message is handed to window.__kaspChatIn there, which keeps the private ones. The parts of a message are read from its
    // protocol class (address mode, channel, id, links, type, source, target, time):
    //   function $n(){this.mia_1=Vt(),this.oia_1=null,this.pia_1=new A(0,0),this.qia_1=null,this.ria_1=yn(),this.sia_1=null,this.tia_1=null,this.via_1=0}
    // and a user's name from its getter, the same method on every user class: p(Cn).mc2=function(){var t=this.dib_1;if(null!=t)return t;v("uid")}
    // The loop must read the class's channel, or the whole hook is skipped. The switch bar's redraw tells every part the game's store
    // feeds, as the store does after each change; its list of them and the call are read where the store does it (its
    // "invokeReducer" name stays in the code):
    //   for(var i=t.kas_1.t();i.u();)i.v().ias(t);return n}(r,t)},e.callableName="invokeReducer"
    function patchPrivateChat(code: string): { readonly edits: readonly Edit[]; readonly fields: ChatFields; readonly feed: StoreFeed } | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const skip = (what: string): null => {
            warn(`${LOG} could not find the lobby chat's ${what} in this bundle, private messages stay in the channel lists`);
            return null;
        };
        const message = exactlyOne(
            code,
            new RegExp(
                R`function (${N})\(\)\{this\.(${N})=${N}\(\),this\.(${N})=null,this\.(${N})=new ${N}\(0,0\),this\.(${N})=null,this\.(${N})=${N}\(\),this\.(${N})=null,this\.(${N})=null,this\.(${N})=0\}`,
                'g',
            ),
        );
        if (message === null) return skip('message class');
        const [, , mode, channel, id, , , source, target, time] = message;
        if (mode === undefined || channel === undefined || id === undefined || source === undefined || target === undefined || time === undefined) return skip('message class');
        const uids = new Set([...code.matchAll(new RegExp(R`${N}\(${N}\)\.(${N})=function\(\)\{var t=this\.${N};if\(null!=t\)return t;${N}\("uid"\)\}`, 'g'))].map((m) => m[1]));
        const uid = uids.size === 1 ? [...uids][0] : undefined;
        if (uid === undefined) return skip("user's name");
        // ...,f=h.t();f.u();){var l,v=f.v(),w=v.oia_1,d=null==w?o:w,p=c.z2(d);if(null==p){var m=Sp();c.g3(d,m),l=m}else l=p;l.y(v)}
        const loop = exactlyOne(
            code,
            new RegExp(
                R`,(${N})=${N}\.(${N})\(\);\1\.(${N})\(\);\)\{var ${N},(${N})=\1\.(${N})\(\),(${N})=\4\.${asPattern(channel)},(${N})=null==\6\?${N}:\6,(${N})=${N}\.${N}\(\7\);if\(null==\8\)\{var (${N})=(${N})\(\);${N}\.${N}\(\7,\9\),(${N})=\9\}else \11=\8;\11\.(${N})\(\4\)\}`,
                'g',
            ),
        );
        if (loop === null || loop.index === undefined) return skip('new-messages loop');
        const [whole, , iterator, hasNext, item, next, channelVar, , , , maker, , add] = loop;
        if (iterator === undefined || hasNext === undefined || item === undefined || next === undefined || channelVar === undefined || maker === undefined || add === undefined) return skip('new-messages loop');
        const store = exactlyOne(
            code,
            new RegExp(
                R`for\(var (${N})=(${N})\.(${N})\.(${N})\(\);\1\.(${N})\(\);\)\1\.(${N})\(\)\.(${N})\(\2\);return ${N}\}\(${N},${N}\)\},${N}\.callableName="invokeReducer"`,
                'g',
            ),
        );
        const [, , , subscribers, feedIterator, feedHasNext, feedNext, notify] = store ?? [];
        if (subscribers === undefined || feedIterator === undefined || feedHasNext === undefined || feedNext === undefined || notify === undefined) return skip("store's redraw call");
        const at = loop.index + whole.indexOf(`,${channelVar}=${item}.`);
        return {
            edits: [{ at, length: 0, text: `,$kaspIn=window.__kaspChatIn&&window.__kaspChatIn(${item},${maker})` }],
            fields: { mode, id, source, target, time, uid, list: { iterator, hasNext, next, add } },
            feed: { subscribers, iterator: feedIterator, hasNext: feedHasNext, next: feedNext, notify },
        };
    }

    // The private chat's clean box (45b step 6, owner 2026-12-17: no "name: " in it). The game reads a message's address from the start
    // of its text, in one function used by its chat alone (the send, the antiflood count, the box's own handlers):
    //   function(t){...var n=(RM(),wr).cd(t);if(null!=n){var i=function(t){switch(RM(),t){case";":return Kg();case":":return Hg();
    //   default:return Yg()}}(n.zd().g1(2));return new YP(n.zd().g1(3),new XP(n.zd().g1(1),i))}return new YP(t)}
    // A text with none gets the picked talk's private address there (window.__kaspChatTo, null outside a talk), the ":" case's mode.
    // The game writes an address back into the box with another, after a send and when its stored message changes:
    //   =function(t){if(RM(),null==t)return"";var n=t;return n.pr1_1+function(t){...case 2:n=":"...}(n.qr1_1)+" "}
    // which writes nothing for the picked talk's own (window.__kaspChatHide). Both are found by their shape, the separators and the
    // "uid: " pattern's groups, never by a minified name.
    function patchChatAddress(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const skip = (what: string): null => {
            warn(`${LOG} could not find the lobby chat's ${what} in this bundle, the private chat's box keeps "name: " in it`);
            return null;
        };
        const read = exactlyOne(
            code,
            new RegExp(
                R`case":":return (${N})\(\);default:return ${N}\(\)\}\}\(${N}\.${N}\(\)\.${N}\(2\)\);return new (${N})\(${N}\.${N}\(\)\.${N}\(3\),new (${N})\(${N}\.${N}\(\)\.${N}\(1\),${N}\)\)\}return new \2\((${N})\)\}`,
                'g',
            ),
        );
        if (read === null || read.index === undefined) return skip('address reader');
        const [readWhole, privateMode, message, address, text] = read;
        const write = exactlyOne(
            code,
            new RegExp(
                R`=function\((${N})\)\{if\((${N})\(\),null==\1\)return"";var (${N})=\1;return \3\.(${N})\+function\(${N}\)\{var ${N};switch\(\2\(\),${N}\.${N}\)\{case 0:${N}="";break;case 1:${N}=";";break;case 2:${N}=":";break;default:${N}\(\)\}return ${N}\}\(\3\.(${N})\)\+" "\}`,
                'g',
            ),
        );
        if (write === null || write.index === undefined) return skip('address writer');
        const [, param, , , uid, mode] = write;
        const tail = `return new ${message}(${text})}`;
        return [
            {
                at: read.index + readWhole.length - tail.length,
                length: tail.length - 1,
                text: `var $kaspTo=window.__kaspChatTo&&window.__kaspChatTo();return null!=$kaspTo?new ${message}(${text},new ${address}($kaspTo,${privateMode}())):new ${message}(${text})`,
            },
            {
                at: write.index + `=function(${param}){`.length,
                length: 0,
                text: `if(null!=${param}&&window.__kaspChatHide&&window.__kaspChatHide(${param}.${uid},${param}.${mode}))return"";`,
            },
        ];
    }

    // The browser's own Tab, which moves the focus from button to button (owner 2026-12-15). Out of a battle the lobby chat's Tab
    // (patchChatTabKey) blocks it on every screen, but only once the game has switched that key on: right after a battle, until it
    // is on, Tab walked through the lobby's buttons (the greyed mode tiles and the rest). In a battle no game shortcut takes Tab and
    // the battle's key code blocks it itself, but that code is paused while the garage (or anything else) is open over the battle,
    // so Tab lit the browser's own bar there (probe of 2026-12-15: blocked in the battle, not in its garage). The game's key catcher
    // (on the document, always on) now blocks it whenever no game shortcut takes Tab: always in a battle (page_marks.ts's
    // data-kasp-at-battle, on in the garage opened from one), and out of one unless the key is typed in a text field, so the login
    // form's fields still go from one to the next. The game never reads whether a key was blocked, so the battle's own Tab (the score
    // table) is untouched.
    //   function Xh(t,n,i){var r=t.v2k_1;if(null!=r)return r(n),gr;var e=function(t,n,i){...}(t,n,i);if(null==e)return gr;
    function patchBrowserTabKey(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const found = exactlyOne(
            code,
            new RegExp(
                R`function ${N}\(t,n,i\)\{var r=t\.${N};if\(null!=r\)return r\(n\),(${N});var e=function\(t,n,i\)\{var r=${N}\(t\.${N}\);[^]{0,300}?\}\(t,n,i\);if\(null==e\)return \1;`,
                'g',
            ),
        );
        if (found === null || found.index === undefined) {
            warn(`${LOG} could not find the game's key catcher in this bundle, Tab moves the focus over the lobby's buttons until the chat's Tab is on, and lights the browser's bar in the garage opened from a battle`);
            return null;
        }
        const text =
            'null==e&&"Tab"===n.code&&"keydown"===n.type&&(document.documentElement.hasAttribute("data-kasp-at-battle")||' +
            '!(n.target instanceof HTMLInputElement||n.target instanceof HTMLTextAreaElement))&&n.preventDefault();';
        return [{ at: found.index + found[0].lastIndexOf('if(null==e)'), length: 0, text }];
    }

    // F11 is the browser's own full screen again (owner 2026-12-15). The game takes F11 with two shortcuts, one always on (the
    // lobby's) and one in a battle (the pause menu's): each blocks the browser's F11 and starts the page's own full screen, which the
    // browser always ends on Esc, so the Esc that opens the battle's exit menu also dropped the full screen (probe of 2026-12-15: F11
    // blocked by the game, requestFullscreen from it, then Esc ended it before the game saw the key). Neither shortcut is put in the
    // key list any more (0&& before each), so F11 reaches the browser, whose full screen a pressed Esc does not end: F11 does, or Esc
    // held for 1.5 seconds (Chromium 159). src/modules/screens/full_screen.ts puts the page's own on top of it.
    // The game knows only the page's own (document.fullscreenElement), never F11's. So its full screen button, which still uses the
    // page's own and is seen only with our lobby look off, does not end F11's: no page can.
    //   lobby:  i.t2l(this.t1mi_1,r,Pq,Pq,Pq,Pq,(n=this,function(t){return t.preventDefault(),lKt(n),Mq}))
    //           function lKt(t){t.xau_1.l1mi_1?document.exitFullscreen():document.documentElement.requestFullscreen()}
    //   battle: this.l1u8_1=function(t){var n=function(n){var i;return i=t,n.preventDefault(),Yh(i),Mn};return n.callableName="onFullscreenKey",n}(this)
    //           Ph(t).t2l(t.c1u8_1,Gi(),Qn,Qn,Qn,Qn,t.l1u8_1)
    // Each shortcut is looked for by the name of what it calls, found first at a readable text (the game holds two such full screen
    // functions, and only the lobby's is called in the lobby's shape), not by a pattern through the whole file: this part's searches take
    // about 32 ms in all, 48 before (saved game file, 2026-12-23).
    const FULLSCREEN_TOGGLE = '?document.exitFullscreen():document.documentElement.requestFullscreen()}';
    const LOBBY_FULLSCREEN_KEY =
        '«list».«add»(this.«key»,«keys»,«none»,«none»,«none»,«none»,(«self»=this,function(«event»){return «event».preventDefault(),«toggle»(«self»),«unit»}))';
    const BATTLE_FULLSCREEN_KEY = '«list»(«self»).«add»(«self».«key»,«keys»(),«none»,«none»,«none»,«none»,«self».«handler»)';
    function patchBrowserFullscreenKey(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const toggleStart = new RegExp(R`function (${N})\(${N}\)\{${N}\.${N}\.${N}$`);
        const lobbyKeys: number[] = [];
        for (let at = code.indexOf(FULLSCREEN_TOGGLE); at >= 0; at = code.indexOf(FULLSCREEN_TOGGLE, at + 1)) {
            const toggle = toggleStart.exec(code.slice(Math.max(0, at - 400), at))?.[1];
            const key = toggle === undefined ? null : findShape(code, LOBBY_FULLSCREEN_KEY, { toggle });
            if (key !== null) lobbyKeys.push(key.at);
        }
        const lobby = lobbyKeys.length === 1 ? lobbyKeys[0] : undefined;
        const handler = exactlyOne(
            code,
            new RegExp(R`this\.(${N})=function\(${N}\)\{var ${N}=function\((${N})\)\{var ${N};return [^;{}]{0,40}\2\.preventDefault\(\),${N}\(${N}\),${N}\};return ${N}\.callableName="onFullscreenKey"`, 'g'),
        )?.[1];
        const battle = handler === undefined ? null : findShape(code, BATTLE_FULLSCREEN_KEY, { handler });
        // In a battle the controls' key list (the keys the player can set in the settings) has F11 too, and the battle's key handler
        // blocks every key of that list (probe of 2026-12-15: F11 blocked there, so it did nothing in a battle once the shortcuts
        // above were out). F11 is no longer blocked there; what the game does with it stays.
        //   function yq(t,n,i,r){var e=Da().zan(i);null==e||(i.preventDefault(),n.sac(e,r))}
        const controls = exactlyOne(
            code,
            new RegExp(R`function ${N}\(${N},(${N}),(${N}),(${N})\)\{var (${N})=${N}\(\)\.${N}\(\2\);null==\4\|\|\(\2\.preventDefault\(\),\1\.${N}\(\4,\3\)\)\}`, 'g'),
        );
        if (lobby === undefined || battle === null || controls?.index === undefined) {
            warn(`${LOG} could not find the game's F11 shortcuts in this bundle, F11 stays the game's full screen, which Esc ends`);
            return null;
        }
        return [
            { at: lobby, length: 0, text: '0&&' },
            { at: battle.at, length: 0, text: '0&&' },
            { at: controls.index + controls[0].indexOf(`${controls[2]}.preventDefault()`), length: 0, text: `"F11"!==${controls[2]}.code&&` },
        ];
    }

    // The player's own loading videos (owner 2026-12-16): the two screens they play on call window.__kaspLoadingScreen when they open
    // and close, at the start of the game's own open and close work. Each is a component of the game with those two moments:
    //   battle loading screen: the component whose drawing starts with the ApplicationLoaderComponentStyle container and the shared
    //     background class (its picture layer, the one the loading pictures paint), opened by componentDidMount, closed by
    //     componentWillUnmount (also shown once while the game first loads, in the entrance frame, like the pictures);
    //       Nq(e9t).componentDidMount=function(){return this.b1ie()} ... Nq(e9t).b1ie=function(){M5t(this),P5t(this)}
    //       Nq(e9t).componentWillUnmount=function(){return this.rav()} ... Nq(e9t).rav=function(){this.y1n1_1.m2l(),...}
    //   start screen ("Press any button"): the component that leaves at once with window.skipEntranceAnyKey, opened by its
    //     componentDidMount, closed by its own clean-up (the one with clearTimeout), which its base class runs on unmount.
    //       zt(Is).b1ie=function(){this.props.runLoader||(1==window.skipEntranceAnyKey||...)&&bs(this)}
    //       zt(Is).sav=function(){gs(this).p2l();var t=window;En(t,"click",this.n1xr_1),clearTimeout(this.o1xr_1)}
    //   plain loading screen: always in the page; its state START, RUNNING, FINISH (fading out) or STOPPED (drawn as nothing),
    //     read at each update, the first two being shown. Its component draws the LobbyLoaderComponentStyle container.
    //       Nq(DYt).h1mn=function(t,n,i){var r,e,u=this.state.loaderState;switch(null==u?-1:u.k3_1){case 0:...
    //       Nq(DYt).rar=function(t){if(l$(this.state.loaderState,OYt()))return Mq;var n=RYt,i=Yq.yv2(n),r=i.uv4();r.ppf(VYt().c1ii()),...
    function patchLoadingScreens(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const fail = (what: string): null => {
            warn(`${LOG} could not find the game's ${what} in this bundle, the loading videos do not play there`);
            return null;
        };
        const style = exactlyOne(code, new RegExp(R`${N}\((${N}),"ApplicationLoaderComponentStyle"`, 'g'));
        if (style === null) return fail('battle loading screen');
        const getter = exactlyOne(code, new RegExp(R`function (${N})\(\)\{return null==(${N})&&new ${asPattern(style[1])},\2\}`, 'g'));
        if (getter === null) return fail('battle loading screen');
        const drawn = exactlyOne(
            code,
            new RegExp(R`(${N})\((${N})\)\.${N}=function\(${N}\)\{var ${N}=${N},(${N})=${N}\.${N}\(${N}\),(${N})=\3\.${N}\(\);\4\.${N}\(${asPattern(getter[1])}\(\)\.${N}\(\)\),\4\.${N}\(${N}\(\)\.${N}\(\)\)`, 'g'),
        );
        if (drawn === null) return fail('battle loading screen');
        const owner = R`${asPattern(drawn[1])}\(${asPattern(drawn[2])}\)`;
        const lifecycle = (hook: string): RegExpMatchArray | null => {
            const mapped = exactlyOne(code, new RegExp(R`${owner}\.${hook}=function\(\)\{return this\.(${N})\(\)\}`, 'g'));
            return mapped === null ? null : exactlyOne(code, new RegExp(R`${owner}\.${asPattern(mapped[1])}=function\(\)\{`, 'g'));
        };
        const battleOpen = lifecycle('componentDidMount');
        const battleClose = lifecycle('componentWillUnmount');
        if (battleOpen?.index === undefined || battleClose?.index === undefined) return fail('battle loading screen');
        const startOpen = exactlyOne(code, new RegExp(R`(${N})\((${N})\)\.${N}=function\(\)\{(?=this\.props\.runLoader\|\|\(1==window\.skipEntranceAnyKey)`, 'g'));
        if (startOpen?.index === undefined) return fail('start screen');
        const startClose = exactlyOne(
            code,
            new RegExp(R`${asPattern(startOpen[1])}\(${asPattern(startOpen[2])}\)\.${N}=function\(\)\{(?=[^{}]*clearTimeout\(this\.${N}\)\})`, 'g'),
        );
        if (startClose?.index === undefined) return fail('start screen');
        const plainStyle = exactlyOne(code, new RegExp(R`${N}\((${N}),"LobbyLoaderComponentStyle"`, 'g'));
        // Another module has a class and a getter of the same short names (HYt, VYt in this build), so the getter is looked for by
        // name: every getter of a class named like the style class, which must all have one name.
        const plainGetters = plainStyle === null
            ? []
            : [...code.matchAll(new RegExp(R`function (${N})\(\)\{return null==(${N})&&new ${asPattern(plainStyle[1])},\2\}`, 'g'))].map((found) => found[1]);
        const plainGetter = new Set(plainGetters).size === 1 ? plainGetters[0] : undefined;
        const plainDrawn = plainGetter === undefined
            ? null
            : exactlyOne(code, new RegExp(R`(${N})\((${N})\)\.${N}=function\(${N}\)\{if\(${N}\(this\.state\.loaderState,${N}\(\)\)\)return ${N};var ${N}=${N},${N}=${N}\.${N}\(${N}\),(${N})=${N}\.${N}\(\);\3\.${N}\(${asPattern(plainGetter)}\(\)\.${N}\(\)\)`, 'g'));
        const plainState = plainDrawn === null
            ? null
            : exactlyOne(code, new RegExp(R`${asPattern(plainDrawn[1])}\(${asPattern(plainDrawn[2])}\)\.${N}=function\(${N},${N},${N}\)\{var ${N},${N},(${N})=this\.state\.loaderState;(?=switch\(null==\1\?-1:\1\.(${N})\))`, 'g'));
        if (plainState?.index === undefined) return fail('plain loading screen');
        const call = (screen: string, open: boolean): string => `window.__kaspLoadingScreen("${screen}",${open ? '!0' : '!1'});`;
        return [
            { at: battleOpen.index + battleOpen[0].length, length: 0, text: call('battle', true) },
            { at: battleClose.index + battleClose[0].length, length: 0, text: call('battle', false) },
            { at: startOpen.index + startOpen[0].length, length: 0, text: call('start', true) },
            { at: startClose.index + startClose[0].length, length: 0, text: call('start', false) },
            // START and RUNNING are shown
            { at: plainState.index + plainState[0].length, length: 0, text: `null!=${plainState[1]}&&window.__kaspLoadingScreen("plain",${plainState[1]}.${plainState[2]}<2);` },
        ];
    }

    // The loading screen kept over the lobby until the lobby is whole (owner 2026-12-23, src/modules/lobby/lobby_hold.ts). The game's
    // root component draws one of two things in its box: the loading screen while the player's data is on its way, then the lobby
    // (build main.3c2ed6ee):
    //     function(t,n){var i=t.f1jg_1.s1xp_1;if(!0!==t.f1jg_1.v1xp_1||!t.f1jg_1.r1xp_1){var r=St(yt);return n.gar(r,Ru),Ct}
    //     var e,u=St(Et);if(n.gar(u,Pu),!function(t){..not in a battle..}(t)){var s=St(Tt);n.gar(s,Mu)}   <- the 3D
    //     if(i instanceof Pt){if(..){var _=St(Rt);n.gar(_,Nu)}}else if(..)..                              <- the main lobby
    //     else{var c=St(Is);n.gar(c,Bu)}}(e,t)                                                            <- the start screen's loader
    // Between the two, for a moment at the start, it draws the loading screen a second time in another place of the list:
    //     else if(t.f1jg_1.z1xp_1){var h=St(yt);n.gar(h,Lu)}
    // The loading screen is given one React key in both places, and at the end, after everything else, the same loading screen with
    // the same key is drawn again while __kaspLobbyHold says so. With the key React sees one and the same loading screen in all these
    // draws and leaves it standing (without it in the middle one, the loading screen was thrown away and made anew twice at each
    // start, and the player's video with it: owner 2026-12-23, seen with a built-in probe); at the end of the list it moves none of
    // the lobby's own parts, so none of them is made twice.
    function patchLobbyHold(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const fail = (what: string): null => {
            warn(`${LOG} could not find the game's ${what} in this bundle, the lobby shows before it is fully loaded`);
            return null;
        };
        const loading = exactlyOne(
            code,
            new RegExp(R`function\((${N}),(${N})\)\{var (${N})=\1\.(${N})\.${N};if\(!0!==\1\.\4\.${N}\|\|!\1\.\4\.${N}\)\{var (${N})=(${N})\((${N})\);return \2\.(${N})\(\5,(${N})\),${N}\}`, 'g'),
        );
        // the start screen's loader sets a prop of its own, which shows how a drawn part is given its props
        const props = exactlyOne(code, new RegExp(R`function (${N})\((${N})\)\{return \2\.(${N})\(\)\.runLoader=!0,${N}\}`, 'g'));
        if (loading?.index === undefined || props === null) return fail('loading screen');
        const [root, list, screen, , , make, loader, add, given] = loading.slice(1);
        const from = loading.index + loading[0].length;
        const rest = code.slice(from, from + 3000);
        const drawn = R`\{var (${N})=${asPattern(make)}\(${N}\);${asPattern(list)}\.${asPattern(add)}\(\1,${N}\)`;
        const scene = exactlyOne(rest, new RegExp(R`(?<=\}\(${asPattern(root)}\)\))${drawn}(?=\}if\(${asPattern(screen)} instanceof )`, 'g'));
        const main = exactlyOne(rest, new RegExp(R`${drawn}(?=\}\}else if\()`, 'g'));
        const again = exactlyOne(rest, new RegExp(R`\{var (${N})=${asPattern(make)}\(${asPattern(loader)}\);${asPattern(list)}\.${asPattern(add)}\(\1,(?=(${N})\)\})`, 'g'));
        const end = exactlyOne(rest, new RegExp(R`(?<=else)${drawn}\}(?=\}\(${N},${N}\))`, 'g'));
        if (scene === null || main === null || again === null || end === null || !end[0].endsWith(`,${props[1]})}`) || !(scene.index < main.index && main.index < end.index)) return fail('lobby');
        const keyed = (own: string): string => `function(t){${own}(t);t.${props[3]}().key="kasp-lobby-hold"}`;
        const after = (found: RegExpExecArray, text: string): Edit => ({ at: from + found.index + found[0].length, length: 0, text });
        return [
            { at: loading.index + loading[0].lastIndexOf(`,${given})`) + 1, length: given.length, text: keyed(given) },
            { at: from + again.index + again[0].length, length: again[2].length, text: keyed(again[2]) },
            after(scene, ';var kaspScene=!0'),
            after(main, ';var kaspMain=!0'),
            after(end, `window.__kaspLobbyHold&&window.__kaspLobbyHold(${root},!!kaspMain,!!kaspScene)&&${list}.${add}(${make}(${loader}),${keyed(given)});`),
        ];
    }

    // lobby.css and the later lobby parts wait for this mark on <html>, put there only once the lobby edit went into the bundle.
    // The combo manager (build-plan 31a): window.__kaspCombos, added to the game's garage module, gives the garage state, the game's
    // names for it, and the game's own actions to equip a combo, each given to the game's own store as a click gives it, so every check
    // the game makes on a click runs as it does then. All the garage actions sit in one module (build of 2026-11-27, main.65064b57):
    // GarageItemMounted is the Equip button's action (it checks the cooldown, equips, and for turrets and hulls asks for their augment
    // list), GarageResistanceMount fits a protection in a slot (emptying that slot first), GarageResistanceUnMount takes one off, the
    // select action turns the 3D tank to an item, GarageLoadDevicesIfNotLoaded asks for an item's augment list when it is missing,
    // GarageRemoveDevice and GarageInsertDeviceClientAndServer take an augment off and put one on (never buying: buying is
    // GarageBuyAndInsertDevice, never used), and two actions with no readable name put a skin or a shot colour on an item (found by
    // the reducer branch that writes the item's mountedSkin or mountedShotSkin). The hook goes right before GarageItemMounted's
    // constructor, at that module's top level, where every one of them is in reach. Every name is found by its shape; one piece
    // missing skips the whole combo manager with one warning.
    const fieldsOf = (text: string): Record<string, string> =>
        Object.fromEntries([...text.matchAll(/([A-Za-z0-9]+)="\+(?:[\w$]+\()*this\.([\w$]+)/g)].map((m) => [m[1], m[2]]));

    // the names a data class's toString spells out, in their order; with `brackets` one of the server's classes, which print as
    // "Name [a = 1 b = 2 ]" and not as "Name(a=1, b=2)"
    function classFields(code: string, label: string, brackets = false): Record<string, string> | null {
        const R = String.raw;
        if (!brackets) {
            const found = exactlyOne(code, new RegExp(R`toString=function\(\)\{return"${label}\(([^}]*?)"\}`, 'g'));
            return found === null ? null : fieldsOf(found[1]);
        }
        const found = exactlyOne(code, new RegExp(R`toString=function\(\)\{var t="${label} \[";return(.*?)\}`, 'g'));
        return found === null ? null : Object.fromEntries([...found[1].matchAll(/([A-Za-z0-9]+) = "\+(?:[\w$]+\()*this\.([\w$]+)/g)].map((m) => [m[1], m[2]]));
    }

    // The game's names for the battle's players (build-plan 49b), all in the store's one state beside the garage: the player's own id,
    // whether a battle is loaded and its mode, and per player his team, kills, turret and protections (maps by player id); and in the
    // garage the game's own map from a turret to the protection against it. The game reads that map with the turret's garage id
    // (weaponToResistanceModule.get(item.id)), which gives the maps' "get"; its battle tab asks onlineUsers whether a player is still
    // there, which gives the sets' "has". One name missing: one warning, no battle reading, and the combos work without it.
    function battleNames(code: string, slice: string, garage: KaspComboNames): KaspBattleNames | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the battle's ${what} in this bundle, the protections by battle are off`);
            return null;
        };
        const N = '[\\w$]+';
        const states = [...code.matchAll(/return"Garage\(([^}]*?)"\}/g)].filter((m) => m[1].includes('mountedItems='));
        const state = states.length === 1 ? fieldsOf(states[0][1]) : {};
        const modules = state['weaponToResistanceModule'];
        const all = classFields(code, 'TOState');
        const user = classFields(code, 'User');
        const stats = classFields(code, 'BattleStatistics');
        const users = classFields(code, 'BattleUsers');
        const score = classFields(code, 'UserStat', true);
        const tank = classFields(code, 'TankInfoCC', true);
        const resistance = classFields(code, 'TankResistance', true);
        const property = classFields(code, 'PropertyData', true);
        const items = classFields(code, 'GarageItem');
        const upgrade = classFields(code, 'UpgradableItemParams');
        const levels = classFields(code, 'UpgradeParamsData', true);
        if (upgrade === null || levels === null) return skip('levels');
        if (all === null || user === null || stats === null || users === null || score === null || tank === null || resistance === null || property === null || items === null) return skip('classes');
        if (all['garage'] !== slice || modules === undefined) return skip('place');
        const get = exactlyOne(code, new RegExp(`\\.${asPattern(modules)}\\.(${N})\\(${N}\\.${asPattern(garage.id)}\\)`, 'g'));
        const has = new Set(allOf(code, new RegExp(`\\.${asPattern(users['onlineUsers'] ?? '')}\\.(${N})\\(${N}\\.${N}\\(\\)\\)`, 'g')).map((m) => m[1]));
        if (get === null || has.size !== 1) return skip('lists');
        const names: KaspBattleNames = {
            user: all['user'],
            statistics: all['battleStatistics'],
            users: all['battleUsers'],
            userId: user['id'],
            loaded: stats['battleLoaded'],
            mode: stats['mode'],
            online: users['onlineUsers'],
            teams: users['teams'],
            stats: users['stats'],
            tanks: users['tankInfo'],
            resistances: users['tankResistance'],
            kills: score['kills'],
            statUser: score['user'],
            weapon: tank['weaponId'],
            weaponBase: tank['weaponBaseId'],
            percent: resistance['resistanceInPercent'],
            property: resistance['resistanceProperty'],
            modules,
            params: items['upgradeableParams'],
            paramProperty: property['property'],
            paramValue: property['finalValue'],
            paramStart: property['initialValue'],
            level: upgrade['currentLevel'],
            upgrade: upgrade['upgradeParams'],
            levels: levels['upgradeLevelsCount'],
            slots: state['unlockedProtectionSlots'],
            get: get[1],
            has: [...has][0],
        };
        return Object.values(names).some((name) => name === undefined) ? skip('fields') : names;
    }

    function patchCombos(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the garage's ${what} in this bundle, the combo manager is off`);
            return null;
        };
        const R = String.raw;
        const N = '[\\w$]+';
        const sameModule = (a: number, b: number): boolean => !borderBetween(code, Math.min(a, b), Math.max(a, b));
        const states = [...code.matchAll(/return"Garage\(([^}]*?)"\}/g)].filter((m) => m[1].includes('mountedItems='));
        if (states.length !== 1) return skip('state');
        const state = fieldsOf('itemsOnDepot=' + states[0][1]);
        const items = classFields(code, 'GarageItem');
        const devices = classFields(code, 'GarageDevice');
        const modFields = classFields(code, 'ModificationCC', true);
        if (items === null || devices === null || modFields === null) return skip('item, augment or Mk names');
        // the picture's address: the one getter the game names "url"
        const url = exactlyOne(code, new RegExp(R`\)\.(${N})=function\(\)\{var t=this\.${N};if\(null!=t\)return t;${N}\("url"\)\}`, 'g'));
        if (url === null) return skip('picture address');
        const names: KaspComboNames = {
            items: state['items'],
            devices: state['devices'],
            isLoaded: state['isLoaded'],
            delay: state['delayMountTimeMs'],
            id: items['id'],
            name: items['name'],
            category: items['category'],
            owned: items['owned'],
            mounted: items['mounted'],
            mountIndex: items['mountIndex'],
            modification: items['modification'],
            preview: items['preview'],
            mountedSkin: items['mountedSkin'],
            mountedShotSkin: items['mountedShotSkin'],
            skinPreview: items['skinPreview'],
            availableSkins: items['availableSkins'],
            availableShotSkins: items['availableShotSkins'],
            base: modFields['baseItemId'],
            mk: modFields['modificationIndex'],
            deviceId: devices['id'],
            deviceBase: devices['baseItemId'],
            installed: devices['installed'],
            deviceOwned: devices['infinityLifetimeItem'],
            deviceName: devices['name'],
            devicePicture: devices['previewImage'],
            url: url[1],
        };
        if (Object.values(names).some((name) => name === undefined)) return skip('fields');
        // an action class by its toString, and its one constructor in the same module (a short name is used by more than one module)
        const action = (label: string): { readonly cls: string; readonly at: number } | null => {
            const text = exactlyOne(code, new RegExp(R`\((${N})\)\.toString=function\(\)\{return"${label}\(`, 'g'));
            if (text === null || text.index === undefined) return null;
            const cls = text[1];
            const ctors = [...code.matchAll(new RegExp(`function ${asPattern(cls)}\\(`, 'g'))].filter((m) => sameModule(m.index ?? 0, text.index ?? 0));
            return ctors.length === 1 ? { cls, at: ctors[0].index ?? 0 } : null;
        };
        const mount = action('GarageItemMounted');
        if (mount === null) return skip('equip action');
        const others = {
            protect: action('GarageResistanceMount'),
            unprotect: action('GarageResistanceUnMount'),
            loadDevices: action('GarageLoadDevicesIfNotLoaded'),
            removeDevice: action('GarageRemoveDevice'),
            insertDevice: action('GarageInsertDeviceClientAndServer'),
        };
        for (const [part, found] of Object.entries(others)) {
            if (found === null || !sameModule(found.at, mount.at)) return skip(`${part} action`);
        }
        // the equip action reads the cooldown at t.<root>.<garage>.<delayMountTimeMs>: the garage state's place in the store
        const path = new RegExp(R`t\.(${N})\.(${N})\.${asPattern(names.delay)}`).exec(code.slice(mount.at, mount.at + 400));
        if (path === null) return skip('state path');
        const [, root, slice] = path;
        const select = exactlyOne(code, new RegExp(R`function (${N})\(t\)\{var n;${N}\.call\(this,\(n=t,function\(t\)\{var i;if\(null!=n\)\{var r=t\.${asPattern(root)}\.${asPattern(slice)}\.${asPattern(names.items)}\.${N}\(n\);\(\(i=r\.${asPattern(names.category)}\)\.equals\(`, 'g'));
        if (select === null || select.index === undefined || !sameModule(select.index, mount.at)) return skip('select action');
        // The skin and shot colour actions: the reducer's two branches "instanceof X) ... .<items>.<method>(t.<a>,t.<b>)", where the
        // method copies the item with only its mountedSkin (or mountedShotSkin) changed: as many "keep" marks before the new value as
        // that field's place in GarageItem's toString.
        const order = Object.keys(items);
        const wearing = { skin: order.indexOf('mountedSkin'), shot: order.indexOf('mountedShotSkin') };
        const branch = new RegExp(R`instanceof (${N})\)${N}=${N}\.${N}\((?:${N},){4}${N}\.${asPattern(names.items)}\.(${N})\(t\.(${N}),t\.(${N})\)\)`, 'g');
        const wears: Partial<Record<'skin' | 'shot', string>> = {};
        for (const b of code.matchAll(branch)) {
            if (!sameModule(b.index ?? 0, mount.at)) continue;
            const [, cls, method, first, second] = b;
            const defs = [...code.matchAll(new RegExp(R`\.${asPattern(method)}=function\(t,n\)\{`, 'g'))];
            if (defs.length !== 1) continue;
            const copy = new RegExp(R`\.${N}\(((?:${N},)+)${N}\.${asPattern(names.id)}\)`).exec(code.slice(defs[0].index ?? 0, (defs[0].index ?? 0) + 500));
            if (copy === null) continue;
            const keeps = copy[1].split(',').filter((k) => k !== '');
            if (new Set(keeps).size !== 1) continue;
            const kind = keeps.length === wearing.skin ? 'skin' : keeps.length === wearing.shot ? 'shot' : null;
            if (kind === null || wears[kind] !== undefined) continue;
            const ctor = new RegExp(R`function ${asPattern(cls)}\(t,n\)\{${N}\.call\(this,n\.${asPattern(names.id)}\),this\.${asPattern(first)}=t,this\.${asPattern(second)}=n\}`).exec(code);
            if (ctor === null || !sameModule(ctor.index, mount.at)) continue;
            wears[kind] = cls;
        }
        if (wears.skin === undefined || wears.shot === undefined) return skip('skin or shot colour action');
        const storeNamesFound = storeNames(code);
        if (storeNamesFound === null) return skip('store names');
        // a store holder this module calls: a one-instance getter, function X(){return null==Y&&new Z,Y}
        const holders = new Set<string>();
        for (const call of allOf(code, new RegExp(R`(?<![\w$.])(${N})\(\)\.${asPattern(storeNamesFound.get)}\(\)`, 'g'))) {
            if (!sameModule(call.index ?? 0, mount.at)) continue;
            const getters = code.matchAll(new RegExp(R`function ${asPattern(call[1])}\(\)\{return null==(${N})&&new ${N},\1\}`, 'g'));
            if ([...getters].some((g) => sameModule(g.index ?? 0, mount.at))) holders.add(call[1]);
        }
        if (holders.size !== 1) return skip('store');
        const [holder] = holders;
        if (code[mount.at - 1] !== '}') return skip('equip action place');
        const store = `${holder}().${storeNamesFound.get}()`;
        const send = (make: string): string => `try{${store}.${storeNamesFound.dispatch}(${make});return!0}catch(e){return!1}`;
        // The game's own "load the garage" request (spike, 2026-12-02). The Garage button runs a thunk of the game's "load with the
        // lobby loader" kind, (navigate, request, isLoaded): request = dispatch(<load>), a data-less action the lobby layout model
        // answers with the server's showGarage (the server then sends the garage, which fills the garage state); navigate = the switch
        // to the "Garage" screen, client-only (leaving the garage sends the server nothing). The in-battle garage key sends the same
        // <load>. Found by the button's thunk: the switch to the "Garage" screen class, then the request. Missing: no lobby loading,
        // the old "open the garage once" note stays.
        const D = asPattern(storeNamesFound.dispatch);
        const garageScreen = exactlyOne(code, new RegExp(R`function (${N})\(t\)\{t=t===${N}\?${N}\(\)\.${N}:t,${N}\.call\(this\),this\.${N}=t,this\.${N}="Garage"\}`, 'g'));
        const opener =
            garageScreen === null
                ? null
                : exactlyOne(
                      code,
                      new RegExp(
                          R`return function\(\)\{return t\.${D}\(new ${N}\(new ${asPattern(garageScreen[1])}\(n\)\)\),${N}\}\}\(t,n\),r=function\(t\)\{return function\(\)\{return t\.${D}\((${N})\),${N}\}\}\(t\);t\.${D}\(new ${N}\(i,r,`,
                          'g',
                      ),
                  );
        const load = opener !== null && opener.index !== undefined && sameModule(opener.index, mount.at) ? opener[1] : null;
        if (load === null) warn(`${LOG} could not find the game's garage loading in this bundle, the lobby's combos need one garage visit`);
        // The battle (build-plan 49b): the names to read it with, from the same store. Its own part: missing, the combos work as before.
        const battle = battleNames(code, slice, names);
        const C = (part: keyof typeof others): string => others[part]?.cls ?? '';
        // The game's own pictures the turret and hull screen shows in its augment, skin and shot colour buttons (its code, 2026-12-01):
        // standard skin, standard shot colour, no augment (turret, hull), and the lock for a turret with no skins or shot colours. Each
        // file's address read from the bundle's text (its name keeps a build hash); one not found is null (the line shows no picture).
        const publicPath = /\.p="(https:\/\/[a-z0-9.-]*tankionline\.com\/)"/.exec(code)?.[1] ?? null;
        const iconFiles = { standardSkin: 'ic_standard', standardShot: 'ic_standard_shot', noAugment: 'ic_no_device', noAugmentHull: 'ic_no_device_hulls', locked: 'lockField' };
        const icons = Object.fromEntries(
            Object.entries(iconFiles).map(([key, file]) => {
                const path = new RegExp(R`"(static/images/${file}\.[0-9a-f]{6,}\.svg)"`).exec(code)?.[1];
                return [key, publicPath === null || path === undefined ? null : publicPath + path];
            }),
        );
        // The game's white protection icons (build-plan 49c), by the protection's own word (RAILGUN_RESISTANCE). Their files carry the
        // turret's name; three are named otherwise than the protection. One not found: that tile shows the protection's own picture.
        const renamed: Readonly<Record<string, string>> = { CRIT: 'CRITICAL', HAMMER: 'SHOTGUN', VULCAN: 'MACHINE_GUN' };
        const protectionIcons = Object.fromEntries(
            [...code.matchAll(/"(static\/images\/([a-z_]+)_resistance\.[0-9a-f]{6,}\.svg)"/g)].map(([, file, name]) => {
                const word = name.toUpperCase();
                return [`${renamed[word] ?? word}_RESISTANCE`, publicPath === null ? null : publicPath + file];
            }),
        );
        const text =
            `window.__kaspCombos={names:${JSON.stringify(names)},icons:${JSON.stringify(icons)},protectionIcons:${JSON.stringify(protectionIcons)},` +
            `garage:function(){try{return ${store}.${root}.${slice}}catch(e){return null}},` +
            `battle:${JSON.stringify(battle)},` +
            `state:function(){try{return ${store}.${root}}catch(e){return null}},` +
            `mount:function(i){${send(`new ${mount.cls}(i,!0)`)}},` +
            `protect:function(i,x){${send(`new ${C('protect')}(i,x)`)}},` +
            `unprotect:function(i){${send(`new ${C('unprotect')}(i,!0)`)}},` +
            `select:function(d){${send(`new ${select[1]}(d)`)}},` +
            `loadDevices:function(i){${send(`new ${C('loadDevices')}(i)`)}},` +
            `removeDevice:function(d,i){${send(`new ${C('removeDevice')}(d,i)`)}},` +
            `insertDevice:function(d,i){${send(`new ${C('insertDevice')}(d,i)`)}},` +
            `skin:function(s,i){${send(`new ${wears.skin}(s,i)`)}},` +
            `shot:function(s,i){${send(`new ${wears.shot}(s,i)`)}},` +
            `load:function(){${load === null ? 'return!1' : send(load)}}};`;
        return [{ at: mount.at, length: 0, text }];
    }

    // The garage's Combos tab (build-plan 31b; the owner, 2026-12-01: the same logic as the game's own tabs, no hiding). A garage tab
    // is one category: its click picks that category and opens that category's screen, the game's own two actions
    // (lDn(t,category): SetCategory, then GoTo(ItemInfo(category))); the garage then draws its tab bar and, for that category, its
    // screen, chosen by the category's number, and shows or hides the 3D tank by the same number. The game's category list has
    // values with no screen at all; INVISIBLE (9) is one of them (no item uses it in the garage), so its screen is the garage's own
    // frame with nothing in it. The Combos tab is that category:
    // - the tab bar's list (built from the game's 7 categories) gets one more item, last, whose click is the game's own lDn with
    //   INVISIBLE: the game unmounts the screen before and opens the empty one, and leaving it is the game's own tab change;
    // - the lit tab: the game lights the list's index of the current category, which INVISIBLE is not in (-1); index() answers our
    //   place for it;
    // - the screen title (the category's name, empty for a category with no screen) says Combos (title());
    // - the 3D tank's show switch sends INVISIBLE down "show" (with the grenades and supplies, in findShowroomGrenade).
    // combos_screen.ts puts our column and cards in that empty frame while our tab is lit. The INVISIBLE value comes from the module
    // that exports the categories, reached the way the tab bar reaches WEAPON. Missing: the garage keeps its 7 tabs, one warning.
    const COMBO_TAB = new RegExp(String.raw`n\.items=function\(t\)\{for\(var n=([\w$]+)\(\)\.([\w$]+),i=[\w$]+\([\w$]+\(n,10\)\),r=n\.[\w$]+\(\);r\.[\w$]+\(\);\)\{var e=r\.[\w$]+\(\),u=[\w$]+\(e\),s=([\w$]+)\(t,e\),([\w$]+)=t\.[\w$]+\.[\w$]+\.[\w$]+\(e\),([\w$]+)=new ([\w$]+)\(u,([\w$]+),s,null!=\4&&\4\);i\.([\w$]+)\(\5\)\}return i\}\(t\),n\.defaultSelectIndex=(\1\(\)\.\2\.[\w$]+\((t\.[\w$]+\.[\w$]+)\))`, 'g');
    const MODULE_START = ':(t,n,i)=>{!function(';
    // the category name of the screen title: switch(...,t.<ordinal>){case 0:return ...;...;default:return""}
    const CATEGORY_TITLE = /(function [\w$]+\(t\)\{switch\([\w$]+\(\),t\.[\w$]+\)\{(?:case \d+:return [\w$]+\(\)\.[\w$]+\([\w$]+\(\)\.[\w$]+\(\)\);)+)default:return""\}\}/g;

    // A garage category (INVISIBLE, PAINT) as the tab bar's module reaches it: <categories module>.$_$.<key>(), and its number
    function gameCategory(code: string, listAt: number, field: string, name: string): { readonly value: string; readonly ordinal: string } | null {
        const N = '[\\w$]+';
        const own = code.lastIndexOf(MODULE_START, listAt);
        const list = new RegExp(String.raw`this\.${asPattern(field)}=${N}\(\[(${N})\(\),(?:${N}\(\),){5,}${N}\(\)\]\)`).exec(code.slice(own, listAt));
        if (own < 0 || list === null) return null;
        // the first category's import: <name>=<module>.$_$.<key>, in the module's head
        const head = new RegExp(String.raw`[,;\s]${asPattern(list[1])}=(${N})\.\$_\$\.(${N})[,;]`).exec(code.slice(own, own + 400000));
        if (head === null) return null;
        const [, module, weaponKey] = head;
        // The module that exports that key. It holds more than one enum with WEAPON and PAINT (vo and Sa in one build: Sa is the
        // garage's, with INVISIBLE), and the tab bar finds its lit tab by the very object, so the value must be made by the same class
        // as the bar's own first category: a PAINT of the other enum opened the Paints screen (same number) with no tab lit.
        const found: Array<{ readonly key: string; readonly ordinal: string }> = [];
        for (const exported of code.matchAll(new RegExp(String.raw`t\.\$_\$\.${asPattern(weaponKey)}=(${N})[,}]`, 'g'))) {
            const at = exported.index ?? 0;
            const start = code.lastIndexOf(MODULE_START, at);
            const end = code.indexOf('}(t.exports', at);
            const body = code.slice(start, end < 0 ? at : end);
            const weaponGetter = new RegExp(String.raw`function ${asPattern(exported[1])}\(\)\{return ${N}\(\),(${N})\}`).exec(body);
            const weapon = weaponGetter === null ? null : new RegExp(String.raw`[,;\s]${asPattern(weaponGetter[1])}=new (${N})\("WEAPON",0\)`).exec(body);
            if (weapon === null) continue;
            const value = new RegExp(String.raw`(${N})=new ${asPattern(weapon[1])}\("${name}",(\d+)\)`).exec(body);
            if (value === null) continue;
            const getter = new RegExp(String.raw`function (${N})\(\)\{return ${N}\(\),${asPattern(value[1])}\}`).exec(body);
            const key = getter === null ? null : new RegExp(String.raw`t\.\$_\$\.(${N})=${asPattern(getter[1])}[,}]`).exec(body);
            if (key !== null) found.push({ key: key[1], ordinal: value[2] });
        }
        return found.length === 1 ? { value: `${module}.$_$.${found[0].key}()`, ordinal: found[0].ordinal } : null;
    }

    function patchComboTab(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the garage's ${what} in this bundle, the garage has no Combos tab`);
            return null;
        };
        const found = exactlyOne(code, COMBO_TAB);
        if (found === null || found.index === undefined) return skip('tab list');
        const [whole, , field, click, , made, item, keep, add, index, category] = found;
        const invisible = gameCategory(code, found.index, field, 'INVISIBLE');
        if (invisible === null) return skip('empty category');
        // Our tab is the list's last, after one tab per game category, so its place is the number of categories: counted here with
        // the list's own iterator, since the tab bar is not on the page yet when the Combos screen is opened from the main screen
        // (build-plan 38), and a place read from the page lit the first tab.
        const walk = /r=n\.([\w$]+)\(\);r\.([\w$]+)\(\);\)\{var e=r\.([\w$]+)\(\)/.exec(whole);
        if (walk === null) return skip('tab list');
        const [, iterate, hasNext, next] = walk;
        const count = `function(l){for(var k=0,w=l.${iterate}();w.${hasNext}();w.${next}())k=k+1|0;return k}(${found[1]}().${field})`;
        const tab = 'window.__kaspCombosTab';
        const text = whole
            .replace(`i.${add}(${made})}return i}`, `i.${add}(${made})}return ${tab}&&i.${add}(new ${item}(${tab}.label(),${keep},${click}(t,${invisible.value}),!1)),i}`)
            .replace(`n.defaultSelectIndex=${index}`, `n.defaultSelectIndex=${tab}?${tab}.index(${index},${category},${count}):${index}`);
        const edits: Edit[] = [{ at: found.index, length: whole.length, text }];
        const title = exactlyOne(code, CATEGORY_TITLE);
        if (title !== null && title.index !== undefined) {
            edits.push({ at: title.index, length: title[0].length, text: `${title[1]}default:return ${tab}?${tab}.title(t):""}}` });
        } else {
            warn(`${LOG} could not find the garage's screen title in this bundle, the Combos screen has no title`);
        }
        return edits;
    }

    // The numbers on the garage's tiles in a battle (build-plan 49d, battle_tiles.ts). One component draws every tile of the garage's
    // lists, and hands the tile's element to a small function each time it draws it, which writes the item's id on it only for an item
    // with a "new" mark. The element and the id go to window.__kaspGarageTile first. As in this build (main.3c2ed6ee):
    //   function(t){if(null==t);else if(s.f1jg_1.u1ps_1){t.setAttribute("garage_item_id",s.props.itemId.toString())
    const GARAGE_TILE = /(function\(([\w$]+)\)\{if\(null==\2\);else if\()([\w$]+)\.[\w$]+\.[\w$]+\)\{\2\.setAttribute\("garage_item_id",(\3\.props\.itemId\.toString\(\))\)/g;
    function patchGarageTiles(code: string): readonly Edit[] | null {
        const found = exactlyOne(code, GARAGE_TILE);
        if (found === null) {
            warn(`${LOG} could not find how the garage draws a tile in this bundle, the garage's tiles show no battle numbers`);
            return null;
        }
        const [, before, tile, , id] = found;
        return [{ at: found.index + before.length, length: 0, text: `window.__kaspGarageTile&&window.__kaspGarageTile(${tile},${id}),` }];
    }

    // The garage main screen's Paints and Combos buttons (build-plan 38, garage_buttons.ts). A main screen card's click is the game's
    // nHn(t,category): t.was().cas(new HH(category)), then Uy().hs7(t.was(),new rH(category)), the second with history, so the back
    // arrow returns to the main screen. window.__kaspGarageOpen(name) sends the same two for PAINT or INVISIBLE (our Combos tab),
    // with the game's one store getter (S2t(), whose was() is the store) in place of the card's t. Every name is read from the code:
    // was, cas, HH and rH from the tab bar's click function (lDn, the one patchComboTab finds), then the one function that sends them
    // as a card does, then the one getter that reaches that store. The line goes right after that function: the same module as the
    // tab bar, so the category getters reach it.
    function patchGarageOpen(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the garage's ${what} in this bundle, the garage main screen has no Paints and Combos buttons`);
            return null;
        };
        const N = '[\\w$]+';
        const R = String.raw;
        const tab = exactlyOne(code, COMBO_TAB);
        if (tab === null || tab.index === undefined) return skip('tab list');
        const [, , field, click] = tab;
        const tabClick = new RegExp(R`function ${asPattern(click)}\(t,n\)\{return function\(\)\{return t\.(${N})\(\)\.(${N})\(new (${N})\(n\)\),t\.\1\(\)\.\2\(new ${N}\(new (${N})\(n\),!1\)\),${N}\}\}`, 'g');
        const sends = exactlyOne(code, tabClick);
        if (sends === null) return skip('tab click');
        const [, store, send, pick, screen] = sends.map(asPattern);
        const open = exactlyOne(code, new RegExp(R`function (${N})\(t,n\)\{t\.${store}\(\)\.${send}\(new ${pick}\(n\)\),${N}\(\)\.${N}\(t\.${store}\(\),new ${screen}\(n\)\)\}`, 'g'));
        if (open === null || open.index === undefined || code.lastIndexOf(MODULE_START, open.index) !== code.lastIndexOf(MODULE_START, tab.index)) {
            return skip('main screen click');
        }
        const getters = new Set(allOf(code, new RegExp(R`(?<![\w$.])(${N})\(\)\.${store}\(\)\.${send}\(new ${pick}\(`, 'g')).map((m) => m[1]));
        if (getters.size !== 1) return skip('store');
        const [getter] = getters;
        const paint = gameCategory(code, tab.index, field, 'PAINT');
        const invisible = gameCategory(code, tab.index, field, 'INVISIBLE');
        if (paint === null || invisible === null) return skip('categories');
        const text =
            `window.__kaspGarageOpen=function(c){var v=c==="PAINT"?${paint.value}:c==="INVISIBLE"?${invisible.value}:null;` +
            `return null!==v&&(${open[1]}(${getter}(),v),!0)};`;
        const edits: Edit[] = [{ at: open.index + open[0].length, length: 0, text }];
        // The Paints button's new dot (owner 2026-12-14: a new paint showed no dot on it). The main screen has no Paints card and no
        // tab bar, so nothing of the game's draws one there. Its state function asks the notification service about each card's
        // category: {var $t=xt.v(),jt=nt.uso(GH($t));qt.g3($t,jt)}return new JGn(...) (build main.01e07fd1); it runs on every store
        // change while the main screen shows. Right before its return the same question is asked for PAINT and the answer handed to
        // window.__kaspPaintsNew (garage_buttons.ts). Not found: the buttons stay, only the dot is missing.
        const ask = exactlyOne(code, new RegExp(R`\{var (${N})=${N}\.${N}\(\),(${N})=(${N})\.(${N})\((${N})\(\1\)\);${N}\.${N}\(\1,\2\)\}return new ${N}\(`, 'g'));
        if (ask === null || ask.index === undefined || code.lastIndexOf(MODULE_START, ask.index) !== code.lastIndexOf(MODULE_START, tab.index)) {
            warn(`${LOG} could not find the garage main screen's notifications in this bundle, the Paints button shows no new dot`);
        } else {
            const [, , , service, check, section] = ask;
            edits.push({ at: ask.index + ask[0].lastIndexOf('return new '), length: 0, text: `window.__kaspPaintsNew&&window.__kaspPaintsNew(!0===${service}.${check}(${section}(${paint.value})));` });
        }
        return edits;
    }

    function lobbyOn(names: KaspLobbyNames): void {
        document.documentElement.setAttribute('data-kasp-lobby', '');
        window.__kaspLobby?.start(names);
    }

    // Every showroom stylesheet waits for this mark on <html>, put there only once the garage edits went into the bundle: a game
    // build they miss keeps the game's whole garage, never our panels round the game's own camera. Then showroom.ts makes its floor
    // at once, so the calm copy is ready before the game draws its first screen.
    const SHOWROOM_ON_ATTRIBUTE = 'data-kasp-showroom-floor';
    function showroomOn(): void {
        document.documentElement.setAttribute(SHOWROOM_ON_ATTRIBUTE, '');
        window.__kaspShowroom?.start();
    }

    // The game started from its original file (loadBundle's safety net): the showroom and lobby stylesheets must not restyle a game
    // that has none of our edits. The scripts already started find no hooks in it and wait.
    function gameEditsOff(): void {
        document.documentElement.removeAttribute(SHOWROOM_ON_ATTRIBUTE);
        document.documentElement.removeAttribute('data-kasp-lobby');
    }

    // The Paints screen's count (owner, 2026-12-17): the game's filter bar shows "owned / all" counting only the paints sold to
    // everyone (availableForAll), so Special showed 1/1 above 7 owned paints. The count becomes the paints the list shows (owned or
    // sold to everyone) and the owned ones among them; Special and Favourites show only the number (all of a player's specials
    // are his own, favourites are his picks). As in this build (names change per build):
    //   ...else{for(var H=0,V=y.t();V.u();)V.v().kri_1&&zI(H=H+1|0);L=H}var W,K=L;if(oC(y,bI)&&y.r())W=0;else{for(var Y=0,X=y.t();
    //   X.u();){var J=X.v();J.srh_1&&J.kri_1&&zI(Y=Y+1|0)}W=Y}  (the state's two counts: K all, Z owned)
    //   ...u.bar(mKn(t,t.xau_1.y1q0_1)),r.aar(u.x9m());var s=LKn,o=Yq.yv2(s);o.uv4().ppf(yYn().z1q1()),o.bar(t.xau_1.b1q1_1+"/"+t.xau_1.a1q1_1)
    // mKn names the filter's rarity: its switch reads the rarity's ordinal (k3_1); the ordinals of SPECIAL and FAVORITE are read
    // from the rarity enum (new Tv("SPECIAL",0),...,new Tv("FAVORITE",6)). Three edits, all or none.
    const PAINT_COUNT_LOOPS =
        'else{for(var «H»=0,«V»=«y».«iter»();«V».«more»();)«V».«next»().«avail»&&«inc»(«H»=«H»+1|0);«L»=«H»}var «W»,«K»=«L»;' +
        'if(«is»(«y»,«coll»)&&«y».«empty»())«W»=0;else{for(var «Y»=0,«X»=«y».«iter»();«X».«more»();){var «J»=«X».«next»();' +
        '«J».«owned»&&«J».«avail»&&«inc»(«Y»=«Y»+1|0)}«W»=«Y»}';
    const PAINT_RARITY_NAME = 'function «name»(«t»,«n»){var «i»=null==«n»?null:function(«t»){var «n»;switch(«init»(),«t».«ord»){case 0:';
    const PAINT_COUNT_TEXT =
        '«u».«text»(«name»(«t»,«t».«st».«rarity»)),«r».«add»(«u».«built»());var «s»=«kind»,«o»=«maker».«make»(«s»);' +
        '«o».«style»().«put»(«styles»().«h3»()),«o».«text»(«t».«st».«ownedN»+"/"+«t».«st».«allN»)';
    const PAINT_RARITIES = /new ([\w$]+)\("SPECIAL",(\d+)\)(?:,[\w$]+=new \1\("[A-Z]+",\d+\))*,[\w$]+=new \1\("FAVORITE",(\d+)\)/g;

    function patchPaintCount(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the Paints ${what} in this bundle, the Paints count stays the game's`);
            return null;
        };
        const loops = findShape(code, PAINT_COUNT_LOOPS);
        if (loops === null) return skip('count');
        const name = findShape(code, PAINT_RARITY_NAME);
        if (name === null) return skip('rarity name');
        const n = name.names;
        const text = findShape(code, PAINT_COUNT_TEXT, { name: n['name'] ?? '' });
        if (text === null) return skip('count text');
        const rarities = exactlyOne(code, PAINT_RARITIES);
        const special = rarities?.[2];
        const favourite = rarities?.[3];
        if (special === undefined || favourite === undefined) return skip('rarities');
        const l = loops.names;
        const t = text.names;
        // the shown paints all count; the owned ones among them
        const all = `${l['V']}.${l['next']}().${l['avail']}&&`;
        const owned = `${l['J']}.${l['owned']}&&${l['J']}.${l['avail']}&&`;
        const allAt = loops.text.indexOf(all);
        const ownedAt = loops.text.indexOf(owned);
        const shown = `${t['o']}.${t['text']}(${t['t']}.${t['st']}.${t['ownedN']}+"/"+${t['t']}.${t['st']}.${t['allN']})`;
        const shownAt = text.text.lastIndexOf(shown);
        if (allAt < 0 || ownedAt < 0 || shownAt < 0) return skip('count');
        const rarity = `${t['t']}.${t['st']}.${t['rarity']}`;
        const alone = `null!=${rarity}&&(${rarity}.${n['ord']}===${special}||${rarity}.${n['ord']}===${favourite})`;
        return [
            { at: loops.at + allAt, length: all.length, text: `${l['V']}.${l['next']}(),` },
            { at: loops.at + ownedAt, length: owned.length, text: `${l['J']}.${l['owned']}&&` },
            {
                at: text.at + shownAt,
                length: shown.length,
                text: `${t['o']}.${t['text']}((${alone}?"":${t['t']}.${t['st']}.${t['ownedN']}+"/")+${t['t']}.${t['st']}.${t['allN']})`,
            },
        ];
    }

    // The Paints filter's rarity word (owner, 2026-12-17): the word names the chosen filter, but the game colours it by the
    // selected paint's rarity, so with a Special paint selected every filter's word was red. The word's colour call gets the
    // filter's rarity in place of the paint's (with All, no rarity, it keeps the paint's). The colour function reads nothing but
    // that rarity from its first argument (the whole function is matched), so the call gets a small object holding only it. The
    // paint's own rarity line under its name uses the same function and keeps the paint's colour. As in this build:
    //   function vKn(t,n){var i;switch(n.ppf(yYn().x1q1()),t.xau_1.v1q0_1.rri_1.k3_1){case 0:i=T6i().b1in_1;break;...default:y$()}ax(n,i)}
    //   ...var e=DKn,u=Yq.yv2(e);vKn(t,u.uv4()),u.bar(mKn(t,t.xau_1.y1q0_1))
    const PAINT_RARITY_COLOUR =
        'function «col»(«t»,«n»){var «i»;switch(«n».«put»(«styles»().«cls»()),«t».«st».«cur».«rar».«ord»){' +
        'case 0:«i»=«pal»().«c0»;break;case 5:«i»=«pal»().«c5»;break;case 1:«i»=«pal»().«c1»;break;case 2:«i»=«pal»().«c2»;break;' +
        'case 4:«i»=«pal»().«c4»;break;case 3:«i»=«pal»().«c3»;break;case 6:«i»=«pal»().«c6»;break;default:«fail»()}«set»(«n»,«i»)}';
    const PAINT_FILTER_WORD = '«col»(«t»,«u».«style»()),«u».«text»(«name»(«t»,«t».«st».«rarity»))';

    function patchPaintColour(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the Paints ${what} in this bundle, the filter's word keeps the game's colour`);
            return null;
        };
        const colour = findShape(code, PAINT_RARITY_COLOUR);
        if (colour === null) return skip('rarity colour');
        const name = findShape(code, PAINT_RARITY_NAME);
        if (name === null) return skip('rarity name');
        const c = colour.names;
        const known = { col: c['col'] ?? '', name: name.names['name'] ?? '', st: c['st'] ?? '' };
        const word = findShape(code, PAINT_FILTER_WORD, known);
        if (word === null) return skip("filter's word");
        const w = word.names;
        const call = `${known.col}(${w['t']},`;
        if (!word.text.startsWith(call)) return skip("filter's word");
        const rarity = `${w['t']}.${known.st}.${w['rarity']}`;
        return [{
            at: word.at,
            length: call.length,
            text: `${known.col}(null!=${rarity}?{${known.st}:{${c['cur']}:{${c['rar']}:${rarity}}}}:${w['t']},`,
        }];
    }

    // The game's lookups by class (owner's trace 2026-12-02): the game keeps its parts in tables keyed by a class (its model
    // registry, which it asks for every garage item when the garage loads, among others). A class's hash code is the hash of its
    // name, and the game is built with every class of its own named "" (about 316 of them), so they all have the hash code 0: each
    // table becomes one long chain, and every lookup compares its way along it. Loading the garage did about 280 ms of that in one
    // block (the lobby stopped for half a second when the Combos window loaded it). The hash code becomes a number of the class's
    // own (one per JS class, kept in a WeakMap, so equal classes keep equal codes and a class's code never changes), which the
    // tables spread out; nothing else changes (the tables keep their order, which is the order things were put in).
    //   Vr(Zo).hashCode=function(){var t=this.o(),n=null==t?null:Gr(t);return null==n?0:n}
    // ->Vr(Zo).hashCode=(function(){var m=new WeakMap,k=0;return function(){var c=this.cb(),h;...}})()
    function patchClassHash(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const found = exactlyOne(
            code,
            new RegExp(
                R`(${N})\((${N})\)\.equals=function\(t\)\{return!\(t instanceof ${N}\)&&t instanceof \2&&${N}\(this\.(${N})\(\),t\.\3\(\)\)\},\1\(\2\)\.hashCode=` +
                    R`(function\(\)\{var t=this\.${N}\(\),n=null==t\?null:${N}\(t\);return null==n\?0:n\})`,
                'g',
            ),
        );
        if (found === null || found.index === undefined) {
            warn(`${LOG} could not find the game's class hash in this bundle, its class lookups stay slow (the garage loading stops the lobby for a moment)`);
            return null;
        }
        const [whole, , , native, old] = found;
        const text =
            `(function(){var m=new WeakMap,k=0;return function(){var c,h;try{c=this.${native}()}catch(e){return 0}` +
            `if(null===c||"function"!=typeof c&&"object"!=typeof c)return 0;` +
            `h=m.get(c);return void 0===h&&(h=k=k+1|0,m.set(c,h)),h}})()`;
        return [{ at: found.index + whole.length - old.length, length: old.length, text }];
    }

    // The game's server messages in slices (owner's trace 2026-12-02): the garage comes from the server as one message holding
    // about seven commands (load the objects, the item lists, "loaded"), and the game carries them all out in one go, about 180 ms
    // in which the page draws nothing (the lobby stopped for a moment when the Combos window loaded the garage). The game's message
    // handler reads a message's packets and, for each command in them, decodes it and carries it out:
    //   !function(t,n){var i=t.f7w_1,r=...;t.y7v_1.r7o(r,n),r.b2v();for(var e=Qn().x7i(ei());Ee(t).d7i(r,e);){t:for(;e.m7i_1.d2u();)
    //   try{var u=t.x7v_1.b7j(e);...;t.z7v_1.g7p(s)}catch(n){if(n instanceof Error){...;break t}throw n}e.d3()}if(...)...}(t,ui(n))
    // It becomes the same steps, in the same order, as a loop that can stop after a command and go on after the next frame is drawn:
    // only while window.__kaspSocketSlices is on (combos.ts turns it on while the Combos window waits for the garage) and only once
    // a slice has run SLICE_MS; otherwise it never stops, as the game's own. A message that comes while one is still being carried
    // out waits behind it (the game reads the next message's bytes after the last one's leftover), so the order never changes. A
    // command is never split (the next one can only be decoded once the last one is carried out: it may name objects it made).
    // When the tab is hidden (no frames), the next slice goes after 100 ms at the latest.
    function patchSocketSlices(code: string): readonly Edit[] | null {
        const N = '[\\w$]+';
        const R = String.raw;
        const found = exactlyOne(
            code,
            new RegExp(
                R`!function\(t,n\)\{(var i=t\.${N},r=null==i\?[^;]{1,80}:i;t\.${N}\.${N}\(r,n\),r\.${N}\(\);)` +
                    R`for\(var e=([^;]{1,60});([^;]{1,60}\(r,e\));\)\{t:for\(;(e\.${N}\.${N}\(\));\)` +
                    R`try\{(var u=t\.${N}\.${N}\(e\);if\(null==u\)throw ${N}\("Decoded command is null"\);var s=u;t\.${N}\.${N}\(s\))\}` +
                    R`catch\(n\)\{if\(n instanceof Error\)\{var (${N})=n;(${N}\(\)\.${N}\(t,\6\));break t\}throw n\}(e\.${N}\(\))\}` +
                    R`(if\([^]{1,240}?)\}\(t,(${N})\(n\)\)`,
                'g',
            ),
        );
        if (found === null || found.index === undefined) {
            warn(`${LOG} could not find the game's message handler in this bundle, the garage loading from the Combos window stops the lobby for a moment`);
            return null;
        }
        const [whole, setup, packetHolder, nextPacket, hasCommand, command, error, logError, packetDone, finish, bytes] = found;
        const SLICE_MS = 8;
        const text =
            `!function(t,n){var Q=t.__kaspQ||(t.__kaspQ={l:[],b:!1,c:null});Q.l.push(n),Q.b||function k(){` +
            `var c,r,e,w=performance.now()+${SLICE_MS};Q.b=!0;try{for(;;){` +
            // the next message, set up as the game sets it up
            `if(null===Q.c){if(0===Q.l.length){Q.b=!1;return}n=Q.l.shift();${setup}Q.c={r:r,e:${packetHolder},p:!1}}` +
            `c=Q.c,r=c.r,e=c.e;` +
            // the next packet, or the message done (its leftover kept, as the game keeps it)
            `if(!c.p){if(!(${nextPacket})){${finish};Q.c=null;continue}c.p=!0}` +
            `if(!(${hasCommand})){${packetDone},c.p=!1;continue}` +
            // one command, decoded and carried out; an error ends its packet, as in the game
            `try{${command}}catch(n){if(!(n instanceof Error))throw n;var ${error}=n;${logError},${packetDone},c.p=!1;continue}` +
            // a slice's time used up while the garage loads: the rest after the next frame
            `if(window.__kaspSocketSlices&&performance.now()>w){var g=!1,f=function(){g||(g=!0,k())};` +
            `requestAnimationFrame(function(){setTimeout(f,0)}),setTimeout(f,100);return}` +
            `}}catch(x){throw Q.b=!1,Q.c=null,x}}()}(t,${bytes}(n))`;
        return [{ at: found.index, length: whole.length, text }];
    }

    // The custom aim mark (build-plan 39): the game's aim helper dot becomes the picked mark, read from the saved keys at start. The
    // dot is the first of the game's HUD pictures, an enum entry made as
    //   new Vj("hudAimHelperDot",0)
    // whose picture the HUD picture switch gives, one case per entry, in the same module:
    //   switch(t.k3_1){case 5:n=i;break;case 0:n=r;break; ... case 423:n=Bs;break;default:Tq()}   ->   case 0:n="data:...";break;
    // and the dot element is drawn at its params' size, the readable AimHelperDotHudParams(width=, height=, dotImage=):
    //   new tLt(6,6,new qC(wJn()))   ->   new tLt(32,32,new qC(wJn()))
    // The game's own size setting still multiplies it (x1 to x4). The game loads its HUD pictures with no error handler, so only a
    // picture src/aim_marks.ts made from a known id and colour goes in (every one is drawn by test/aim-marks.test.mjs).
    const AIM_MARK_SIZE = 32;
    const escapeName = (name: string): string => name.replace(/[$]/g, '\\$');

    // The aim dot's enum entry: its ordinal and how many HUD pictures there are (the enum's entries are made in one list with no
    // brace inside it).
    function aimDotEntry(code: string): { readonly ordinal: string; readonly count: number } | null {
        const entry = /new ([\w$]+)\("hudAimHelperDot",(\d+)/.exec(code);
        if (entry === null) return null;
        const list = code.slice(entry.index, code.indexOf('}', entry.index));
        const count = [...list.matchAll(new RegExp(`new ${escapeName(entry[1])}\\("\\w+",(\\d+)`, 'g'))].length;
        return { ordinal: entry[2], count };
    }

    function patchAimMark(code: string): readonly Edit[] | null {
        const entry = aimDotEntry(code);
        if (entry === null) {
            warn(`${LOG} could not find the aim dot's picture in this bundle, aim-mark hook skipped`);
            return null;
        }
        const { ordinal } = entry;
        // the switch has a case for the last entry
        const last = entry.count - 1;
        const switches = [...code.matchAll(/switch\([\w$]+\.[\w$]+\)\{case \d+:([\w$]+)=[\w$]+;break;/g)].flatMap((found) => {
            const cases = code.slice(found.index, code.indexOf('default:', found.index));
            const own = new RegExp(`case ${ordinal}:${escapeName(found[1])}=[\\w$]+;break;`).exec(cases);
            return own !== null && cases.includes(`case ${last}:`) && !cases.includes(`case ${last + 1}:`) ? [{ at: found.index + own.index, dot: own[0] }] : [];
        });
        const params = /\(([\w$]+)\)\.toString=function\(\)\{return"AimHelperDotHudParams\(width="/.exec(code);
        const made = params === null ? [] : [...code.matchAll(new RegExp(`new ${escapeName(params[1])}\\(\\d+,\\d+,`, 'g'))];
        const picker = switches[0];
        const size = made[0];
        if (picker === undefined || switches.length !== 1 || size === undefined || made.length !== 1 || params === null) {
            warn(`${LOG} could not find the aim dot's picture switch or its size in this bundle, aim-mark hook skipped`);
            return null;
        }
        const picture = aimMarkPicture(aimMarkId(choice('kasp_aimmark_shape')), aimColour(choice('kasp_aimmark_colour')));
        const variable = picker.dot.slice(`case ${ordinal}:`.length, picker.dot.indexOf('='));
        return [
            { at: picker.at, length: picker.dot.length, text: `case ${ordinal}:${variable}=${JSON.stringify(picture)};break;` },
            { at: size.index, length: size[0].length, text: `new ${params[1]}(${AIM_MARK_SIZE},${AIM_MARK_SIZE},` },
        ];
    }

    // The hit flash (build-plan 39), with the aim mark only, built one step at a time, each step checked in one battle (the first
    // build, all at once, made every battle disconnect: its load edit read the loop's names one place off, so its requests went to the
    // wrong functions). Step 1 loads the three flash pictures (hit, crit, kill) with the game's HUD pictures and keeps them; step 2
    // puts them in the dot element, hidden. The HUD picture load, a coroutine:
    //   case 0: for(var n=Gj(),i=Sq(yq(n,10)),r=n.t();r.u();){var e=r.v();i.y(new Ij(Mz.yps(e),sq,e.ops_1))}var u=i; ...load u...
    //   case 1: var s=t;return this.xps_1.lps_1=Uq(Bq(Gj(),s)),Qk;
    // The three flash requests go at the end of its list, made like the dot's own (its size option and its atlas flag); in case 1
    // the loaded pictures past the game's own are kept on window.__kaspAimTextures. The game pairs its entries with its loaded
    // pictures one by one (Bq, a zip), so the three extra are left out of its own map.
    // Every spot is found by its shape, never by a minified name; a missing one skips the whole group, and the mark stays.
    const AIM_FLASH_MS = 300;

    function patchAimFlash(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the aim dot's ${what} in this bundle, aim-flash hook skipped`);
            return null;
        };
        const entry = aimDotEntry(code);
        if (entry === null) return skip('picture');
        // the HUD picture load: the one loop that asks the picture switch's method for each entry's address
        const loops = [
            ...code.matchAll(
                /for\(var ([\w$]+)=[\w$]+\(\),([\w$]+)=[\w$]+\([\w$]+\(\1,10\)\),([\w$]+)=\1\.([\w$]+)\(\);\3\.([\w$]+)\(\);\)\{var ([\w$]+)=\3\.([\w$]+)\(\);\2\.([\w$]+)\(new ([\w$]+)\([\w$]+\.([\w$]+)\(\6\),([\w$]+),\6\.([\w$]+)\)\)\}var [\w$]+=\2;/g,
            ),
        ].filter((found) => new RegExp(`\\.${escapeName(found[10] ?? '')}=function\\(([\\w$]+)\\)\\{var [\\w$]+;switch\\(\\1\\.`).test(code));
        const loop = loops[0];
        if (loop === undefined || loops.length !== 1) return skip('picture load');
        // for(var n=Gj(),i=...,r=n.t();r.u();){var e=r.v();i.y(new Ij(Mz.yps(e),sq,e.ops_1))}: the entries n, the list i, the
        // iterator method t, its has-more u and next v, the list's add y, the request Ij, the size option sq and the atlas flag ops_1
        const [, entries, list, , iterator, more, , next, add, request, , blank, option] = loop;
        const back = /case 1:var ([\w$]+)=[\w$]+;return /.exec(code.slice(loop.index, loop.index + 400));
        if (back === null) return skip('picture load');
        const loaded = back[1];
        const shape = aimMarkId(choice('kasp_aimmark_shape'));
        const urls = JSON.stringify(([0, 1, 2] as const).map((kind) => aimFlashPicture(shape, kind)));
        // right after the load loop's closing brace (the dot is the list's first entry), and right before case 1's return
        const loopEnd = loop.index + loop[0].lastIndexOf('}var ') + 1;
        const backAt = loop.index + back.index + back[0].length - 'return '.length;

        // Step 2: the dot element gets the three flash pictures inside, made, pinned, added and sized like its own, always hidden.
        //   function vJn(t,n){TI.call(this),this.c17u_1=n,this.d17u_1=this.c17u_1.j17u_1,this.e17u_1=this.c17u_1.k17u_1;
        //     var i=new qR(this.c17u_1.l17u_1);oR(i,t),this.f17u_1=i,this.g17u_1=0,oR(this,t),this.k3l(this.f17u_1),
        //     sR(this.f17u_1,this.c17u_1.j17u_1,this.c17u_1.k17u_1)}
        // made as new vJn(<anchor>,(dJn(),new tLt(6,6,new qC(wJn())))), where qC holds the picture; its size method
        //   (vJn).r11i=function(t){sR(this.f17u_1,this.c17u_1.j17u_1*t,this.c17u_1.k17u_1*t),sR(this,...)}
        // sizes them too. Hidden by the shown-or-hidden method the game calls on the element (and on its other HUD pictures).
        const fields = /return"AimHelperDotHudParams\(width="\+this\.([\w$]+)\+", height="\+this\.([\w$]+)\+", dotImage="\+[\w$]+\(this\.([\w$]+)\)/.exec(code);
        const params = /\(([\w$]+)\)\.toString=function\(\)\{return"AimHelperDotHudParams\(width="/.exec(code);
        if (fields === null || params === null) return skip('params');
        // the params' fields: j17u_1, k17u_1, l17u_1
        const [, width, height, image] = fields;
        const made = [...code.matchAll(new RegExp(String.raw`new ${escapeName(params[1] ?? '')}\(\d+,\d+,new ([\w$]+)\(`, 'g'))];
        const madeAt = made[0]?.index;
        // the picture holder qC, and the element vJn from new vJn(dj(wj(gTn)).w131(tz,.5,0),(dJn(),
        const holder = made.length === 1 ? made[0]?.[1] : undefined;
        const element = madeAt === undefined || made.length !== 1 ? null : /new ([\w$]+)\([^()]*\([^()]*\([^()]*\)\)\.[\w$]+\([\w$]+,\.5,0\),\([\w$]+\(\),$/.exec(code.slice(madeAt - 200, madeAt));
        if (holder === undefined || madeAt === undefined || element === null) return skip('element');
        const name = escapeName(element[1] ?? '');
        const constructors = [
            ...code.matchAll(
                new RegExp(
                    String.raw`function ${name}\(([\w$]+),([\w$]+)\)\{[\w$]+\.call\(this\),this\.([\w$]+)=\2,this\.[\w$]+=this\.\3\.${width},this\.[\w$]+=this\.\3\.${height};` +
                        String.raw`var ([\w$]+)=new ([\w$]+)\(this\.\3\.${image}\);([\w$]+)\(\4,\1\),this\.([\w$]+)=\4,[^{}]*?this\.([\w$]+)\(this\.\7\),` +
                        String.raw`([\w$]+)\(this\.\7,this\.\3\.${width},this\.\3\.${height}\)\}`,
                    'g',
                ),
            ),
        ];
        const build = constructors[0];
        if (build === undefined || constructors.length !== 1) return skip('constructor');
        // the anchor t, the params field c17u_1, the picture class qR, the pin oR, the picture field f17u_1, the add k3l, the size sR
        const [, anchor, , own, , sprite, pin, picture, addChild, setSize] = build;
        const sizes = [
            ...code.matchAll(new RegExp(String.raw`\(${name}\)\.[\w$]+=function\(([\w$]+)\)\{${escapeName(setSize ?? '')}\(this\.${picture},this\.${own}\.${width}\*\1,this\.${own}\.${height}\*\1\)[^{}]*\}`, 'g')),
        ];
        const sized = sizes[0];
        if (sized === undefined || sizes.length !== 1) return skip('size method');
        // the element's opacity method, (vJn).i17u=function(t){this.f17u_1.d3l(t)}, left out of the shown-or-hidden search below
        // and the picture's own opacity method d3l, which the fade uses
        const fades = [...code.matchAll(new RegExp(String.raw`\(${name}\)\.([\w$]+)=function\(([\w$]+)\)\{this\.${picture}\.([\w$]+)\(\2\)\}`, 'g'))];
        const opacityMethod = fades.length === 1 ? fades[0]?.[1] : undefined;
        const fade = fades.length === 1 ? fades[0]?.[3] : undefined;
        if (opacityMethod === undefined || fade === undefined) return skip('opacity method');
        // the game's handlers by the element's creation: return ZDt(t).e3l(n.d15p_1),vj}}(this) and the opacity one
        const shows = [...code.slice(madeAt, madeAt + 3000).matchAll(/return [\w$]+\([\w$]+\)\.([\w$]+)\([\w$]+\.[\w$]+\),[\w$]+\}\}\(this\)/g)]
            .map((found) => found[1])
            .filter((method) => method !== opacityMethod);
        const show = shows[0];
        if (show === undefined || shows.length !== 1) return skip('show method');

        // Step 3: a hit shows its flash. The place method, which the game calls every frame in battle (the aim system's tick sends
        // the dot its smoothed tilt each frame, and the dot's handler places it), moves the dot's picture and sets its height:
        //   (vJn).m4q=function(t,n){gP(this,t),gP(this.f17u_1,this);var i=t.g29()/2.2,r=...;this.f17u_1.p4q(r)}
        // While a flash is on it places the flash the same way and fades it; between hits it adds one check. The hit handler
        // (callableName="hitMarkEnemy") plays the kill, crit or hit sound by the event's two flags,
        //   function(n){return i=t,(r=n).q120_1?Uut(i,...fragMarkEnemySound...):r.p120_1?Uut(i,...critMarkEnemySound...):...
        // and first calls window.__kaspAimHit with the kind (2 kill, 1 crit, 0 hit), which the dot element defines when it is made.
        const places = [
            ...code.matchAll(new RegExp(String.raw`\(${name}\)\.[\w$]+=function\(([\w$]+),[\w$]+\)\{([\w$]+)\(this,\1\),\2\(this\.${picture},this\);var [^{}]*?this\.${picture}\.([\w$]+)\(([\w$]+)\)\}`, 'g')),
        ];
        const placed = places[0];
        if (placed === undefined || places.length !== 1) return skip('place method');
        // the move gP, the height setter p4q and the height r
        const [, , move, setY, y] = placed;
        const hitAt = code.indexOf('callableName="hitMarkEnemy"');
        const hitFrom = Math.max(0, hitAt - 1500);
        const hits =
            hitAt < 0
                ? []
                : [
                      ...code
                          .slice(hitFrom, hitAt)
                          .matchAll(
                              /function\(([\w$]+)\)\{return ([\w$]+)=[\w$]+,\(([\w$]+)=\1\)\.([\w$]+)\?[\w$]+\(\2,function\(t\)\{[^{}]*"fragMarkEnemySound"\)\}\(\2\)\):\3\.([\w$]+)\?[\w$]+\(\2,function\(t\)\{[^{}]*"critMarkEnemySound"\)\}\(\2\)\):/g,
                          ),
                  ];
        const hit = hits[0];
        if (hit === undefined || hits.length !== 1) return skip('hit handler');
        // the event n, its kill flag q120_1 and its crit flag p120_1
        const [, event, , , kill, crit] = hit;
        const hitStart = hitFrom + hit.index + `function(${event}){return `.length;

        // The flash's opacity goes by its share of AIM_FLASH_MS gone: full for the first fifth, then down to nothing, then hidden.
        const helpers =
            `function kaspAimFlashMake(kaspE,kaspA){var kaspT=window.__kaspAimTextures;if(null==kaspT||3!==kaspT.length)return;` +
            `for(var kaspF={s:[],k:0,at:0},kaspI=0,kaspS;kaspI<3;kaspI=kaspI+1|0)kaspS=new ${sprite}(new ${holder}(kaspT[kaspI])),` +
            `${pin}(kaspS,kaspA),kaspE.${addChild}(kaspS),${setSize}(kaspS,kaspE.${own}.${width},kaspE.${own}.${height}),kaspS.${show}(!1),kaspF.s.push(kaspS);` +
            `kaspE.kaspF=kaspF,window.__kaspAimHit=function(kaspK){kaspF.k=kaspK,kaspF.at=performance.now()||1}}` +
            `function kaspAimFlashSize(kaspE,kaspZ){for(var kaspI=0;kaspI<3;kaspI=kaspI+1|0)${setSize}(kaspE.kaspF.s[kaspI],kaspE.${own}.${width}*kaspZ,kaspE.${own}.${height}*kaspZ)}` +
            `function kaspAimFlashFrame(kaspE,kaspY){var kaspF=kaspE.kaspF,kaspD=(performance.now()-kaspF.at)/${AIM_FLASH_MS};` +
            `for(var kaspI=0,kaspS;kaspI<3;kaspI=kaspI+1|0)kaspS=kaspF.s[kaspI],kaspI===kaspF.k&&kaspD<1?` +
            `(${move}(kaspS,kaspE),kaspS.${setY}(kaspY),kaspS.${fade}(kaspD<.2?1:(1-kaspD)/.8),kaspS.${show}(!0)):kaspS.${show}(!1);kaspD<1||(kaspF.at=0)}`;
        return [
            {
                at: loopEnd,
                length: 0,
                text: `for(var kaspU=${urls},kaspD=${entries}.${iterator}().${next}(),kaspI=0;kaspI<3;kaspI=kaspI+1|0)${list}.${add}(new ${request}(kaspU[kaspI],${blank},kaspD.${option}));`,
            },
            {
                at: backAt,
                length: 0,
                text: `for(var kaspL=${loaded}.${iterator}(),kaspK=0,kaspT=[];kaspL.${more}();kaspK=kaspK+1|0){var kaspV=kaspL.${next}();kaspK>=${entry.count}&&kaspT.push(kaspV)}window.__kaspAimTextures=kaspT;`,
            },
            { at: build.index, length: 0, text: helpers },
            { at: build.index + build[0].length - 1, length: 0, text: `,kaspAimFlashMake(this,${anchor})` },
            { at: sized.index + sized[0].length - 1, length: 0, text: `,null!=this.kaspF&&kaspAimFlashSize(this,${sized[1]})` },
            { at: placed.index + placed[0].length - 1, length: 0, text: `;null!=this.kaspF&&this.kaspF.at>0&&kaspAimFlashFrame(this,${y})` },
            { at: hitStart, length: 0, text: `window.__kaspAimHit&&window.__kaspAimHit(${event}.${kill}?2:${event}.${crit}?1:0),` },
        ];
    }

    // The damage total (build-plan 39, part 2a): one number per enemy that adds up the player's hits, in place of the game's one
    // number per hit. The game's handler on each tank (callableName="showEffect") runs only while its damage numbers setting is on:
    //   function(t,n){if(!t.z11x_1)return vj;var i=function(t,n,i,r,e,u){...""+n+extra...switch(i.k3_1){case 0:s=e?new Yut(_,red,20,1.6):
    //     r?new Yut(_,orange,20):new Yut(_,white,14);...}return s}(0,n.b11y_1,n.a11y_1,n.c11y_1,n.d11y_1,n.e11y_1),
    //     r=function(t,n){return 20===n?<big pool>:<small pool>}(t,i.h11y_1).xy();r.r11z(<turret spot>,<font>,i),t.ezf().tzc(r)}
    // t is the tank's handler, n the event (amount b11y_1, kind a11y_1, crit c11y_1, kill d11y_1, extra text), i the look (text
    // f11y_1, colour g11y_1, size h11y_1). The number object's start method r11z copies the spot, sets its text (d69) and colour
    // (a68_1) on its text object (h11z_1, "damageText") and its times: fast rise until o11z_1 (.33), full until p11z_1 (1.7),
    // gone at q11z_1 (2), all times 1.6 for a kill; its per-frame method adds age l11z_1 times a random drift (m11z_1, n11z_1).
    // Damage and heals (kinds 0 and 1; other kinds stay the game's own): a hit within 1 s of the last one on that tank adds to its live number and moves its fade to 1 s
    // after this hit (1.3 s after a kill); otherwise a new number starts from the size 20 pool. Our numbers (kaspT, their
    // tank's handler) stop drifting after the fast rise, roll up to each new total, take a heat colour (red on a kill),
    // follow their tank's turret and pop on each hit; a kill's number stays where the tank died and floats up as it fades.
    // Every spot is found by its shape; one missing skips the group and the game keeps its own numbers.
    const DAMAGE_RESET_MS = 1000;
    const DAMAGE_ROLL_MS = 200;
    const DAMAGE_HEAT_FULL = 2000;
    const DAMAGE_POP = 0.3;
    const DAMAGE_POP_MS = 170;
    const DAMAGE_POP_KILL = 0.7;
    const DAMAGE_POP_KILL_MS = 380;
    // part 3a: a crit flashes the game's crit orange and pops bigger; each 1000 passed pops bigger still with a white flash;
    // the number grows with the total, up to 1.4 times from 2000 on
    const DAMAGE_POP_CRIT = 0.5;
    const DAMAGE_POP_CRIT_MS = 220;
    const DAMAGE_CRIT_FLASH_MS = 150;
    const DAMAGE_MILESTONE = 1000;
    const DAMAGE_POP_MILESTONE = 0.6;
    const DAMAGE_POP_MILESTONE_MS = 320;
    const DAMAGE_MILESTONE_FLASH_MS = 120;
    const DAMAGE_GROW = 0.4;
    const DAMAGE_GROW_FULL = 2000;
    // part 3c: heals add up the same way, in the game's heal green (0x05D118, TMn's d120_1) with no heat, growth or milestones;
    // a heal crit flashes the game's heal crit blue (0x5BB5F6, a120_1)
    const HEAL = [0.0196, 0.8196, 0.0941] as const;
    const HEAL_CRIT = [0.3569, 0.7098, 0.9647] as const;
    // part 3d: a damage total that beats the best total of this battle turns gold (#ffc83d), pops like a milestone and shows
    // BEST after the number. The best is kept on the battle's World (the handler's own world getter), which the game makes new
    // for each battle (the battle model's load method builds it), so it starts again with every battle and needs no timer.
    const GOLD = [1, 0.7843, 0.2392] as const;
    const DAMAGE_BEST_TEXT = '  BEST';
    // part 3e: kills that come within DAMAGE_SHOT_MS of the first are one shot (a splash, or a cone's tick); the game's event has
    // no shot number, and the kills of one shot arrive together. Only the last kill's number gets x2 (x3...) after the total: the
    // times sign if the number's font has it, else a plain x, else nothing (owner 2026-12-08: one tag per shot). All the shot's
    // numbers pop together, the kill pop plus DAMAGE_POP_MULTI_STEP for each extra kill, with a short white flash.
    const DAMAGE_SHOT_MS = 50;
    const DAMAGE_POP_MULTI_STEP = 0.3;
    const DAMAGE_POP_MULTI_MS = 420;
    const DAMAGE_MULTI_FLASH_MS = 120;
    // The assist mark (part 3f), on the game's own rule (the wiki's "Participation in destruction", and the hint in its reward
    // table): in team modes, an enemy destroyed by a teammate within a set time after the player's last damage on it is his
    // assist, not when it self-destructs. The time depends on the weapon (the wiki's table, below, by the plain turret name).
    // The player's own kill flag comes after the enemy's death (1 to 120 ms in the owner's battles of 2026-12-08), so the mark
    // waits ASSIST_WAIT_MS (my margin) for it. The look is my choice, approved by the owner: the number comes back purple
    // (#b77bff) with ASSIST, pops, stays 1.3 s and floats up where the tank died.
    const ASSIST_TIMES: Readonly<Record<string, number>> = {
        firebird: 5000, freeze: 1000, isida: 3000, tesla: 2000, hammer: 1000, twins: 3000,
        ricochet: 3000, vulcan: 500, smoky: 3000, striker: 3000, thunder: 3000, tsunami: 3000,
        scorpion: 3000, magnum: 5000, railgun: 3000, gauss: 5000, shaft: 5000, terminator: 3000,
    };
    const ASSIST_WAIT_MS = 300;
    const DAMAGE_POP_ASSIST = 0.5;
    const DAMAGE_POP_ASSIST_MS = 300;
    const ASSIST = [0.7176, 0.4824, 1] as const;
    const DAMAGE_ASSIST_TEXT = '  ASSIST';

    function patchDamageTotal(code: string): readonly Edit[] | null {
        const skip = (what: string): null => {
            warn(`${LOG} could not find the damage number's ${what} in this bundle, damage-total hook skipped`);
            return null;
        };
        // The extras (part 3: the crit spark, the size with the total, the 1000 pops, the heal total, the best, the multi-kill tag
        // and the assist mark), all in while kasp_dmgextras is on (read at start). Off, the total is part 2's alone; the heat
        // colours stay (they have their own choice).
        const extras = isOn('kasp_dmgextras');
        const named = code.indexOf('callableName="showEffect"');
        if (named < 0 || code.indexOf('callableName="showEffect"', named + 1) >= 0) return skip('handler');
        const from = Math.max(0, code.lastIndexOf('callableName=', named - 1), named - 3000);
        const handlers = [
            ...code
                .slice(from, named + 25)
                .matchAll(
                    /function\(([\w$]+),([\w$]+)\)\{if\(!\1\.[\w$]+\)return [\w$]+;var ([\w$]+)=function\([\w$]+,[\w$]+,([\w$]+),[\w$]+,[\w$]+,[\w$]+\)\{[^]*?switch\(\4\.([\w$]+)\)\{case 0:[\w$]+=[\w$]+\?new ([\w$]+)\([^]*?\}\(0,\2\.([\w$]+),\2\.([\w$]+),\2\.[\w$]+,\2\.([\w$]+),\2\.[\w$]+\)(,([\w$]+)=)function\([\w$]+,([\w$]+)\)\{return 20===\12\?[^{}]*\}\(\1,\3\.([\w$]+)\)\.[\w$]+\(\);(\11\.([\w$]+)\()[^]*?(,\1\.[\w$]+\(\)\.[\w$]+\(\11\))\}\([\w$]+,[\w$]+\),[\w$]+\}\)\.callableName="showEffect"/g,
                ),
        ];
        const handler = handlers[0];
        if (handler === undefined || handlers.length !== 1) return skip('handler');
        // the handler t, the event n, the look i, the kind's number k3_1, the look class, the amount b11y_1, the kind a11y_1, the
        // kill flag d11y_1, ",r=", the number r, the size field h11y_1, "r.r11z(", the start method r11z and ",t.ezf().tzc(r)"
        const [, tank, event, look, , ordinal, lookClass, amount, kind, kill, declare, num, , size, start, startName, add] = handler;
        if (!tank || !event || !look || !ordinal || !lookClass || !amount || !kind || !kill || !declare || !num || !size || !start || !startName || !add) return skip('handler');
        // the crit flag c11y_1, the event's field between the kind and the kill: (0,n.b11y_1,n.a11y_1,n.c11y_1,n.d11y_1,...)
        const crits = new RegExp(String.raw`\}\(0,${escapeName(event)}\.${escapeName(amount)},${escapeName(event)}\.${escapeName(kind)},${escapeName(event)}\.([\w$]+),${escapeName(event)}\.${escapeName(kill)},`).exec(handler[0]);
        const crit = crits?.[1];
        if (!crit) return skip('crit flag');
        // the handler's world getter: ",t.ezf().tzc(r)"
        const world = /^,[\w$]+\.([\w$]+)\(\)\./.exec(add)?.[1];
        if (!world) return skip('world');
        // The assist mark's two spots; when one is not found the assist mark is left out with a warning and the damage total stays.
        // The tank's death: the game's death sound and explosion listen to its tank-killed event on the tank
        //   ...yx("deathSoundPool")...}).callableName="onTankKilled",r);e.szf(wj(QLt),0,!1,u)}
        // and right after the showEffect handler, the handler u is registered the same way: ,r);e.szf(wj(Xut),0,!1,u); our death
        // listener goes in there, with the tank's component (this) and u, which the game calls with an event alone.
        const deaths = [...code.matchAll(/"deathSoundPool"[^]{0,400}?callableName="onTankKilled",[\w$]+\);[\w$]+\.([\w$]+)\(([\w$]+)\(([\w$]+)\),0,!1,[\w$]+\)\}/g)];
        const registered = /^,[\w$]+\);([\w$]+)\.([\w$]+)\(([\w$]+)\([\w$]+\),0,!1,([\w$]+)\);/.exec(code.slice(named + 'callableName="showEffect"'.length));
        const died = deaths[0];
        const unit = /^function\([\w$]+,[\w$]+\)\{if\(![\w$]+\.[\w$]+\)return ([\w$]+);/.exec(handler[0])?.[1];
        // Whether the battle is a team one: the scoreboard's updates come in a deathmatch form (_changeUserStat_userStatCodec,
        // _refreshUsersStat_usersStatCodec) and a team form (_changeUserStat_usersStatCodec, _refreshUsersStat_userStatCodec, both
        // with the team); the list's refresh comes at each battle's start. Each is read into a variable and handed on with
        // ";this.<model method>(" right after, where window.__kaspTeam is set.
        const stats: { readonly at: number; readonly team: boolean }[] = [];
        for (const codec of ['_changeUserStat_userStatCodec', '_changeUserStat_usersStatCodec', '_refreshUsersStat_usersStatCodec', '_refreshUsersStat_userStatCodec']) {
            const found = [...code.matchAll(new RegExp(String.raw`var ([\w$]+)=function\([\w$]+\)\{var [\w$]+=[\w$]+\.[\w$]+;if\(null!=[\w$]+\)return [\w$]+;[\w$]+\("${codec}"\)\}\(this\)\.[\w$]+\([\w$]+\)`, 'g'))];
            const read = found[0];
            const handed = read === undefined ? -1 : code.indexOf(';this.', read.index + read[0].length);
            if (read === undefined || found.length !== 1 || !read[1] || handed < 0 || handed - (read.index + read[0].length) > 400) break;
            stats.push({ at: handed + 1, team: codec === '_changeUserStat_usersStatCodec' || codec === '_refreshUsersStat_userStatCodec' });
        }
        const assist =
            died === undefined || deaths.length !== 1 || registered === null || !unit || registered[2] !== died[1] || registered[3] !== died[2] || stats.length !== 4
                ? null
                : {
                      at: named + 'callableName="showEffect"'.length + registered[0].length - 1,
                      length: 0,
                      text: `,${registered[1]}.${registered[2]}(${registered[3]}(${died[3]}),0,!1,function(T,H){return function(E){return kaspDmgDied(T,H,E),${unit}}}(this,${registered[4]}))`,
                  };
        if (extras && assist === null) warn(`${LOG} could not find the tank's death event or the scoreboard updates in this bundle, the assist mark is left out`);
        const at = from + handler.index;
        // the "," of ",r=function(t,n){return 20==="
        const declareAt = at + handler[0].indexOf(`)${declare}function(`, handler[0].indexOf(`(0,${event}.${amount},`)) + 1;
        const startAt = at + handler[0].indexOf(`;${start}`) + 1;
        const addAt = at + handler[0].lastIndexOf(`${add}}(`);
        // the look class: function Yut(t,n,i,r){r=r===Ij?1:r,this.f11y_1=t,this.g11y_1=n,this.h11y_1=i,this.i11y_1=r}
        const looks = [
            ...code.matchAll(
                new RegExp(
                    String.raw`function ${escapeName(lookClass)}\(([\w$]+),([\w$]+),([\w$]+),([\w$]+)\)\{\4=\4===[\w$]+\?1:\4,this\.([\w$]+)=\1,this\.([\w$]+)=\2,this\.${escapeName(size)}=\3,this\.[\w$]+=\4\}`,
                    'g',
                ),
            ),
        ];
        const lookMade = looks[0];
        if (lookMade === undefined || looks.length !== 1) return skip('look');
        const [, , , , , text, colour] = lookMade;
        // the number object's start method and its text object (function Hut(t){var n=t.h11z_1;...yx("damageText")})
        const starts = [...code.matchAll(new RegExp(String.raw`\.${escapeName(startName)}=function\(([\w$]+),([\w$]+),([\w$]+)\)\{`, 'g'))];
        const texts = [...code.matchAll(/function ([\w$]+)\(([\w$]+)\)\{var ([\w$]+)=\2\.([\w$]+);if\(null!=\3\)return \3;[\w$]+\("damageText"\)\}/g)];
        const startMade = starts[0];
        const textMade = texts[0];
        if (startMade === undefined || starts.length !== 1 || textMade === undefined || texts.length !== 1) return skip('number object');
        const [, accessor, , , label] = textMade;
        if (!accessor || !label) return skip('number object');
        const times = new RegExp(
            String.raw`this\.([\w$]+)=0,this\.([\w$]+)=[\w$]+\([^()]*\),this\.([\w$]+)=-[\w$]+\([^()]*\),${escapeName(accessor ?? '')}\(this\)\.([\w$]+)\(${escapeName(startMade[3] ?? '')}\.${escapeName(text ?? '')}\),` +
                String.raw`${escapeName(accessor ?? '')}\(this\)\.([\w$]+)=[\w$]+\.${escapeName(colour ?? '')},this\.([\w$]+)=\.33\*[\w$]+\.[\w$]+,this\.([\w$]+)=1\.7\*[\w$]+\.[\w$]+,this\.([\w$]+)=2\*[\w$]+\.[\w$]+\}`,
        ).exec(code.slice(startMade.index, startMade.index + 1200));
        if (times === null) return skip('times');
        // the age l11z_1, the drifts m11z_1 and n11z_1, the text setter d69, the colour field a68_1, the rise end o11z_1, the fade
        // start p11z_1 and the end q11z_1
        const [, age, driftX, driftY, setText, colourField, rise, fadeFrom, fadeTo] = times;
        const drifts = [driftX, driftY].map((drift) => {
            const found = [...code.matchAll(new RegExp(String.raw`this\.${escapeName(age ?? '')}\*this\.${escapeName(drift ?? '')}\)`, 'g'))];
            return found.length === 1 ? found[0] : undefined;
        });
        if (drifts.some((found) => found === undefined) || !new RegExp(String.raw`this\.${escapeName(age ?? '')}<this\.${escapeName(rise ?? '')}\?3\.33:1`).test(code)) return skip('drift');

        // The per-frame method (the one with the fast rise's 3.33): our numbers follow their tank there, and roll and pop.
        const frames = [...code.matchAll(new RegExp(String.raw`=function\([\w$]+,[\w$]+,[\w$]+\)\{[^{}]*?this\.${escapeName(age ?? '')}<this\.${escapeName(rise ?? '')}\?3\.33:1`, 'g'))];
        const frame = frames[0];
        if (frame === undefined || frames.length !== 1) return skip('per-frame method');
        // the start method copies the hit spot into its own: this.k11z_1.k26(t),this.l11z_1=0
        const copies = new RegExp(String.raw`this\.([\w$]+)\.([\w$]+)\(${escapeName(startMade[1] ?? '')}\),this\.${escapeName(age ?? '')}=0,`).exec(code.slice(startMade.index, startMade.index + 1200));
        if (copies === null) return skip('spot');
        const [, spot, copy] = copies;
        // the hit spot is the turret's own position, which the game moves every frame:
        //   function(t){var n=t.y11x_1;if(null!=n)return n;yx("weaponSkin")}(t).f11z().t35_1
        const skins = [...code.slice(at, at + handler[0].length).matchAll(/var ([\w$]+)=[\w$]+\.([\w$]+);if\(null!=\1\)return \1;[\w$]+\("weaponSkin"\)\}\([\w$]+\)\.([\w$]+)\(\)\.([\w$]+),/g)];
        const skin = skins[0];
        if (skin === undefined || skins.length !== 1) return skip('turret spot');
        const [, , skinField, root, position] = skin;
        // the text's set method lays the glyphs out at its scale (j68_1, its size over the font's) and sizes its box from it, so
        // the box stays centred; it skips the work when the text is the one it has (i68_1):
        //   .d69=function(t){var n,i,r=(...);r!==this.i68_1&&(...var w=i*t.j68_1,d=u*t.j68_1;switch(...)...,this.i68_1=r))}
        const sets = [...code.matchAll(new RegExp(String.raw`\.${escapeName(setText ?? '')}=function\(([\w$]+)\)\{var [^;]*;([\w$]+)!==this\.([\w$]+)&&\(`, 'g'))];
        const textSet = sets[0];
        const scales = textSet === undefined ? null : /var [\w$]+=[\w$]+\*[\w$]+\.([\w$]+),[\w$]+=[\w$]+\*[\w$]+\.\1;switch/.exec(code.slice(textSet.index, textSet.index + 1500));
        if (textSet === undefined || sets.length !== 1 || scales === null) return skip('text scale');
        const cached = textSet[3];
        const scale = scales[1];
        // the text's font and its glyph table, which the set method reads with no check (a letter the font lacks would throw):
        //   var a=a_(n,_),h=t.w67_1.w64_1,c=h_(a),f=h.c65_1[c];fj(t,i+f.h65_1,...)
        const glyphs = /var [\w$]+=[\w$]+\([\w$]+,[\w$]+\),([\w$]+)=[\w$]+\.([\w$]+)\.([\w$]+),[\w$]+=[\w$]+\([\w$]+\),[\w$]+=\1\.([\w$]+)\[/.exec(code.slice(textSet.index, textSet.index + 1500));
        if (glyphs === null) return skip('glyphs');
        const [, , fontField, metrics, table] = glyphs;
        // the text's colour as the game draws it: tf(..., c.l2r_1, c.m2r_1, c.n2r_1, c.o2r_1*alpha), red, green, blue from 0 to 1
        const channels = [
            ...code.matchAll(
                new RegExp(String.raw`\.${escapeName(colourField ?? '')}\.([\w$]+),[\w$.]+\.${escapeName(colourField ?? '')}\.([\w$]+),[\w$.]+\.${escapeName(colourField ?? '')}\.([\w$]+),[\w$.]+\.${escapeName(colourField ?? '')}\.[\w$]+\*`, 'g'),
            ),
        ];
        const drawn = channels[0];
        if (drawn === undefined || channels.length !== 1) return skip('colour');
        const [, red, green, blue] = drawn;

        // kaspDmgHit: a damage hit (or a heal) within DAMAGE_RESET_MS of the last one of the same kind on this tank adds to its live number and gives it back
        // (the game then makes none); otherwise it starts the total and asks for a size 20 number. kaspDmgNew marks a new number
        // as ours (or not), keeps it as the tank's live one, keeps its turret's position to follow and its text's own scale, and
        // starts its roll from 0. kaspDmgKeep moves the fade start to 1 s after now (1.3 s for a kill). kaspDmgSet starts a roll
        // to the new total over DAMAGE_ROLL_MS and a pop, and colours the number: the game's red for a kill (which also stops
        // following, so the number floats up from where the tank died), otherwise heat (the picked palette's first colour at
        // 0, its second at half of DAMAGE_HEAT_FULL, its third from it on), on the number's own copy of the game's colour, so the game's shared colours never
        // change. The pop is the biggest of this hit's: DAMAGE_POP, DAMAGE_POP_CRIT for a crit, DAMAGE_POP_MILESTONE when the
        // total passes a multiple of DAMAGE_MILESTONE (once per multiple), DAMAGE_POP_KILL for a kill, each with its own time. A
        // crit flashes the game's crit orange for DAMAGE_CRIT_FLASH_MS, a milestone white for DAMAGE_MILESTONE_FLASH_MS, on a
        // second copy of the colour (kaspF); a flash always ends before its pop. The number grows with the total, by DAMAGE_GROW
        // at DAMAGE_GROW_FULL and on. kaspDmgFrame, in the per-frame method while a roll or a pop is on, writes the text when its
        // whole number or its scale changes (the grow times the pop, which eases back over the pop's time), and puts the heat
        // or kill colour back when a flash ends. A number of ours the game reuses for its own (one left in the middle of a pop,
        // at a battle's end) gets its own scale back. kaspDmgTail builds the text after the number (the game's extra text, the
        // shot's x2 and BEST, each only when the font has all its letters); kaspDmgShot groups the kills of one shot, tags the
        // last one and pops and flashes them all. The assist: kaspDmgHit counts the player's damage on an enemy in its present
        // life and notes his kill flag; kaspDmgDied, on its death in a team battle, within his turret's time (ASSIST_TIMES) of his
        // last hit and by a weapon (no self-destruct), waits ASSIST_WAIT_MS for his kill flag, and with none kaspDmgAssist turns
        // its number (kaspDmgTurn): the live one, or a new one asked of the game's own number handler with a stand-in event when
        // it already faded. kaspDmgBy reads the killing weapon from the death event ("" when it names none).
        const amountOf = `+(""+N.${amount})`;
        // The heat colours the player picked (kasp_dmgheat, read at start): each channel goes in a straight line from the first
        // colour to the second over the first half of the heat, then to the third.
        const [cold, warm, hot] = DAMAGE_HEATS[damageHeatId(choice('kasp_dmgheat'))];
        const part = (hex: string, channel: number): number => parseInt(hex.slice(1 + 2 * channel, 3 + 2 * channel), 16) / 255;
        const n = (x: number): number => Math.round(x * 10000) / 10000;
        const ramp = (channel: number): string => {
            const [c0, c1, c2] = [cold, warm, hot].map((hex) => part(hex, channel)) as [number, number, number];
            return `H<.5?${n(c0)}+${n(2 * (c1 - c0))}*H:${n(2 * c1 - c2)}+${n(2 * (c2 - c1))}*H`;
        };
        const heat =
            `var H=Math.min(1,S/${DAMAGE_HEAT_FULL}),C=L.kaspC||(L.kaspC=Object.assign(Object.create(Object.getPrototypeOf(I.${colour})),I.${colour}));` +
            `E?(C.${red}=${HEAL[0]},C.${green}=${HEAL[1]},C.${blue}=${HEAL[2]}):L.kaspGold?(C.${red}=${GOLD[0]},C.${green}=${GOLD[1]},C.${blue}=${GOLD[2]}):(C.${red}=${ramp(0)},C.${green}=${ramp(1)},C.${blue}=${ramp(2)}),L.kaspBase=C`;
        const helpers =
            `function kaspDmgKeep(L,K){L.${fadeFrom}=Math.max(L.${age},L.${rise})+(K?1.3:1),L.${fadeTo}=L.${fadeFrom}+.3,L.kaspKill=!!K}` +
            `function kaspDmgValue(L){var D=(performance.now()-L.kaspRollAt)/${DAMAGE_ROLL_MS};return D>=1?L.kaspTo:L.kaspFrom+(L.kaspTo-L.kaspFrom)*D}` +
            `function kaspDmgHas(J,X){var G=J.${fontField}.${metrics}.${table};for(var i=0;i<X.length;i++)if(!G[X.charCodeAt(i)])return!1;return!0}` +
            `function kaspDmgClose(Z,W){var O=Z.kaspOpen;if(O)for(var i=O.length;i--;){var U=O[i];W-U.kaspAt>${DAMAGE_RESET_MS}&&(0===U.kaspKind&&(Z.kaspBest=Math.max(Z.kaspBest||0,U.kaspSum)),O.splice(i,1))}}` +
            `function kaspDmgTail(L){var J=L.${label},X=L.kaspE,M=L.kaspMulti;` +
            `if(L.kaspAssist)return L.kaspX=kaspDmgHas(J,${JSON.stringify(DAMAGE_ASSIST_TEXT)})?${JSON.stringify(DAMAGE_ASSIST_TEXT)}:"",void 0;` +
            `M>1&&(kaspDmgHas(J,"  \u00d7"+M)?X+="  \u00d7"+M:kaspDmgHas(J,"  x"+M)&&(X+="  x"+M));` +
            `L.kaspGold&&kaspDmgHas(J,${JSON.stringify(DAMAGE_BEST_TEXT)})&&(X+=${JSON.stringify(DAMAGE_BEST_TEXT)});L.kaspX=X}` +
            `function kaspDmgShot(Z,L,W){var P=Z.kaspShot;null!=P&&W-Z.kaspShotAt<=${DAMAGE_SHOT_MS}?P.push(L):(Z.kaspShot=P=[L],Z.kaspShotAt=W);` +
            `var K=P.length;if(K>1)for(var i=0;i<K;i++){var U=P[i],F=U.kaspF;U.kaspMulti=i===K-1?K:0,kaspDmgTail(U),U.kaspShown=null,` +
            `U.kaspPopAt=W,U.kaspPop=!0,U.kaspAmp=${DAMAGE_POP_KILL}+${DAMAGE_POP_MULTI_STEP}*(K-1),U.kaspMs=${DAMAGE_POP_MULTI_MS},` +
            `U.kaspFlashTo=W+${DAMAGE_MULTI_FLASH_MS},F.${red}=F.${green}=F.${blue}=1,U.${label}.${colourField}=F}}` +
            `function kaspDmgSet(L,S,I,N){var W=performance.now(),E=1===N.${kind}.${ordinal},Q=${extras ? `E?0:Math.floor(S/${DAMAGE_MILESTONE})` : '0'},M=Q>L.kaspMile,` +
            `Z=E?null:L.kaspT.${world}(),B=Z?Z.kaspBest||0:0,G=${extras ? '!E&&!L.kaspGold&&B>0&&S>B' : '!1'},` +
            `F=L.kaspF||(L.kaspF=Object.assign(Object.create(Object.getPrototypeOf(I.${colour})),I.${colour}));` +
            `L.kaspFrom=L.kaspRoll?kaspDmgValue(L):L.kaspTo,L.kaspTo=S,G&&(L.kaspGold=!0),L.kaspE=I.${text}.slice((""+N.${amount}).length),kaspDmgTail(L),` +
            `L.kaspRollAt=L.kaspPopAt=W,L.kaspRoll=L.kaspPop=!0,L.kaspShown=null,L.kaspGrow=${extras ? `E?1:1+${DAMAGE_GROW}*Math.min(1,S/${DAMAGE_GROW_FULL})` : '1'},` +
            `L.kaspAmp=N.${kill}?${DAMAGE_POP_KILL}:M||G?${DAMAGE_POP_MILESTONE}:${extras ? `N.${crit}?${DAMAGE_POP_CRIT}:` : ''}${DAMAGE_POP},` +
            `L.kaspMs=N.${kill}?${DAMAGE_POP_KILL_MS}:M||G?${DAMAGE_POP_MILESTONE_MS}:${extras ? `N.${crit}?${DAMAGE_POP_CRIT_MS}:` : ''}${DAMAGE_POP_MS};` +
            `M?(L.kaspMile=Q,L.kaspFlashTo=W+${DAMAGE_MILESTONE_FLASH_MS},F.${red}=F.${green}=F.${blue}=1):` +
            (extras ? `N.${crit}&&(L.kaspFlashTo=W+${DAMAGE_CRIT_FLASH_MS},E?(F.${red}=${HEAL_CRIT[0]},F.${green}=${HEAL_CRIT[1]},F.${blue}=${HEAL_CRIT[2]}):(F.${red}=1,F.${green}=.471,F.${blue}=0));` : '0;') +
            `if(N.${kill})L.kaspBase=I.${colour},L.kaspSrc=null;else{${heat}}L.${label}.${colourField}=W<L.kaspFlashTo?F:L.kaspBase;` +
            `if(Z){var O=Z.kaspOpen||(Z.kaspOpen=[]),X=O.indexOf(L.kaspT);N.${kill}?(Z.kaspBest=Math.max(B,S),X>=0&&O.splice(X,1)${extras ? ',kaspDmgShot(Z,L,W)' : ''}):X<0&&O.push(L.kaspT)}}` +
            `function kaspDmgFrame(L){var J=L.${label},W=performance.now(),V=L.kaspRoll?kaspDmgValue(L):L.kaspTo,S=Math.round(V),` +
            `D=(W-L.kaspPopAt)/L.kaspMs,K=L.kaspGrow*(L.kaspPop&&D<1?1+L.kaspAmp*Math.pow(1-D,3):1);` +
            `V===L.kaspTo&&(L.kaspRoll=!1),D>=1&&(L.kaspPop=!1),L.kaspFlashTo&&W>=L.kaspFlashTo&&(L.kaspFlashTo=0,J.${colourField}=L.kaspBase),K!==L.kaspScale&&(L.kaspScale=K,J.${scale}=L.kaspJ*K,J.${cached}=null),` +
            `(S!==L.kaspShown||null===J.${cached})&&(L.kaspShown=S,J.${setText}(""+S+L.kaspX))}` +
            `function kaspDmgTurn(L,S,W){var J=L.${label},C=L.kaspA||(L.kaspA=Object.assign(Object.create(Object.getPrototypeOf(J.${colourField})),J.${colourField}));` +
            `L.kaspFrom=L.kaspRoll?kaspDmgValue(L):L.kaspTo,L.kaspTo=S,L.kaspRollAt=L.kaspPopAt=W,L.kaspRoll=L.kaspPop=!0,L.kaspShown=null,` +
            `L.kaspAmp=${DAMAGE_POP_ASSIST},L.kaspMs=${DAMAGE_POP_ASSIST_MS},L.kaspGrow=1+${DAMAGE_GROW}*Math.min(1,S/${DAMAGE_GROW_FULL}),` +
            `L.kaspGold=!1,L.kaspMulti=0,L.kaspE="",L.kaspAssist=!0,kaspDmgTail(L),C.${red}=${ASSIST[0]},C.${green}=${ASSIST[1]},C.${blue}=${ASSIST[2]},` +
            `L.kaspBase=C,L.kaspFlashTo=0,J.${colourField}=C,L.kaspSrc=null,kaspDmgKeep(L,1),null!=L.kaspT&&L.kaspT.kaspL===L&&(L.kaspT.kaspL=null)}` +
            `function kaspDmgAssist(T,S,H,W){var L=T.kaspL;if(null!=L&&L.kaspT===T&&W-T.kaspAt<=${DAMAGE_RESET_MS})return kaspDmgTurn(L,S,W),void 0;` +
            `if(H&&null!=T.kaspKindObj)try{var N={kaspAssist:!0,kaspS:S};N.${amount}=0,N.${kind}=T.kaspKindObj,N.${crit}=!1,N.${kill}=!1,H(N)}catch(e){}}` +
            `function kaspDmgBy(E){try{for(var k in E){var v=E[k];if(v&&"object"==typeof v&&/^[A-Z][A-Z0-9_]+$/.test(String(v)))return String(v)}}catch(e){}return""}` +
            `function kaspDmgDied(T,H,E){var W=performance.now(),N=T.kaspLifeN,S=T.kaspLife,G=W-T.kaspLifeAt,P=window.__kaspTurret,Q=P?P.plain:"",B=kaspDmgBy(E),` +
            `M=Object.prototype.hasOwnProperty.call(${JSON.stringify(ASSIST_TIMES)},Q)?${JSON.stringify(ASSIST_TIMES)}[Q]:0;T.kaspLifeN=0,T.kaspLife=0;` +
            `if(!(N>0)||!window.__kaspTeam||!(G<=${Math.max(...Object.values(ASSIST_TIMES))}))return;` +
            `if(!M||""===B||!(G<=M))return;setTimeout(function(){W-T.kaspKillAt<=${ASSIST_WAIT_MS}||kaspDmgAssist(T,S,H,performance.now())},${ASSIST_WAIT_MS})}` +
            `function kaspDmgHit(T,N,I){if(N.kaspAssist)return I.${size}=20,null;var O=N.${kind}.${ordinal};if(0!==O${extras ? '&&1!==O' : ''})return null;var A=${amountOf};if(!(A>=0))return null;` +
            `var W=performance.now(),L=T.kaspL;` +
            `0===O&&(T.kaspKindObj=N.${kind},N.${kill}?T.kaspKillAt=W:(T.kaspLife=(T.kaspLife||0)+A,T.kaspLifeN=(T.kaspLifeN||0)+1,T.kaspLifeAt=W));0===O&&kaspDmgClose(T.${world}(),W);if(null!=L&&L.kaspT===T&&T.kaspKind===O&&W-T.kaspAt<=${DAMAGE_RESET_MS})return T.kaspSum+=A,T.kaspAt=W,` +
            `kaspDmgKeep(L,N.${kill}),kaspDmgSet(L,T.kaspSum,I,N),N.${kill}&&(T.kaspL=null),L;return T.kaspSum=A,T.kaspAt=W,T.kaspKind=O,T.kaspL=null,I.${size}=20,null}` +
            `function kaspDmgNew(T,N,R,I){R.kaspT=(0===N.${kind}.${ordinal}${extras ? `||1===N.${kind}.${ordinal}` : ''})&&${amountOf}>=0?T:null;if(null!=R.kaspT){var G=T.${skinField};` +
            `T.kaspL=N.${kill}||N.kaspAssist?null:R,R.kaspSrc=null!=G?G.${root}().${position}:null,null==R.kaspJ&&(R.kaspJ=R.${label}.${scale}),R.kaspScale=1,` +
            `R.kaspTo=0,R.kaspRoll=!1,R.kaspMile=0,R.kaspFlashTo=0,R.kaspGold=!1,R.kaspMulti=0,R.kaspAssist=!1,kaspDmgKeep(R,N.${kill}),` +
            `N.kaspAssist?kaspDmgTurn(R,N.kaspS,performance.now()):kaspDmgSet(R,T.kaspSum,I,N)}` +
            `else if(null!=R.kaspJ&&1!==R.kaspScale){var J=R.${label};J.${scale}=R.kaspJ,J.${cached}=null,J.${setText}(I.${text}),R.kaspScale=1}}`;
        // our numbers stop drifting after the fast rise; a kill's number rises during its fade
        const lift = `(this.kaspKill&&this.${age}>this.${fadeFrom}?2*(this.${age}-this.${fadeFrom}):0)`;
        const freeze = (drift: string, up: boolean): string =>
            `(null!=this.kaspT?Math.min(this.${age},this.${rise})${up ? `+${lift}` : ''}:this.${age})*this.${drift})`;
        return [
            { at: lookMade.index, length: 0, text: helpers },
            { at: declareAt + 1, length: 0, text: `kaspR=kaspDmgHit(${tank},${event},${look}),` },
            { at: declareAt + declare.length, length: 0, text: `null!=kaspR?kaspR:` },
            { at: startAt, length: 0, text: 'null==kaspR&&(' },
            { at: addAt, length: 0, text: `,kaspDmgNew(${tank},${event},${num},${look})` },
            { at: addAt + add.length, length: 0, text: ')' },
            {
                at: frame.index + frame[0].indexOf('{') + 1,
                length: 0,
                text: `null!=this.kaspT&&(null!=this.kaspSrc&&this.${spot}.${copy}(this.kaspSrc),(this.kaspRoll||this.kaspPop)&&kaspDmgFrame(this)),`,
            },
            ...drifts.map((found, i) => ({ at: found?.index ?? 0, length: found?.[0].length ?? 0, text: freeze([driftX, driftY][i] ?? '', i === 1) })),
            ...(assist === null || !extras
                ? []
                : [
                      assist,
                      ...stats.map(({ at, team }) => ({ at, length: 0, text: `window.__kaspTeam=${team ? '!0' : '!1'};` })),
                  ]),
        ];
    }

    // The bundle with every hook that could be added, and the labels of those hooks.
    function patchBundle(code: string): { readonly code: string; readonly hooked: string[]; readonly slowest: string } {
        let privateChat: ReturnType<typeof patchPrivateChat> = null;
        // Each patch reads the game's original code and reports its edits as one group; they all go in together at the end.
        const groups: KaspEditGroup[] = [];
        // How long each patch took, for the time line: a patch runs right before its addGroup, so the time since the last addGroup
        // is its own (with the reading of a switched-off one counted in the next).
        const took: [string, number][] = [];
        let lastAt = performance.now();
        const addGroup = (label: string, edits: readonly Edit[] | null, needs?: readonly string[]): boolean => {
            const now = performance.now();
            took.push([label, now - lastAt]);
            lastAt = now;
            if (edits === null) return false;
            groups.push(needs === undefined ? { label, edits } : { label, edits, needs });
            return true;
        };
        for (const hook of HOOKS) addGroup(hook.label, patchClass(code, hook));
        // the combo manager's two speed edits (the garage loaded from the lobby's Combos window), only while it is on: with it off,
        // the game's class lookups and message handler stay the game's own
        if (isOn('kasp_combomanager')) {
            addGroup('class-hash', patchClassHash(code));
            addGroup('socket-slices', patchSocketSlices(code));
        }
        addGroup('mounted-turret', patchGarageItem(code));
        addGroup('user-id', patchUserId(code));
        // read only, nothing edited: listed with the hooks so the game update check sees when it can no longer be read
        const turrets = readTurretList(code);
        if (turrets !== null) {
            turretKinds = turrets;
            addGroup('turret-list', []);
        }
        addGroup('battle-files', patchBattleFiles(code));
        addGroup('settings-tab', patchSettingsTab(code));
        addGroup('battle-tab', patchBattleTab(code));
        addGroup('battle-tab-rows', patchBattleTabRows(code));
        addGroup('battle-tab-hover', patchBattleTabHover(code));
        addGroup('protection-colours', patchProtectionColours(code));
        addGroup('turret-colours', patchTurretColours(code));
        addGroup('augment-icons', patchAugmentIcons(code));
        addGroup('grenade-sounds', patchGrenadeThrow(code));
        addGroup('loading-videos', patchLoadingScreens(code));
        addGroup('far-sounds', patchFarSounds(code));
        addGroup('chat-translation', patchChat(code));
        addGroup('chat-tab-key', patchChatTabKey(code));
        addGroup('chat-times', patchChatTimes(code));
        addGroup('container-rewards', patchContainerRewards(code));
        addGroup('container-open', patchContainerOpen(code));
        addGroup('browser-tab-key', patchBrowserTabKey(code));
        addGroup('browser-fullscreen-key', patchBrowserFullscreenKey(code));
        if (isOn('kasp_shopquickbuy')) addGroup('shop-quick-buy', patchShopQuickBuy(code));
        if (isOn('kasp_showroom')) {
            const showroom = patchShowroom(code);
            // its two parts are among its own edits: they go in with it
            if (showroom !== null && addGroup('showroom', showroom.edits)) {
                addGroup('showroom-light', patchShowroomLight(code), ['showroom']);
                if (showroom.grenades) addGroup('showroom-grenades', [], ['showroom']);
                if (showroom.supplies) addGroup('showroom-supplies', [], ['showroom']);
            }
        }
        let lobby: { readonly names: KaspLobbyNames; drone: KaspLobbyDroneNames | null; pass: KaspLobbyPassNames | null } | null = null;
        if (isOn('kasp_lobby')) {
            const found = patchLobby(code);
            if (found !== null && addGroup('lobby', found.edits)) {
                lobby = { names: found.names, drone: null, pass: null };
                let names = found.names;
                if (isOn('kasp_lobbydrone')) {
                    const drone = patchLobbyDrone(code, names);
                    if (drone !== null && addGroup('lobby-drone', drone.edits, ['lobby'])) {
                        lobby.drone = drone.drone;
                        names = { ...names, drone: drone.drone };
                    }
                }
                // the pass edits nothing: it only reads names, and goes in with the lobby
                const pass = patchLobbyPass(code, names);
                if (pass !== null && addGroup('lobby-pass', [], ['lobby'])) {
                    lobby.pass = pass;
                    addGroup('lobby-hold', patchLobbyHold(code), ['lobby-pass']);
                }
            }
        }
        if (isOn('kasp_lobbyui')) {
            const found = patchPrivateChat(code);
            if (addGroup('private-chat', found?.edits ?? null)) privateChat = found;
            addGroup('chat-address', patchChatAddress(code));
            addGroup('lobby-modes', patchLobbyModes(code));
            addGroup('friends-over-lobby', patchFriendsOverLobby(code));
            addGroup('friends-invite', patchFriendsInvite(code));
            addGroup('answer-box-key', patchAnswerBoxKey(code));
        }
        if (isOn('kasp_combomanager') && addGroup('combos', patchCombos(code))) {
            // the garage's Combos tab, in the showroom's tab column only
            if (isOn('kasp_showroom')) addGroup('combo-tab', patchComboTab(code), ['combos']);
            addGroup('garage-tiles', patchGarageTiles(code), ['combos']);
        }
        if (isOn('kasp_showroom')) addGroup('garage-open', patchGarageOpen(code));
        addGroup('paint-count', patchPaintCount(code));
        addGroup('paint-colour', patchPaintColour(code));
        if (isOn('kasp_aimmark') && addGroup('aim-mark', patchAimMark(code))) {
            if (isOn('kasp_aimflash')) addGroup('aim-flash', patchAimFlash(code), ['aim-mark']);
        }
        if (isOn('kasp_dmgtotal')) addGroup('damage-total', patchDamageTotal(code));
        if (theme !== null) {
            const coloured = patchColours(code, theme);
            if (coloured.count > 0) addGroup(`game-colour (${coloured.count} colours, ${coloured.kept} kept styles)`, coloured.edits);
        }
        const joinedAt = performance.now();
        const joined = joinEdits(code, groups, (line) => warn(`${LOG} ${line}`));
        took.push(['joining the edits', performance.now() - joinedAt]);
        const slowest = took
            .filter(([, ms]) => ms >= 20)
            .sort((a, b) => b[1] - a[1])
            .map(([label, ms]) => `${label} ${Math.round(ms)}`)
            .join(', ');
        const went = new Set(joined.went);
        // the talks need both chat hooks: the one that takes the messages in and the one that picks the list on screen
        if (privateChat !== null && went.has('private-chat') && went.has('chat-times')) startPrivateChat(privateChat.fields, privateChat.feed);
        if (lobby !== null && went.has('lobby')) {
            lobbyNames = {
                ...lobby.names,
                ...(lobby.drone !== null && went.has('lobby-drone') ? { drone: lobby.drone } : {}),
                ...(lobby.pass !== null && went.has('lobby-pass') ? { pass: lobby.pass } : {}),
            };
        }
        return { code: joined.code, hooked: joined.went, slowest };
    }

    // An inline script runs while it is added, so its 10 MB of text can go right after.
    function runScript(script: HTMLScriptElement): void {
        (document.head || document.documentElement).appendChild(script);
        if (script.src === '') script.textContent = '';
    }

    // The first line of the edited game code. A browser runs none of a script that does not compile, so if this line has not run
    // once the script is added, our edits broke the game's code. The game update check's stand-in reads the same line
    // (scripts/game-update-check/lib.mjs, MARK_LINE): change both together.
    const GAME_RAN_MARK = 'window.__kaspGameRan=1;';

    // Runs the game's bundle, edited, once js/game_file.js has given its address (the network rule ran it in the bundle's place).
    // Whatever fails, the game still gets its code: its original file, by its own address (with ORIGINAL), when the download or the
    // edits failed, or when the edited code did not start (the safety net). The original never runs after the edited code has
    // started, even if that then throws: the game would start twice.
    async function loadBundle(src: string): Promise<void> {
        const script = document.createElement('script');
        const done: string[] = [];
        try {
            const res = await fetch(src + ORIGINAL, { signal: AbortSignal.timeout(BUNDLE_TIMEOUT_MS) });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const original = await res.text();
            injectorRecord.keyPictures = colouredKeys(original);
            const started = performance.now();
            let patched: ReturnType<typeof patchBundle>;
            try {
                patched = patchBundle(original);
            } finally {
                // the border list holds the game's whole file: let it go, also when a patch threw
                borders = null;
            }
            const took = Math.round(performance.now() - started);
            injectorRecord.hooks = patched.hooked;
            injectorRecord.patchMs = took;
            script.textContent = `${GAME_RAN_MARK}\n${patched.code}`;
            if (patched.hooked.includes('showroom')) showroomOn();
            if (lobbyNames !== null) lobbyOn(lobbyNames);
            if (patched.hooked.length > 0) done.push(`${LOG} hooks added to the game: ${patched.hooked.join(', ')}`);
            // with the parts that took 20 ms or more, slowest first, so a slow hook shows by name
            done.push(`${LOG} patching the game's code took ${took} ms${patched.slowest === '' ? '' : ` (in ms: ${patched.slowest})`}`);
        } catch (e: unknown) {
            warn(`${LOG} could not fetch the game bundle, starting it without the hook:`, e instanceof Error ? e.message : e);
            injectorRecord.original = true;
            script.src = src + ORIGINAL;
        }
        runScript(script);
        if (script.src !== '') return;
        if (window.__kaspGameRan === 1) {
            delete window.__kaspGameRan;
            for (const line of done) log(line);
            return;
        }
        error(`${LOG} the game's code did not start after our changes, so the game was started from its original file, without them`);
        gameEditsOff();
        injectorRecord.original = true;
        const original = document.createElement('script');
        original.src = src + ORIGINAL;
        runScript(original);
    }

    // The Augments tab draws an augment the player cannot see as a "?" card, but the game's own React data for that card still
    // holds its real name and rank, and the address of its picture. On request from augments.ts this copies those values, and
    // nothing else, onto each card of the row as data-kasp-card; it changes nothing in the game. React keeps a card's data on a property of its element, which the
    // isolated world cannot see, so only this world can read it. Nothing is printed: a card it cannot read just gets no attribute.
    const CARD_ROW_SELECTOR = dot(GAME_CLASS.cardRow);
    const CARD_ATTRIBUTE = 'data-kasp-card';
    const CARD_REQUEST = 'kasp:cards-request';
    const MAX_FIBER_DEPTH = 8;
    const MAX_CARD_NAME_LENGTH = 200;
    const RARITY_NAME = /^[A-Z_]{2,20}$/;
    const AUGMENT_CATEGORY = 'DEVICE';

    function isObject(value: unknown): value is Record<string, unknown> {
        return typeof value === 'object' && value !== null;
    }

    // The game's picture object has no readable address field, only methods, and their names are scrambled and change with the
    // game. So the address is taken from the one of the object's own methods (no arguments) that returns an address on the
    // game's server, found by what it returns and remembered per class. Only the object's class and its parent are looked at.
    const PICTURE_HOST = /(^|\.)tankionline\.com$/;
    const MAX_PICTURE_LENGTH = 500;
    const PICTURE_METHOD_DEPTH = 2;
    type PictureMethod = () => unknown;
    const pictureMethods = new WeakMap<object, PictureMethod>();

    const ABSOLUTE = /^[a-z][a-z\d+.-]*:/i;
    const RELATIVE_PICTURE = /^[\w./-]*\/[\w.-]+\.(?:webp|png|jpe?g|svg|gif)$/i;
    function asPictureUrl(value: unknown): string | null {
        if (typeof value !== 'string' || value.length > MAX_PICTURE_LENGTH) return null;
        try {
            // the live game gives whole addresses; the test server gives them from the page (../resources/537/.../image.webp)
            // a relative one only when it is a picture file's path, as any other text would read as an address on the page's host
            if (!ABSOLUTE.test(value) && !RELATIVE_PICTURE.test(value)) return null;
            const url = ABSOLUTE.test(value) ? new URL(value) : new URL(value, document.baseURI);
            return url.protocol === 'https:' && PICTURE_HOST.test(url.hostname) ? url.href : null;
        } catch {
            return null;
        }
    }

    function readPictureUrl(picture: unknown): string | null {
        if (!isObject(picture)) return null;
        const first: unknown = Object.getPrototypeOf(picture);
        if (!isObject(first)) return null;
        const known = pictureMethods.get(first);
        if (known !== undefined) {
            const url = asPictureUrl(Reflect.apply(known, picture, []));
            if (url !== null) return url;
        }
        let proto: unknown = first;
        for (let depth = 0; depth < PICTURE_METHOD_DEPTH && isObject(proto) && proto !== Object.prototype; depth++) {
            for (const name of Object.getOwnPropertyNames(proto)) {
                const method = Object.getOwnPropertyDescriptor(proto, name)?.value as unknown;
                if (name === 'constructor' || typeof method !== 'function' || method.length !== 0) continue;
                let url: string | null = null;
                try {
                    url = asPictureUrl(Reflect.apply(method as PictureMethod, picture, []));
                } catch {
                    // a method that throws is not the one
                }
                if (url !== null) {
                    pictureMethods.set(first, method as PictureMethod);
                    return url;
                }
            }
            proto = Object.getPrototypeOf(proto);
        }
        return null;
    }

    function fiberOf(element: Element): unknown {
        const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'));
        return key === undefined ? null : (element as unknown as Record<string, unknown>)[key];
    }

    // The left panel shows a bigger picture of the selected skin or colour than the card does. The game keeps the selected item's
    // model in the panel's components, and the model holds two picture objects of the same class: the card's picture and the big
    // one. So the big one is the other .webp on the object that holds the card's picture, the first such object found looking
    // outward from the panel. Only the selected card is asked, and nothing is remembered: a picture address alone does not say
    // which item it belongs to (every turret's XT skin has the same badge), so an answer kept from one item is wrong for another.
    // Only plain data fields are read, and the only method ever called is the picture method already found for the card's picture
    // class, on objects of that class.
    const PANEL_SELECTOR = '[class~="-backgroundImageContain"]';
    const MAX_PANEL_FIBERS = 25;
    const MAX_MODEL_DEPTH = 6;
    const MAX_MODEL_OBJECTS = 20000;
    const MAX_OWN_NAMES = 300;
    const WEBP_PATH = /\.webp$/;

    function pictureOf(value: unknown, proto: object, method: PictureMethod): string | null {
        if (!isObject(value) || Object.getPrototypeOf(value) !== proto) return null;
        try {
            return asPictureUrl(Reflect.apply(method, value, []));
        } catch {
            return null;
        }
    }

    // A breadth first look through what the panel's component holds, for the object that holds the card's picture.
    function findPreviewIn(start: object, proto: object, method: PictureMethod, address: string, budget: { left: number }): string | null {
        const seen = new Set<object>([start]);
        let level: object[] = [start];
        for (let depth = 0; level.length > 0 && depth <= MAX_MODEL_DEPTH; depth++) {
            const next: object[] = [];
            for (const holder of level) {
                if (budget.left-- <= 0) return null;
                const pictures: string[] = [];
                for (const name of Object.getOwnPropertyNames(holder).slice(0, MAX_OWN_NAMES)) {
                    const value = Object.getOwnPropertyDescriptor(holder, name)?.value as unknown;
                    if (!isObject(value)) continue;
                    const url = pictureOf(value, proto, method);
                    if (url !== null) pictures.push(url);
                    else if (!seen.has(value) && !(value instanceof Node) && !(value instanceof Window) && !ArrayBuffer.isView(value)) {
                        seen.add(value);
                        next.push(value);
                    }
                }
                if (!pictures.includes(address)) continue;
                const bigger = pictures.filter((url) => url !== address && WEBP_PATH.test(new URL(url).pathname));
                if (bigger.length === 1 && bigger[0] !== undefined) return bigger[0];
            }
            level = next;
        }
        return null;
    }

    function readPreviewUrl(icon: unknown): string | null {
        if (!isObject(icon)) return null;
        const proto: unknown = Object.getPrototypeOf(icon);
        if (!isObject(proto)) return null;
        const method = pictureMethods.get(proto);
        if (method === undefined) return null;
        const address = pictureOf(icon, proto, method);
        if (address === null) return null;
        const budget = { left: MAX_MODEL_OBJECTS };
        for (const panel of Array.from(document.querySelectorAll(PANEL_SELECTOR))) {
            let fiber = fiberOf(panel);
            for (let level = 0; level < MAX_PANEL_FIBERS && isObject(fiber); level++) {
                const model = fiber['stateNode'];
                if (isObject(model) && !(model instanceof Node)) {
                    const found = findPreviewIn(model, proto, method, address, budget);
                    if (found !== null) return found;
                }
                fiber = fiber['return'];
            }
        }
        return null;
    }

    function isCardProps(props: unknown): props is Record<string, unknown> & { name: string; isUnknown: boolean } {
        return isObject(props) && typeof props['name'] === 'string' && typeof props['isUnknown'] === 'boolean';
    }

    // The card component's own object always holds its latest props. React keeps two copies of every fiber and the element's
    // pointer can stay on the older one, so the fiber's props can belong to the item the element showed before (a card kept
    // from another turret, say). The element's own props point at the elements the component made, and each of those names
    // the component that made it, so the latest props are read from there; the fiber walk is only the fallback.
    function ownerCardProps(card: Element): Record<string, unknown> | null {
        const key = Object.keys(card).find((name) => name.startsWith('__reactProps$'));
        const hostProps: unknown = key === undefined ? null : (card as unknown as Record<string, unknown>)[key];
        const children = isObject(hostProps) ? hostProps['children'] : null;
        const made: unknown = Array.isArray(children) ? (children as unknown[]).find(isObject) : children;
        const owner = isObject(made) ? made['_owner'] : null;
        const instance = isObject(owner) ? owner['stateNode'] : null;
        const props = isObject(instance) ? instance['props'] : null;
        return isCardProps(props) ? props : null;
    }

    function fiberCardProps(card: Element): Record<string, unknown> | null {
        let fiber: unknown = fiberOf(card);
        for (let depth = 0; depth < MAX_FIBER_DEPTH && isObject(fiber); depth++) {
            const props = fiber['memoizedProps'];
            if (isCardProps(props)) return props;
            fiber = fiber['return'];
        }
        return null;
    }

    // The values of the card component that holds a name and an unknown flag.
    function readCardProps(card: Element): KaspGameCard | null {
        const props = ownerCardProps(card) ?? fiberCardProps(card);
        if (props === null || !isCardProps(props)) return null;
        const rarity = String(props['currentRarity']);
        if (props.name === '' || !RARITY_NAME.test(rarity)) return null;
        const picture = props.isUnknown ? readPictureUrl(props['icon']) : null;
        const word = props['category'] === undefined ? null : String(props['category']);
        const category = word !== null && RARITY_NAME.test(word) ? word : null;
        // An augment's panel shows the card's own picture, so only the selected skin or colour needs the bigger one.
        const preview = picture !== null && props['isSelected'] === true && category !== AUGMENT_CATEGORY ? readPreviewUrl(props['icon']) : null;
        return {
            name: props.name.slice(0, MAX_CARD_NAME_LENGTH),
            category,
            rarity,
            unknown: props.isUnknown,
            picture,
            preview,
        };
    }

    function installCardReader(): void {
        window.addEventListener(CARD_REQUEST, () => {
            const row = document.querySelector(CARD_ROW_SELECTOR);
            if (row === null) return;
            for (const card of Array.from(row.children)) {
                let value: string | null = null;
                try {
                    const props = readCardProps(card);
                    value = props === null ? null : JSON.stringify(props);
                } catch {
                    // a card whose data cannot be read gets no attribute
                }
                if (value === null) {
                    if (card.hasAttribute(CARD_ATTRIBUTE)) card.removeAttribute(CARD_ATTRIBUTE);
                } else if (card.getAttribute(CARD_ATTRIBUTE) !== value) {
                    card.setAttribute(CARD_ATTRIBUTE, value);
                }
            }
        });
    }

    // The Containers screen. A tile shows no name, but the game keeps a list of every reward with its name and picture. On request
    // from augments.ts this copies the augments' names, ranks and picture addresses, and nothing else, onto the screen as data-kasp-rewards.
    // The list's field names are scrambled and change with the game, so it is found by what it holds: an array of objects of one class,
    // one of which has a field equal to the name the screen shows for the selected tile. The longest one is taken, because the list on
    // the screen's component shrinks when a rarity filter is on and the full one stays in the game's state. Only plain fields are read.
    const REWARD_ROOT_SELECTOR = dot(GAME_CLASS.containersScreen);
    const REWARD_TILE_SELECTOR = dot(GAME_CLASS.rewardTile);
    const REWARD_NAME_SELECTOR = dot(GAME_CLASS.rewardName);
    const REWARDS_ATTRIBUTE = 'data-kasp-rewards';
    const REWARDS_REQUEST = 'kasp:rewards-request';
    const MAX_REWARD_FIBERS = 60;
    const MAX_REWARD_DEPTH = 7;
    const MAX_REWARD_OBJECTS = 100000;
    const MAX_REWARD_FIELDS = 5000;
    // A reward holds two objects, its rank and its picture. Anything with more is not this list, and readPictureUrl, which calls a
    // class's methods, is not used on it.
    const MAX_REWARD_ENTRY_OBJECTS = 2;
    const NOT_GAME_DATA = new Set(['_owner', '_store', 'return', 'child', 'sibling', 'alternate']);

    function plainField(holder: object, name: string): unknown {
        return Object.getOwnPropertyDescriptor(holder, name)?.value as unknown;
    }

    // Capitals count, and every entry must have the field: the type of the first tile says "rubies" where its name says "Rubies", and
    // the description of one reward is the same word as its name, but some rewards have no description.
    function rewardNameField(list: readonly unknown[], shown: string): string | null {
        const first: unknown = list[0];
        if (!isObject(first)) return null;
        const proto: unknown = Object.getPrototypeOf(first);
        if (proto === Object.prototype || proto === null) return null;
        // A plain loop, because every() skips the empty slots some of the game's arrays have.
        for (const entry of list) {
            if (!isObject(entry) || Object.getPrototypeOf(entry) !== proto) return null;
        }
        const entries = list as readonly object[];
        for (const entry of entries) {
            for (const name of Object.getOwnPropertyNames(entry)) {
                const value = plainField(entry, name);
                if (typeof value !== 'string' || value.trim() !== shown) continue;
                if (entries.every((other) => typeof plainField(other, name) === 'string')) return name;
            }
        }
        return null;
    }

    // nameFieldOf: null for a list that is not the one, else the name of its name field (empty when it does not matter)
    function findRewardList(
        start: object,
        nameFieldOf: (list: readonly unknown[]) => string | null,
        budget: { left: number },
    ): { list: unknown[]; nameField: string } | null {
        const seen = new Set<object>([start]);
        let best: { list: unknown[]; nameField: string } | null = null;
        let level: object[] = [start];
        for (let depth = 0; level.length > 0 && depth <= MAX_REWARD_DEPTH; depth++) {
            const next: object[] = [];
            for (const holder of level) {
                if (budget.left-- <= 0) return best;
                if (Array.isArray(holder) && holder.length > (best?.list.length ?? 0)) {
                    const nameField = nameFieldOf(holder as unknown[]);
                    if (nameField !== null) best = { list: holder as unknown[], nameField };
                }
                for (const name of Object.getOwnPropertyNames(holder).slice(0, MAX_REWARD_FIELDS)) {
                    if (NOT_GAME_DATA.has(name)) continue;
                    const value = plainField(holder, name);
                    if (isObject(value) && !seen.has(value) && !(value instanceof Node) && !(value instanceof Window) && !ArrayBuffer.isView(value)) {
                        seen.add(value);
                        next.push(value);
                    }
                }
            }
            level = next;
        }
        return best;
    }

    // Only the SVG pictures: the augments and the shot colours (reward_turrets.ts tells them apart). Paints, crystals and supplies are not.
    function readRewards(list: readonly unknown[], nameField: string): { name: string; picture: string; rank: string | null }[] | null {
        const rewards: { name: string; picture: string; rank: string | null }[] = [];
        let pictureField: string | null = null;
        for (const entry of list) {
            if (!isObject(entry)) return null;
            const objects = Object.getOwnPropertyNames(entry).filter((name) => isObject(plainField(entry, name)));
            if (objects.length > MAX_REWARD_ENTRY_OBJECTS) return null;
            pictureField ??= objects.find((name) => readPictureUrl(plainField(entry, name)) !== null) ?? null;
            const picture = pictureField === null ? null : readPictureUrl(plainField(entry, pictureField));
            const name = plainField(entry, nameField);
            if (picture !== null && typeof name === 'string' && new URL(picture).pathname.endsWith('.svg')) {
                const rankField = objects.find((field) => field !== pictureField);
                const rank = rankField === undefined ? '' : String(plainField(entry, rankField));
                rewards.push({ name: name.slice(0, MAX_CARD_NAME_LENGTH), picture, rank: RARITY_NAME.test(rank) ? rank : null });
            }
        }
        return rewards;
    }

    function installRewardReader(): void {
        window.addEventListener(REWARDS_REQUEST, () => {
            const root = document.querySelector(REWARD_ROOT_SELECTOR);
            const tile = root?.querySelector(REWARD_TILE_SELECTOR);
            const shown = root?.querySelector(REWARD_NAME_SELECTOR)?.textContent?.trim();
            if (root === null || root === undefined || tile === null || tile === undefined || !shown) return;
            try {
                const budget = { left: MAX_REWARD_OBJECTS };
                let fiber = fiberOf(tile);
                for (let up = 0; up < MAX_REWARD_FIBERS && isObject(fiber); up++) {
                    const component = fiber['stateNode'];
                    if (isObject(component) && !(component instanceof Node)) {
                        const found = findRewardList(component, (list) => rewardNameField(list, shown), budget);
                        const rewards = found === null ? null : readRewards(found.list, found.nameField);
                        if (rewards !== null) {
                            const value = JSON.stringify(rewards);
                            if (root.getAttribute(REWARDS_ATTRIBUTE) !== value) root.setAttribute(REWARDS_ATTRIBUTE, value);
                            return;
                        }
                    }
                    fiber = fiber['return'];
                }
            } catch {
                // a list that cannot be read gets no attribute, and those tiles get no box
            }
        });
    }

    // A possible reward is known by what its class writes of itself, the game's own words "DescriptionRewards [category = ..." (the pictures
    // kept with each container's answer are read with it).
    // Only reads; nothing is changed, kept or sent.
    const REWARD_TEXT = /^DescriptionRewards \[category = (\w+) count = (-?\d+) description = [\s\S]*? name = ([\s\S]*) preview = (?:[\s\S]* probability = (\S+) rewardType = (\S+) )?/;

    function isRewardClass(entry: unknown): entry is object {
        if (!isObject(entry)) return false;
        const proto: unknown = Object.getPrototypeOf(entry);
        const writes = isObject(proto) && proto !== Object.prototype ? plainField(proto, 'toString') : null;
        return typeof writes === 'function' && Function.prototype.toString.call(writes).includes('DescriptionRewards [');
    }

    function readReward(entry: unknown): KaspReward[] {
        if (!isRewardClass(entry)) return [];
        const [, rank, count, name, chance, type] = REWARD_TEXT.exec(String(entry)) ?? [];
        const picture = Object.getOwnPropertyNames(entry)
            .map((field) => readPictureUrl(plainField(entry, field)))
            .find((address) => address !== null);
        if (rank === undefined || name === undefined || picture === undefined || picture === null) return [];
        return [{ name: name.slice(0, MAX_CARD_NAME_LENGTH), count: Number(count), rank, picture, chance: Number(chance) || 0, type: type ?? '' }];
    }

    // The rewards the server gave for the last opening (patchContainerOpen), read from the store's list of ContainerGivenItem objects by what
    // their class writes of itself; null while there is no store, failed when the store says the opening failed. Only reads.
    const GIVEN_TEXT = /^ContainerGivenItem \[category = (\w+) count = (-?\d+) [\s\S]*? name = ([\s\S]*) rewardType = (\S*) \]$/;
    function isGiven(entry: unknown): entry is object {
        return isObject(entry) && String(entry).startsWith('ContainerGivenItem [');
    }
    function readGiven(entry: unknown): KaspReward[] {
        if (!isGiven(entry)) return [];
        const [, rank, count, name, type] = GIVEN_TEXT.exec(String(entry)) ?? [];
        const picture = Object.getOwnPropertyNames(entry)
            .map((field) => readPictureUrl(plainField(entry, field)))
            .find((address) => address !== null);
        if (rank === undefined || name === undefined || picture === undefined || picture === null) return [];
        return [{ name: name.slice(0, MAX_CARD_NAME_LENGTH), count: Number(count), rank, picture, chance: 0, type: type ?? '' }];
    }
    // Why a given reward could not be read, for the status line: whether its text has the expected shape, and what text its picture's
    // methods (no arguments) give, with the address's host.
    function whyUnread(entry: unknown): string {
        const text = String(entry);
        const shape = GIVEN_TEXT.test(text) ? 'text ok' : `text does not match: ${text.slice(0, 120)}`;
        const found: string[] = [];
        if (!isObject(entry)) return `${shape}; not an object`;
        for (const field of Object.getOwnPropertyNames(entry)) {
            const picture = plainField(entry, field);
            if (!isObject(picture)) continue;
            let proto: unknown = Object.getPrototypeOf(picture);
            for (let depth = 0; depth < PICTURE_METHOD_DEPTH && isObject(proto) && proto !== Object.prototype; depth++) {
                for (const name of Object.getOwnPropertyNames(proto)) {
                    const method = Object.getOwnPropertyDescriptor(proto, name)?.value as unknown;
                    if (name === 'constructor' || typeof method !== 'function' || method.length !== 0) continue;
                    try {
                        const value: unknown = Reflect.apply(method as PictureMethod, picture, []);
                        if (typeof value === 'string' && value.includes('/')) found.push(`${field}.${name}() = ${value.slice(0, 100)}`);
                    } catch {
                        // not this one
                    }
                }
                proto = Object.getPrototypeOf(proto);
            }
        }
        return `${shape}; picture texts: ${found.length === 0 ? 'none' : found.slice(0, 4).join(' | ')}`;
    }
    window.__kaspContainerOpened = () => {
        try {
            const state = window.__kaspContainerState?.();
            if (state === null || state === undefined) return null;
            const failed = /openingFailed=true/.test(state.text);
            if (!isObject(state.rewards)) return { failed, rewards: [] };
            const found = findRewardList(state.rewards, (list) => (isGiven(list[0]) ? '' : null), { left: MAX_REWARD_OBJECTS });
            const list = found?.list ?? [];
            const rewards = list.flatMap(readGiven);
            const lost = list.find((entry) => readGiven(entry).length === 0);
            return lost === undefined ? { failed, rewards } : { failed, rewards, error: `${list.length - rewards.length} of ${list.length} rewards unread, the first: ${whyUnread(lost)}` };
        } catch (e) {
            return { failed: false, rewards: [], error: e instanceof Error ? e.message : String(e) };
        }
    };

    // ---- the possible rewards, kept (patchContainerRewards) ----
    // Each container's answer is kept by its type's name until the player leaves the containers (page_marks.ts calls
    // __kaspRewardsForget; the possible rewards window and an opening are not leaving) or the game is reloaded; a later ask is answered from memory, right after
    // the ask, and no request goes out. Answers come in the order of the asks and carry no type, so each one belongs to the oldest
    // ask still waiting; one that nobody waits for goes to the game untouched and is not kept. All pictures of an answer load in the
    // background, as the game shows 3 of them picked at random on each look. A new server half (a new connection) starts afresh.
    // The game picks its 3 only when the list differs from the one it has, and a reward has no equals of its own, so two lists are the
    // same only with the very same reward objects. The store keeps the last list when the screen is left, so the same objects again
    // picked nothing on the next visit (no tiles, owner 2026-12-20): memory hands over copies, as the server's answer is always new.
    const rewardLists = new Map<string, unknown>();
    // null: asked before the player left; its answer is dropped
    let rewardsAsked: (string | null)[] = [];
    let rewardsWanted: string | null = null;
    let rewardsServer: object | null = null;
    let rewardsClient: { readonly half: object; readonly method: string } | null = null;
    let rewardsEmpty: (() => unknown) | null = null;
    const preloaded = new Set<string>();

    // A copy of the list down to its rewards, each reward a new object with the same fields (as a server answer has); what lies deeper
    // than a list's own parts is kept as it is.
    function freshCopy(value: unknown, depth = 0): unknown {
        if (!isObject(value)) return value;
        const proto = Object.getPrototypeOf(value) as object | null;
        const copyOf = (from: object, field: (name: string) => unknown): Record<string, unknown> => {
            const copy = Object.create(proto) as Record<string, unknown>;
            for (const name of Object.getOwnPropertyNames(from)) copy[name] = field(name);
            return copy;
        };
        if (isRewardClass(value)) return copyOf(value, (name) => plainField(value, name));
        if (depth >= 3) return value;
        if (Array.isArray(value as unknown)) return (value as unknown as unknown[]).map((entry) => freshCopy(entry, depth + 1));
        return copyOf(value, (name) => freshCopy(plainField(value, name), depth + 1));
    }

    function preloadRewards(list: unknown): void {
        if (!isObject(list) || typeof Image !== 'function') return;
        const found = findRewardList(list, (entries) => (isRewardClass(entries[0]) ? '' : null), { left: MAX_REWARD_OBJECTS });
        for (const { picture } of found?.list.flatMap(readReward) ?? []) {
            if (preloaded.has(picture)) continue;
            preloaded.add(picture);
            new Image().src = picture;
        }
    }

    window.__kaspRewardsAsk = (type, server) => {
        try {
            if (server !== rewardsServer) {
                rewardsServer = server;
                rewardLists.clear();
                rewardsAsked = [];
                rewardsClient = null;
            }
            const name = String(type);
            rewardsWanted = name;
            const kept = rewardLists.get(name);
            const client = rewardsClient;
            if (kept === undefined || client === null) {
                rewardsAsked.push(name);
                return true;
            }
            // after the ask, as the server's answer would come
            void Promise.resolve().then(() => {
                if (rewardsWanted !== name) return;
                const give: unknown = Reflect.get(client.half, client.method);
                if (typeof give === 'function') Reflect.apply(give, client.half, [freshCopy(kept)]);
            });
            return false;
        } catch {
            return true;
        }
    };

    // Leaving the containers: memory is emptied, and so is the list the game keeps, which it would show on the next visit until the
    // new answer is there (owner 2026-12-20). An answer still on its way is dropped. Only the game's own client side is called: nothing
    // goes to the server.
    window.__kaspRewardsForget = () => {
        try {
            rewardLists.clear();
            rewardsAsked = rewardsAsked.map(() => null);
            rewardsWanted = null;
            const client = rewardsClient;
            const empty = rewardsEmpty;
            if (client === null || empty === null) return;
            const give: unknown = Reflect.get(client.half, client.method);
            if (typeof give === 'function') Reflect.apply(give, client.half, [empty()]);
        } catch {
            // the game keeps its last list, as without this part
        }
    };

    window.__kaspRewardsCame = (list, client, method, empty) => {
        try {
            rewardsClient = { half: client, method };
            if (typeof empty === 'function') rewardsEmpty = empty as () => unknown;
            const name = rewardsAsked.shift();
            if (name === undefined) return true;
            if (name === null) return false;
            // a type without a name of its own would mix the containers up
            if (/^\[object /.test(name)) return true;
            rewardLists.set(name, list);
            preloadRewards(list);
            return name === rewardsWanted;
        } catch {
            return true;
        }
    };

    // ---- the game colour ----

    // The game's look is one family of weak blues (the navy backgrounds, the see-through tints), written in the game's own code in
    // two ways: as colour text ("#001926", "rgba(0, 25, 38, 0)") and as numbers given to its colour makers (t$(0,25,38)). With a
    // colour saved under kasp_theme, those colours are rewritten once in the game's code before it runs (patchColours, called by
    // patchBundle), so the game draws itself in that colour on every screen, battles included, and nothing of this part runs while
    // the game is played (owner, 2026-11-11). The page's own style elements (its first loading screen) are painted while the page
    // loads, then nothing watches. A new colour applies at the next start: settings_tab.ts reloads the game when its settings close.
    const THEME_KEY = 'kasp_theme';
    // Kept before the old pictures part wraps it, so the values this part writes are not seen by any hook.
    const nativeSetProperty = CSSStyleDeclaration.prototype.setProperty;
    const MAX_THEME_DEPTH = 6;
    // A colour of the game's theme: a blue hue, and weak (the gap between its strongest and weakest channel). The strong blues mean
    // something (the cyan of rare items, the blue team) and stay, as every other hue does.
    const THEME_HUE_MIN = 185;
    const THEME_HUE_MAX = 240;
    const THEME_GAP_MIN = 0.04 * 255;
    const THEME_GAP_MAX = 0.45 * 255;
    // The very light blues (the icons and the pale text, all at 87% lightness; every other blue of the game is at 48% or darker)
    // keep the game's own colour (owner, 2026-11-11).
    const THEME_LIGHTNESS_MAX = 0.7;
    // A url(...) is passed through untouched: a picture address or an SVG id is not a colour.
    const COLOUR_TOKEN =
        /url\([^)]*\)|rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*(?:[,/]\s*(\d*\.?\d+%?)\s*)?\)|#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi;
    // A call to one of the game's colour makers with plain numbers, name(r,g,b) or name(r,g,b,alpha), as the minified code writes
    // them. A call after "new " or after "." is something else (a 3D value, a method: new E$(0,0,80), x.n23(0,0,75)) and stays.
    const COLOUR_CALL = /(?<![\w$.])(?<!new )([\w$]+)\((\d{1,3}),(\d{1,3}),(\d{1,3})(,(?:\d*\.)?\d+)?\)/g;

    type Rgb = readonly [number, number, number];

    // The new look of a theme colour: its lightness, saturation and alpha are kept and its hue is replaced (null: no colour at all).
    interface Theme {
        readonly hue: number | null;
    }

    // The owner's choice of 2026-11-11: Pink and Purple kept, and three deep ones. A value saved before (grey, red, green) is no
    // longer one of them and gives the game's blue.
    const THEMES: Readonly<Record<string, Theme>> = {
        pink: { hue: 330 },
        purple: { hue: 275 },
        crimson: { hue: 345 },
        teal: { hue: 170 },
        bronze: { hue: 30 },
    };

    // The saved colour, or null for the game's own blue (no key, another value, or a storage that cannot be read). Read once, when
    // the page starts: a new colour comes with the next start.
    function savedTheme(): Theme | null {
        const value = choice(THEME_KEY);
        return value !== null && Object.prototype.hasOwnProperty.call(THEMES, value) ? THEMES[value] : null;
    }

    const theme = savedTheme();

    function isThemeColour([r, g, b]: Rgb): boolean {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const gap = max - min;
        if (gap <= THEME_GAP_MIN || gap > THEME_GAP_MAX) return false;
        if ((max + min) / 2 / 255 > THEME_LIGHTNESS_MAX) return false;
        let hue = max === r ? ((g - b) / gap) % 6 : max === g ? (b - r) / gap + 2 : (r - g) / gap + 4;
        hue *= 60;
        if (hue < 0) hue += 360;
        return hue >= THEME_HUE_MIN && hue <= THEME_HUE_MAX;
    }

    function toSaturationLightness([r, g, b]: Rgb): [number, number] {
        const max = Math.max(r, g, b) / 255;
        const min = Math.min(r, g, b) / 255;
        const lightness = (max + min) / 2;
        const range = max - min;
        return [range === 0 ? 0 : range / (1 - Math.abs(2 * lightness - 1)), lightness];
    }

    function fromHsl(hue: number, saturation: number, lightness: number): Rgb {
        const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
        const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
        const m = lightness - chroma / 2;
        const [r, g, b] =
            hue < 60 ? [chroma, x, 0] : hue < 120 ? [x, chroma, 0] : hue < 180 ? [0, chroma, x] : hue < 240 ? [0, x, chroma] : hue < 300 ? [x, 0, chroma] : [chroma, 0, x];
        return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
    }

    function themedColour(colour: Rgb, next: Theme): Rgb {
        const [saturation, lightness] = toSaturationLightness(colour);
        return next.hue === null ? fromHsl(0, 0, lightness) : fromHsl(next.hue, saturation, lightness);
    }

    const toHex = (channel: number): string => channel.toString(16).padStart(2, '0');

    // Every theme colour of a text in the saved colour, each written in its own form: a hex colour stays a hex colour (with its
    // alpha digits), an rgb() or rgba() stays one. Counts what it changed.
    // One COLOUR_TOKEN match in the saved colour, or null when it is not a theme colour (an url(...) never is).
    function themedToken(next: Theme, r?: string, g?: string, b?: string, alpha?: string, hex?: string): string | null {
        if (hex !== undefined) {
            const full = hex.length <= 4 ? hex.split('').map((digit) => digit + digit).join('') : hex;
            const rgb: Rgb = [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
            if (!isThemeColour(rgb)) return null;
            return `#${themedColour(rgb, next).map(toHex).join('')}${full.slice(6)}`;
        }
        if (r === undefined || g === undefined || b === undefined) return null;
        const rgb: Rgb = [+r, +g, +b];
        if (!isThemeColour(rgb)) return null;
        const [nr, ng, nb] = themedColour(rgb, next);
        return alpha === undefined ? `rgb(${nr}, ${ng}, ${nb})` : `rgba(${nr}, ${ng}, ${nb}, ${alpha})`;
    }

    // One COLOUR_CALL match in the saved colour, or null when it is not a theme colour.
    function themedCall(next: Theme, name: string, r: string, g: string, b: string, alpha?: string): string | null {
        const rgb: Rgb = [+r, +g, +b];
        if (rgb[0] > 255 || rgb[1] > 255 || rgb[2] > 255 || !isThemeColour(rgb)) return null;
        return `${name}(${themedColour(rgb, next).join(',')}${alpha ?? ''})`;
    }

    function recolourText(text: string, next: Theme, changed: { count: number }): string {
        return text.replace(COLOUR_TOKEN, (whole: string, r?: string, g?: string, b?: string, alpha?: string, hex?: string) => {
            const made = themedToken(next, r, g, b, alpha, hex);
            if (made === null) return whole;
            changed.count++;
            return made;
        });
    }

    // The parts of the game the repaint leaves in the game's own blue (owner, 2026-11-12): the "Press any button to start" screen.
    // Its dark top fade is the shared style "entranceGradient" (the login and sign-up screens use it too, and keep it as well) and
    // its loading ring is StartScreenComponentStyle's "circleLoader". Each is one small style function in the game's code, found by
    // the name the game gives it (and, when given, by the style it belongs to); the colours inside it are never rewritten.
    const THEME_KEPT_STYLES: readonly { readonly property: string; readonly style?: string }[] = [
        { property: 'entranceGradient' },
        { property: 'circleLoader', style: 'StartScreenComponentStyle' },
    ];
    // A style function is a few hundred characters; a longer span means the end was not found right.
    const MAX_KEPT_STYLE_LENGTH = 4000;
    // A style function sits a little before the constructor line that names it (about 1000 and 10000 characters in this build);
    // one found further away belongs to another module, which uses the same short names.
    const MAX_KEPT_STYLE_DISTANCE = 50000;

    // Where a style's own function sits in the game's code, as [start, end), or null when it cannot be told for sure. A style
    // object's constructor makes each property from its function, as in this build:
    //   var a=this.quw([],Os),c=se;this.o1x4_1=a.iuv(this,gt("circleLoader",1,c,...))
    // and the function itself (function Os(t){...}) is written before the constructor, in the same module.
    function keptStyleSpan(code: string, property: string, style?: string): readonly [number, number] | null {
        let from = 0;
        let to = code.length;
        if (style !== undefined) {
            const registered = allOf(code, new RegExp(`[\\w$]+\\(([\\w$]+),"${style}"`, 'g'))[0];
            if (registered === undefined) return null;
            to = registered.index;
            from = code.lastIndexOf(`function ${registered[1]}(){`, to);
            if (from < 0) return null;
        }
        const made = /this\.[\w$]+\(\[[^\]]*\],([\w$]+)\)[^;]{0,40};this\.[\w$]+=[\w$]+\.[\w$]+\(this,[\w$]+$/;
        const found: { readonly name: string; readonly at: number }[] = [];
        let at = code.indexOf(`("${property}"`, from);
        while (at >= 0 && at < to) {
            const match = made.exec(code.slice(Math.max(from, at - 300), at));
            if (match !== null) found.push({ name: match[1], at });
            at = code.indexOf(`("${property}"`, at + 1);
        }
        if (found.length !== 1) return null;
        // The short names repeat from module to module, so the nearest one before the constructor is this module's.
        const start = code.lastIndexOf(`function ${found[0].name}(t){`, found[0].at);
        if (start < 0 || found[0].at - start > MAX_KEPT_STYLE_DISTANCE) return null;
        const end = code.indexOf('}function', start);
        if (end < 0 || end - start > MAX_KEPT_STYLE_LENGTH) return null;
        return [start, end + 1];
    }

    // The game's code with its theme colours in the saved colour: first the colour text, then the colour makers' numbers, everywhere
    // but in the kept styles. A colour it made is never a theme colour again (its hue is the saved one, or none), so nothing is
    // changed twice.
    function patchColours(code: string, next: Theme): { readonly edits: readonly Edit[]; readonly count: number; readonly kept: number } {
        const changed = { count: 0 };
        const spans: (readonly [number, number])[] = [];
        for (const kept of THEME_KEPT_STYLES) {
            const span = keptStyleSpan(code, kept.property, kept.style);
            if (span === null) warn(`${LOG} could not find the game's ${kept.property} style in this bundle, it takes the game colour too`);
            else spans.push(span);
        }
        spans.sort((a, b) => a[0] - b[0]);
        // the kept styles used: one inside another counts once
        const used: (readonly [number, number])[] = [];
        for (const span of spans) if (used.length === 0 || span[0] >= (used[used.length - 1] as readonly [number, number])[1]) used.push(span);
        const outside = (start: number, end: number): boolean => used.every(([from, to]) => end <= from || start >= to);
        // the colour text first, then the colour makers' numbers; a maker call that is a colour text just changed (rgb(20,40,60))
        // stays as it is, since the new text has spaces no maker call has
        const edits: Edit[] = [];
        const changedText: (readonly [number, number])[] = [];
        for (const found of code.matchAll(COLOUR_TOKEN)) {
            const end = found.index + found[0].length;
            if (!outside(found.index, end)) continue;
            const made = themedToken(next, found[1], found[2], found[3], found[4], found[5]);
            if (made === null) continue;
            changed.count++;
            edits.push({ at: found.index, length: found[0].length, text: made });
            changedText.push([found.index, end]);
        }
        let t = 0;
        for (const found of allOf(code, COLOUR_CALL)) {
            const end = found.index + found[0].length;
            if (!outside(found.index, end)) continue;
            while (t < changedText.length && (changedText[t] as readonly [number, number])[1] <= found.index) t++;
            const text = changedText[t];
            if (text !== undefined && text[0] < end) continue;
            const made = themedCall(next, found[1] as string, found[2] as string, found[3] as string, found[4] as string, found[5]);
            if (made === null) continue;
            changed.count++;
            edits.push({ at: found.index, length: found[0].length, text: made });
        }
        return { edits, count: changed.count, kept: used.length };
    }

    // The page's own style elements, which are not in the game's code: every colour of a declaration block in the saved colour.
    function paintStyle(style: CSSStyleDeclaration, next: Theme): void {
        for (let index = 0; index < style.length; index++) {
            const name = style.item(index);
            const current = style.getPropertyValue(name);
            if (!current.includes('rgb') && !current.includes('#')) continue;
            const value = recolourText(current, next, { count: 0 });
            if (value !== current) nativeSetProperty.call(style, name, value, style.getPropertyPriority(name));
        }
    }

    // A rule and the rules inside it (@media, @supports, @keyframes).
    function paintRule(rule: CSSRule, depth: number, next: Theme): void {
        if (depth > MAX_THEME_DEPTH) return;
        const style = (rule as { style?: unknown }).style;
        if (style instanceof CSSStyleDeclaration) paintStyle(style, next);
        const inner = (rule as { cssRules?: unknown }).cssRules;
        if (inner instanceof CSSRuleList) {
            for (let index = 0; index < inner.length; index++) paintRule(inner[index], depth + 1, next);
        }
    }

    function paintSheet(sheet: CSSStyleSheet, next: Theme): void {
        try {
            const rules = sheet.cssRules;
            for (let index = 0; index < rules.length; index++) paintRule(rules[index], 0, next);
        } catch {
            // a sheet from another site cannot be read, and what is left keeps the game's colours
        }
    }

    // The extension's own stylesheets are not in the game's code, so they follow through two variables on the root element: each
    // of our weak blues is written as itself with this hue and strength (build-plan 22b). Written once, at start.
    function writeThemeVariables(next: Theme): void {
        const style = document.documentElement.style;
        nativeSetProperty.call(style, '--kasp-theme-hue', String(next.hue ?? 0));
        nativeSetProperty.call(style, '--kasp-theme-strength', next.hue === null ? '0' : '1');
    }

    // The page's own style elements (its first loading screen among them) are parsed, not in the game's code, so until the page
    // has loaded each one is painted as it arrives, before it is drawn. Then this watch stops for good, and every sheet is painted
    // once more (the game's own rules are already in the colour, and a made colour is never changed again).
    function paintWhileLoading(next: Theme): void {
        const paintAll = (): void => {
            for (const sheet of Array.from(document.styleSheets)) paintSheet(sheet, next);
        };
        if (document.readyState !== 'loading') {
            paintAll();
            return;
        }
        const arrivals = new MutationObserver((records) => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (node instanceof HTMLStyleElement && node.sheet !== null) paintSheet(node.sheet, next);
                }
            }
        });
        arrivals.observe(document.documentElement, { childList: true, subtree: true });
        document.addEventListener(
            'DOMContentLoaded',
            () => {
                arrivals.disconnect();
                paintAll();
            },
            { once: true },
        );
    }

    // With the game's own blue saved, nothing at all.
    function startGameColour(): void {
        if (theme === null) return;
        try {
            writeThemeVariables(theme);
            paintWhileLoading(theme);
        } catch (e) {
            warn(`${LOG} the game colour could not be applied, the game keeps its blue:`, e instanceof Error ? e.message : e);
        }
    }

    // ---- the old augment pictures ----

    // The devs replaced the augment pictures with new ones; old_pictures.ts bundles the old ones and posts kasp:old-pictures (the
    // address of the folder they are in and the stable path of each: a picture's address without its version folder, for example
    // /634/112237/40/362/image.svg). From then on, every address the game assigns to a picture is swapped for the bundled file when
    // its stable path is on the list: the idea of augments.user.js in the repo doomersson/doomersson.github.io (no license; none of
    // its code is used). A picture the list does not have keeps the game's own, and so does an <img> whose old file fails to load.
    // Nothing is touched before the message arrives and checks out, and nothing here may throw into the game. old_pictures.ts and
    // scripts/old-style-picture/lib.mjs have the same rule for a stable path and a file name, since scripts share no imports; change all
    // three together.
    const OLD_STABLE_PATH = /^(?:\/\d{1,12}){2,}\/image\.svg$/;
    const OLD_PICTURE_HOST = /(^|\.)tankionline\.com$/;
    const OLD_FOLDER = '/old_pictures/';
    const MAX_OLD_KEYS = 5000;
    const CSS_URL = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;

    interface OldPictures {
        readonly base: string;
        readonly keys: ReadonlySet<string>;
    }

    let oldPictures: OldPictures | null = null;
    // The game's addresses whose old picture did not load, so the game's own is kept for them.
    const failedOldPaths = new Set<string>();
    // The game's own address of each <img> that was given an old picture, to give it back when the old one does not load.
    const gameAddressOf = new WeakMap<HTMLImageElement, string>();

    function oldStablePath(address: string): string | null {
        try {
            const url = new URL(address, window.location.href);
            if (url.protocol !== 'https:' || !OLD_PICTURE_HOST.test(url.hostname)) return null;
            const parts = url.pathname.split('/').filter((part) => part !== '');
            if (parts[parts.length - 1] !== 'image.svg') return null;
            parts.splice(parts.length - 2, 1);
            const path = '/' + parts.join('/');
            return OLD_STABLE_PATH.test(path) ? path : null;
        } catch {
            return null;
        }
    }

    function readOldPicturesMessage(data: unknown): OldPictures | null {
        if (!isObject(data)) return null;
        const { base, keys } = data;
        if (typeof base !== 'string' || !Array.isArray(keys) || keys.length === 0 || keys.length > MAX_OLD_KEYS) return null;
        try {
            const url = new URL(base);
            if (url.protocol !== 'chrome-extension:' || url.href !== base || !url.pathname.endsWith(OLD_FOLDER)) return null;
        } catch {
            return null;
        }
        const checked = new Set<string>();
        for (const key of keys as unknown[]) {
            if (typeof key !== 'string' || !OLD_STABLE_PATH.test(key)) return null;
            checked.add(key);
        }
        return { base, keys: checked };
    }

    // The old picture's address for a game address, or the address itself.
    function oldAddress(address: string): string {
        const pictures = oldPictures;
        if (pictures === null || !address.includes('image.svg')) return address;
        const path = oldStablePath(address);
        if (path === null || !pictures.keys.has(path) || failedOldPaths.has(path)) return address;
        return pictures.base + path.slice(1, -'/image.svg'.length).replace(/\//g, '-') + '.svg';
    }

    // The same for every address inside the url(...) of a piece of CSS.
    function oldCss(text: string): string {
        if (oldPictures === null || !text.includes('image.svg')) return text;
        return text.replace(CSS_URL, (whole: string, quote: string, address: string) => {
            const replaced = oldAddress(address);
            return replaced === address ? whole : `url(${quote}${replaced}${quote})`;
        });
    }

    // The page's own setAttribute, kept for what this part writes itself.
    const nativeSetAttribute = Element.prototype.setAttribute;

    // The game's own picture back on an <img> whose old picture could not be loaded.
    function backToGamePicture(event: Event): void {
        try {
            const image = event.currentTarget;
            const pictures = oldPictures;
            if (!(image instanceof HTMLImageElement) || pictures === null) return;
            const original = gameAddressOf.get(image);
            if (original === undefined || !(image.getAttribute('src') ?? '').startsWith(pictures.base)) return;
            const path = oldStablePath(original);
            if (path !== null) failedOldPaths.add(path);
            gameAddressOf.delete(image);
            nativeSetAttribute.call(image, 'src', original);
        } catch {
            // the game keeps whatever it has
        }
    }

    // What an <img> gets for the address the game gave it, remembering the game's own for a failed load.
    function imageAddress(image: HTMLImageElement, address: string): string {
        try {
            const replaced = oldAddress(address);
            if (replaced === address) {
                gameAddressOf.delete(image);
                return address;
            }
            gameAddressOf.set(image, address);
            image.addEventListener('error', backToGamePicture, { once: true });
            return replaced;
        } catch {
            return address;
        }
    }

    // The rules of the page's style sheets that already hold a picture. The game makes the rule of a picture shown as a CSS background
    // (the big picture of the garage's left panel, the Containers tiles) by inserting it into a style sheet, so the style element has no
    // text with the address in it (measured 2026-11-01), and neither an attribute nor setProperty is ever called for it.
    const MAX_RULE_DEPTH = 4;

    function sweepRules(rules: CSSRuleList, depth: number): void {
        if (depth > MAX_RULE_DEPTH) return;
        for (const rule of Array.from(rules)) {
            if (rule instanceof CSSStyleRule) {
                const style = rule.style;
                for (let index = 0; index < style.length; index++) {
                    const name = style.item(index);
                    const value = style.getPropertyValue(name);
                    const next = oldCss(value);
                    if (next !== value) style.setProperty(name, next, style.getPropertyPriority(name));
                }
            } else if ('cssRules' in rule) {
                sweepRules((rule as CSSGroupingRule).cssRules, depth + 1);
            }
        }
    }

    // The pictures already on the page when the list arrives (the game may have drawn some before).
    function sweepOldPictures(): void {
        for (const sheet of Array.from(document.styleSheets)) {
            try {
                sweepRules(sheet.cssRules, 0);
            } catch {
                // a sheet from another origin cannot be read, and holds no picture of the game's
            }
        }
        for (const image of document.querySelectorAll('img[src]')) {
            const value = image.getAttribute('src');
            if (value === null || !(image instanceof HTMLImageElement)) continue;
            const next = imageAddress(image, value);
            if (next !== value) nativeSetAttribute.call(image, 'src', next);
        }
        for (const element of document.querySelectorAll('[style]')) {
            const value = element.getAttribute('style');
            const next = value === null ? null : oldCss(value);
            if (next !== null && next !== value) nativeSetAttribute.call(element, 'style', next);
        }
    }

    // The text of a piece of CSS with its picture addresses swapped, or the text itself if anything goes wrong.
    function swapCssText(text: string): string {
        try {
            return oldCss(text);
        } catch {
            return text;
        }
    }

    // Each function below hooks one way the game can give a picture an address. Every hook keeps the game's own value on any error.
    function hookMessage(): void {
        onMessage('kasp:old-pictures', (data) => {
            if (oldPictures !== null) return;
            const next = readOldPicturesMessage(data);
            if (next === null) {
                warn(`${LOG} an old pictures message was not understood, the game's own pictures stay`);
                return;
            }
            oldPictures = next;
            try {
                sweepOldPictures();
            } catch {
                // the pictures drawn from now on are still swapped
            }
        });
    }

    function hookSetAttribute(): void {
        Element.prototype.setAttribute = function (this: Element, name: string, value: string): void {
            let next = value;
            try {
                if (oldPictures !== null && typeof value === 'string') {
                    const lower = String(name).toLowerCase();
                    if (lower === 'src' || lower === 'href' || lower === 'xlink:href') {
                        next = this instanceof HTMLImageElement && lower === 'src' ? imageAddress(this, value) : oldAddress(value);
                    } else if (lower === 'style') {
                        next = swapCssText(value);
                    }
                }
            } catch {
                next = value;
            }
            return nativeSetAttribute.call(this, name, next);
        };
    }

    function hookImageSource(): void {
        const sourceProperty = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
        const sourceGet = sourceProperty?.get;
        const sourceSet = sourceProperty?.set;
        if (sourceProperty === undefined || sourceGet === undefined || sourceSet === undefined) return;
        Object.defineProperty(HTMLImageElement.prototype, 'src', {
            configurable: sourceProperty.configurable,
            enumerable: sourceProperty.enumerable,
            get: sourceGet,
            set(this: HTMLImageElement, value: unknown): void {
                sourceSet.call(this, typeof value === 'string' && oldPictures !== null ? imageAddress(this, value) : value);
            },
        });
    }

    function hookSetProperty(): void {
        const originalSetProperty = CSSStyleDeclaration.prototype.setProperty;
        CSSStyleDeclaration.prototype.setProperty = function (this: CSSStyleDeclaration, name: string, value: string | null, priority?: string): void {
            return originalSetProperty.call(this, name, typeof value === 'string' ? swapCssText(value) : value, priority ?? '');
        };
    }

    // The rule of a picture shown as a CSS background goes into a style sheet as text, in a sheet or in a group rule (@media, @supports).
    function hookInsertRule(): void {
        const originalInsertRule = CSSStyleSheet.prototype.insertRule;
        CSSStyleSheet.prototype.insertRule = function (this: CSSStyleSheet, rule: string, index?: number): number {
            return originalInsertRule.call(this, typeof rule === 'string' ? swapCssText(rule) : rule, index);
        };
        if (typeof CSSGroupingRule === 'undefined') return;
        const originalGroupInsertRule = CSSGroupingRule.prototype.insertRule;
        CSSGroupingRule.prototype.insertRule = function (this: CSSGroupingRule, rule: string, index?: number): number {
            return originalGroupInsertRule.call(this, typeof rule === 'string' ? swapCssText(rule) : rule, index);
        };
    }

    function installOldPictures(): void {
        hookMessage();
        hookSetAttribute();
        hookImageSource();
        hookSetProperty();
        hookInsertRule();
        // the game's requests for a picture file (wrapRequests)
        requestParts.picture = (address) => (oldPictures !== null ? oldAddress(address) : address);
    }

    // Old augment pictures applies after a reload, so with it off none of these hooks is put in front of the page's own functions.
    if (isOn('kasp_old_pictures')) installOldPictures();

    // The page's own requests (audit 2026-11-30, F-81): XMLHttpRequest.open and fetch are each wrapped once, here, and each wrapper
    // asks its parts in this order, each part on the address the one before it left:
    // 1. the old augment pictures (installOldPictures, while its switch is on): an augment picture's address becomes its old file's;
    // 2. the weapon sounds (installSoundSwap; XMLHttpRequest only): a weapon sound file's address is noted with its data;
    // 3. the lobby's hangar files (hangar_files.ts, a later script of this world, while the lobby look is on; fetch only): a few of
    //    the hangar's files are answered with the ones it made, from window.__kaspRequests.hangar; its own requests go out by
    //    window.__kaspRequests.fetch, the page's own fetch, which asks no part.
    // A part that throws leaves the request as the parts before it left it. A wrapper with none of its parts on is not put in.
    function wrapRequests(): void {
        if (typeof XMLHttpRequest !== 'undefined' && (requestParts.picture !== null || requestParts.sound !== null)) {
            const originalOpen = XMLHttpRequest.prototype.open;
            XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, ...args: unknown[]): unknown {
                try {
                    const address = args[1];
                    if (requestParts.picture !== null && typeof address === 'string') args[1] = requestParts.picture(address);
                    else if (requestParts.picture !== null && address instanceof URL) args[1] = requestParts.picture(address.href);
                } catch {
                    // the game's own address is used
                }
                try {
                    requestParts.sound?.(this, String(args[1]));
                } catch {
                    // the swap must never break the game's loading
                }
                return Reflect.apply(originalOpen, this, args);
            } as unknown as typeof XMLHttpRequest.prototype.open;
        }
        if (typeof window.fetch !== 'function' || (requestParts.picture === null && !isOn('kasp_lobby'))) return;
        const originalFetch = window.fetch;
        const requests: KaspRequests = {
            fetch: (input, init) => Reflect.apply(originalFetch, window, [input, init]) as Promise<Response>,
            hangar: null,
        };
        window.__kaspRequests = requests;
        window.fetch = function (this: unknown, input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
            let next = input;
            try {
                const picture = requestParts.picture;
                if (picture !== null) {
                    if (typeof input === 'string') next = picture(input);
                    else if (input instanceof URL) next = picture(input.href);
                    else if (input instanceof Request) {
                        const replaced = picture(input.url);
                        if (replaced !== input.url) next = new Request(replaced, input);
                    }
                }
            } catch {
                next = input;
            }
            try {
                const answer = requests.hangar?.(next, init) ?? null;
                if (answer !== null) return answer;
            } catch {
                // the game's own request goes out
            }
            return Reflect.apply(originalFetch, this, [next, init]) as Promise<Response>;
        };
    }

    try {
        wrapRequests();
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : e;
        warn(`${LOG} the page's requests could not be followed; old pictures, weapon sounds and hangar files stay the game's own:`, message);
    }

    // The game's own WebGL2 context, noted when the game makes it, while the lobby look is on (46, loading): lobby.ts builds its
    // graphics programs on it during the loading screen, so the lobby's first frames never wait for them. Only a context made with an
    // options object is noted (the game's real one asks for depth and stencil; its graphics card test asks with none, on a canvas it
    // throws away), and never one of ours (data-kasp-our-canvas: the 3D containers, src/containers_3d.ts). Every call still returns
    // what the page's own getContext gives; nothing else changes.
    function noteGraphics(): void {
        if (typeof HTMLCanvasElement === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return;
        const original = HTMLCanvasElement.prototype.getContext;
        const graphics: KaspGraphics = { gl: null, made: null };
        window.__kaspGraphics = graphics;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]): unknown {
            const context: unknown = Reflect.apply(original, this, args);
            try {
                if (args[0] === 'webgl2' && typeof args[1] === 'object' && args[1] !== null && context instanceof WebGL2RenderingContext && graphics.gl !== context && !this.hasAttribute('data-kasp-our-canvas')) {
                    graphics.gl = context;
                    graphics.made?.(context);
                }
            } catch {
                // the page gets its context all the same
            }
            return context;
        } as typeof HTMLCanvasElement.prototype.getContext;
    }
    if (isOn('kasp_lobby')) {
        try {
            noteGraphics();
        } catch (e: unknown) {
            warn(`${LOG} the game's graphics context could not be noted; the lobby builds its programs at its first frame:`, e instanceof Error ? e.message : e);
        }
    }

    // The game's start screen waits for any button unless window.skipEntranceAnyKey is on: the game's own launcher setting, which
    // it writes once at start from its launch parameters (off in the browser) and reads once, when the start screen opens. While
    // the switch is on, the setting always reads true and the game's own write is ignored, so the lobby opens directly. The switch
    // only matters when the game starts, so it is read here once, with the rule of switches.ts, before the game's script runs.
    function installStartScreenSkip(): void {
        try {
            Object.defineProperty(window, 'skipEntranceAnyKey', {
                configurable: true,
                get: () => true,
                set: () => {},
            });
        } catch (e) {
            warn(`${LOG} the start screen skip could not be set, the start screen stays:`, e instanceof Error ? e.message : e);
        }
    }

    if (isOn('kasp_skipstart')) installStartScreenSkip();
    startGameColour();
    installCardReader();
    installRewardReader();

    // The game's main file (build-plan 34h): a network rule (extension/rules/game_file.json) sends the page's request for it to
    // js/game_file.js, which runs in its place and gives its address here. The first call downloads, edits and runs it; any later
    // one is ignored. Nothing on the page races the game for its file.
    window.__kaspGameFile = (src: string): void => {
        if (injectorRecord.caughtBy !== null) return;
        injectorRecord.caughtBy = 'network rule';
        injectorRecord.gameFile = String(src);
        void loadBundle(String(src));
    };
})();
