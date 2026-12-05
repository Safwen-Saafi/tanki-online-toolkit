interface SkinsDatabase {
    readonly names: Readonly<Record<string, string>>;
    readonly defaults: Readonly<Record<string, string>>;
}

type KaspLanguageCode = "EN" | "RU";

// The augment file the Augments bot publishes (bot/src/contract.ts). The names are load-bearing.
interface Augment {
    readonly name: string;
    readonly advantages: readonly string[];
    readonly disadvantages: readonly string[];
    // The wiki's rank word (rare, epic, legendary, exotic); null in a version 1 file or when the wiki gives none.
    readonly rarity: string | null;
}

interface AugmentsFile {
    readonly schemaVersion: 1 | 2;
    readonly language: KaspLanguageCode;
    readonly generatedAt: string;
    // item slug (a turret, or "hulls") -> augment name -> augment
    readonly items: Readonly<Record<string, Readonly<Record<string, Augment>>>>;
}

interface KaspUserActionMessage {
    readonly type: "kasp:useraction";
    readonly detail: string[];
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

// Posted once by src/modules/weapon_sounds.ts: the owner's files for sounds that depend on the mounted turret (the lock sounds).
// src/injector.ts writes each into the game's own decoded sound while the turret is the one named.
interface KaspLateSoundGroup {
    readonly turret: string;
    readonly data: ArrayBuffer;
    readonly numbers: string[];
}

interface KaspLateSoundsMessage {
    readonly type: "kasp:late-sounds";
    readonly groups: KaspLateSoundGroup[];
}

// Posted by src/modules/weapon_sounds.ts whenever the mounted turret, as a plain item name ("gauss"), changes; "" when unknown.
interface KaspTurretMessage {
    readonly type: "kasp:turret";
    readonly turret: string;
}

// Posted by src/modules/weapon_sounds.ts once it is listening: src/injector.ts then says again the last kasp:mounted.
interface KaspMountedRequestMessage {
    readonly type: "kasp:mounted-request";
}

interface KaspGrenadeThrowMessage {
    readonly type: "kasp:grenade-throw";
    // The reload time the game's event carries, in milliseconds (the game's own number is in seconds), 0 when it could not be read.
    readonly reloadMs: number;
}

// One of the owner's sound files and the resource numbers of the game's sound files (four numbers joined with "/", for
// example "0/16723/73/223") that decode it instead of their own data.
interface KaspSoundReplacement {
    readonly data: ArrayBuffer;
    readonly numbers: string[];
}

// Posted once by src/modules/weapon_sounds.ts to src/injector.ts: the files to decode in place of game sound files. Until
// it arrives the injector touches no sound.
interface KaspSoundSwapMessage {
    readonly type: "kasp:sound-swap";
    readonly replacements: KaspSoundReplacement[];
}

// extension/data/weapon_sounds.json: for each file in extension/sounds/, the resource numbers it replaces. A group with a turret (an item name from skins.json, such as "gauss") is used only while that turret is the
// mounted one, for sound files that several turrets share (the injector rewrites the game's decoded sound for them). Every group
// names the weapon it belongs to (a plain item name, such as "magnum"), whose switch in the extension's settings tab is
// kasp_weaponsounds_<weapon>.
interface WeaponSoundGroup {
    readonly file: string;
    readonly numbers: readonly string[];
    readonly weapon: string;
    readonly turret?: string;
}

interface WeaponSoundConfig {
    readonly replace: readonly WeaponSoundGroup[];
    // for each turret (a plain item name) the ids the game gives it in a battle (the ones the garage's item carries)
    readonly turrets?: Readonly<Record<string, readonly string[]>>;
}

// WeakRef is not in the ES2020 library the project is built against, and every browser that runs the extension has it.
declare class WeakRef<T extends object> {
    constructor(target: T);
    deref(): T | undefined;
}

// extension/data/killsounds.json: for each kind of sound, a count (as text) -> a file in extension/sounds/, a list of
// files (they take turns), or { files, chance } where chance (0 to 1) is how often anything plays; null for none.
type KillSoundEntry =
    | string
    | readonly string[]
    | { readonly files: string | readonly string[]; readonly chance?: number }
    | null;

interface KillSoundsConfig {
    // The player's first kill of a battle, under the count "1".
    readonly first: Readonly<Record<string, KillSoundEntry>>;
    readonly multi: Readonly<Record<string, KillSoundEntry>>;
    readonly streak: Readonly<Record<string, KillSoundEntry>>;
    readonly death: Readonly<Record<string, KillSoundEntry>>;
    // A kill with a grenade, under the count "1". It beats every other kill sound.
    readonly grenade: Readonly<Record<string, KillSoundEntry>>;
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

interface KaspChatAnswerMessage {
    readonly type: "kasp:chat-answer";
    readonly id: number;
    readonly text: string | null;
    readonly from: string;
}

interface KaspChatSettingsMessage {
    readonly type: "kasp:chat-settings";
    readonly translate: boolean;
    readonly language: string;
    readonly original: boolean;
}

// Published by src/modules/language.ts. get() is EN until the language is found; whenKnown resolves once with the
// settled language (a language change reloads the page, so it does not change after that).
interface KaspLanguage {
    readonly get: () => KaspLanguageCode;
    readonly whenKnown: Promise<KaspLanguageCode>;
}

type KaspGarageTab = "augments" | "skins" | "shot-color";

// Published by src/modules/garage_tab.ts; read() is null when no item tab menu is on screen.
interface KaspGarageTabReader {
    readonly read: () => KaspGarageTab | null;
}

// What injector.ts reads off a card of the Augments row from the game's own React data and writes onto the card as
// data-kasp-card (JSON): the augment's name, the game's rank word (RARE, EPIC, LEGENDARY, SPECIAL), whether the player
// cannot see it yet (the "?" cards) and, for those, the address of the item's own picture on the game's server. The category
// (DEVICE for an augment, SKIN for a skin) tells one tab's cards from another's, since the row still holds the old tab's cards
// for a moment after the tab changes (a colour's is SKIN too, so the two tabs are told apart another way). The selected hidden skin
// or colour also carries the address of the bigger picture the left panel shows for it (null for any other card, or when the
// game's data for it was not found).
interface KaspGameCard {
    readonly name: string;
    readonly category: string | null;
    readonly rarity: string;
    readonly unknown: boolean;
    readonly picture: string | null;
    readonly preview: string | null;
}

// Posted once by src/modules/old_pictures.ts to src/injector.ts: the address of the folder of bundled old augment pictures and the
// stable path of each one that has a file in it (a picture's address without its version folder, for example
// /634/112237/40/362/image.svg). Until it arrives, and unless it checks out, the injector swaps no picture.
interface KaspOldPicturesMessage {
    readonly type: "kasp:old-pictures";
    readonly base: string;
    readonly keys: string[];
}

// Published by src/modules/old_pictures.ts. swap(address) is the address of the old picture for a game picture's address, or the
// address itself when there is none, or before the list is loaded, or when the module is off. keyOf(address) is a picture's
// stable path, whether it is the game's address or the bundled file that stands for it, and any other address comes back as it is.
// markFailed(address) is for a game address whose old picture did not load: swap gives the game's own from then on.
interface KaspOldPictures {
    readonly swap: (address: string) => string;
    readonly keyOf: (address: string) => string;
    readonly markFailed: (address: string) => void;
}

// Published by src/modules/switches.ts, the one place that knows how a feature's switch is saved (off is the exact text 0 under its
// localStorage key, on is no key). isOn(key) reads the saved value; set(key, on) saves it (only the settings tab calls it) and is
// false when the browser refused; onChange(key, action) leaves an action that set calls with the new value when that switch really
// changes, which is how a live module learns of a change with no loop and no page event. A choice (such as the chat's target
// language) is the same with a text: getChoice(key) is the saved text, or null for the module's default; setChoice(key, null)
// goes back to that default; onChoice(key, action) is called with the new value when it really changes.
interface KaspSwitches {
    readonly isOn: (key: string) => boolean;
    readonly set: (key: string, on: boolean) => boolean;
    readonly onChange: (key: string, action: (on: boolean) => void) => void;
    readonly getChoice: (key: string) => string | null;
    readonly setChoice: (key: string, value: string | null) => boolean;
    readonly onChoice: (key: string, action: (value: string | null) => void) => void;
    // false only for the few switches that are off on a fresh profile (switches.ts OFF_BY_DEFAULT)
    readonly onByDefault: (key: string) => boolean;
}

// Published by src/modules/screens/battle_tab_editor.ts (build-plan 32b), the battle tab colours editor. open(language, saved) opens
// its window over the settings (saved is called after each Save); close() closes it and drops what is not saved; summary() is what the
// settings panel's card shows (32e): the saved background (a colour or a gradient), allies, enemies, own row, text and box colours as
// CSS, whether everything is the game's own, and for its small own row the row's and the text's colours, the saved look's id (or
// null; settings_tab.ts finds it in window.kaspRowLooks) and the effect with its name in the language asked.
interface KaspTabEditorSummary {
    readonly swatches: readonly string[];
    readonly gameOwn: boolean;
    readonly own: string;
    readonly text: string;
    readonly look: string | null;
    readonly effect: string | null;
    readonly effectName: string | null;
}

interface KaspTabEditor {
    readonly open: (language: KaspLanguageCode, saved?: () => void) => void;
    readonly close: () => void;
    readonly summary: (language: KaspLanguageCode) => KaspTabEditorSummary;
}

// One look behind the player's own row in the battle tab (build-plan 32c), from extension/data/row_looks.json: its id (the saved
// kasp_tabrow_look), its kind, its name in both languages, and its CSS background layers with the extension's own address already
// put in.
// A flag's group, the editor's tabs over the flags: a country, a region, an organization, an empire, an order, a pirate flag or an old state.
type KaspFlagGroup = 'country' | 'region' | 'org' | 'empire' | 'order' | 'pirate' | 'state';
interface KaspRowLook {
    readonly id: string;
    readonly kind: 'shape' | 'flag' | 'stamp';
    // flags only (a flag the file gives no known group is a country)
    readonly group?: KaspFlagGroup;
    readonly name: { readonly EN: string; readonly RU: string };
    readonly layers: string;
}

// Published by src/modules/battle/battle_tab.ts (audit F-71): what a good battle tab key is, written once, so the battle and the
// editor (battle_tab_editor.ts) read the keys the same way. Each read takes a saved value and gives it checked (a colour lower case),
// or null for no key or a bad one. directions and effects are the good values in the editor's order; gameSolid is the game's 75.
type KaspTabDirection = '180deg' | '90deg' | '135deg';
type KaspTabEffect = 'shine' | 'glow' | 'pulse' | 'sparkle';
interface KaspTabRules {
    readonly gameSolid: number;
    readonly directions: readonly KaspTabDirection[];
    readonly effects: readonly KaspTabEffect[];
    readonly isSolid: (value: number) => boolean;
    readonly isFrost: (value: number) => boolean;
    readonly colour: (value: string | null) => string | null;
    readonly direction: (value: string | null) => KaspTabDirection | null;
    readonly effect: (value: string | null) => KaspTabEffect | null;
    readonly solid: (value: string | null) => number | null;
    readonly frost: (value: string | null) => number | null;
}

// Published by src/modules/battle/battle_tab.ts: the row looks, read from the file once and checked (null when the file is missing
// or does not check out). The editor reads them here too.
interface KaspRowLooks {
    readonly load: () => Promise<readonly KaspRowLook[] | null>;
}

// Published by src/modules/loading_screens.ts (build-plan 23). fromFile makes the saved picture of a loading screen from the
// player's file: "notImage" when the browser cannot open it, "tooBig" when it is over 25 MB or still too long as text at the lowest
// quality. isPicture says whether a saved value is an image address the module would draw.
type KaspLoadingPicture =
    | { readonly ok: true; readonly value: string }
    | { readonly ok: false; readonly reason: 'notImage' | 'tooBig' };

interface KaspLoadingScreens {
    readonly fromFile: (file: Blob) => Promise<KaspLoadingPicture>;
    readonly isPicture: (value: string | null) => boolean;
}

// Published by src/modules/messages.ts, the one message listener of the isolated world. on(type, action) calls the action with
// every message of that type posted from this window (an object, not yet checked beyond its type).
interface KaspMessages {
    readonly on: (type: string, action: (data: Readonly<Record<string, unknown>>) => void) => void;
}

// Published by src/modules/core/battle.ts, which follows the screen marks page_marks.ts writes on <html>: window.kaspBattle (a
// battle on screen) and window.kaspGarage (a garage screen or the Containers screen on screen). isOn() is the last answer;
// onChange(action) is called with the new value only when it changes.
interface KaspScreen {
    readonly isOn: () => boolean;
    readonly onChange: (action: (on: boolean) => void) => void;
}

// Defined by src/modules/showroom.ts (MAIN world, build-plan 25) and called only by the 3D tank code the injector edits, once per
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

interface KaspLobbyCombos {
    readonly open: () => void;
    readonly close: () => void;
    readonly isOpen: () => boolean;
    readonly closer: HTMLButtonElement;
    // page_marks.ts: the lobby's bottom bar drawn anew (null: none), so the window's button goes back into it
    readonly footer: (bar: Element | null) => void;
}

// The combo equip animation (build-plan 31, combo_anim.ts): run(equip) plays the show around the combo service's equip and answers
// with its report once the parts are back. showroom.ts asks it each garage frame for the drone's extra move (in the floor's axes,
// from the drone's home place in screen terms), lets it shake the camera (camera) and move the hull and turret (frame, with the
// camera and the tank's floor height).
interface KaspComboAnim {
    readonly run: (equip: () => Promise<KaspComboReport>) => Promise<KaspComboReport>;
    readonly drone: (angle: number) => { readonly x: number; readonly y: number; readonly z: number } | null;
    readonly frame: (model: unknown, names: KaspShowroomModel, camera: KaspShowroomCamera, ground: number) => void;
    // the show's rumble and jolt: changes showroom.ts's camera answer for this frame in place
    readonly camera: (answer: KaspShowroomCamera) => void;
}

// The game's own names the lobby needs (build-plan 26), found by src/injector.ts in the game's code at start and handed to
// src/modules/lobby.ts once, so lobby.ts never spells a game name. Load-bearing: later lobby parts add their names here.
interface KaspLobbyNames {
    // The hangar system: its camera point, look-at point, tank base, platform node, camera component, breathing offset, the
    // light direction it copies into the key light every frame, and the ring lamps' turn speed.
    readonly cam: string;
    readonly target: string;
    readonly base: string;
    readonly platform: string;
    readonly cameraComponent: string;
    readonly wobble: string;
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

// The lobby's picture pass (build-plan 26f, src/modules/lobby_pass.ts), driven by src/modules/lobby.ts.
// A triangle list of one object and one material of a hangar model, with its picture's file name and address; mode 2 = see-through,
// 1 = cut out, 0 = solid.
interface KaspLobbyBatch {
    readonly name: string;
    readonly pic: string;
    readonly url: string;
    readonly pos: Float32Array;
    readonly uv: Float32Array;
    readonly mode: number;
}

// Pieces of a hangar model and their pictures; back / fwd = how far inside and outside the door a ground's top view reaches.
interface KaspLobbyAsset {
    readonly key: string;
    readonly batches: readonly KaspLobbyBatch[];
    readonly pics: ReadonlyMap<string, ImageBitmap>;
    readonly back?: number;
    readonly fwd?: number;
    // The night factor pictures by picture name (26f2), once made.
    readonly nightPics?: ReadonlyMap<string, ImageBitmap>;
    // The lens factor pictures by picture name (26g1), once made.
    readonly lensPics?: ReadonlyMap<string, ImageBitmap>;
    // Where the pieces are moved to when drawn (26k): a turn or a mirror (2 x 2, column by column), a size and a move.
    readonly xr?: readonly number[];
    readonly xs?: number;
    readonly xt?: readonly number[];
    // A seasonal sky's mirrored copies past its two ends (26k).
    readonly skyCopies?: readonly KaspLobbyAsset[];
}

// A seasonal hangar's outside (26k): its sky, town and mist pieces, and its ground just outside the door for the floor blend.
interface KaspLobbySeason {
    readonly asset: KaspLobbyAsset;
    readonly ground: KaspLobbyAsset;
}

// The Halloween hangar's pumpkins (26k) and a candle point in each.
interface KaspLobbyPumpkins {
    readonly asset: KaspLobbyAsset;
    readonly candles: ReadonlyArray<readonly number[]>;
}

// The lowest and highest corner of a piece (x, y, z).
interface KaspLobbyBounds {
    readonly lo: readonly number[];
    readonly hi: readonly number[];
}

// The Christmas hangar's two trees (26l) and how far each reaches.
interface KaspLobbyTrees {
    readonly pine: KaspLobbyAsset;
    readonly pineBig: KaspLobbyAsset;
    readonly bounds: { readonly pine: KaspLobbyBounds; readonly pineBig: KaspLobbyBounds };
}

// The Christmas hangar's own fireplace (the probe's v1.88 ensureXmFire): pieces of its room taken by area, at their own places in that
// room (the fireplace's back middle on the floor is pivot): the fireplace with its chimney, the log pile beside it, the rug in front.
interface KaspLobbyFireplace {
    readonly fire: KaspLobbyAsset;
    readonly logs: KaspLobbyAsset;
    readonly rug: KaspLobbyAsset;
    readonly pivot: readonly number[];
}

// Small glowing points (26l): where each is (x, y, z, its colour and phase), how many, how bright, how fast they twinkle.
interface KaspLobbyBulbs {
    readonly pts: Float32Array;
    readonly n: number;
    readonly bright: number;
    readonly blink: number;
}

// The game's own hangar: its room and floor, and the road's flat ground just outside the door.
interface KaspLobbyStandard {
    readonly std: KaspLobbyAsset;
    readonly ground: KaspLobbyAsset;
    // A point just under each ring lamp's lens (26f2).
    readonly lamps: ReadonlyArray<readonly number[]>;
    // The platform's and the lamp ring's measures for the lobby equip show (31c2); null when the model lacks one of them.
    readonly rings: KaspLobbyRings | null;
}

// One frame of the lobby equip show (31c2, lobby.ts for lobby_pass.ts), in the model's units: the rings, b = (the beam's top, how
// strong it is, the edge's light, the time in seconds), e = (the tank's light, the flash, the beam's light on the hangar, 0), l = (the
// lap's head angle, its strength, how far round it has gone, both edges' light), k = (the tank's size across, up, 0, 0), o = (the
// phase skin, its building front's height, how far it has broken apart, 0), drone = the drone's ball (world place, radius; radius 0 =
// none).
interface KaspLobbyEquipShow {
    readonly rings: KaspLobbyRings;
    readonly b: readonly [number, number, number, number];
    readonly e: readonly [number, number, number, number];
    readonly l: readonly [number, number, number, number];
    readonly k: readonly [number, number, number, number];
    readonly o: readonly [number, number, number, number];
    readonly drone: readonly [number, number, number, number];
}

// The hangar's two rings (31c2, lobby_pass.ts findRings), in the model's units: the plate's middle and top (x, y, z), how far the plate
// and the ring band round it reach from that middle, and the lamp ring above (its middle x, y, its height, its radius).
interface KaspLobbyRings {
    readonly centre: readonly [number, number, number];
    readonly plate: number;
    readonly band: number;
    readonly lamp: readonly [number, number, number, number];
}

// The street side of the hangar: o = outward from the door, l = sideways, wall = the door line along o, the ground, the top of the
// town (sky above it), where the sky backdrop begins along o (skyNear) and the room's top (skyLow).
interface KaspLobbyBox {
    readonly o: readonly [number, number];
    readonly l: readonly [number, number];
    readonly wall: number;
    readonly groundZ: number;
    readonly skyZ: number;
    readonly skyNear: number;
    readonly skyLow: number;
    readonly floorZ: number;
    // the town's reach sideways (along l), for the leaves (26f3)
    readonly u: readonly [number, number];
    // the town's far edge along o, and the rain's height range (the town's bottom to 2500 above the room's top) (26g2)
    readonly far: number;
    readonly z: readonly [number, number];
    // the hangar's room as the model has it (26k: the string lights along the side wall)
    readonly room: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number };
    // the hangar's room, a little inside its walls, floor and roof (26h: the door beam's top, the floating dust)
    readonly roomMin: readonly [number, number, number];
    readonly roomMax: readonly [number, number, number];
}

// Stages 3 and 4 (26g2): the rain. drops = streaks drawn, dens = the share of them shown, drift = the wind added up over time,
// reachEnd = how far out along o the rain falls, color = the rain lit like the outside.
interface KaspLobbyRain {
    readonly drops: number;
    readonly dens: number;
    readonly drift: number;
    readonly speed: number;
    readonly length: number;
    readonly wind: number;
    readonly width: number;
    readonly bright: number;
    readonly reachEnd: number;
    readonly splash: number;
    readonly color: readonly number[];
}

// Stage 1a: the hangar floor drawn again with the outside's ground mirrored in through the door line.
interface KaspLobbyFloorMix {
    readonly ground: KaspLobbyAsset;
    readonly std: KaspLobbyAsset;
    readonly amount: number;
    readonly depth: number;
    readonly bright: number;
    readonly tone: number;
    readonly fade: number;
    readonly inside: number;
    readonly wall: number;
    readonly outR: number;
    readonly lim: readonly [number, number, number];
}

// Stage 2: the atmosphere laid over the picture (the sun's glow, and with their looks fog, snow on the ground, stars, clouds, flash).
interface KaspLobbyAtmos {
    readonly stars: number;
    readonly glow: number;
    readonly sunDir: readonly number[];
    readonly sunCol: readonly number[];
    readonly fog: number;
    readonly fogStart: number;
    readonly fogHeight: number;
    readonly fogMove: number;
    readonly fogCol: readonly number[];
    readonly cover: number;
    readonly spark: number;
    readonly coverCol: readonly number[];
    readonly coverThick: number;
    readonly groundZ: number;
    readonly skyZ: number;
    readonly flash: number;
    readonly bolt: number;
    readonly flashCol: readonly number[];
    readonly cloud: number;
    readonly cloudK: number;
    readonly cloudSpeed: number;
    readonly cloudCol: readonly number[];
}

// Everything one frame of the pass reads (the probe's buildFrame result); a later part adds its stage's field.
// The warning beacon (26d step 9): per light (up to 8, now one) its turning beam's colour x strength (rot, 3 each), its glow all
// round (stb, 3 each) and the beam's direction on the ground (dir, 2 each); reach = the glow's reach, beamReach the beam's, beam =
// how narrow the beam is.
interface KaspLobbySiren {
    readonly lamps: ReadonlyArray<readonly number[]>;
    readonly rot: Float32Array;
    readonly stb: Float32Array;
    readonly dir: Float32Array;
    readonly reach: number;
    readonly beamReach: number;
    readonly beam: number;
}

// The waiting room, the launch lift (26d step 10): how far it has faded in (amount), the tank base, the cylinder round it that is
// kept (radius, the floor height it starts over, the top, soft edges), the stand's half size, the drone's place and the ball
// round it that is kept (x, y, z, radius; radius 0 = none), how near the tank is to a lamp row
// (row, 0 to 1); the shaft's half width, how far the lift has risen (the walls' slide), and the beacon's beam (its colour x strength,
// 0 without it, and its direction on the ground).
interface KaspLobbyRoom {
    readonly amount: number;
    // the hangar's parts are off (the room all in): the lift keeps exactly what the game drew, not the shapes round the tank,
    // its gun and the drone
    readonly exact: boolean;
    readonly base: readonly number[];
    readonly radius: number;
    readonly floor: number;
    readonly top: number;
    readonly soft: number;
    readonly deck: number;
    readonly drone: readonly number[];
    readonly row: number;
    readonly width: number;
    readonly rise: number;
    readonly beamCol: readonly number[];
    readonly beamDir: readonly number[];
    // the way the tank's front (its gun) points on the ground, a unit x, y
    readonly face: readonly number[];
    // the Tanki logo's picture (only its shape is used), null until it is read
    readonly logo: ImageBitmap | null;
}

interface KaspLobbyPassFrame {
    readonly vp: Float32Array;
    readonly cam: readonly [number, number, number];
    readonly time: number;
    readonly box: KaspLobbyBox;
    readonly doorIn: number;
    readonly doorOut: number;
    readonly offset: readonly [number, number, number];
    readonly grade: { readonly inn: readonly number[]; readonly hor: readonly number[]; readonly zen: readonly number[] } | null;
    readonly atmos: KaspLobbyAtmos | null;
    readonly floorMix: KaspLobbyFloorMix | null;
    // Stage 0a (26k): a seasonal outside drawn in place of the game's sky and town (its own brightness); null = the game's own.
    readonly outside: { readonly asset: KaspLobbyAsset; readonly bright: number } | null;
    // Stages 0a2, 1b2 and 2a2c (26k): the Halloween night's pumpkins, string lights, webs, wisps and bats; null = none.
    readonly hw: {
        readonly pumpkins: {
            readonly asset: KaspLobbyAsset;
            readonly n: number;
            readonly candles: Float32Array;
            readonly glowPts: Float32Array;
            readonly glow: number;
            readonly faces: number;
            readonly pool: number;
            readonly dim: number;
        } | null;
        readonly lights: { readonly pts: Float32Array; readonly n: number; readonly bright: number; readonly blink: number } | null;
        readonly webs: { readonly w: Float32Array; readonly n: number; readonly size: number; readonly amount: number; readonly col: readonly number[] } | null;
        readonly wisps: {
            readonly n: number;
            readonly near: number;
            readonly far: number;
            readonly span: readonly number[];
            readonly height: number;
            readonly size: number;
            readonly speed: number;
            readonly bright: number;
            readonly color: readonly number[];
        } | null;
        readonly bats: {
            readonly n: number;
            readonly near: number;
            readonly far: number;
            readonly low: number;
            readonly high: number;
            readonly size: number;
            readonly speed: number;
            readonly haze: readonly number[];
            // the one bat flying inside the hangar now (where it is), or null
            readonly one: readonly number[] | null;
        } | null;
    } | null;
    // Stages 0a3 and 1b3 (26l): the Christmas tree (moved to its spot), its bulbs, star and warm glow, the gifts round its foot, the
    // Christmas lights; null = none.
    readonly xm: {
        readonly tree: { readonly asset: KaspLobbyAsset } | null;
        readonly treeBulbs: KaspLobbyBulbs | null;
        readonly star: KaspLobbyBulbs | null;
        readonly pool: { readonly pts: Float32Array; readonly r: number; readonly amount: number; readonly dim: number } | null;
        readonly gifts: { readonly g: Float32Array; readonly s: Float32Array; readonly n: number } | null;
        readonly lights: KaspLobbyBulbs | null;
    } | null;
    // Stages 0a4 and 1b4 (26l, the probe's v1.88 fireplace): the Christmas hangar's fireplace pieces (placed), then its flames, embers
    // and sparks (P = where and a seed, Q = width, height, brightness, kind; 48 each), pulled toward the camera by pull, at bright; and
    // its flickering light pools.
    readonly fp: {
        readonly pieces: readonly KaspLobbyAsset[];
        readonly fire: { readonly P: Float32Array; readonly Q: Float32Array; readonly n: number };
        readonly pull: number;
        readonly bright: number;
        readonly pools: ReadonlyArray<{ readonly pts: Float32Array; readonly r: number; readonly amount: number; readonly dim: number }>;
    } | null;
    // Stage 0b (26f2): the hangar's walls and floor multiplied by their night factor pictures.
    readonly desun: { readonly asset: KaspLobbyAsset; readonly amount: number } | null;
    // Stage 0b2 (26g1): the ring lamp lenses made dark by their lens factor picture (the overcast).
    readonly lensOff: { readonly asset: KaspLobbyAsset; readonly amount: number } | null;
    // Stage 0c (26g1): the game's sky mesh drawn again with its greyed picture (the overcast).
    readonly sky: { readonly asset: KaspLobbyAsset } | null;
    // Stage 2b (26g4a): the grey sky mesh drawn again with the lightning bolt added, while a flash lasts; pic = the bolt picture
    // (columns = directions across the door, +-0.6 rad), top = the angle up that its top row stands for.
    readonly boltSky: { readonly asset: KaspLobbyAsset; readonly pic: ImageBitmap; readonly top: number } | null;
    // Stage 1b (26f4c): the Halloween hangar's lit lamp heads over the ring lamps, then their light cones (added).
    readonly fixtures: { readonly asset: KaspLobbyAsset; readonly alpha: number; readonly cones: number } | null;
    // Stage 1c (26f2): the ring lamps' light.
    readonly lamps: { readonly list: ReadonlyArray<readonly number[]>; readonly power: number; readonly reach: number; readonly glow: number; readonly color: readonly number[] } | null;
    // Stage 1c2 (26d step 9): the emergency lights on the ring lamps while the game searches; null otherwise.
    readonly siren: KaspLobbySiren | null;
    // Stage 5 (26d step 10): the waiting room while the game searches, laid over everything but the tank; null otherwise.
    readonly room: KaspLobbyRoom | null;
    // Stage 6 (31c2): the lobby equip show on the hangar's rings; null while it does not play.
    readonly equip: KaspLobbyEquipShow | null;
    // Stage 2a2 (26f4b): the night's lights out on the street, the street lamps and the red warning light; null by day.
    readonly nightx: KaspLobbyStreetLights | null;
    // Stage 2a2b (26f4a): the clear night's extras, the town's lit windows and the shooting star; null by day.
    readonly ncx: KaspLobbyNightExtras | null;
    // Stage 2a3a (26f3): the normal day's extras, the white clouds over the sky and the leaves in the street; null at night.
    readonly ndx: KaspLobbyDayExtras | null;
    // Stages 3 and 4 (26g2): the rain splashes on the street, then the falling streaks; null = no rain.
    readonly rain: KaspLobbyRain | null;
    // Stage 1d (26g5): the wet floor by the door and the street; null = dry.
    readonly wet: KaspLobbyWet | null;
    // Stage 4 (26g5): the drips from the door's top edge; null = none.
    readonly drips: KaspLobbyDrips | null;
    // Stage 2a (26h): the foggy looks' extras (also on for the searchlight and the cones at night); null = none.
    readonly fogx: KaspLobbyFogExtras | null;
    // Stage 4 (26h): the dust floating in the hangar's light, n specks; null = none.
    readonly motes: { readonly n: number; readonly bright: number; readonly color: readonly number[] } | null;
    // Stage 4 (26j): the snow outside (with its drift and gust, which move every kind of speck, and its glow near the street lamps
    // at night) and the snow blown into the hangar; null = none.
    readonly snow: {
        readonly flakes: number;
        readonly speed: number;
        readonly size: number;
        readonly wind: number;
        readonly drift: number;
        readonly glow: {
            readonly n: number;
            readonly start: number;
            readonly gap: number;
            readonly sides: readonly number[];
            readonly z: number;
            readonly r: number;
            readonly amount: number;
            readonly color: readonly number[];
        } | null;
        readonly gust: number;
        readonly sway: number;
        readonly bright: number;
        readonly reach: number;
        readonly color: readonly number[];
    } | null;
    readonly snowIn: {
        readonly n: number;
        readonly speed: number;
        readonly size: number;
        readonly wind: number;
        readonly sway: number;
        readonly bright: number;
        readonly color: readonly number[];
    } | null;
    // Stages 1e and 4 (26j): the snowy day's icicles on the door's top edge and the snow drift on the floor inside the door.
    readonly swx: {
        readonly ice: {
            readonly n: number;
            readonly top: number;
            readonly at: number;
            readonly span: readonly number[];
            readonly len: number;
            readonly width: number;
            readonly glint: number;
            readonly color: readonly number[];
        } | null;
        readonly drift: {
            readonly amount: number;
            readonly depth: number;
            readonly lim: readonly number[];
            readonly floorZ: number;
            readonly spark: number;
            readonly gust: number;
            readonly color: readonly number[];
        } | null;
    } | null;
    // Stage 2a3 (26i): the very sunny day's birds and heat shimmer, only by day; null = none.
    readonly sunx: {
        readonly shimmer: { readonly amount: number; readonly height: number; readonly speed: number } | null;
        readonly birds: {
            readonly n: number;
            readonly near: number;
            readonly far: number;
            readonly low: number;
            readonly high: number;
            readonly size: number;
            readonly speed: number;
            readonly haze: readonly number[];
        } | null;
    } | null;
}

// amount = how wet, depth = how far in from the door, puddles = how much is standing water, shine = how strongly they mirror,
// rings = rings in the puddles (0 without rain), floorZ = the floor's top, lim = across the door (left, right, edge softness),
// sky = the colour a mirrored ray that leaves the screen gets, flash = the lightning's flash now.
interface KaspLobbyWet {
    readonly amount: number;
    readonly depth: number;
    readonly puddles: number;
    readonly shine: number;
    readonly rings: number;
    readonly floorZ: number;
    readonly lim: readonly number[];
    readonly sky: readonly number[];
    readonly flash: number;
}

// n drops along the door's top edge (top) at `at` along o, across span; g = gravity; ground = the floor's top; splash = the rings.
interface KaspLobbyDrips {
    readonly n: number;
    readonly top: number;
    readonly at: number;
    readonly span: readonly number[];
    readonly g: number;
    readonly width: number;
    readonly bright: number;
    readonly splash: number;
    readonly wind: number;
    readonly ground: number;
    readonly color: readonly number[];
}

interface KaspLobbyStreetLights {
    readonly fog: number;
    readonly fogStart: number;
    readonly fogCol: readonly number[];
    readonly lamps: {
        readonly count: number;
        readonly start: number;
        readonly gap: number;
        readonly left: number;
        readonly right: number;
        readonly height: number;
        readonly size: number;
        readonly halo: number;
        readonly bright: number;
        readonly color: readonly number[];
        readonly postCol: readonly number[];
    } | null;
    readonly red: { readonly pos: readonly number[]; readonly size: number; readonly halo: number; readonly bright: number } | null;
    // the foggy night's searchlight and the ring lamps' cones (26h), drawn by stage 2a; amount already x the night amount
    readonly search: { readonly amount: number; readonly width: number; readonly origin: readonly number[]; readonly dir: readonly number[]; readonly color: readonly number[] } | null;
    readonly cones: {
        readonly amount: number;
        readonly lamps: ReadonlyArray<readonly number[]>;
        readonly angle: number;
        readonly reach: number;
        readonly dust: number;
        readonly color: readonly number[];
    } | null;
}

// Stage 2a (26h): the foggy day's floor fog, the fog banks and the door's light beam (with its lit patch on the floor); 0 = that part off.
interface KaspLobbyFogExtras {
    readonly floor: number;
    readonly floorH: number;
    readonly floorDepth: number;
    readonly floorSpeed: number;
    readonly floorLumps: number;
    readonly floorOut: number;
    readonly floorIn: readonly number[];
    readonly floorOutCol: readonly number[];
    readonly banks: number;
    readonly bankSize: number;
    readonly bankSpeed: number;
    readonly bankGaps: number;
    readonly bankHigh: number;
    readonly bankStart: number;
    readonly bankCol: readonly number[];
    readonly far: number;
    readonly beam: number;
    readonly pool: number;
    readonly dust: number;
    readonly soft: number;
    readonly beamCol: readonly number[];
    readonly beamDir: readonly number[];
    readonly door: readonly number[];
}

interface KaspLobbyNightExtras {
    readonly hor: readonly number[];
    // the stars on the sky painted behind the town (the same amount as stage 2's stars on the real sky)
    readonly stars: number;
    readonly zen: readonly number[];
    readonly windows: { readonly amount: number; readonly dense: number; readonly size: number; readonly near: number; readonly far: number; readonly change: number } | null;
    // a = start and b = end (across, up) in radians in the door's frame, t = 0 to 1 along the flight
    // fireflies low over the street and moths round the ring lamps (26f4c)
    readonly flies: {
        readonly n: number;
        readonly near: number;
        readonly far: number;
        readonly span: readonly number[];
        readonly height: number;
        readonly size: number;
        readonly speed: number;
        readonly bright: number;
        readonly color: readonly number[];
    } | null;
    readonly moths: {
        readonly lamps: ReadonlyArray<readonly number[]>;
        readonly perLamp: number;
        readonly size: number;
        readonly speed: number;
        readonly alpha: number;
        readonly color: readonly number[];
    } | null;
    // the street lamps' light on the street and the walls under them (26f4b)
    readonly pools: {
        readonly amount: number;
        readonly r: number;
        readonly n: number;
        readonly start: number;
        readonly gap: number;
        readonly sides: readonly number[];
        readonly h: number;
        readonly color: readonly number[];
    } | null;
    readonly meteor: { readonly a: readonly number[]; readonly b: readonly number[]; readonly t: number; readonly length: number; readonly width: number; readonly bright: number } | null;
}

interface KaspLobbyDayExtras {
    readonly clouds: { readonly amount: number; readonly cover: number; readonly size: number; readonly speed: number; readonly color: readonly number[]; readonly shade: readonly number[] } | null;
    // n leaves; P = place and size, A = length axis and kind, B = width axis and hue (4 numbers each, 64 slots)
    readonly leaves: { readonly n: number; readonly P: Float32Array; readonly A: Float32Array; readonly B: Float32Array; readonly size: number; readonly ground: number; readonly floor: number; readonly light: readonly number[]; readonly sun: readonly number[] } | null;
}

// One pass per GL context; draw throws when a stage breaks (the game's GL state is put back first).
interface KaspLobbyGpu {
    readonly draw: (frame: KaspLobbyPassFrame) => void;
    readonly dispose: () => void;
    // For the owner's console checks (26d step 9): the emergency lights' program (made, or why not) and how often they were drawn.
    readonly siren: () => { readonly program: string; readonly drawn: number };
}

interface KaspLobbyPassApi {
    readonly make: (gl: WebGL2RenderingContext) => KaspLobbyGpu;
    readonly loadStandard: (folder: string) => Promise<KaspLobbyStandard>;
    readonly nightPictures: (asset: KaspLobbyAsset) => Promise<ReadonlyMap<string, ImageBitmap>>;
    // The Halloween hangar's lamp heads round the ring lamps' spots and their light cones (26f4c), from the extension's hangars/ folder.
    readonly loadFixtures: (base: string, lamps: ReadonlyArray<readonly number[]>) => Promise<KaspLobbyAsset>;
    // The overcast (26g1): the ring lamp lenses' factor picture, and the game's sky mesh with its picture greyed (saved once made).
    readonly lensPictures: (asset: KaspLobbyAsset) => Promise<ReadonlyMap<string, ImageBitmap>>;
    readonly loadSky: (folder: string, grey: { readonly amount: number; readonly contrast: number; readonly tint: readonly number[] }) => Promise<KaspLobbyAsset>;
    // A seasonal outside and the Halloween pumpkins (26k), from the extension's hangars/ folder.
    readonly loadSeason: (base: string, season: string) => Promise<KaspLobbySeason>;
    readonly loadPumpkins: (base: string) => Promise<KaspLobbyPumpkins>;
    // The Christmas hangar's two trees (26l), from the extension's hangars/ folder.
    readonly loadTrees: (base: string) => Promise<KaspLobbyTrees>;
    // The Christmas hangar's own fireplace (26l), from the extension's hangars/ folder.
    readonly loadFireplace: (base: string) => Promise<KaspLobbyFireplace>;
}

// MAIN world, defined by src/modules/hangar_files.ts (26e): its two floor steps, used by lobby_pass.ts for the night floor (26f2).
interface KaspHangarPictures {
    readonly removeSun: (px: Uint8ClampedArray, W: number, H: number) => void;
    readonly flattenPicture: (px: Uint8ClampedArray, W: number, H: number) => void;
    // The saved store of made files: the saved one for name, or make it and save it (null = could not be made).
    readonly saved: (name: string, make: () => Promise<Blob | null>) => Promise<Blob | null>;
    // Whether the floor picture the game gets is the cleaned one (the look's choice).
    readonly floorCleaned: boolean;
    // What was changed on the wall picture the game gets ('' = nothing, '-xmas' = the Christmas screens' shadows cleaned off,
    // '-banners' = the Birthday banners), for the saved names of pictures made from it.
    readonly wallTag: string;
    // The hangar model's object names, filled once the game has its model (empty until then).
    readonly modelParts: ReadonlySet<string>;
}

// MAIN world, defined by src/modules/lobby.ts (build-plan 26a). The injector calls start once its lobby edit went in; the game's
// hangar system calls frame first thing in every lobby frame.
interface KaspLobby {
    readonly start: (names: KaspLobbyNames) => void;
    readonly frame: (system: unknown) => void;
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
    // Called when the Combos window opens: the show's sound is read once.
    readonly equipPrepare: () => void;
    // Read-only, for the owner's console checks.
    readonly frames: number;
    readonly game: KaspLobbyRecord | null;
    readonly state: Readonly<Record<string, unknown>>;
}

// The battle search moment (26d step 9, src/modules/lobby_search.ts), read by lobby.ts in its lobby frames: on while the game
// searches; the other four are the switches as they were at the search's start .
interface KaspSearch {
    on: boolean;
    camera: boolean;
    drone: boolean;
    alert: boolean;
    room: boolean;
}

// The lobby drone (lobby_drone.ts, F-85): what lobby.ts hands it, the part of lobby.ts's scene it reads, and what it gives back.
interface KaspLobbyDroneScene {
    readonly system: Record<string, unknown>;
    readonly record: KaspLobbyRecord;
    readonly want: { readonly c: KaspLobbyVector; readonly t: KaspLobbyVector; readonly rightX: number; readonly rightY: number };
    readonly droneHome: KaspLobbyVector | null;
}
interface KaspLobbyDroneEnv {
    readonly DEG: number;
    readonly isBag: (value: unknown) => value is Record<string, unknown>;
    readonly bag: (owner: Record<string, unknown>, name: string) => Record<string, unknown>;
    readonly num: (owner: Record<string, unknown>, name: string) => number;
    readonly readVector: (vector: Record<string, unknown>, n: KaspLobbyNames) => KaspLobbyVector;
    readonly writeVector: (vector: Record<string, unknown>, n: KaspLobbyNames, value: KaspLobbyVector) => void;
    readonly wrapAngle: (a: number) => number;
    // lobby.ts's live state, read at each call
    readonly names: () => KaspLobbyNames | null;
    readonly scene: () => KaspLobbyDroneScene | null;
    readonly broken: () => boolean;
    // the battle search's waiting room still fading in (lobby.ts): the drone waits where it stopped until the hangar is gone
    readonly roomComing: () => boolean;
}
interface KaspLobbyDroneApi {
    // one flight step, each lobby frame
    readonly fly: (s: KaspLobbyDroneScene, n: KaspLobbyNames, now: number, dt: number) => void;
    // the game's drone system's end-of-update call
    readonly drone: (system: unknown) => void;
    // the drone back to the game's own hover
    readonly restore: (s: KaspLobbyDroneScene, n: KaspLobbyNames) => void;
    // a new scene: the flight starts again
    readonly reset: () => void;
    // where the drone flies now, null before the flight
    readonly position: () => KaspLobbyVector | null;
    // for the owner's console checks (window.__kaspLobby.state)
    readonly debug: () => Readonly<Record<string, unknown>>;
}

// Published by src/injector.ts, the page's world's first script (audit 2026-11-30, F-77): the extension's saved settings for the
// page's world, which cannot reach window.kaspSwitches. isOn(key): a switch by the rule of switches.ts; choice(key): the text under
// a key, null with none; volume(key): a 0 to 100 slider (no key: 100) as a loudness, the square of its share; language(): the
// game's language from language.ts's mark on <html>, English until it is there.
interface KaspPageSettings {
    readonly isOn: (key: string) => boolean;
    readonly choice: (key: string) => string | null;
    readonly volume: (key: string) => number;
    readonly language: () => KaspLanguageCode;
}

// Published by src/injector.ts with its one fetch wrapper (audit 2026-11-30, F-81). fetch: the page's own fetch, which asks no part;
// hangar: set by hangar_files.ts, its answer for a request (asked after the old pictures' part), or null to let it go out.
interface KaspRequests {
    readonly fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
    hangar: ((input: RequestInfo | URL, init?: RequestInit) => Promise<Response> | null) | null;
}

// Published by src/modules/core/glide.ts (MAIN world, audit 2026-11-30, F-78): the page's one smooth mouse wheel. A glider glides
// one list at a time: notch(box, down, event) a wheel notch, by(box, down, pixels) an arrow's step (down: scrollTop, else
// scrollLeft), stop(), moving(). glider(yields): yields, any other move of the list ends the glide. hookLists(selector, glider):
// up-and-down lists the browser scrolls, hooked as the mouse comes over them; stopOnPress(selector, glider): a press on such a box
// stops its glide.
interface KaspGlider {
    readonly notch: (box: Element, down: boolean, event: WheelEvent) => void;
    readonly by: (box: Element, down: boolean, pixels: number) => void;
    readonly stop: () => void;
    readonly moving: () => boolean;
}

interface KaspGlide {
    readonly glider: (yields: boolean) => KaspGlider;
    readonly hookLists: (selector: string, glider: KaspGlider) => void;
    readonly stopOnPress: (selector: string, glider: KaspGlider) => void;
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

// Added to the game's garage module by the injector (patchCombos): the garage state and the game's own actions, each true when the
// action was given to the game's store (MAIN world only).
interface KaspCombosHook {
    readonly names: KaspComboNames;
    // the game's own pictures (addresses read from its bundle), null when not found
    readonly icons: Readonly<Record<'standardSkin' | 'standardShot' | 'noAugment' | 'noAugmentHull' | 'locked', string | null>>;
    readonly garage: () => unknown;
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

// One saved part of a combo (load-bearing: the stored list and the export file, 31d). id: the game's item or augment id as text;
// base: its item family (for an augment, its turret's or hull's family), so the highest Mk owned is equipped; name and picture as
// last seen (the picture only as an https address on a tankionline.com host).
interface KaspComboPart {
    readonly id: string;
    readonly base: string;
    readonly name: string;
    readonly picture: string | null;
}

type KaspComboSlot = 'turret' | 'hull' | 'grenade' | 'drone' | 'paint' | 'turretAugment' | 'hullAugment' | 'turretSkin' | 'hullSkin' | 'turretShot';

// One saved combo (load-bearing). protections: exactly 4 slots, or null when the combo leaves protections alone.
type KaspCombo = { readonly id: string; readonly name: string; readonly order: number; readonly protections: readonly (KaspComboPart | null)[] | null } & {
    readonly [slot in KaspComboSlot]: KaspComboPart | null;
};

// What an equip did to each part (load-bearing for 31b and 31c).
interface KaspComboReportPart {
    readonly slot: string;
    readonly name: string;
    readonly status: 'applied' | 'unchanged' | 'not-owned' | 'failed';
    readonly reason?: string;
}

interface KaspComboReport {
    readonly ok: boolean;
    readonly garage: 'loaded' | 'not-loaded';
    // time left of the equip cooldown when the equip was refused for it, else 0
    readonly cooldownMs: number;
    // why nothing was sent: the combo is not in the list, an equip is still running, the cooldown runs, or a battle search runs
    readonly reason?: 'missing' | 'busy' | 'cooldown' | 'searching';
    readonly parts: readonly KaspComboReportPart[];
}

// Published by src/modules/garage/combos.ts (MAIN world): the combo manager's service, which 31b and 31c use. ready(): the garage's
// items are in the game's memory (the garage was opened this session). read(): what is worn now, as a combo not saved yet (null
// before the garage was opened). save() stores what is worn ('not-loaded' before that, 'empty' with nothing worn, 'storage' when the
// browser refused the write). equip() resolves with the report.
interface KaspComboService {
    readonly ready: () => boolean;
    readonly read: () => KaspCombo | null;
    readonly save: () => Promise<{ readonly ok: true; readonly combo: KaspCombo } | { readonly ok: false; readonly reason: 'not-loaded' | 'empty' | 'storage' }>;
    readonly list: () => readonly KaspCombo[];
    readonly equip: (id: string) => Promise<KaspComboReport>;
    readonly rename: (id: string, name: string) => boolean;
    readonly remove: (id: string) => boolean;
    readonly reorder: (ids: readonly string[]) => boolean;
    readonly cooldownMs: () => number;
    // 31b: the saved combo fully worn now, or null
    readonly worn: () => string | null;
    // each saved combo's parts as they are now in the game, the one fully worn and the one exactly worn (the Save card says it is
    // already saved), from one read of the garage (a screen's drawing asks once, never per card); null before the garage is loaded
    readonly snapshot: () => KaspComboSnapshot | null;
    // the garage's data from the lobby (spike 2026-12-02): sends the game's own garage request when the garage is not loaded and
    // waits for the data (when the lobby's Combos window opens, or a press of Equip after a failed try, up to 30 s); true once the
    // garage is loaded
    readonly loadGarage: () => Promise<boolean>;
    // 31d1: these saved combos saved as one file through the browser's download (false when none of them is saved); the browser's file
    // picker (null when closed without a file; call it from the click itself); a file's combos added (needs the garage loaded)
    readonly exportFile: (ids: readonly string[]) => Promise<boolean>;
    readonly chooseFile: () => Promise<File | null>;
    readonly importFile: (file: Blob) => Promise<KaspComboImport>;
    // 31d2: one saved combo's chat line `TOTK1 <turret> + <hull>: <code>` (at most 299 letters, the lobby chat box's limit; null when it is not saved); the chat
    // line in a text, broken or not (null when there is none); a chat line's combo added (needs the garage loaded)
    readonly shareLine: (id: string) => Promise<string | null>;
    readonly findCode: (text: string) => string | null;
    readonly addCode: (text: string) => Promise<KaspComboCodeAdd>;
    // what each of these chat lines is before any click: broken, newer, a combo already saved, or new (one garage read for all;
    // nothing written)
    readonly codeStates: (lines: readonly string[]) => Promise<KaspComboCodeState[]>;
}

type KaspComboCodeState = 'broken' | 'newer' | 'saved' | 'new';

// What adding a chat code did (load-bearing): the added combo's name and how many of its parts this game does not list (left out),
// or why nothing was added
type KaspComboCodeAdd =
    | { readonly ok: true; readonly name: string; readonly left: number }
    | { readonly ok: false; readonly reason: 'not-code' | 'broken' | 'newer' | 'known' | 'nothing' | 'not-loaded' | 'storage' };

// What an import did (load-bearing for 31d2): the counts, or why the whole file was refused (nothing added then)
type KaspComboImport =
    | { readonly ok: true; readonly added: number; readonly known: number; readonly broken: number }
    | { readonly ok: false; readonly reason: 'not-ours' | 'damaged' | 'newer' | 'too-big' | 'not-loaded' | 'storage' };

interface KaspComboSnapshot {
    readonly worn: string | null;
    readonly same: string | null;
    readonly views: ReadonlyMap<string, readonly KaspComboView[]>;
}

// One part of a saved combo as it is now (31b): its name and picture read live from the game, whether the player still owns it
// (an augment whose list the game has not sent yet counts as owned) and whether it is worn now. slot: a KaspComboSlot, or
// `protection` for each protection.
interface KaspComboView {
    readonly slot: string;
    readonly name: string;
    readonly picture: string | null;
    readonly owned: boolean;
    readonly worn: boolean;
    // a slot the combo left on standard (no augment, the standard skin or shot colour), or locked (the turret or hull has no skins
    // or shot colours at all): the line shows the game's own picture for it
    readonly state?: 'standard' | 'locked';
}

interface Window {
    __kaspPage?: KaspPageSettings;
    __kaspGlide?: KaspGlide;
    __kaspRequests?: KaspRequests;
    __kaspLobby?: KaspLobby;
    __kaspSearch?: KaspSearch;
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
    __kaspComboService?: KaspComboService;
    // on while the lobby's Combos window waits for the garage: the game's server messages are carried out in slices (injector.ts)
    __kaspSocketSlices?: boolean;
    // The garage's Combos tab (31b, combos_screen.ts): the game's empty category INVISIBLE added to the garage bar's list by the
    // injector (patchComboTab), which asks it the tab's name, the tab to light, the screen title and whether the tank shows; and
    // page_marks.ts, which tells it each change of the lit garage tab.
    __kaspCombosTab?: {
        readonly label: () => string;
        readonly index: (game: number, category: unknown) => number;
        readonly title: (category: unknown) => string;
        readonly shows: (category: unknown) => boolean;
        readonly seen: (tab: string | null) => void;
    };
    __kaspLobbyPass?: KaspLobbyPassApi;
    // The one lobby look list (lobby_looks.ts), in the page's world only; missing if that file did not run.
    __kaspLobbyLooks?: typeof KASP_LOBBY_LOOKS;
    // The lobby drone's roast lines in English and Russian (drone_roasts.ts), in the page's world only; missing if that file did not run.
    // The eleven looks' presets (lobby_presets.ts, F-85), read by lobby.ts.
    __kaspLobbyPresets?: Readonly<Record<KaspLobbyLookName, LobbyLook>>;
    // Makes the lobby drone's flight and roast bubble (lobby_drone.ts, F-85), called once by lobby.ts.
    __kaspLobbyDroneMaker?: (env: KaspLobbyDroneEnv) => KaspLobbyDroneApi;
    __kaspDroneRoasts?: ReadonlyArray<Readonly<Record<KaspLanguageCode, string>>>;
    __kaspHangarPictures?: KaspHangarPictures;
    __kaspShowroom?: KaspShowroom;
    __kaspComboAnim?: KaspComboAnim;
    // The garage tank's field names (src/injector.ts, also written by the garage's camera function): the node fields the lobby equip
    // show's spring uses too (31c2).
    __kaspShowroomModel?: KaspShowroomModel;
    // The lobby's Combos window (31c, lobby_combos.ts): opened and closed by the dock (lobby_ui.ts), its closer pressed to close it.
    __kaspLobbyCombos?: KaspLobbyCombos;
    // The lobby dock (lobby_ui.ts) for the Combos window's bar button: switch to a member, or close one with the closing animation.
    __kaspDock?: { readonly swapTo: (key: string) => void; readonly close: (key: string) => void };
    __kaspShowroomParts?: KaspShowroomParts;
    __kaspSendAction?: (className: string, obj: unknown) => void;
    __kaspSendKill?: (className: string, obj: unknown) => void;
    // Set by the first line of the edited game code (injector.ts, GAME_RAN_MARK) and deleted at once: the edited code started.
    __kaspGameRan?: number;
    __kaspSendBattleTime?: (className: string, obj: unknown) => void;
    __kaspSendGrenadeThrow?: (reload?: unknown) => void;
    __kaspSendTankInfo?: (className: string, obj: unknown) => void;
    __kaspSendUserId?: (obj: unknown, idProp: string) => void;
    __kaspSendGarageItem?: (obj: unknown, idProp: string, nameProp: string, categoryProp: string, mountedProp: string) => void;
    // MAIN world only (src/injector.ts): the category the game keeps as the open settings tab when it is the extension's tab,
    // and the function the patched settings tab list calls to add that tab.
    __kaspSettingsTab?: Record<string, unknown>;
    __kaspSettingsTabAdd?: (items: unknown[], make: (key: unknown) => unknown, keyField: string, categoryField: string) => unknown[];
    // MAIN world only: the address of the change column's header picture, read by the game's header code (build-plan 18a).
    __kaspChangeHeader?: string;
    // MAIN world only (build-plan 19, reworked by 28): called by the game's chat code with each message it adds, and by the end of
    // the game's chat display constructor with the display and the game's function that redraws it.
    __kaspChat?: (event: unknown) => void;
    __kaspChatView?: (display: unknown, redraw: unknown) => void;
    // MAIN world only (build-plan 24): the time (ms) until which the next shop success dialog is skipped, set by the patched showcase
    // card click and used up by the dialog's mount; and the two functions the patched dialog calls when it draws and when it mounts.
    __kaspShopSkipUntil?: number;
    __kaspShopHide?: (dialog: object) => boolean;
    __kaspShopMounted?: (dialog: object, close: () => void) => void;
    // MAIN world only, defined by src/modules/shop_quick_buy.ts: called by each showcase card the game mounts (adds the Buy all button),
    // and, with the injector's skipped dialog, the signal that a purchase of a running Buy all went through.
    __kaspShopCard?: () => void;
    // Called by each showcase card the game unmounts (takes the Buy all button out, the game reuses its grid for the other shop tabs).
    __kaspShopCardGone?: () => void;
    __kaspShopDialogShown?: () => void;
    kaspLanguage?: KaspLanguage;
    kaspGarageTab?: KaspGarageTabReader;
    kaspOldPictures?: KaspOldPictures;
    kaspSwitches?: KaspSwitches;
    kaspTabEditor?: KaspTabEditor;
    kaspRowLooks?: KaspRowLooks;
    kaspTabRules?: KaspTabRules;
    kaspLoadingScreens?: KaspLoadingScreens;
    kaspMessages?: KaspMessages;
    kaspBattle?: KaspScreen;
    kaspGarage?: KaspScreen;
}
