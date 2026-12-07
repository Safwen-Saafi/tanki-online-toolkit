// Isolated-world content script. Sends the owner's weapon sounds (Magnum, Striker, Gauss) to src/injector.ts, which then
// makes the game decode those files instead of the game's own sound files (see the sound swap there), so the game still
// plays them where it always played the sound. The game has a sound file for each distance of a shot, so each of the
// owner's files lists the game's resource numbers it stands for. extension/data/weapon_sounds.json holds the groups (a file in
// extension/sounds/ and its numbers), so a game update that renumbers a sound is fixed by
// editing that file. A group may name a turret ("turret": "gauss"): it is for a sound file that several turrets share (the
// lock-on sounds), so it is not swapped as the game decodes it, which is before the game says which turret the player has.
// It is sent once as it is (kasp:late-sounds), and the injector writes it into the game's decoded sound while that turret is the
// mounted one. This script makes out the mounted turret from the game's announcement (kasp:mounted: from the garage's items,
// which carry the item's name, and from the battle's tank list, which carries ids only) and tells the injector (kasp:turret).
// A file that cannot be loaded leaves its numbers as the game's own sound; when nothing can be loaded, nothing is sent. Each
// group names its weapon ("weapon": "magnum"), and each weapon has its own switch in the extension's settings tab, read once at
// start: a weapon switched off keeps the game's own sounds, and with every weapon off nothing is set up at all.
// The far shot files (another tank's shot from over about 80 m, which the game plays at full volume at any distance) are not
// listed by number: the "far" list names a far sound per weapon (kasp:far-sounds), and the injector writes it into every far
// file of that weapon the game names in the battle.
// It runs in a feature box (core/box.ts): switched off, it follows the mounted turret no more; the sounds already swapped stay
// swapped (only the injector can undo that). A file that cannot be loaded is not an error of the box: start() warns and stops.
import { startBox } from '../core/box';
import { kaspMessages } from '../core/messages';
import { kaspSwitches } from '../core/switches';
import type { SkinsDatabase } from '../garage/garage_skins';

// Posted once by src/modules/sounds/weapon_sounds.ts: the owner's files for sounds that depend on the mounted turret (the lock sounds).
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

// Posted by src/modules/sounds/weapon_sounds.ts whenever the mounted turret, as a plain item name ("gauss"), changes; "" when unknown.
interface KaspTurretMessage {
    readonly type: "kasp:turret";
    readonly turret: string;
}

// Posted once by src/modules/sounds/weapon_sounds.ts: the owner's far sound of each weapon. src/injector.ts writes it into every far shot
// file of that weapon the game names (the game plays those at full volume at any distance, so the file itself must sound far).
interface KaspFarSoundsMessage {
    readonly type: "kasp:far-sounds";
    readonly groups: Array<{ readonly weapon: string; readonly data: ArrayBuffer }>;
}

// Posted by src/modules/sounds/weapon_sounds.ts once it is listening: src/injector.ts then says again the last kasp:mounted.
interface KaspMountedRequestMessage {
    readonly type: "kasp:mounted-request";
}

// One of the owner's sound files and the resource numbers of the game's sound files (four numbers joined with "/", for
// example "0/16723/73/223") that decode it instead of their own data.
interface KaspSoundReplacement {
    readonly data: ArrayBuffer;
    readonly numbers: string[];
}

// Posted once by src/modules/sounds/weapon_sounds.ts to src/injector.ts: the files to decode in place of game sound files. Until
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

// A far sound: the file for every far shot file of the weapon. Its numbers are not listed: the game names them in the battle.
interface FarSoundGroup {
    readonly file: string;
    readonly weapon: string;
}

interface WeaponSoundConfig {
    readonly replace: readonly WeaponSoundGroup[];
    readonly far: readonly FarSoundGroup[];
    // for each turret (a plain item name) the ids the game gives it in a battle (the ones the garage's item carries)
    readonly turrets?: Readonly<Record<string, readonly string[]>>;
}

startBox('weapon-sounds', (box) => {
    'use strict';

    const LOG = '[KI-test][weapon_sounds]';
    const CONFIG_PATH = 'data/weapon_sounds.json';
    const SKINS_PATH = 'data/skins.json';
    const SOUNDS_DIR = 'sounds/';
    // A weapon's switch is this followed by the group's weapon, for example kasp_weaponsounds_magnum.
    const SWITCH_PREFIX = 'kasp_weaponsounds_';
    const SAFE_FILE_NAME = /^[\w-]+(?:\.[\w-]+)*\.(?:mp3|ogg|wav)$/i;
    // The four numbers of a game sound address joined with "/", for example 0/16723/73/223 (the injector checks it too).
    const RESOURCE_NUMBER = /^\d+(?:\/\d+){1,5}$/;
    // An item's name as skins.json writes it ("gauss"), and an item id as the game writes it.
    const TURRET_NAME = /^[a-z][a-z0-9-]*$/;
    const ITEM_ID = /^\d{1,20}$/;
    const MAX_BYTES = 2 * 1024 * 1024;
    // The most groups read from the list. src/injector.ts has its own MAX_SWAP_FILES, so change both together.
    const MAX_FILES = 10;
    // The most far sounds read from the list. src/injector.ts has its own MAX_FAR_GROUPS, so change both together.
    const MAX_FAR = 4;
    const MAX_ITEM_NAME = 60;
    const MAX_TURRETS = 40;
    const MAX_IDS = 10;

    // A weapon's switch, set in the extension's settings tab: read through the switch service (src/modules/core/switches.ts) when
    // the list is read at start, so a change applies after a reload. Without the service every switch counts as on.
    function isWeaponOn(weapon: string): boolean {
        return kaspSwitches.isOn(SWITCH_PREFIX + weapon);
    }

    // What the data file holds that was left out. They are printed in one warning when the file is read, so a typo in the
    // file is never lost without a word.
    const problems: string[] = [];

    // The resource numbers in a list; a value that is not a number of the right form is left out, so a mistake in the
    // file costs one sound, not the rest.
    function parseNumbers(value: unknown, where: string): string[] {
        if (!Array.isArray(value)) {
            problems.push(`${where}: "numbers" is not a list`);
            return [];
        }
        return value.filter((item): item is string => {
            const valid = typeof item === 'string' && RESOURCE_NUMBER.test(item);
            if (!valid) problems.push(`${where}: ${JSON.stringify(item)} is not a resource number`);
            return valid;
        });
    }

    // One group of the list: a safe file name, at least one usable number and the weapon it belongs to, or null. A group with
    // no plain weapon name is dropped, so every sound has a switch. A group with a turret that is not a plain name is dropped,
    // so a typo never turns a one-turret sound into a sound for every turret.
    function parseGroup(value: unknown, index: number): WeaponSoundGroup | null {
        const where = `group ${index + 1}`;
        if (!value || typeof value !== 'object') {
            problems.push(`${where}: not an object, left out`);
            return null;
        }
        const group = value as Partial<Record<keyof WeaponSoundGroup, unknown>>;
        if (typeof group.file !== 'string' || !SAFE_FILE_NAME.test(group.file)) {
            problems.push(`${where}: ${JSON.stringify(group.file)} is not a plain sound file name, left out`);
            return null;
        }
        const label = `${where} (${group.file})`;
        const numbers = parseNumbers(group.numbers, label);
        if (numbers.length === 0) {
            problems.push(`${label}: no usable number, left out`);
            return null;
        }
        if (typeof group.weapon !== 'string' || !TURRET_NAME.test(group.weapon)) {
            problems.push(`${label}: weapon ${JSON.stringify(group.weapon)} is not a plain name, left out`);
            return null;
        }
        if (group.turret === undefined) return { file: group.file, numbers, weapon: group.weapon };
        if (typeof group.turret !== 'string' || !TURRET_NAME.test(group.turret)) {
            problems.push(`${label}: turret ${JSON.stringify(group.turret)} is not a plain name, left out`);
            return null;
        }
        return { file: group.file, numbers, weapon: group.weapon, turret: group.turret };
    }

    // The far sounds: a safe file name and a plain weapon name each; a bad one is left out with its reason.
    function parseFar(value: unknown): FarSoundGroup[] {
        if (value === undefined) return [];
        if (!Array.isArray(value)) {
            problems.push('"far" is not a list, left out');
            return [];
        }
        if (value.length > MAX_FAR) problems.push(`${value.length} far sounds, only the first ${MAX_FAR} load`);
        const far: FarSoundGroup[] = [];
        value.slice(0, MAX_FAR).forEach((item: unknown, index) => {
            const where = `far ${index + 1}`;
            const group = (item && typeof item === 'object' ? item : {}) as Partial<Record<keyof FarSoundGroup, unknown>>;
            if (typeof group.file !== 'string' || !SAFE_FILE_NAME.test(group.file)) {
                problems.push(`${where}: ${JSON.stringify(group.file)} is not a plain sound file name, left out`);
            } else if (typeof group.weapon !== 'string' || !TURRET_NAME.test(group.weapon)) {
                problems.push(`${where} (${group.file}): weapon ${JSON.stringify(group.weapon)} is not a plain name, left out`);
            } else {
                far.push({ file: group.file, weapon: group.weapon });
            }
        });
        return far;
    }

    // The ids the game gives each turret in a battle, by the turret's plain name.
    function parseTurrets(value: unknown): Record<string, string[]> {
        const turrets: Record<string, string[]> = {};
        if (value === undefined) return turrets;
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            problems.push('"turrets" is not an object, left out');
            return turrets;
        }
        for (const [name, ids] of Object.entries(value as Record<string, unknown>).slice(0, MAX_TURRETS)) {
            if (!TURRET_NAME.test(name) || !Array.isArray(ids)) {
                problems.push(`turrets: ${JSON.stringify(name)} is not a plain name with a list of ids, left out`);
                continue;
            }
            turrets[name] = ids
                .filter((id): id is string => {
                    const valid = typeof id === 'string' && ITEM_ID.test(id);
                    if (!valid) problems.push(`turrets.${name}: ${JSON.stringify(id)} is not an item id`);
                    return valid;
                })
                .slice(0, MAX_IDS);
        }
        return turrets;
    }

    // The list read from the data file, or null when it holds no usable group.
    function parseConfig(value: unknown): WeaponSoundConfig | null {
        if (!value || typeof value !== 'object') return null;
        const config = value as Partial<Record<keyof WeaponSoundConfig, unknown>>;
        if (!Array.isArray(config.replace)) return null;
        if (config.replace.length > MAX_FILES) {
            const ignored = config.replace.slice(MAX_FILES).map((value) => (value as { file?: unknown } | null)?.file ?? '?');
            problems.push(`${config.replace.length} groups, only the first ${MAX_FILES} load; ignored: ${ignored.join(', ')}`);
        }
        const replace = config.replace.slice(0, MAX_FILES).map(parseGroup).filter((group): group is WeaponSoundGroup => group !== null);
        const far = parseFar(config.far);
        const turrets = parseTurrets(config.turrets);
        if (problems.length > 0) console.warn(LOG, `${CONFIG_PATH}: ${problems.join('; ')}`);
        return replace.length === 0 && far.length === 0 ? null : { replace, far, turrets };
    }

    async function loadFile(file: string): Promise<ArrayBuffer> {
        const response = await fetch(chrome.runtime.getURL(SOUNDS_DIR + file));
        if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
        const data = await response.arrayBuffer();
        if (data.byteLength === 0 || data.byteLength > MAX_BYTES) {
            throw new Error(`${file} must be between 1 byte and ${MAX_BYTES} bytes, it is ${data.byteLength}`);
        }
        return data;
    }

    // Every group loaded, with its file; the ones that could not be loaded are reported once and left to the game's own sound.
    async function loadGroups<G extends { readonly file: string }>(groups: readonly G[]): Promise<Array<{ group: G; data: ArrayBuffer }>> {
        const results = await Promise.allSettled(groups.map((group) => loadFile(group.file)));
        const loaded: Array<{ group: G; data: ArrayBuffer }> = [];
        const failures: string[] = [];
        results.forEach((result, index) => {
            if (result.status === 'fulfilled') loaded.push({ group: groups[index], data: result.value });
            else failures.push(result.reason instanceof Error ? result.reason.message : String(result.reason));
        });
        // one warning for everything that could not be loaded; those numbers keep the game's own sound
        if (failures.length > 0) console.warn(LOG, `the game keeps its own sound for some weapon sounds: ${failures.join('; ')}`);
        return loaded;
    }

    // ---- the mounted turret ----

    // The plain name of an item the game names in words ("Gauss", or the Russian name), as skins.json writes it ("gauss").
    function plainName(itemName: string, names: Readonly<Record<string, string>>): string {
        const word = itemName.trim().toLowerCase();
        return Object.prototype.hasOwnProperty.call(names, word) ? names[word] : word;
    }

    // The turret fields of a kasp:mounted message, or null when it is another message.
    interface MountedTurret {
        readonly name: string;
        readonly id: string;
        readonly baseId: string;
    }

    function readMountedTurret(data: unknown): MountedTurret | null {
        if (!data || typeof data !== 'object' || (data as { type?: unknown }).type !== 'kasp:mounted') return null;
        const { name, id, baseId } = data as Partial<Record<'name' | 'id' | 'baseId', unknown>>;
        if (typeof name !== 'string' || name.length > MAX_ITEM_NAME) return null;
        if (typeof id !== 'string' || !ITEM_ID.test(id)) return null;
        if (baseId !== undefined && (typeof baseId !== 'string' || !ITEM_ID.test(baseId))) return null;
        return { name, id, baseId: baseId ?? '' };
    }

    async function start(): Promise<void> {
        const listResponse = await fetch(chrome.runtime.getURL(CONFIG_PATH));
        if (!listResponse.ok) throw new Error(`${CONFIG_PATH}: HTTP ${listResponse.status}`);
        const parsed = parseConfig(await listResponse.json());
        if (parsed === null) throw new Error(`${CONFIG_PATH} holds no usable file with numbers to replace`);
        // Only the weapons switched on are set up; with none, nothing is, not even the listener below.
        const weapons = [...parsed.replace, ...parsed.far].map((group) => group.weapon);
        const off = [...new Set(weapons)].filter((weapon) => !isWeaponOn(weapon));
        const groups = parsed.replace.filter((group) => !off.includes(group.weapon));
        const farGroups = parsed.far.filter((group) => !off.includes(group.weapon));
        if (off.length > 0) console.log(LOG, `switched off: ${off.join(', ')}`);
        if (groups.length === 0 && farGroups.length === 0) {
            console.log(LOG, 'disabled');
            return;
        }

        let names: Readonly<Record<string, string>> = {};
        let config: WeaponSoundConfig | null = null;
        const idsOfTurret = new Map<string, string>();      // item id -> plain name: the ones in the data file, and the ones learned from the garage
        let mounted: MountedTurret | null = null;
        let sentTurret: string | null = null;

        // The mounted turret as a plain name, '' when the game said something this cannot be turned into a name for.
        const currentTurret = (): string => {
            if (mounted === null) return '';
            const known = idsOfTurret.get(mounted.id) ?? idsOfTurret.get(mounted.baseId);
            const turret = known ?? (mounted.name === '' ? '' : plainName(mounted.name, names));
            return TURRET_NAME.test(turret) ? turret : '';
        };

        // A turret change is told to the injector, once it is known which sounds there are (the list may still be loading).
        const refresh = (): void => {
            if (config === null) return;
            const turret = currentTurret();
            if (turret === sentTurret) return;
            sentTurret = turret;
            const message: KaspTurretMessage = { type: 'kasp:turret', turret };
            window.postMessage(message, window.location.origin);
        };

        // set up before the sound files load, since the message may come while they do
        kaspMessages.on('kasp:mounted', box.guard((data) => {
            const next = readMountedTurret(data);
            if (next === null) return;
            // an item the garage names teaches the id for the battle's lists, which give no names
            if (next.name !== '') {
                const turret = plainName(next.name, names);
                if (TURRET_NAME.test(turret)) {
                    idsOfTurret.set(next.id, turret);
                    if (next.baseId !== '') idsOfTurret.set(next.baseId, turret);
                }
            }
            mounted = next;
            refresh();
        }));
        // the game may have said it before this listener was set up (while the list was read, say), so the injector, which keeps
        // the game's last announcement, is asked to say it again
        const request: KaspMountedRequestMessage = { type: 'kasp:mounted-request' };
        window.postMessage(request, window.location.origin);

        const forTurrets = groups.filter((group) => group.turret !== undefined);
        if (forTurrets.length > 0) {
            try {
                const skinsResponse = await fetch(chrome.runtime.getURL(SKINS_PATH));
                if (skinsResponse.ok) names = ((await skinsResponse.json()) as SkinsDatabase).names;
            } catch {
                // without the names the game's own name, lower case, is used
            }
            for (const [turret, ids] of Object.entries(parsed.turrets ?? {})) for (const id of ids) idsOfTurret.set(id, turret);
        }

        const [plain, late, far] = await Promise.all([
            loadGroups(groups.filter((group) => group.turret === undefined)),
            loadGroups(forTurrets),
            loadGroups(farGroups),
        ]);
        if (plain.length > 0) {
            const swap: KaspSoundSwapMessage = {
                type: 'kasp:sound-swap',
                replacements: plain.map(({ group, data }) => ({ data, numbers: [...group.numbers] })),
            };
            window.postMessage(swap, window.location.origin);
            const numbers = plain.reduce((sum, { group }) => sum + group.numbers.length, 0);
            console.log(LOG, `ready: ${plain.length} sound files stand for ${numbers} game sound files`);
        }
        if (late.length > 0) {
            const lateMessage: KaspLateSoundsMessage = {
                type: 'kasp:late-sounds',
                groups: late.map(({ group, data }) => ({ turret: group.turret ?? '', data, numbers: [...group.numbers] })),
            };
            window.postMessage(lateMessage, window.location.origin);
            console.log(LOG, `ready: ${late.length} sound files for a turret (${[...new Set(late.map(({ group }) => group.turret))].join(', ')})`);
        }
        if (far.length > 0) {
            const farMessage: KaspFarSoundsMessage = {
                type: 'kasp:far-sounds',
                groups: far.map(({ group, data }) => ({ weapon: group.weapon, data })),
            };
            window.postMessage(farMessage, window.location.origin);
            console.log(LOG, `ready: far shot sounds for ${far.map(({ group }) => group.weapon).join(', ')}`);
        }
        config = parsed;
        refresh();
    }

    start().catch((error: unknown) => {
        console.warn(LOG, 'the game keeps its own weapon sounds:', error instanceof Error ? error.message : error);
    });
});
