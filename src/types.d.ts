type KaspLanguageCode = "EN" | "RU";

// What the game's screen of 4 tiles would show this player now (build-plan 51, src/play_wheel.ts). pro: null while the server has Pro
// battles off; rank is the rank it needs, with the game's picture of it, crystals and xp what can still be earned there (null: the
// server has not said yet). festive: null while this player cannot start it; end in ms since 1970, null when the game gives none.
// modesOff: the game's names of the battle modes the server has off, null until it has sent them. deathmatchIcon: the game's own file.
interface KaspPlayState {
    readonly rank: number;
    readonly inGroup: boolean;
    readonly pro: { readonly rank: number; readonly rankPicture: string | null; readonly picture: string | null; readonly crystals: number | null; readonly xp: number | null } | null;
    readonly festive: { readonly name: string; readonly picture: string | null; readonly end: number | null } | null;
    readonly modesOff: readonly string[] | null;
    readonly deathmatchIcon: string | null;
}

// One action of the game's battle log, posted by src/injector.ts.
interface KaspUserActionMessage {
    readonly type: "kasp:useraction";
    // the player's nickname, as the battle tab writes it in data-kasp-change
    readonly uid: string;
    // the action, as the game names it (CHANGE_EQUIPMENT is the one change_counter.ts reads)
    readonly action: string;
}

// One kill of the game's kill feed, posted by src/injector.ts. userId is a decimal string because the game's ids go
// beyond 2^53. teamRelation is relative to the local player (ALLY or ENEMY); kind is the game's action type (KILL, SUICIDE...).
interface KaspKillPlayer {
    readonly userId: string;
    readonly uid: string;
    readonly clanTag: string | null;
    readonly teamRelation: string;
}

interface KaspKillEvent {
    readonly killer: KaspKillPlayer;
    readonly victim: KaspKillPlayer;
    readonly damageType: string;
    readonly critical: boolean;
    readonly kind: string;
}

interface KaspKillMessage {
    readonly type: "kasp:kill";
    readonly detail: KaspKillEvent;
}

// The battle's time, posted by src/injector.ts from the game's BattleStatistics when remaining, roundStarted or
// battleLoaded changes. remaining is the seconds left at the moment the player joined (it stays the same in later
// copies, and is -1 before a battle is loaded); roundStarted is false while the battle is not running (or has ended).
interface KaspBattleTimeMessage {
    readonly type: "kasp:battle-time";
    readonly detail: {
        readonly remaining: number;
        readonly roundStarted: boolean;
        readonly battleLoaded: boolean;
    };
}

// Posted by src/injector.ts each time the player's own grenade starts its reload, which is when the player threw it.
// Posted by src/injector.ts when the game says which turret is mounted: at load, and at every change in the garage.
// name is the game's own text for the item (in the game's language), id its number.
interface KaspMountedMessage {
    readonly type: "kasp:mounted";
    // the game's text for the item in the garage; empty when the item comes from the battle, which gives only ids
    readonly name: string;
    readonly id: string;
    // the id of the turret before its upgrades, from the battle
    readonly baseId?: string;
}

interface KaspGrenadeThrowMessage {
    readonly type: "kasp:grenade-throw";
    // The reload time the game's event carries, in milliseconds (the game's own number is in seconds), 0 when it could not be read.
    readonly reloadMs: number;
}

// WeakRef is not in the ES2020 library the project is built against, and every browser that runs the extension has it.
declare class WeakRef<T extends object> {
    constructor(target: T);
    deref(): T | undefined;
}

// The chat translation's three messages (build-plan 19, reworked by 28). The injector posts each other player's battle chat
// message while translation is on (kasp:chat: its number and text, 1 to 1000 letters); src/modules/battle/chat_translation.ts
// answers it by number (kasp:chat-answer: the translation, or null when there is nothing to show or it failed, and the language
// Google found, empty with null) and tells the injector its settings at start and on every change (kasp:chat-settings: the
// Translate chat switch, the chosen language, and original, true while the ` key shows the original texts).
interface KaspChatMessage {
    readonly type: "kasp:chat";
    readonly detail: {
        readonly id: number;
        readonly text: string;
    };
}

// What injector.ts reads off a card of the Augments row from the game's own React data and writes onto the card as
// data-kasp-card (JSON): the augment's name, the game's rank word (RARE, EPIC, LEGENDARY, SPECIAL), whether the player
// cannot see it yet (the "?" cards) and, for those, the address of the item's own picture on the game's server. The category
// (DEVICE for an augment, SKIN for a skin) tells one tab's cards from another's, since the row still holds the old tab's cards
// for a moment after the tab changes (a colour's is SKIN too, so the two tabs are told apart another way). The selected hidden skin
// or colour also carries the address of the bigger picture the left panel shows for it (null for any other card, or when the
// game's data for it was not found).
// The lobby chat's private talks (src/injector.ts, private_chat.ts): each talk's other player and unread count, newest talk first;
// the view (null: GENERAL, the game's channel; a name: that talk; '': PRIVATE with no talk yet); whether the clan chat is open; and
// a view change, which redraws the chat.
interface KaspPrivateChat {
    readonly talks: () => readonly { readonly partner: string; readonly unread: number }[];
    readonly view: () => string | null;
    readonly clan: () => boolean;
    readonly show: (partner: string | null) => void;
}

interface KaspGameCard {
    readonly name: string;
    readonly category: string | null;
    readonly rarity: string;
    readonly unknown: boolean;
    readonly picture: string | null;
    readonly preview: string | null;
}

// Defined by src/modules/garage/showroom.ts (MAIN world, build-plan 25) and called only by the 3D tank code the injector edits, once per
// frame. camera(tankHeight, photo) (photo: the game's photo mode is on) gives the lens (fov, radians), the distance, camera height and look height (game units), the angle
// (radians) and the sideways pan to add, or null outside the garage (the game's own camera); drone() gives the move from the game's
// drone place (game units) and whether the Drones tab is open, or null when no garage camera ran this frame. One object each, reused.
interface KaspShowroomCamera {
    fov: number;
    distance: number;
    height: number;
    look: number;
    angle: number;
    side: number;
}

interface KaspShowroomDrone {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    shown: boolean;
}

// The game's field names the Grenades screen's camera needs (25f1), read from the bundle by the injector: the tank model's turret
// and grenade parts, a part's turn and place, and the three axes of a place. Passed to camera() with the tank model itself, only
// when the injector's grenade part went in.
interface KaspShowroomParts {
    readonly turret: string;
    readonly grenade: string;
    readonly turn: string;
    readonly place: string;
    readonly x: string;
    readonly y: string;
    readonly z: string;
    // The injector also keeps the tank shown on the Supplies screen (25f4).
    readonly supplies: boolean;
    // The tank model's field with the turret's point for the grenade, there with no grenade left too; null when not found.
    readonly spot: string | null;
}

// The tank model's parts the combo equip animation moves (build-plan 31), read from the bundle by the injector: the hull, turret and
// drone fields, each with its copy under the floor (drawn upside down: its height is turned over), and a part's place and axes.
interface KaspShowroomModel {
    readonly hull: string;
    readonly hullMirror: string;
    readonly turret: string;
    readonly turretMirror: string;
    readonly drone: string;
    readonly droneMirror: string;
    readonly place: string;
    // a part's turn (its z is the turn round the up axis) and its size (the floor copy's z size is -1)
    readonly turn: string;
    readonly size: string;
    readonly x: string;
    readonly y: string;
    readonly z: string;
}

interface KaspShowroom {
    // Called by the injector once its garage edits went in: makes the floor and its calm copy.
    readonly start: () => void;
    readonly camera: (tankHeight: number, photo: boolean, model?: unknown, parts?: KaspShowroomParts) => KaspShowroomCamera | null;
    readonly drone: () => KaspShowroomDrone | null;
    // Each garage frame, after the drone moved: the tank model and its parts' names (the combo equip animation).
    readonly parts: (model: unknown, names: KaspShowroomModel) => void;
}

// The game's own names the lobby needs (build-plan 26), found by src/injector.ts in the game's code at start and handed to
// src/modules/lobby/lobby.ts once, so lobby.ts never spells a game name. Load-bearing: later lobby parts add their names here.
interface KaspLobbyNames {
    // The hangar system: its camera point, look-at point, tank base, platform node, camera component, breathing offset and the clock
    // it is worked out from (seconds), the light direction it copies into the key light every frame, and the ring lamps' turn speed.
    readonly cam: string;
    readonly target: string;
    readonly base: string;
    readonly platform: string;
    readonly cameraComponent: string;
    readonly wobble: string;
    readonly breathTime: string;
    readonly lightDir: string;
    readonly lampSpeed: string;
    // A vector's parts, a node's rotation (a vector), a camera component's lens (radians).
    readonly x: string;
    readonly y: string;
    readonly z: string;
    readonly rotation: string;
    readonly fov: string;
    // Methods: the system's world, the world's renderer.
    readonly world: string;
    readonly renderer: string;
    // The renderer's lighting: the ambient (fill) colour, the key light, its colour and strength.
    readonly lighting: string;
    readonly ambient: string;
    readonly key: string;
    readonly keyColour: string;
    readonly keyStrength: string;
    // A colour's setter (r, g, b, a, 0 to 1) and its four parts.
    readonly colourSet: string;
    readonly red: string;
    readonly green: string;
    readonly blue: string;
    readonly alpha: string;
    // The renderer's settings state, its shadows flag and texture sharpness, and the sharpness setter.
    readonly state: string;
    readonly shadowsOn: string;
    readonly sharpness: string;
    readonly setSharpness: string;
    // The renderer's shadows switch (on only where the graphics card can); optional: without it the game's own switch is left as it is.
    readonly setShadows?: string;
    // The renderer's shadow settings, the copy-with-changes method and its nine fields in the copy's order.
    readonly shadow: string;
    readonly shadowCopy: string;
    readonly shadowFields: readonly string[];
    // Only while the drone flight's edit went in too (26c).
    readonly drone?: KaspLobbyDroneNames;
    // Only while every name of the picture pass was found (26f1).
    readonly pass?: KaspLobbyPassNames;
}

// The picture pass's names (build-plan 26f1): the renderer's frame call, its GL wrapper field and the wrapper's raw context, the
// camera's view-projection matrix, the world's scene root and camera, a scene node's name, show switch and children (with the
// list's size and item calls), a mesh's bounds call and the box's corner fields, a node's place.
interface KaspLobbyPassNames {
    readonly frame: string;
    readonly glHolder: string;
    readonly glContext: string;
    readonly viewProjection: string;
    readonly root: string;
    readonly worldCamera: string;
    readonly nodeName: string;
    readonly setShown: string;
    // A node's see-through amount (1 = solid) and its setter (26g1); missing when not found, then parts are only shown or hidden.
    readonly alpha?: { readonly field: string; readonly set: string };
    readonly children: string;
    readonly size: string;
    readonly at: string;
    readonly bounds: string;
    readonly boxMin: readonly string[];
    readonly boxMax: readonly string[];
    readonly position: string;
}

// The drone's names (build-plan 26c): the hangar's drone place (the point the drone system copies every frame), and the drone
// system's own place, its pressed and grabbed flags (a press on the drone grabs it and a drag turns it) and its mesh.
interface KaspLobbyDroneNames {
    readonly home: string;
    readonly place: string;
    readonly pressed: string;
    readonly grabbed: string;
    readonly mesh: string;
}

// The game's own values in the lobby, recorded before anything is written (build-plan 26a).
interface KaspLobbyVector {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}

interface KaspLobbyRecord {
    readonly cam: KaspLobbyVector;
    readonly target: KaspLobbyVector;
    readonly base: KaspLobbyVector;
    readonly turn: number;
    readonly fov: number;
    readonly lightDir: KaspLobbyVector;
    readonly ambient: readonly number[];
    readonly keyColour: readonly number[];
    readonly keyStrength: number;
    readonly lampSpeed: number;
    readonly shadowsOn: boolean;
    readonly shadow: readonly number[];
    readonly sharpness: number;
}

// MAIN world, defined by src/modules/lobby/lobby.ts (build-plan 26a). The injector calls start once its lobby edit went in; the game's
// hangar system calls frame first thing in every lobby frame.
interface KaspLobby {
    readonly start: (names: KaspLobbyNames) => void;
    readonly frame: (system: unknown, step: unknown) => void;
    // Called by hangar_files.ts once the game has asked for its hangar (26f2): the model and the night pictures are read at once.
    readonly prepare: () => void;
    // Asked by hangar_files.ts when the hangar's model arrives (owner 2026-11-25), piece by piece of the model: whether this look turns
    // that piece off for the whole session (its hidden parts and, where the hour's sunbeams are too weak, the sunbeams); those pieces
    // are removed from the model itself. The look's tag says which pieces, for the name the made model is saved under.
    readonly removesPart: (name: string) => boolean;
    readonly removedTag: () => string;
    // Called by the game's drone system as the last thing of its own update (26c).
    readonly drone: (system: unknown) => void;
    // The lobby equip show (31c2): lobby_combos.ts hands it the equip when a combo is equipped from the lobby's Combos window; the
    // show sends it once the old tank is gone (at once when no show can play) and answers its report.
    readonly equipShow: (equip: () => Promise<KaspComboReport>) => Promise<KaspComboReport>;
    // Called when the Combos window opens and closes: the show's sound is read, and starts without a wait, only while it is open.
    readonly equipWindow: (open: boolean) => void;
    // Read-only, for the owner's console checks.
    readonly frames: number;
    readonly game: KaspLobbyRecord | null;
    readonly state: Readonly<Record<string, unknown>>;
}

// What the injector did to the game's code (build-plan 34e), read by __kaspStatus() (core/status.ts): the hooks that went in, how
// long patching took (null before it is done), whether the game runs from its original file, without our edits (the safety
// net, or a failed download), and whether the game's main file reached the injector through the network rule (build-plan 34h; null: not yet, or never).
// gameFile is that file's address (null until it came), which names the game's build.
interface KaspInjectorRecord {
    hooks: readonly string[];
    patchMs: number | null;
    original: boolean;
    caughtBy: 'network rule' | null;
    gameFile: string | null;
    // the files of the game's coloured key pictures (container_kinds.ts, colouredKeys)
    keyPictures: readonly string[];
}

// Published by src/injector.ts, the page's world's first script (audit 2026-11-30, F-77): the extension's saved settings for the
// page's world, which cannot import kaspSwitches. isOn(key): a switch by the rule of switches.ts; choice(key): the text under
// a key, null with none; volume(key): a 0 to 100 slider (no key: 100) as a loudness, the square of its share; language(): the
// game's language from language.ts's mark on <html>, English until it is there; account(): the number of the account that plays, ''
// while none is known.
interface KaspPageSettings {
    readonly isOn: (key: string) => boolean;
    readonly choice: (key: string) => string | null;
    readonly volume: (key: string) => number;
    readonly language: () => KaspLanguageCode;
    readonly account: () => string;
}

// The game's own WebGL2 context, noted by the injector when the game makes it (46, loading), and the lobby's call for it (null until
// lobby.ts sets it): the lobby builds its graphics programs on it during the loading screen.
interface KaspGraphics {
    gl: WebGL2RenderingContext | null;
    made: ((gl: WebGL2RenderingContext) => void) | null;
}

// Published by src/injector.ts with its one fetch wrapper (audit 2026-11-30, F-81). fetch: the page's own fetch, which asks no part;
// hangar: set by hangar_files.ts, its answer for a request (asked after the old pictures' part), or null to let it go out.
interface KaspRequests {
    readonly fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
    hangar: ((input: RequestInfo | URL, init?: RequestInit) => Promise<Response> | null) | null;
}

// A turret or hull the account owns and wears in a skin (build-plan 54): its plain picture and the skin's, both the game's addresses.
// Posted by worn_skins.ts (the page's world) each time the list changes, painted by garage_skins.ts.
interface KaspWornSkin {
    readonly plain: string;
    readonly skin: string;
}

// The combo manager (build-plan 31). The game's names for its garage, read by the injector from the game's toString texts: the
// state's lists and flags, an item's fields, its Mk data (ModificationCC), an augment's (GarageDevice) fields, and the picture getter.
interface KaspComboNames {
    readonly items: string;
    readonly devices: string;
    readonly isLoaded: string;
    readonly delay: string;
    readonly id: string;
    readonly name: string;
    readonly category: string;
    readonly owned: string;
    readonly mounted: string;
    readonly mountIndex: string;
    readonly modification: string;
    readonly preview: string;
    readonly mountedSkin: string;
    readonly mountedShotSkin: string;
    readonly skinPreview: string;
    readonly availableSkins: string;
    readonly availableShotSkins: string;
    readonly base: string;
    readonly mk: string;
    readonly deviceId: string;
    readonly deviceBase: string;
    readonly installed: string;
    readonly deviceOwned: string;
    readonly deviceName: string;
    readonly devicePicture: string;
    readonly url: string;
}

// The game's names for the battle's players (build-plan 49b), read by the injector beside the garage's (battleNames). In the store's
// state: user, statistics, users. In users, each by player id: teams, stats (kills), tanks (the turret worn), resistances; online is
// the set of the players still there. In the garage: modules, the game's own map from a turret's item id to the
// protection against it, whose params hold the property it is about ("RAILGUN_RESISTANCE") with its value
// at the first and the last level (paramStart, paramValue), the level it is at and, in their upgrade, how many levels there are; slots:
// how many protections the player may wear. get and has: a game map's and set's own.
interface KaspBattleNames {
    readonly user: string;
    readonly statistics: string;
    readonly users: string;
    readonly userId: string;
    readonly loaded: string;
    readonly mode: string;
    readonly online: string;
    readonly teams: string;
    readonly stats: string;
    readonly tanks: string;
    readonly resistances: string;
    readonly kills: string;
    readonly statUser: string;
    readonly weapon: string;
    readonly weaponBase: string;
    readonly percent: string;
    readonly property: string;
    readonly modules: string;
    readonly params: string;
    readonly paramProperty: string;
    readonly paramValue: string;
    readonly paramStart: string;
    readonly level: string;
    readonly upgrade: string;
    readonly levels: string;
    readonly slots: string;
    readonly get: string;
    readonly has: string;
}

// Added to the game's garage module by the injector (patchCombos): the garage state and the game's own actions, each true when the
// action was given to the game's store (MAIN world only).
interface KaspCombosHook {
    readonly names: KaspComboNames;
    // the game's own pictures (addresses read from its bundle), null when not found
    readonly icons: Readonly<Record<'standardSkin' | 'standardShot' | 'noAugment' | 'noAugmentHull' | 'locked', string | null>>;
    // the game's white protection icons, by the protection's own word
    readonly protectionIcons: Readonly<Record<string, string | null>>;
    readonly garage: () => unknown;
    // the names to read the battle with (null when one was not found: the combos work without it), and the store's whole state
    readonly battle: KaspBattleNames | null;
    readonly state: () => unknown;
    readonly mount: (item: unknown) => boolean;
    readonly protect: (item: unknown, slot: number) => boolean;
    readonly unprotect: (item: unknown) => boolean;
    readonly select: (id: unknown) => boolean;
    readonly loadDevices: (item: unknown) => boolean;
    readonly removeDevice: (device: unknown, item: unknown) => boolean;
    readonly insertDevice: (device: unknown, item: unknown) => boolean;
    readonly skin: (skin: unknown, item: unknown) => boolean;
    readonly shot: (shot: unknown, item: unknown) => boolean;
    // the game's own "load the garage" request (the Garage button's first half, without its screen switch); false when not found
    readonly load: () => boolean;
}

// What an equip did to each part (load-bearing for 31b and 31c).
interface KaspComboReportPart {
    readonly slot: string;
    readonly name: string;
    readonly status: 'applied' | 'unchanged' | 'not-owned' | 'failed';
}

interface KaspComboReport {
    readonly ok: boolean;
    readonly garage: 'loaded' | 'not-loaded';
    // why nothing was sent: the combo is not in the list, an equip is still running, the cooldown runs, or a battle search runs
    readonly reason?: 'missing' | 'busy' | 'cooldown' | 'searching';
    readonly parts: readonly KaspComboReportPart[];
}

// One reward of a container, as the game's own list has it. rank: the game's word for its rarity, COMMON to EXOTIC. chance: the odds the
// game shows for it (%), 0 when they cannot be read. type: the game's word for what it is ("crystals", "double_armor").
interface KaspReward {
    readonly name: string;
    readonly count: number;
    readonly rank: string;
    readonly picture: string;
    readonly chance: number;
    readonly type: string;
}

interface Window {
    __kaspPage?: KaspPageSettings;
    // The real opening (injector.ts, patchContainerOpen): opens the picked container of this kind (0 Common, 1 Rare, 2 Epic, 3 Legendary)
    // the way the game's own Open more does; answers the amount, 0 when it is not the picked one or has no keys, -1 on an error.
    __kaspContainerOpen?: (kind: number) => number;
    // the store's rewards list and its description, for the reader below
    __kaspContainerState?: () => { readonly rewards: unknown; readonly text: string } | null;
    // the server's rewards of the last opening; null while the store cannot be read
    __kaspContainerOpened?: () => { readonly failed: boolean; readonly rewards: readonly KaspReward[]; readonly error?: string } | null;
    // The loudness of the game's own opening show (injector.ts, patchContainerOpen): its UI volume times its master volume, 0 to 1, 0
    // when its sound is muted, -1 when the store cannot be read; missing when the game file has no such line.
    __kaspContainerVolume?: () => number;
    // asked by the game's own OPEN at each press (injector.ts, patchContainerOwnOpen): true while it must do nothing, as only the 3D key
    // opens (containers_3d_loader.ts)
    __kaspContainerOpenRests?: () => boolean;
    // The clan screen opened again (clan_return.ts), called by the game's own code: the player left the screen; the server
    // gave the clan or took it away; may the game's loader believe its loaded mark (false while the server's answer is still to come).
    __kaspClanLeft?: () => void;
    __kaspClanAnswered?: () => void;
    __kaspClanReady?: () => boolean;
    // The game's ask for a container's possible rewards (injector.ts, patchContainerRewards): type is the container's, server the
    // network half that asks; false: answered from memory, nothing is sent.
    __kaspRewardsAsk?: (type: unknown, server: object) => boolean;
    // The server's answer, before the game takes it: client is the half that takes it with this method; false: kept, not shown.
    __kaspRewardsCame?: (list: unknown, client: object, method: string, empty?: unknown) => boolean;
    // The player left the containers: the kept answers are forgotten, the game's kept list is emptied, and the next visit asks the server again.
    __kaspRewardsForget?: () => void;
    __kaspInjector?: KaspInjectorRecord;
    // The injector's entry for the game's main file (build-plan 34h): js/game_file.js, which the network rule runs in its place,
    // gives it the file's real address; the first call downloads, edits and runs it, any later one is ignored.
    __kaspGameFile?: (src: string) => void;
    // The owner's console command (build-plan 34e, core/status.ts): prints what the extension did and each world's feature boxes.
    __kaspStatus?: () => void;
    __kaspRequests?: KaspRequests;
    __kaspGraphics?: KaspGraphics;
    __kaspLobby?: KaspLobby;
    // For the owner's console checks (26d step 10, lobby_search.ts): stop or start the search's sound.
    __kaspSearchSound?: { readonly stop: () => void; readonly play: () => void };
    // Added to the game's code by the injector (26d1, the lobby's mode tiles): starts the battle mode whose game name is in names with
    // the game's own action, given to the game's store; false when it could not.
    __kaspModeStart?: (names: readonly string[]) => boolean;
    // Added to the game's code by the injector (battle-files): starts the game's one-time opening of its battle files, which it
    // otherwise does at the first search; called by hangar_files.ts during the loading screen.
    __kaspStartBattleFiles?: () => void;
    // The combo manager (31): the injector's hook in the game's garage module, and the service combos.ts makes of it.
    __kaspCombos?: KaspCombosHook;
    // on while the lobby's Combos window waits for the garage: the game's server messages are carried out in slices (injector.ts)
    __kaspSocketSlices?: boolean;
    // The hit flash (39, patchAimFlash), written and read by the game's edited code only: the three flash pictures (hit, crit,
    // kill) the game loaded with its HUD pictures, and the call its hit handler makes with the kind of hit (0 hit, 1 crit, 2 kill),
    // defined by the aim dot element when it is made.
    __kaspAimTextures?: unknown[];
    __kaspAimHit?: (kind: 0 | 1 | 2) => void;
    // The damage total (39, src/damage_total.ts), made by patchDamageTotal and called by the game's edited number code; and whether the
    // battle is a team one, written by the game's edited scoreboard updates (for the assist mark).
    __kaspDamage?: import('./damage_total').DamageTotal;
    __kaspTeam?: boolean;
    // The battle screen's parts (src/hud_parts.ts), called by the game's edited code when it makes one the player changed.
    __kaspHud?: import('./hud_parts').HudParts;
    // Their pictures in his colours (src/hud_pictures.ts), called where the game hands one on to be drawn.
    __kaspHudPictures?: import('./hud_pictures').HudPictures;
    // the pictures of a full theme (src/hud_theme.ts)
    __kaspHudTheme?: import('./hud_theme').HudTheme;
    // and the target warning's beat with one (src/hud_alarms.ts)
    __kaspHudBeat?: import('./hud_alarms').HudBeat;
    // The garage's Combos tab (31b, combos_screen.ts): the game's empty category INVISIBLE added to the garage bar's list by the
    // injector (patchComboTab), which asks it the tab's name, the tab to light, the screen title and whether the tank shows.
    __kaspCombosTab?: {
        readonly label: () => string;
        // categories: how many game categories the bar's list holds (our tab comes right after them)
        readonly index: (game: number, category: unknown, categories: number) => number;
        readonly title: (category: unknown) => string;
        readonly shows: (category: unknown) => boolean;
    };
    // MAIN world only (build-plan 54, worn_skins.ts): the game made a turret or hull of the garage anew (src/injector.ts).
    __kaspGarageChanged?: () => void;
    // Called by the game each time it draws a garage tile, with the tile and its item's id (49d, patchGarageTiles, battle_tiles.ts).
    __kaspGarageTile?: (tile: Element, id: string) => void;
    // The garage main screen's Paints and Combos buttons (38, garage_buttons.ts): opens 'PAINT' or 'INVISIBLE' (our Combos tab) the
    // way a main screen card opens its screen (patchGarageOpen); false for any other name.
    __kaspGarageOpen?: (name: string) => boolean;
    // Called by the garage main screen's state function on every store change while it shows (patchGarageOpen): whether the game
    // has a new paint to point at, the same answer its own cards get for their categories (garage_buttons.ts draws the dot).
    __kaspPaintsNew?: (hasNew: boolean) => void;
    __kaspShowroom?: KaspShowroom;
    // The garage tank's field names (src/injector.ts, also written by the garage's camera function): the node fields the lobby equip
    // show's spring uses too (31c2).
    __kaspShowroomModel?: KaspShowroomModel;
    __kaspShowroomParts?: KaspShowroomParts;
    __kaspSendAction?: (className: string, obj: unknown) => void;
    __kaspSendKill?: (className: string, obj: unknown) => void;
    // Set by the first line of the edited game code (injector.ts, GAME_RAN_MARK) and deleted at once: the edited code started.
    __kaspGameRan?: number;
    __kaspSendBattleTime?: (className: string, obj: unknown) => void;
    __kaspSendGrenadeThrow?: (reload?: unknown) => void;
    // MAIN world only (src/injector.ts): the battle loading screen and the start screen call it when they open and close (patchLoadingScreens).
    __kaspLoadingScreen?: (screen: unknown, open: unknown) => void;
    // MAIN world only (src/injector.ts): the game's getter of each far shot sound hands its sound resource here (patchFarSounds).
    __kaspFarSound?: (weapon: string, resource: unknown) => void;
    __kaspSendTankInfo?: (className: string, obj: unknown) => void;
    __kaspSendUserId?: (obj: unknown, idProp: string) => void;
    __kaspSendGarageItem?: (obj: unknown, idProp: string, nameProp: string, categoryProp: string, mountedProp: string) => void;
    // MAIN world only (src/injector.ts): the player's turret in a battle, for every part that needs it: its id before its upgrades
    // (SetTankInfo's weaponBaseId) and its plain name from the game's own turret list ("vulcan", '' when the list has no such id).
    __kaspTurret?: { readonly id: string; readonly plain: string };
    // MAIN world only (src/injector.ts): the category the game keeps as the open settings tab when it is the extension's tab,
    // and the function the patched settings tab list calls to add that tab.
    __kaspSettingsTab?: Record<string, unknown>;
    __kaspSettingsTabAdd?: (items: unknown[], make: (key: unknown) => unknown, keyField: string, categoryField: string) => unknown[];
    // MAIN world only: the address of the change column's header picture, read by the game's header code (build-plan 18a).
    __kaspChangeHeader?: string;
    // MAIN world only (build-plan 19, reworked by 28): called by the game's chat code with each message it adds, and by the end of
    // the game's chat display constructor with the display and the game's function that redraws it.
    __kaspChat?: (event: unknown) => void;
    __kaspChatIn?: (message: unknown, makeList: unknown) => void;
    __kaspLobbyChatList?: (this: unknown, list: unknown, clanChat: unknown, store?: unknown) => unknown;
    // MAIN world only (src/injector.ts, build-plan 45b): the lobby chat's private talks for the switch bar (lobby_ui.ts); there only
    // with both chat hooks in. A change of a talk, a count, the view or the clan chat fires 'kasp:private-chat' on window.
    __kaspPrivateChat?: KaspPrivateChat;
    // MAIN world only (src/injector.ts, 45b step 6): the player a typed message with no address goes to (the picked talk, else null),
    // and whether the game's writing of an address back into the chat box is left out (that talk's own private address).
    __kaspChatTo?: () => string | null;
    __kaspChatHide?: (uid: unknown, mode: unknown) => boolean;
    __kaspChatView?: (display: unknown, redraw: unknown) => void;
    // MAIN world only (build-plan 24): the patched showcase card click gives its card and the name of the card's id function; the
    // patched "goods purchased" answer gives the id that was bought (the clicked one: its success dialog is skipped); and the two
    // functions the patched dialog calls when it draws and when it mounts.
    __kaspShopClicked?: (card: Readonly<Record<string, unknown>>, idGetter: string) => void;
    __kaspShopBought?: (id: unknown) => void;
    __kaspShopHide?: (dialog: object) => boolean;
    __kaspShopMounted?: (dialog: object, close: () => void) => void;
    // MAIN world only, defined by src/modules/screens/shop_quick_buy.ts: called by each showcase card the game mounts (adds the Buy all button),
    // and, with the injector's skipped dialog, the signal that a purchase of a running Buy all went through.
    __kaspShopCard?: () => void;
    // Called by each showcase card the game unmounts (takes the Buy all button out, the game reuses its grid for the other shop tabs).
    __kaspShopCardGone?: () => void;
    __kaspShopDialogShown?: () => void;
    // MAIN world only, made by src/shop_screen.ts (build-plan 35f) and asked by the game's patched Shop: drawn() at each of its drawings,
    // with the Shop's screen object and whether a section is open, answers whether the first page is drawn beside that section; open: it is
    // now; canClose: the section was opened from the first page, so the game's back closes it. shown(): the open section's card says its id
    // at each of its own drawings, kept in section. changed is shop_slide.ts's: called by both, in the middle of the game's drawing.
    __kaspShop?: { open: boolean; canClose: boolean; section: string; changed: (() => void) | null; drawn(screen: object, open: boolean): boolean; shown(section: unknown): void };
    // MAIN world only, made by src/play_wheel.ts (build-plan 51): the game's own Festive mode and Pro battles started without its screen of
    // 4 tiles, only from a player's click (false: the game would not, or it could not), and what those tiles would show now (null: it
    // cannot be read). game() is called by the game's patched code when it starts: ready is true from then on, and changed, which is
    // play_faces.ts's, is called; without the hook neither happens.
    __kaspPlay?: { ready: boolean; changed: (() => void) | null; game(own: unknown): void; startFestive(): boolean; openPro(): boolean; state(): KaspPlayState | null; searching(): string | null };
}
