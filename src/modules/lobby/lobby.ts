// MAIN-world content script for the lobby (build-plan 26, see blueprint/context/lobby-restyle-research.md). The lobby's 3D is the
// game's own hangar; this file shows it the way the owner tuned it in the lobby probe: his camera "final1" (the tank near and on the
// left, the drag that turns it still working) and the hangar's own light, shadow, ring lamps and sway at the numbers of his final
// "day normal" preset (26a). The injector (src/injector.ts) edits the hangar's per-frame update at start, only while the switch
// kasp_lobby is on, so that the game calls window.__kaspLobby.frame(system, step) first thing in every lobby frame, and it hands this file
// the game's names once (start), found in the game's own code; nothing here spells a game name.
// On the first frame of each lobby scene the game's own values are recorded before anything is written, and every restore uses
// that record. The look always runs at its full settings, whatever the PC (owner, 2026-11-21: a player with a low frame rate changes
// it himself): the light always applies, the floor sharpness raised to 16, the shadow numbers when the game's own shadows are on (forcing them on failed live, 2026-11-21); there
// is no frame-rate guard. Nothing watches the page: the work happens only inside the game's own lobby frames, plus
// one passive mouse listener for the gentle mouse follow. With the drone flight's edit too (26c, kasp_lobbydrone), the drone flies
// round the tank like an FPV drone and comes to say hello (see the flight section below), at two of its three hello spots with a
// roast line in a comic bubble (26d step 11, kasp_droneroast). Nothing is printed: a game build that breaks a step just stops the look.
// It runs in a feature box (core/box.ts, build-plan 34f5): the game's calls go through it (equipShow as a hook whose fallback is the
// game's own answer, the equip with no show), and so do its timers, observer and listeners. Switched off, a show waiting for its
// moment sends its equip at once and ends, the lobby's sounds stop and the frames go silent: the looks drawn over the game's picture
// go, and the hangar keeps what the game holds. removesPart and removedTag stay plain answers: they are read once per hangar load and
// must agree with each other, and hangar_files.ts already falls back to the game's own model, unsaved, if either throws.
import { GAME_CLASS, having } from '../../game_classes';
import { startBox } from '../core/box';
import { kaspHangarPictures } from './hangar_files';
import { kaspLobbyDroneMaker } from './lobby_drone';
import { kaspLobbyLooks, type KaspLobbyLookName } from './lobby_looks';
import { kaspLobbyPass } from './lobby_pass';
import { picturesMade } from './picture_steps';
import { SQUARE_BAUBLES, SQUARE_DAY, SQUARE_FOG, SQUARE_GARLAND, SQUARE_GROUND, SQUARE_LAMPS, SQUARE_SNOW, SQUARE_MOON, SQUARE_SHOOT, SQUARE_SKY, SQUARE_STAR, SQUARE_STARS, SQUARE_WINDOWS, kaspLobbyPresets, kaspLobbyPrograms, type LeafNumbers, type LobbyLook, type RoadNumbers, type ShootNumbers, type SquareFog, type SquareGround, type SquareLamp, type SquareLamps, type SquareShoot, type SquareSnow, type SquareTwinkle } from './lobby_presets';
import { kaspSearch } from './lobby_search';
import { kaspSquareModel } from './square_model';
import type { KaspLobbyDroneApi } from './lobby_drone';
import type { KaspLobbyAsset, KaspLobbyBox, KaspLobbyFireplace, KaspLobbyGpu, KaspLobbyNightExtras, KaspLobbyPassFrame, KaspLobbyPumpkins, KaspLobbyRoom, KaspLobbySeason, KaspLobbySiren, KaspLobbySquareFrame, KaspLobbyStandard, KaspLobbyTrees } from './lobby_pass';

startBox('lobby', (feature) => {
    'use strict';

    // The eleven looks' presets (lobby_presets.ts, which runs before this file).
    const presets = kaspLobbyPresets;

    const DEG = Math.PI / 180;
    // The owner's camera "final1" (2026-11-16): near and up / aim in the game's units, orbit and turn in degrees, left and lens in %.
    interface Pose {
        readonly near: number;
        readonly orbit: number;
        readonly left: number;
        readonly up: number;
        readonly aim: number;
        readonly turn: number;
        readonly lens: number;
    }
    // the owner's camera; only a tuning panel's camera bar changes it (the tune hook, build-plan 46a)
    let POSE: Pose = { near: 130, orbit: 26, left: 24, up: 20, aim: -40, turn: 32, lens: 66 };
    // The battle search moment (26d step 9, lobby_search.ts exports kaspSearch): while the game searches, the camera glides to
    // this closer, lower "ready" shot and holds still there (owner 2026-11-24: no sway, no mouse follow, no breathing; the tank turned
    // to face the player, faceTime seconds to turn); the hangar on alert: the key light dimmer, the fill dimmer, the ring lamps turning
    // faster; the hangar sounds silent. glideIn / glideOut = seconds to go there and back.
    const SEARCH_POSE: Pose = { near: 115, orbit: 20, left: 24, up: 4, aim: -32, turn: 32, lens: 62 };
    // The Combos window (31c, lobby_combos.ts marks <html> while it is open): the camera glides so the tank stands on the right half of
    // the screen, beside the window in the dock on the left, and back when it closes (glide = seconds each way).
    const COMBOS_POSE: Pose = { near: 130, orbit: 26, left: -22, up: 20, aim: -40, turn: 32, lens: 66 };
    const COMBOS_MARK = 'data-kasp-lobby-combos';
    const DOCK_CLOSING_MARK = 'data-kasp-dock-closing';
    const COMBOS_GLIDE = 0.8;
    const SEARCH_FX = {
        glideIn: 1.6,
        glideOut: 1.2,
        faceTime: 0.35,
        keyDim: 0.3,
        fillDim: 0.25,
        lampsFaster: 2,
    } as const;
    // The warning beacon (owner 2026-11-24: first "like the sirens of an ambulance", red and blue strobes; then "the orange warning
    // siren inside hangars in films, that circles"; then red, ONE light in the very middle of the ring of lamps, its light making a 360
    // on the ground, and no glow on the lamps), only on the dark looks: the night ones, the rainy, the foggy, Halloween and Christmas.
    // One red beam (a mirror turning round the bulb) sweeps a full circle spin times a second over the floor, the walls and the tank,
    // with a faint red glow all round it (dome); the hangar's warm lamp light and lamp head cones fade back meanwhile, and the fog
    // cones turn red.
    const SIREN_LOOKS: ReadonlySet<KaspLobbyLookName> = new Set(['night-normal', 'night-snowy', 'day-rainy', 'night-rainy', 'day-foggy', 'night-foggy', 'halloween', 'christmas']);
    const SIREN = {
        color: [1, 0.06, 0.03],
        spin: 1.5,
        beam: 12,
        rot: 8,
        dome: 0.3,
        // the game's own key light on the tank, red and brighter each time the beam turns toward the player (owner 2026-11-24: the
        // red light on the tank more noticeable): facing = how narrow that moment is
        keyColour: 0.85,
        keyFlash: 1.2,
        facing: 4,
        reach: 480,
        beamReach: 1600,
        warmOff: 0.8,
    } as const;
    // The waiting room (26d step 10, owner 2026-11-24, idea A "the launch lift"): while the game searches, everything but the tank
    // (a cylinder round the tank base, radius wide, from floorCut over the base to top, soft edges; the game's round platform is left
    // out) and the drone (a ball round it, droneKeep wide) fades out to a tall square steel shaft round it, and back on cancel. The
    // lift fills the shaft from wall to wall: its floor floorDepth under the tank, and on it the tank's stand (deck from the tank each
    // way) on four steel legs round a hydraulic ram, with supply crates in the four corners. The walls (olive steel, rivets, grime,
    // rust, scorch marks, bullet dents, pipes, on the wall behind the tank only the Tanki logo alone, in the middle of that wall,
    // between the girders (extension/lobby/tanki-logo.png, only its shape is used), girders with
    // warning stripes, rows of work lamps under each girder, every fourth a red warning lamp) slide down at speed units a second
    // (easing in and out over ease seconds), a dark pit below, the bright way out far above; the beacon's beam sweeps everything. The
    // tank's light is the lift's own whatever the weather (liftLight), brighter with each lamp row it passes. The shaft is at least
    // minWidth across each way from the tank and wider than the camera's distance.
    const ROOM = {
        radius: 380,
        floorCut: 8,
        // 330, under the hangar's lamp ring (owner 2026-11-25: at 380 its pipe showed faded in the lift, in the top's soft last 25;
        // proven with blueprint/reference/lobby-lift-keep-probe.js: gone with the cylinder off, there with the drone's ball or the
        // gun strip off); still over the tallest tank
        top: 330,
        soft: 25,
        deck: 460,
        droneKeep: 120,
        speed: 650,
        ease: 1.5,
        minWidth: 1300,
        // the lamp rows: 800 apart, 740 over each girder, just under the next (the shader's numbers), their light on the tank (it
        // stands about 120 up)
        rowGap: 800,
        rowAt: 740,
        tankH: 120,
        rowReach: 260,
        rowColour: [1, 0.86, 0.62],
        keyLow: 0.6,
        keyRow: 0.8,
        // the lift's own light on the tank: a key from high up (the way out above) a little from the player's side, and a fill
        key: [1, 0.95, 0.9],
        keyStrength: 1.7,
        keyTilt: 0.35,
        fill: [0.3, 0.32, 0.36],
    } as const;
    // A lobby frame this long after the last one (back from a battle, say) puts the search moment straight where it should be.
    const SEARCH_SNAP_MS = 500;
    // The longest step the lobby's movements take in one picture (seconds), however long the picture took.
    const MOST_STEP = 0.05;
    const MOUSE_EASE = 0.05;
    // Where the game's camera breathing starts (its own numbers, the ones the injector's search for it holds).
    const WOBBLE_START: KaspLobbyVector = { x: 0, y: 30 * Math.sin(0.3), z: 30 * Math.sin(0.6) };
    // The pass draws only right after a lobby frame (26f1): a game picture this long after the last one is not the lobby's.
    const LOBBY_TICK_MS = 250;

    type Bag = Record<string, unknown>;
    const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null;

    // Each read throws when the game's object is not what this build expects; frame() then stops the look.
    function bag(owner: Bag, name: string): Bag {
        const value = owner[name];
        if (!isBag(value)) throw new Error(name);
        return value;
    }
    function num(owner: Bag, name: string): number {
        const value = owner[name];
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(name);
        return value;
    }
    function invoke(owner: Bag, name: string, args: readonly unknown[]): unknown {
        const method = owner[name];
        if (typeof method !== 'function') throw new Error(name);
        return Reflect.apply(method, owner, args);
    }

    function readVector(vector: Bag, n: KaspLobbyNames): KaspLobbyVector {
        return { x: num(vector, n.x), y: num(vector, n.y), z: num(vector, n.z) };
    }
    function writeVector(vector: Bag, n: KaspLobbyNames, value: KaspLobbyVector): void {
        vector[n.x] = value.x;
        vector[n.y] = value.y;
        vector[n.z] = value.z;
    }
    function readColour(colour: Bag, n: KaspLobbyNames): number[] {
        return [num(colour, n.red), num(colour, n.green), num(colour, n.blue), num(colour, n.alpha)];
    }
    function writeColour(colour: Bag, n: KaspLobbyNames, value: readonly number[]): void {
        invoke(colour, n.colourSet, [value[0], value[1], value[2], value.length > 3 ? value[3] : 1]);
    }
    function fromHex(hex: string): number[] {
        return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
    }

    // The camera we write: its point c and look-at t, the direction the tank faces the camera from, and the camera's right side
    // on the ground (for the mouse follow). Worked out once per scene from the record, exactly as the probe's computeCamera.
    interface Want {
        readonly c: KaspLobbyVector;
        readonly t: KaspLobbyVector;
        readonly faceX: number;
        readonly faceY: number;
        readonly phi: number;
        readonly rightX: number;
        readonly rightY: number;
    }

    function computeCamera(game: KaspLobbyRecord, pose: Pose): Want {
        const k = pose.near / 100;
        const B = game.base;
        const c = { x: B.x + (game.cam.x - B.x) * k, y: B.y + (game.cam.y - B.y) * k, z: B.z + (game.cam.z - B.z) * k + pose.up };
        const t = { x: B.x + (game.target.x - B.x) * k, y: B.y + (game.target.y - B.y) * k, z: B.z + (game.target.z - B.z) * k + pose.aim };
        const a = pose.orbit * DEG;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        for (const p of [c, t]) {
            const px = p.x - B.x;
            const py = p.y - B.y;
            p.x = B.x + px * ca - py * sa;
            p.y = B.y + px * sa + py * ca;
        }
        const faceX = c.x - B.x;
        const faceY = c.y - B.y;
        const dx = t.x - c.x;
        const dy = t.y - c.y;
        const flat = Math.hypot(dx, dy) || 1;
        const side = (pose.left / 100) * Math.hypot(game.cam.x - B.x, game.cam.y - B.y) * k;
        const rightX = dy / flat;
        const rightY = -dx / flat;
        c.x += rightX * side;
        c.y += rightY * side;
        t.x += rightX * side;
        t.y += rightY * side;
        return { c, t, faceX, faceY, phi: Math.atan2(faceY, faceX), rightX, rightY };
    }

    // The renderer outlives a lobby scene and the game does not set its shadows and sharpness again at a scene's start, so they are
    // recorded the first time a renderer is seen, never after our own writes.
    interface RendererRecord {
        readonly shadowsOn: boolean;
        readonly shadowObject: Bag;
        readonly shadow: readonly number[];
        readonly sharpness: number;
    }
    const rendererRecords = new WeakMap<object, RendererRecord>();

    interface Scene {
        readonly system: Bag;
        readonly renderer: Bag;
        readonly record: KaspLobbyRecord;
        readonly rendererRecord: RendererRecord;
        readonly want: Want;
        // The search's ready shot (26d step 9).
        readonly searchWant: Want;
        // The Combos window's shot (31c).
        readonly combosWant: Want;
        // The hangar's own drone place (26c), null without the drone flight.
        readonly droneHome: KaspLobbyVector | null;
    }

    let names: KaspLobbyNames | null = null;
    let scene: Scene | null = null;
    let frames = 0;
    let broken = false;
    let sweepTime = 0;
    let lastFrame = 0;
    // The player went from the lobby to another tab and has not seen the lobby since (start's listener sets it): its movements stand still.
    let leftTab = false;
    const mouse = { x: 0, y: 0, eased: { x: 0, y: 0 } };
    const state: Record<string, unknown> = {};

    // Null while the scene is not ready yet (its platform or camera not made yet): the next frame tries again.
    function bind(system: Bag, n: KaspLobbyNames): Scene | null {
        const platform = system[n.platform];
        const camera = system[n.cameraComponent];
        if (!isBag(platform) || !isBag(camera)) return null;
        const world = invoke(system, n.world, []);
        if (!isBag(world)) return null;
        const renderer = invoke(world, n.renderer, []);
        if (!isBag(renderer)) return null;
        const lighting = bag(renderer, n.lighting);
        const key = bag(lighting, n.key);
        let rendererRecord = rendererRecords.get(renderer);
        if (rendererRecord === undefined) {
            const settings = bag(renderer, n.state);
            const shadowObject = bag(renderer, n.shadow);
            rendererRecord = {
                shadowsOn: settings[n.shadowsOn] === true,
                shadowObject,
                shadow: Object.freeze(n.shadowFields.map((field) => num(shadowObject, field))),
                sharpness: num(settings, n.sharpness),
            };
            rendererRecords.set(renderer, rendererRecord);
        }
        const record: KaspLobbyRecord = Object.freeze({
            cam: readVector(bag(system, n.cam), n),
            target: readVector(bag(system, n.target), n),
            base: readVector(bag(system, n.base), n),
            turn: num(bag(platform, n.rotation), n.z),
            fov: num(camera, n.fov),
            lightDir: readVector(bag(system, n.lightDir), n),
            ambient: Object.freeze(readColour(bag(lighting, n.ambient), n)),
            keyColour: Object.freeze(readColour(bag(key, n.keyColour), n)),
            keyStrength: num(key, n.keyStrength),
            lampSpeed: num(system, n.lampSpeed),
            shadowsOn: rendererRecord.shadowsOn,
            shadow: rendererRecord.shadow,
            sharpness: rendererRecord.sharpness,
        });
        const droneHome = n.drone === undefined ? null : Object.freeze(readVector(bag(system, n.drone.home), n));
        return { system, renderer, record, rendererRecord, want: computeCamera(record, POSE), searchWant: computeCamera(record, SEARCH_POSE), combosWant: computeCamera(record, COMBOS_POSE), droneHome };
    }

    // Once per scene: the platform turned to face the camera plus the owner's turn (the player's drag turns it from there), and the
    // renderer's shadow and sharpness (the full settings). The shadows are switched on as the probe does (its applyShadow), even when
    // the player has them off in the game (owner, 2026-11-21: the looks always run at full settings); the game's own switch keeps
    // them off where the graphics card cannot. Without the switch's name the game's own setting is kept.
    function firstWrites(s: Scene, n: KaspLobbyNames): void {
        bag(bag(s.system, n.platform), n.rotation)[n.z] = Math.atan2(-s.want.faceX, s.want.faceY) + POSE.turn * DEG;
        writeShadows(s, n);
    }

    // The shadows and the sharpness at the look's numbers (once per scene).
    function writeShadows(s: Scene, n: KaspLobbyNames): void {
        const r = s.rendererRecord;
        if (n.setShadows !== undefined && !r.shadowsOn) invoke(s.renderer, n.setShadows, [true]);
        const shadowsNow = bag(s.renderer, n.state)[n.shadowsOn] === true;
        if (shadowsNow) {
            const o = r.shadow;
            s.renderer[n.shadow] = invoke(r.shadowObject, n.shadowCopy, [
                look.light.shadowSize,
                o[1] * look.light.shadowReach,
                o[2] * look.light.shadowReach,
                look.light.shadowStrength,
                o[4],
                o[5] * look.light.shadowBlur,
                o[6],
                o[7],
                o[8],
            ]);
        }
        // Raised to the owner's 16 whatever the game's own (his call, 2026-11-21).
        setSharpness(s, n, look.light.sharpness);
        state.shadows = shadowsNow ? look.light.shadowStrength : 'off (the graphics card cannot)';
        state.sharpness = num(bag(s.renderer, n.state), n.sharpness);
    }

    // The game's own shadows and sharpness back (the New Year 2027 square, 46a step 2b), as restore puts them.
    function gameShadows(s: Scene, n: KaspLobbyNames): void {
        const r = s.rendererRecord;
        s.renderer[n.shadow] = r.shadowObject;
        if (n.setShadows !== undefined && !r.shadowsOn) invoke(s.renderer, n.setShadows, [false]);
        setSharpness(s, n, r.sharpness);
    }

    function setSharpness(s: Scene, n: KaspLobbyNames, value: number): void {
        if (num(bag(s.renderer, n.state), n.sharpness) !== value) invoke(s.renderer, n.setSharpness, [value]);
    }

    // Every frame, before the game's own camera, light and lamp code in the same update reads these.
    // snap: the lobby has just come up, so the camera stands at the mouse's side at once (it started in the middle and ran there in
    // its first 0.3 s, owner 2026-12-24). still: the player is on another tab, or just back from it.
    function writeLook(s: Scene, n: KaspLobbyNames, snap: boolean, still: boolean): void {
        const w = s.want;
        if (snap) mouse.eased = { x: mouse.x, y: mouse.y };
        else if (!still) {
            mouse.eased.x += (mouse.x - mouse.eased.x) * MOUSE_EASE;
            mouse.eased.y += (mouse.y - mouse.eased.y) * MOUSE_EASE;
        }
        // The game puts the camera at our point plus its own breathing, so ours adds the part of the breathing it does not have.
        // The game works the breathing out after this, so a new lobby's first picture finds none yet: the place it starts from then, or
        // our part of it would come all at once in the second picture (a small jump, 2026-12-24).
        const breath = readVector(bag(s.system, n.wobble), n);
        const wobble = breath.x === 0 && breath.y === 0 && breath.z === 0 ? WOBBLE_START : breath;
        // while the game searches the breathing is held still (owner 2026-11-24): ours takes the game's own away
        const more = gameOwn ? 0 : lerp(look.light.breathing - 1, -1, searchFx.still);
        const follow = gameOwn ? 0 : look.light.follow * (1 - searchFx.still);
        const { c, t } = searchShot(s);
        writeVector(bag(s.system, n.cam), n, {
            x: c.x + w.rightX * mouse.eased.x * follow + more * wobble.x,
            y: c.y + w.rightY * mouse.eased.x * follow + more * wobble.y,
            z: c.z - mouse.eased.y * follow * 0.5 + more * wobble.z,
        });
        writeVector(bag(s.system, n.target), n, t);
        bag(s.system, n.cameraComponent)[n.fov] = s.record.fov * (lerp(POSE.lens, SEARCH_POSE.lens, searchFx.cam) / 100);
        // With the picture pass's look the key and fill come from the hour table (26f1). Without it: the key light comes from keySide
        // degrees round from the camera's side and keyHeight degrees up, swinging slowly; the game copies the system's light direction
        // into its key light every frame. On the New Year 2027 square the light is the game's own too (46a step 2b).
        const ownLight = gameOwn || (passScene !== null && passScene.square !== null);
        if (ownLight) {
            const g = s.record;
            writeVector(bag(s.system, n.lightDir), n, g.lightDir);
            const key = bag(bag(s.renderer, n.lighting), n.key);
            writeColour(bag(key, n.keyColour), n, g.keyColour);
            key[n.keyStrength] = g.keyStrength;
            writeColour(bag(bag(s.renderer, n.lighting), n.ambient), n, g.ambient);
        } else if (!writeTimeLights(s, n)) {
            const side = look.light.keySide + Math.sin(sweepTime * look.light.sweepSpeed) * look.light.sweepAmount;
            const az = w.phi + side * DEG;
            const el = look.light.keyHeight * DEG;
            writeVector(bag(s.system, n.lightDir), n, { x: -Math.cos(az) * Math.cos(el), y: -Math.sin(az) * Math.cos(el), z: -Math.sin(el) });
            const lighting = bag(s.renderer, n.lighting);
            const key = bag(lighting, n.key);
            writeColour(bag(key, n.keyColour), n, fromHex(look.light.keyColour));
            key[n.keyStrength] = look.light.keyStrength;
            writeColour(bag(lighting, n.ambient), n, [...fromHex(look.light.fillColour).map((part) => part * look.light.fillStrength), 1]);
        }
        flashLight(s, n);
        s.system[n.lampSpeed] = ownLight ? s.record.lampSpeed : look.light.lampSpeed;
        alertLight(s, n);
        liftLight(s, n);
        beaconKey(s, n);
    }

    // ---- the battle search moment (26d step 9) ----
    // How far each part is from the lobby's own (0) to the search's (1), eased.
    // lift = the lift's speed now (units a second), rise = how far it has risen (the walls' slide)
    // still = how far the camera is held still (any search: no breathing, no mouse follow)
    const searchFx = { camGo: 0, cam: 0, alertGo: 0, alert: 0, roomGo: 0, room: 0, lift: 0, rise: 0, stillGo: 0, still: 0 };
    const smooth01 = (x: number): number => x * x * (3 - 2 * x);
    function searchStep(dt: number, snap: boolean): void {
        const S = kaspSearch;
        const on = S.on;
        const go = (from: number, want: boolean): number => {
            if (snap) return want ? 1 : 0;
            const step = dt / (want ? SEARCH_FX.glideIn : SEARCH_FX.glideOut);
            return Math.max(0, Math.min(1, from + (want ? step : -step)));
        };
        searchFx.camGo = go(searchFx.camGo, on && S.camera);
        searchFx.alertGo = go(searchFx.alertGo, on && S.alert);
        searchFx.roomGo = go(searchFx.roomGo, on && S.room);
        searchFx.stillGo = go(searchFx.stillGo, on);
        searchFx.still = smooth01(searchFx.stillGo);
        searchFx.room = smooth01(searchFx.roomGo);
        // all in, the hangar's own parts off (back on as soon as it starts to go); every frame, so a new lobby scene in a search
        // gets them off too
        liftParts(searchFx.room >= 1);
        const liftTo = on && S.room ? ROOM.speed : 0;
        searchFx.lift = snap ? liftTo : searchFx.lift + (liftTo - searchFx.lift) * Math.min(1, dt / ROOM.ease);
        // wrapped at 16000, a whole number of the walls' patterns (1600), so the slide never jumps and the shader's numbers stay small
        searchFx.rise = (searchFx.rise + searchFx.lift * dt) % 16000;
        searchFx.cam = smooth01(searchFx.camGo);
        searchFx.alert = smooth01(searchFx.alertGo);
        // back as soon as the window starts to close (lobby_ui.ts's closing mark), so the glide and the window's shrink run together
        // (owner 2026-12-02: the camera waited for the window to be gone)
        const root = document.documentElement;
        const combos = root.hasAttribute(COMBOS_MARK) && !root.hasAttribute(DOCK_CLOSING_MARK);
        combosGo = snap ? (combos ? 1 : 0) : Math.max(0, Math.min(1, combosGo + (combos ? dt : -dt) / COMBOS_GLIDE));
    }
    // how far the camera has glided to the Combos window's shot (0 to 1, eased where it is used)
    let combosGo = 0;

    // The camera point and look-at of this frame: the lobby's own shot, glided toward the ready shot.
    function searchShot(s: Scene): { readonly c: KaspLobbyVector; readonly t: KaspLobbyVector } {
        const k = searchFx.cam;
        const j = smooth01(combosGo);
        const mix = (p: KaspLobbyVector, q: KaspLobbyVector, w: number): KaspLobbyVector => ({ x: lerp(p.x, q.x, w), y: lerp(p.y, q.y, w), z: lerp(p.z, q.z, w) });
        // the lobby's own shot, glided toward the Combos window's, then toward the search's
        const shot = j <= 0 ? { c: s.want.c, t: s.want.t } : { c: mix(s.want.c, s.combosWant.c, j), t: mix(s.want.t, s.combosWant.t, j) };
        // the lobby equip show's jolt at its hit, the release (31c2): the whole shot bounces a little (none at the end, owner 2026-12-02)
        const jolt = equipJolt(performance.now());
        const own = jolt === 0 ? shot : { c: { ...shot.c, z: shot.c.z + jolt }, t: { ...shot.t, z: shot.t.z + jolt * 0.6 } };
        if (k <= 0) return own;
        const b = s.searchWant;
        return { c: mix(own.c, b.c, k), t: mix(own.t, b.t, k) };
    }

    // While the game searches the tank turns to face the player head on and stays so (the drag cannot turn it then); after the
    // search it turns back to where it was. Its turn is the platform's, as the drag's.
    // The turn back stops as soon as the player turns the tank (owner 2026-11-28: it pulled the tank back to where it was the whole
    // time he dragged it after a cancel, like in the search, until he left it alone long enough to get there): the game's drag and
    // its spin after a drag add to the platform's turn, so a turn that is not the one written here last frame is the player's.
    let faceWrote: number | null = null;
    let faceSaved: number | null = null;
    function faceTank(s: Scene, n: KaspLobbyNames, dt: number): void {
        const S = kaspSearch;
        const on = S.on;
        if (!on && faceSaved === null) return;
        const rot = bag(bag(s.system, n.platform), n.rotation);
        const now = num(rot, n.z);
        if (!on && faceWrote !== null && Math.abs(wrapAngle(now - faceWrote)) > 1e-5) {
            faceSaved = null;
            faceWrote = null;
            return;
        }
        let target: number;
        if (on) {
            if (faceSaved === null) faceSaved = now;
            const c = searchShot(s).c;
            target = Math.atan2(-(c.x - s.record.base.x), c.y - s.record.base.y);
        } else {
            target = faceSaved as number;
        }
        const step = wrapAngle(target - now);
        if (!on && Math.abs(step) < 0.002) {
            rot[n.z] = target;
            faceSaved = null;
            faceWrote = null;
            return;
        }
        rot[n.z] = now + step * (1 - Math.exp(-dt / SEARCH_FX.faceTime));
        faceWrote = num(rot, n.z);
    }

    // on the dark looks, and in the lift on every look (the lift looks the same whatever the weather)
    const sirenOn = (): number => searchFx.alert * (SIREN_LOOKS.has(lookName) ? 1 : searchFx.room);

    // The hangar on alert, laid over the light written just before it in the same tick (so it goes back by itself): dimmer, the
    // ring lamps turning faster.
    function alertLight(s: Scene, n: KaspLobbyNames): void {
        const k = searchFx.alert;
        if (k <= 0) return;
        const F = SEARCH_FX;
        const lighting = bag(s.renderer, n.lighting);
        const key = bag(lighting, n.key);
        key[n.keyStrength] = num(key, n.keyStrength) * (1 - F.keyDim * k);
        const ambient = bag(lighting, n.ambient);
        const dim = 1 - F.fillDim * k;
        writeColour(ambient, n, [...readColour(ambient, n).slice(0, 3).map((v) => v * dim), 1]);
        s.system[n.lampSpeed] = num(s.system, n.lampSpeed) * (1 + F.lampsFaster * k);
    }

    // The beacon of this frame for the pass, or null (not a beacon look, not searching, no lamps): one light in the middle of the
    // ring of lamps (their average place). Made once, filled each frame (the pass reads them in the same frame).
    const SIREN_ROT = new Float32Array(3);
    const SIREN_STB = new Float32Array(3);
    const SIREN_DIR = new Float32Array(2);
    const SIREN_AT = [0, 0, 0];
    const SIREN_LIST: ReadonlyArray<readonly number[]> = [SIREN_AT];
    // Why the last frame had no beacon, or 'on' (for the owner's console checks).
    let sirenWhy = 'not yet';
    function sirenFrame(lamps: ReadonlyArray<readonly number[]>): KaspLobbySiren | null {
        const k = sirenOn();
        const s = scene;
        sirenWhy = k <= 0.001 ? (SIREN_LOOKS.has(lookName) || searchFx.room > 0 ? 'not searching (or the switch off)' : 'not a siren look') : s === null ? 'no scene' : lamps.length === 0 ? 'no lamps' : 'on';
        if (sirenWhy !== 'on') return null;
        SIREN_AT.fill(0);
        for (const lamp of lamps) for (let c = 0; c < 3; c++) SIREN_AT[c] += lamp[c] / lamps.length;
        const a = (performance.now() / 1000) * SIREN.spin * 2 * Math.PI;
        SIREN_DIR[0] = Math.cos(a);
        SIREN_DIR[1] = Math.sin(a);
        for (let c = 0; c < 3; c++) {
            SIREN_ROT[c] = SIREN.color[c] * SIREN.rot * k;
            SIREN_STB[c] = SIREN.color[c] * SIREN.dome * k;
        }
        return { lamps: SIREN_LIST, rot: SIREN_ROT, stb: SIREN_STB, dir: SIREN_DIR, reach: SIREN.reach, beamReach: SIREN.beamReach, beam: SIREN.beam };
    }

    // With the waiting room in, the tank's light is the lift's whatever the weather: the look's colour over the picture and its night
    // lamps fade out with the room. And nothing of the hangar's air may show over the tank (owner 2026-11-24: the snowy look's flakes
    // stayed in front of the tank, since the room keeps every pixel the tank covers): from half way in, the falling and floating
    // things and the fog low in the room are left out (the hangar is half dark by then); once it is all in, every other part of the
    // look is left out too (all of it is behind the room, so the picture loses nothing and the graphics card does less).
    function roomStrip(f: KaspLobbyPassFrame): KaspLobbyPassFrame {
        const k = searchFx.room;
        if (k <= 0.001) return f;
        const toOne = (c: readonly number[]): number[] => c.map((x) => lerp(x, 1, k));
        const g = f.grade;
        const lit = {
            ...f,
            grade: g === null ? null : { inn: toOne(g.inn), hor: toOne(g.hor), zen: toOne(g.zen) },
            lamps: f.lamps === null ? null : { ...f.lamps, power: f.lamps.power * (1 - k) },
        };
        if (k < 0.5) return lit;
        const air = { ...lit, rain: null, drips: null, motes: null, snow: null, snowIn: null, swx: null, sunx: null, ndx: null, ncx: null, fogx: null };
        if (k < 0.999) return air;
        return { ...air, atmos: null, floorMix: null, outside: null, hw: null, xm: null, fp: null, desun: null, lensOff: null, sky: null, boltSky: null, fixtures: null, nightx: null, wet: null };
    }

    // The waiting room of this frame for the pass, or null (not searching, or the switch off). The shaft's width from the camera's
    // place: wider than the camera is far from the tank, along the hangar's two ways (the box's o and l).
    function roomFrame(box: KaspLobbyBox, cam: KaspLobbyVector): KaspLobbyRoom | null {
        const s = scene;
        if (searchFx.room <= 0.001 || s === null) return null;
        const B = s.record.base;
        const dx = cam.x - B.x;
        const dy = cam.y - B.y;
        const far = Math.max(Math.abs(dx * box.o[0] + dy * box.o[1]), Math.abs(dx * box.l[0] + dy * box.l[1]));
        const beam = sirenOn();
        // the platform's turn (the search's face turn or the player's drag): its front is (-sin, cos), as faceTank aims it
        const n = names;
        const turn = n === null ? 0 : num(bag(bag(s.system, n.platform), n.rotation), n.z);
        return {
            face: [-Math.sin(turn), Math.cos(turn)],
            amount: searchFx.room,
            exact: liftOff.length > 0,
            base: [B.x, B.y, B.z],
            radius: ROOM.radius,
            floor: B.z + ROOM.floorCut,
            top: B.z + ROOM.top,
            soft: ROOM.soft,
            deck: ROOM.deck,
            drone: droneKeep(s),
            row: rowPulse(),
            width: Math.max(ROOM.minWidth, far * 1.35),
            rise: searchFx.rise,
            beamCol: SIREN.color.map((c) => c * beam),
            beamDir: [SIREN_DIR[0], SIREN_DIR[1]],
            logo: liftLogo(),
        };
    }

    // The Tanki logo for the waiting room's walls, read once at the first search (it is ready long before the room has faded in);
    // until then, or if the file cannot be read, the walls have no logo.
    let logoPic: ImageBitmap | null = null;
    let logoAsked = false;
    function liftLogo(): ImageBitmap | null {
        if (!logoAsked) {
            logoAsked = true;
            const base = document.documentElement.getAttribute('data-kasp-lobby-base');
            if (base !== null)
                fetch(base + 'tanki-logo.png')
                    .then((r) => {
                        if (!r.ok) throw new Error('tanki-logo.png');
                        return r.blob();
                    })
                    .then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
                    .then(
                        (bmp) => {
                            logoPic = bmp;
                        },
                        () => {},
                    );
        }
        return logoPic;
    }

    // Where the drone is (its flight, else the hangar's drone place) and how wide a ball round it the room keeps; none: radius 0.
    function droneKeep(s: Scene): number[] {
        const p = droneApi?.position() ?? s.droneHome;
        return p === null ? [0, 0, 0, 0] : [p.x, p.y, p.z, ROOM.droneKeep];
    }

    // How near the tank is to a lamp row now (1 = level with it, falling off over rowReach).
    function rowPulse(): number {
        const R = ROOM;
        const v = R.tankH + searchFx.rise - R.rowAt;
        const d = v - Math.round(v / R.rowGap) * R.rowGap;
        return Math.exp(-(d * d) / (R.rowReach * R.rowReach));
    }

    // The lift's own light on the tank, laid over the light written just before it in the same tick, as far as the room is in: the
    // key from high up and a little from the player's side, brighter and warmer by each lamp row it passes, and the fill.
    function liftLight(s: Scene, n: KaspLobbyNames): void {
        const k = searchFx.room;
        if (k <= 0) return;
        const R = ROOM;
        const pulse = rowPulse();
        const dirBag = bag(s.system, n.lightDir);
        const d = readVector(dirBag, n);
        const fx = s.record.base.x - s.want.c.x;
        const fy = s.record.base.y - s.want.c.y;
        const fl = Math.hypot(fx, fy) || 1;
        const to = [(fx / fl) * R.keyTilt, (fy / fl) * R.keyTilt, -1];
        const v = [lerp(d.x, to[0], k), lerp(d.y, to[1], k), lerp(d.z, to[2], k)];
        const vl = Math.hypot(v[0], v[1], v[2]) || 1;
        writeVector(dirBag, n, { x: v[0] / vl, y: v[1] / vl, z: v[2] / vl });
        const lighting = bag(s.renderer, n.lighting);
        const key = bag(lighting, n.key);
        const colour = bag(key, n.keyColour);
        writeColour(colour, n, lerp3(lerp3(readColour(colour, n), R.key, k), R.rowColour, 0.5 * k * pulse));
        key[n.keyStrength] = lerp(num(key, n.keyStrength), R.keyStrength, k) * lerp(1, R.keyLow + R.keyRow * pulse, k);
        const ambient = bag(lighting, n.ambient);
        writeColour(ambient, n, [...lerp3(readColour(ambient, n), R.fill, k), 1]);
    }

    // The beacon's red on the tank: the game's own key light turns red and brighter each time the beam turns toward the player.
    function beaconKey(s: Scene, n: KaspLobbyNames): void {
        const sk = sirenOn();
        if (sk <= 0) return;
        const dx = s.want.c.x - s.record.base.x;
        const dy = s.want.c.y - s.record.base.y;
        const dl = Math.hypot(dx, dy) || 1;
        const f = Math.pow(Math.max(0, (SIREN_DIR[0] * dx + SIREN_DIR[1] * dy) / dl), SIREN.facing) * sk;
        if (f <= 0.001) return;
        const key = bag(bag(s.renderer, n.lighting), n.key);
        const colour = bag(key, n.keyColour);
        writeColour(colour, n, lerp3(readColour(colour, n), SIREN.color, SIREN.keyColour * f));
        key[n.keyStrength] = num(key, n.keyStrength) * (1 + SIREN.keyFlash * f);
    }

    // The hangar sounds' share: none while the game searches (owner 2026-11-24: silent); in the Combos window a little lower, and lower
    // still while an equip show plays, so its sound is the loudest one (owner 2026-12-07: it was barely heard); all of it otherwise.
    const COMBOS_DUCK = 0.6;
    const SHOW_DUCK = 0.3;
    function duckLevel(): number {
        if (kaspSearch.on) return 0;
        if (show !== null) return SHOW_DUCK;
        const root = document.documentElement;
        return root.hasAttribute(COMBOS_MARK) && !root.hasAttribute(DOCK_CLOSING_MARK) ? COMBOS_DUCK : 1;
    }

    // The lightning shadow (26g4c, the probe's flashLight): while a flash lasts (its pulses held longer), the game's key light swings
    // to come low through the doorway, a little to one side, stronger and cold, so the tank's real shadow jumps across the floor. It is
    // laid over the light written just before it in the same tick, so the normal light comes back by itself when the flash ends.
    function flashLight(s: Scene, n: KaspLobbyNames): void {
        const K = look.flashShadow;
        const Sm = look.storm;
        const box = passScene?.box;
        if (K === null || Sm === null || box === undefined || STORM.pulses.length === 0) return;
        const dt = (performance.now() - STORM.t0) / 1000;
        const hold = Math.max(0.2, K.hold);
        let fl = 0;
        for (const q of STORM.pulses) if (dt >= q.t) fl += q.a * Math.exp(-(dt - q.t) / (q.tau * hold));
        fl = Math.min(1.4, fl) * Sm.flash;
        if (!(fl > 0.002)) return;
        const a = Math.atan2(box.o[1], box.o[0]) + STORM.side * DEG;
        const el = K.low * DEG;
        const to = [-Math.cos(a) * Math.cos(el), -Math.sin(a) * Math.cos(el), -Math.sin(el)];
        const dirBag = bag(s.system, n.lightDir);
        const d = readVector(dirBag, n);
        const w = Math.min(1, fl * 3);
        const v = [lerp(d.x, to[0], w), lerp(d.y, to[1], w), lerp(d.z, to[2], w)];
        const len = Math.hypot(v[0], v[1], v[2]) || 1;
        writeVector(dirBag, n, { x: v[0] / len, y: v[1] / len, z: v[2] / len });
        const key = bag(bag(s.renderer, n.lighting), n.key);
        const colour = bag(key, n.keyColour);
        writeColour(colour, n, lerp3(readColour(colour, n), [0.78, 0.84, 1], w));
        key[n.keyStrength] = num(key, n.keyStrength) + K.power * 2.5 * Math.min(1.2, fl);
    }

    // Everything back to the recorded values; each line on its own, so one that fails does not keep the others.
    function restore(s: Scene, n: KaspLobbyNames): void {
        const g = s.record;
        const steps: Array<() => void> = [
            () => writeVector(bag(s.system, n.cam), n, g.cam),
            () => writeVector(bag(s.system, n.target), n, g.target),
            () => {
                bag(s.system, n.cameraComponent)[n.fov] = g.fov;
            },
            () => {
                bag(bag(s.system, n.platform), n.rotation)[n.z] = g.turn;
            },
            () => writeVector(bag(s.system, n.lightDir), n, g.lightDir),
            () => {
                const key = bag(bag(s.renderer, n.lighting), n.key);
                writeColour(bag(key, n.keyColour), n, g.keyColour);
                key[n.keyStrength] = g.keyStrength;
            },
            () => writeColour(bag(bag(s.renderer, n.lighting), n.ambient), n, g.ambient),
            () => {
                s.system[n.lampSpeed] = g.lampSpeed;
            },
            () => {
                s.renderer[n.shadow] = s.rendererRecord.shadowObject;
            },
            () => {
                if (n.setShadows !== undefined && !s.rendererRecord.shadowsOn) invoke(s.renderer, n.setShadows, [false]);
            },
            () => setSharpness(s, n, s.rendererRecord.sharpness),
            () => droneApi?.restore(s, n),
            () => {
                unwrapFrame();
                showHidden();
            },
        ];
        for (const step of steps) {
            try {
                step();
            } catch {
                // that line stays as it is
            }
        }
    }

    // While the page is hidden the game draws nothing but goes on ticking, about once a second, and right after our call it adds the
    // whole step to the clock of its camera breathing: back from another tab, the camera jumped to where it would have been by then (up
    // to 124 units, owner 2026-12-25). So what is too much is taken off that clock first: the whole step while the player is away, what
    // is over the longest step otherwise (a freeze).
    function holdBreathing(system: Bag, n: KaspLobbyNames, step: unknown, still: boolean): void {
        if (typeof step !== 'number' || !Number.isFinite(step)) return;
        const over = still ? step : step - MOST_STEP;
        if (over > 0) system[n.breathTime] = num(system, n.breathTime) - over;
    }

    // step = the seconds since the game's last tick.
    function frame(system: unknown, step: unknown): void {
        frames++;
        const n = names;
        if (n === null || broken || !isBag(system)) return;
        const now = performance.now();
        lobbyTickAt = now;
        lobbyTicked = true;
        // the first picture back is still the one the player left; the movements go on from it in the next
        const still = leftTab;
        if (!document.hidden) leftTab = false;
        try {
            holdBreathing(system, n, step, still);
            let fresh = false;
            if (scene === null || scene.system !== system) {
                const next = bind(system, n);
                if (next === null) return;
                scene = next;
                // the turn saved by the last lobby's search is that lobby's (owner 2026-11-28: a battle found left it, and the new lobby's
                // tank swung to it right after it showed)
                faceSaved = null;
                faceWrote = null;
                droneApi?.reset();
                lastFrame = now;
                fresh = true;
                firstWrites(next, n);
                startPass(next, n);
            }
            const gap = now - lastFrame;
            lastFrame = now;
            const dt = still ? 0 : Math.min(MOST_STEP, gap / 1000);
            sweepTime += dt;
            const snap = fresh || (gap > SEARCH_SNAP_MS && !still);
            searchStep(dt, snap);
            faceTank(scene, n, dt);
            // every frame until the hangar is in the scene, so the look starts on the frame it shows (46, owner 2026-12-18: a dark blue
            // background for up to a second, fixed then for the 2027 square's looks only; every look since 2026-12-23)
            checkParts(scene, n);
            writeLook(scene, n, snap, still);
            equipStep(scene, n);
            sizeStep(scene, n);
            droneApi?.fly(scene, n, now, dt);
        } catch {
            broken = true;
            if (scene !== null) restore(scene, n);
        }
    }

    // ---- the picture pass and the looks (26f1 day normal, 26f2 night normal), ported from the probe (v1.87) ----
    // After the game has drawn its lobby picture, our pass (lobby_pass.ts) draws over it with the game's own depth. The game draws the
    // whole picture in one call of its renderer; that call is wrapped on the lobby's renderer object only (never the class: other
    // renderers are untouched), and the pass runs right after the game's own picture, only for the lobby world's camera and only in a
    // tick where the lobby's own frame came through. The look is the owner's final "day normal" (report of 2026-11-20 14:13) without
    // its three extras: the time of day at 13:00 (the hangar's key and fill light from the hour table, its colours over the picture),
    // the doorway blend, the hangar floor carried into the road outside, and the lamp halo (transp1) hidden. The night is the owner's
    // final "night normal" (report of 2026-11-20 15:21) without its extras: 23:00, the hangar's painted sunlight taken out of its walls
    // and floor (stage 0b, clean walls), the ring lamps lighting the tank and the floor (stage 1c) with the key light turned down from
    // them, the stars and the moon, the night floor into the road, the sunbeams and halo hidden. Each look is the probe's preset in its
    // group shape (merged over the probe's defaults); the player picks one in the settings (kasp_lobby_look, read at start).
    // The looks' types and presets are in lobby_presets.ts (F-85); its table, checked at the top of this file.
    const LOOKS: Readonly<Record<KaspLobbyLookName, LobbyLook>> = presets;
    const lookName: KaspLobbyLookName = (() => {
        const saved = window.__kaspPage?.choice('kasp_lobby_look') ?? null;
        return (kaspLobbyLooks.find((l) => l.value === saved) ?? kaspLobbyLooks[0]).value;
    })();
    // The running look. Only the tuning panel changes it (tune, below, from the console; build-plan 46a): every other read takes it fresh.
    let look: LobbyLook = LOOKS[lookName];
    // The graphics programs the picked look draws, and when they are built (a tuned look builds what it adds as it is drawn).
    const lookPrograms = kaspLobbyPrograms[lookName];
    // The tuning panel's "game's own": the game's own light, shadows, lamps and breathing, and no pass (the camera stays ours).
    let gameOwn = false;
    // How dark it is at the look's hour (0 by day, 1 at night): the hangar's painted sunbeams left, turned round.
    const nightAmount = (): number => (look.night === null ? 0 : Math.max(0, Math.min(1, 1 - timeState(look.time.hour).beams)));

    // The time of day: a colour table by hour, read between its rows (the probe's DAY_TABLE). inn = the hangar's colour, hor / zen =
    // the outside's colour at the horizon / looking up (all multiply the game's daytime picture), key / keyS = the sun (or moon) light
    // on the tank, fill / fillS = the general light, stars, sun = the glow's colour and glow = its strength, beams = how much of the
    // hangar's painted sunlight rays is left (0 at night).
    interface Hour {
        readonly h: number;
        readonly inn: readonly number[];
        readonly hor: readonly number[];
        readonly zen: readonly number[];
        readonly key: readonly number[];
        readonly keyS: number;
        readonly fill: readonly number[];
        readonly fillS: number;
        readonly stars: number;
        readonly sun: readonly number[];
        readonly glow: number;
        readonly beams: number;
    }
    type Row = [number[], number[], number[], string, number, string, number, number, string, number, number];
    const T = (h: number, [inn, hor, zen, key, keyS, fill, fillS, stars, sun, glow, beams]: Row): Hour => ({
        h, inn, hor, zen, key: fromHex(key), keyS, fill: fromHex(fill), fillS, stars, sun: fromHex(sun), glow, beams,
    });
    const NIGHT: Row = [[0.62, 0.64, 0.78], [0.16, 0.18, 0.3], [0.07, 0.08, 0.17], '#b4c0ff', 1.15, '#8892b8', 0.85, 1, '#9fb4ff', 0.25, 0];
    const DAY_TABLE: readonly Hour[] = [
        T(0, NIGHT),
        T(5, NIGHT),
        T(6, [[0.86, 0.8, 0.82], [1.0, 0.66, 0.55], [0.38, 0.4, 0.62], '#ffbe96', 1.25, '#a6a3c0', 0.85, 0.15, '#ffb070', 1.0, 0.45]),
        T(7.5, [[0.95, 0.92, 0.9], [1.0, 0.88, 0.78], [0.78, 0.84, 0.98], '#ffe0bf', 1.35, '#b4bfd4', 0.85, 0, '#ffd8a0', 0.6, 0.85]),
        T(9, [[1.0, 0.99, 0.96], [1.0, 0.97, 0.92], [0.95, 0.98, 1.0], '#fff0dc', 1.45, '#bcc8dc', 0.9, 0, '#fff0d0', 0.45, 1]),
        T(13, [[1, 1, 1], [1, 1, 1], [1, 1, 1], '#ffffff', 1.5, '#c8d2e0', 0.9, 0, '#ffffff', 0.35, 1]),
        T(16.5, [[1.0, 0.96, 0.9], [1.0, 0.95, 0.86], [0.95, 0.95, 0.98], '#ffe6c4', 1.45, '#c0c4d0', 0.9, 0, '#ffe0b0', 0.45, 1]),
        T(18.5, [[0.92, 0.78, 0.68], [1.0, 0.55, 0.32], [0.45, 0.36, 0.55], '#ffa05e', 1.4, '#b0949c', 0.85, 0, '#ff8a3c', 1.2, 0.6]),
        T(19.5, [[0.74, 0.68, 0.78], [0.55, 0.38, 0.5], [0.16, 0.16, 0.33], '#b8a4e0', 1.2, '#8c8cb0', 0.85, 0.35, '#ff7050', 0.5, 0.2]),
        T(20.5, [[0.66, 0.66, 0.8], [0.3, 0.27, 0.42], [0.1, 0.11, 0.24], '#b0bcff', 1.15, '#8890b6', 0.85, 0.7, '#a0b0ff', 0.25, 0]),
        T(22, NIGHT),
        T(24, NIGHT),
    ];
    const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
    const lerp3 = (a: readonly number[], b: readonly number[], t: number): number[] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    function timeState(hour: number): Hour {
        const h = ((hour % 24) + 24) % 24;
        let i = 0;
        while (i < DAY_TABLE.length - 2 && DAY_TABLE[i + 1].h <= h) i++;
        const a = DAY_TABLE[i];
        const b = DAY_TABLE[i + 1];
        const t = (h - a.h) / Math.max(0.0001, b.h - a.h);
        return {
            h,
            inn: lerp3(a.inn, b.inn, t), hor: lerp3(a.hor, b.hor, t), zen: lerp3(a.zen, b.zen, t), key: lerp3(a.key, b.key, t),
            keyS: lerp(a.keyS, b.keyS, t), fill: lerp3(a.fill, b.fill, t), fillS: lerp(a.fillS, b.fillS, t), stars: lerp(a.stars, b.stars, t),
            sun: lerp3(a.sun, b.sun, t), glow: lerp(a.glow, b.glow, t), beams: lerp(a.beams, b.beams, t),
        };
    }
    // The sun crosses the sky beyond the hangar's opening from about 6:00 to 19:00; at night a moon stands higher, a little to one side.
    function sunDirection(hour: number, box: KaspLobbyBox, sunSide: number): number[] {
        const h = ((hour % 24) + 24) % 24;
        const base = Math.atan2(box.o[1], box.o[0]);
        let el: number;
        let az: number;
        const side = sunSide * DEG;
        if (h >= 5.75 && h <= 19.75) {
            const t = (h - 6) / 13;
            el = Math.max(-0.05, Math.sin(Math.PI * Math.min(1, Math.max(0, t)))) * 60 * DEG;
            az = base + side + (t - 0.5) * 70 * DEG;
        } else {
            el = 30 * DEG;
            az = base + side + 20 * DEG;
        }
        return [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)];
    }

    // The hangar's own parts in the scene (the scene draws its own objects, not the hangar resource's): found by name under the
    // world's scene root, three levels down, the tank's hull and turret left out.
    interface Part {
        readonly name: string;
        readonly node: Bag;
    }
    function readParts(s: Scene, n: KaspLobbyNames, p: KaspLobbyPassNames): Part[] {
        const world = invoke(s.system, n.world, []);
        if (!isBag(world)) return [];
        const parts: Part[] = [];
        const kidsOf = (node: Bag): Bag[] => {
            const list = node[p.children];
            if (!isBag(list)) return [];
            const count = invoke(list, p.size, []);
            const out: Bag[] = [];
            if (typeof count === 'number') for (let k = 0; k < count; k++) {
                const kid = invoke(list, p.at, [k]);
                if (isBag(kid)) out.push(kid);
            }
            return out;
        };
        const walk = (node: Bag, depth: number): void => {
            for (const kid of kidsOf(node)) {
                const name = kid[p.nodeName];
                if (typeof name === 'string' && typeof kid[p.setShown] === 'function') parts.push({ name, node: kid });
                if (depth < 3 && !(typeof name === 'string' && /^(hull|turret)$/i.test(name))) walk(kid, depth + 1);
            }
        };
        walk(bag(world, p.root), 0);
        return parts;
    }
    interface Bounds {
        readonly minX: number;
        readonly minY: number;
        readonly minZ: number;
        readonly maxX: number;
        readonly maxY: number;
        readonly maxZ: number;
    }
    // The room and the town as the owner's reports measured them, for a build where the live bounds cannot be read.
    const ROOM_FALLBACK: Bounds = { minX: -1430, minY: -1902, minZ: -23, maxX: 1220, maxY: 1163, maxZ: 1478 };
    const TOWN_FALLBACK: Bounds = { minX: -4773, minY: -11618, minZ: -1517, maxX: 2086, maxY: -1874, maxZ: 2406 };
    const SKY_FALLBACK: Bounds = { minX: -7045, minY: -15416, minZ: -1414, maxX: 2890, maxY: -9680, maxZ: 6662 };
    function boundsOf(parts: readonly Part[], name: string, n: KaspLobbyNames, p: KaspLobbyPassNames): Bounds | null {
        const part = parts.find((q) => q.name === name);
        if (part === undefined) return null;
        try {
            const at = readVector(bag(part.node, p.position), n);
            const b = invoke(part.node, p.bounds, []);
            if (!isBag(b)) return null;
            return {
                minX: num(b, p.boxMin[0]) + at.x, minY: num(b, p.boxMin[1]) + at.y, minZ: num(b, p.boxMin[2]) + at.z,
                maxX: num(b, p.boxMax[0]) + at.x, maxY: num(b, p.boxMax[1]) + at.y, maxZ: num(b, p.boxMax[2]) + at.z,
            };
        } catch {
            return null;
        }
    }
    // With a seasonal outside: the sky's and the town's box as measured when the look was approved (hangar_files.ts, noteModelParts).
    function cutBox(parts: readonly Part[], name: string, n: KaspLobbyNames, p: KaspLobbyPassNames): Bounds | null {
        const part = parts.find((q) => q.name === name);
        const box = look.outside === null ? undefined : kaspHangarPictures?.cutBoxes.get(name);
        if (part === undefined || box === undefined) return null;
        const at = readVector(bag(part.node, p.position), n);
        return {
            minX: box.lo[0] + at.x, minY: box.lo[1] + at.y, minZ: box.lo[2] + at.z,
            maxX: box.hi[0] + at.x, maxY: box.hi[1] + at.y, maxZ: box.hi[2] + at.z,
        };
    }
    // The street side: the side of the room the town reaches out of the most (the probe's rainBox).
    function streetBox(parts: readonly Part[], n: KaspLobbyNames, p: KaspLobbyPassNames): KaspLobbyBox {
        const room = boundsOf(parts, 'room0', n, p) ?? ROOM_FALLBACK;
        const town = cutBox(parts, 'bg0', n, p) ?? boundsOf(parts, 'bg0', n, p) ?? TOWN_FALLBACK;
        const sky = cutBox(parts, 'Sky0', n, p) ?? boundsOf(parts, 'Sky0', n, p) ?? SKY_FALLBACK;
        const floor = boundsOf(parts, 'floor0', n, p);
        const sides = [
            { side: '+x', o: [1, 0] as const, l: [0, 1] as const, wall: room.maxX, far: town.maxX, near: sky.minX, u: [town.minY, town.maxY] as const },
            { side: '-x', o: [-1, 0] as const, l: [0, -1] as const, wall: -room.minX, far: -town.minX, near: -sky.maxX, u: [-town.maxY, -town.minY] as const },
            { side: '+y', o: [0, 1] as const, l: [-1, 0] as const, wall: room.maxY, far: town.maxY, near: sky.minY, u: [-town.maxX, -town.minX] as const },
            { side: '-y', o: [0, -1] as const, l: [1, 0] as const, wall: -room.minY, far: -town.minY, near: -sky.maxY, u: [town.minX, town.maxX] as const },
        ];
        const best = sides.reduce((a, c) => (c.far - c.wall > a.far - a.wall ? c : a));
        return {
            o: best.o,
            l: best.l,
            wall: best.wall,
            groundZ: room.minZ,
            skyZ: town.maxZ,
            skyNear: best.near,
            skyLow: room.maxZ,
            floorZ: floor ? floor.maxZ : 0,
            u: best.u,
            far: best.far,
            z: [town.minZ, room.maxZ + 2500],
            room: { minX: room.minX, maxX: room.maxX, minY: room.minY, maxY: room.maxY },
            roomMin: [room.minX + 120, room.minY + 120, room.minZ + 80],
            roomMax: [room.maxX - 120, room.maxY - 120, room.maxZ - 150],
        };
    }

    // The New Year 2027 hangar (46a step 2b) is an open town square, not a room: its houses and lamps (`wall`) and its sky (`gsky`),
    // no `room0`. ground = its floor's lowest height (where the snow ends), top = the highest a flake starts (the houses' top + 2500,
    // as the snowy looks' box reaches 2500 over the room), lamps = the middles of the game's glow cards light1 to light4 as drawn now
    // (2e: each stands by a street lamp's head, about 30 units from it; the model of 2026-12-18 has the heads at 656 high) with split
    // = the lamp is in parts of its own (square_model.ts made kasp_lampN_top), so it can be shortened; one slot a lamp, null where
    // the card is missing; tank = the tank's plate (tnk_base: its middle and its top), null without one.
    interface Square {
        readonly ground: number;
        readonly top: number;
        readonly lamps: ReadonlyArray<{ readonly at: readonly [number, number, number]; readonly split: boolean } | null>;
        readonly tank: readonly [number, number, number] | null;
    }
    function squareOf(parts: readonly Part[], n: KaspLobbyNames, p: KaspLobbyPassNames): Square | null {
        const has = (name: string): boolean => parts.some((q) => q.name === name);
        if (has('room0') || !has('wall') || !has('gsky')) return null;
        const floor = boundsOf(parts, 'floor', n, p);
        const wall = boundsOf(parts, 'wall', n, p);
        const lamps = [1, 2, 3, 4].map((k): Square['lamps'][number] => {
            const b = boundsOf(parts, `light${k}`, n, p);
            return b !== null ? { at: [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2], split: has(`kasp_lamp${k}_top`) } : null;
        });
        const plate = boundsOf(parts, 'tnk_base', n, p);
        const tank: readonly [number, number, number] | null = plate !== null ? [(plate.minX + plate.maxX) / 2, (plate.minY + plate.maxY) / 2, plate.maxZ] : null;
        return { ground: floor !== null ? floor.minZ : 0, top: (wall !== null ? wall.maxZ : 1000) + 2500, lamps, tank };
    }

    interface PassScene {
        readonly parts: readonly Part[];
        // whether the hangar is in the game's scene yet (its room0, or the square's parts); until it is, nothing of ours is drawn
        readonly found: boolean;
        // whether the game's own outside was switched off for the season's (hideOutside)
        readonly outsideOff: boolean;
        // the New Year 2027 square, or null in a room (the normal hangar and the looks built on it)
        readonly square: Square | null;
        readonly box: KaspLobbyBox;
        readonly offset: [number, number, number];
        readonly hidden: readonly Part[];
        // the sunbeams faded by the overcast (26g1), with their own see-through amount to give back
        readonly faded: ReadonlyArray<{ readonly part: Part; readonly was: number; readonly want?: number }>;
    }
    let passScene: PassScene | null = null;
    let passBroken = false;
    // When each step of the lobby's loading was first done (ms since the page opened), for the owner's console checks (state.loading).
    const loading: Record<string, number> = {};
    function mark(step: string): void {
        loading[step] ??= Math.round(performance.now());
    }
    let passFrames = 0;
    let lobbyTickAt = 0;
    // the lobby's tick came and its picture is not drawn yet
    let lobbyTicked = false;
    // The look is read once at start and stays for the whole session (a new one applies after a restart), so the pieces it turns off
    // are taken out of the hangar's model when the game loads it (hangar_files.ts asks removesPart, piece by piece): the game never
    // has them, from the first frame and after every battle (owner 2026-11-25: they were hidden once a second here, after the game had
    // drawn them again on coming back from a battle, so they flashed). What is left here: the pass may start on the lobby's first
    // frame before the game has put the hangar in its scene (the game opens the lobby whether or not the hangar is loaded, and its
    // picture is plain black until then); the parts are read again every frame and right before the game draws until it is there, and
    // never again after. The New Year 2027 square has no room0: it is known by its own parts.
    function checkParts(s: Scene, n: KaspLobbyNames): void {
        const p = n.pass;
        const ps = passScene;
        if (p === undefined || ps === null || passBroken || ps.found) return;
        try {
            const parts = readParts(s, n, p);
            if (parts.some((q) => q.name === 'room0') || squareOf(parts, n, p) !== null) startPass(s, n);
        } catch {
            // the parts stay as they are
        }
    }
    // Whether this look takes a piece of the hangar's model out (its hidden parts, and the sunbeams where they are too weak to show);
    // the same rule as startPass and sunbeams below.
    function removesPart(name: string): boolean {
        if (hiddenNames().includes(name)) return true;
        return isSunbeam(name) && timeState(look.time.hour).beams * (look.overcast?.beams ?? 1) < 0.03;
    }
    const removedTag = (): string => {
        const weak = timeState(look.time.hour).beams * (look.overcast?.beams ?? 1) < 0.03;
        return [...hiddenNames()].sort().join('+') + (weak ? '+beams' : '');
    };
    let gpu: KaspLobbyGpu | null = null;
    let gpuGl: WebGL2RenderingContext | null = null;
    // The renderer object whose frame call is wrapped, the game's own call, and whether it was the object's own property.
    let wrapped: { readonly renderer: Bag; readonly name: string; readonly base: unknown; readonly own: boolean } | null = null;
    let standard: KaspLobbyStandard | null = null;
    let standardState: 'none' | 'loading' | 'failed' = 'none';

    // Once per scene: the parts, the street box, the hangar's place, the hidden parts, the wrap.
    function startPass(s: Scene, n: KaspLobbyNames): void {
        const p = n.pass;
        if (p === undefined || passBroken) return;
        try {
            showHidden();
            const parts = readParts(s, n, p);
            const room = parts.find((q) => q.name === 'room0');
            let offset: [number, number, number] = [0, 0, 0];
            if (room !== undefined) {
                const at = readVector(bag(room.node, p.position), n);
                offset = [at.x, at.y, at.z];
            }
            // On the New Year 2027 square the light and shadows are the game's own (its night light is painted into its pictures) and
            // no sunbeam rule runs: its light1 to light4 are the street lamps' halos and light5 a blue haze; they follow the look's own
            // sliders (squareCards).
            const square = squareOf(parts, n, p);
            if (square !== null) gameShadows(s, n);
            const beams: ReturnType<typeof sunbeams> = square !== null ? squareCards(parts, p) : sunbeams(parts, p);
            const hidden = square !== null ? [...beams.hide, ...lampsOff(parts)] : [...parts.filter((q) => hiddenNames().includes(q.name)), ...beams.hide];
            passScene = { parts, found: room !== undefined || square !== null, outsideOff: false, square, box: streetBox(parts, n, p), offset, hidden, faded: beams.faded };
            if (passScene.found) mark('hangar in the scene');
            for (const part of hidden) invoke(part.node, p.setShown, [false]);
            if (square !== null) moveLamps(parts, n, p);
            for (const { part, want } of beams.faded) invoke(part.node, p.alpha?.set ?? '', [want ?? beams.want]);
            wrapFrame(s.renderer, p);
        } catch {
            stopPass();
        }
    }

    // The 2027 square's street lamps (46a step 2e) in their parts (square_model.ts): a lamp switched off hidden (its base and top; its
    // glow card by squareCards), a shown one shortened (its top and its glow card slid down by shorten into its post, like a
    // telescope) and sunk (all of it down by sink), by their places' heights; the places before, kept in lampMoved, are put back by
    // showHidden (before every start of the pass, and when it stops).
    const lampMoved = new Map<Bag, KaspLobbyVector>();
    function lampsOff(parts: readonly Part[]): Part[] {
        const M = look.square?.lamps;
        if (M == null) return [];
        return parts.filter((q) => {
            const k = /^kasp_lamp([1-4])_(?:base|top)$/.exec(q.name);
            return k !== null && !lampOf(M, Number(k[1]) - 1).on;
        });
    }
    function moveLamps(parts: readonly Part[], n: KaspLobbyNames, p: KaspLobbyPassNames): void {
        const M = look.square?.lamps;
        if (M == null) return;
        const down = (name: string, by: number): void => {
            const part = parts.find((q) => q.name === name);
            if (part === undefined || by === 0) return;
            const at = bag(part.node, p.position);
            const was = lampMoved.get(at) ?? readVector(at, n);
            lampMoved.set(at, was);
            writeVector(at, n, { x: was.x, y: was.y, z: was.z - by });
        };
        for (let k = 1; k <= 4; k++) {
            const m = lampOf(M, k - 1);
            if (!m.on || !parts.some((q) => q.name === `kasp_lamp${k}_top`)) continue;
            down(`kasp_lamp${k}_top`, m.shorten + m.sink);
            down(`light${k}`, m.shorten + m.sink);
            down(`kasp_lamp${k}_base`, m.sink);
        }
    }
    function putLampsBack(): void {
        const n = names;
        if (n !== null)
            for (const [at, was] of lampMoved) {
                try {
                    writeVector(at, n, was);
                } catch {
                    // that part is gone
                }
            }
        lampMoved.clear();
    }

    // The parts the look hides.
    const hiddenNames = (): readonly string[] => look.hidden;
    // With a seasonal outside (Halloween, Christmas) the game's sky, town and transp2 go too, as the season's own sky and ground replace
    // them; but only when those can be drawn: its files read and our programs done. Until then the game's own town stands outside the
    // door (they were cut out of the model until 2026-12-23, so the outside was plain black for as long as the season took to load).
    // Run right before the game draws, so on coming back from a battle, with the season in memory, the town is never drawn.
    const OUTSIDE_PARTS: readonly string[] = ['Sky0', 'bg0', 'transp2'];
    function hideOutside(s: Scene, n: KaspLobbyNames): void {
        const p = n.pass;
        const ps = passScene;
        if (p === undefined || ps === null || passBroken || !ps.found || ps.outsideOff || ps.square !== null) return;
        // (while the search's lift has the hangar's parts off, it puts them back itself: not in between)
        if (look.outside === null || season === null || liftOff.length > 0 || passGpu(s, p) === null) return;
        const own = ps.parts.filter((q) => OUTSIDE_PARTS.includes(q.name) && !ps.hidden.includes(q));
        passScene = { ...ps, outsideOff: true, hidden: [...ps.hidden, ...own] };
        for (const part of own) setShown(part, p, false);
    }
    // The sunbeams (the probe's applyBeams): the light rays and the see-through parts but the lamp halo (transp1, hidden by every
    // look) at the look's hour times the overcast's share. Below 0.03 they are hidden; otherwise faded by their see-through amount
    // (or, without its setter, hidden below 0.3); a part already as wanted, or hidden by the look, is left alone.
    const isSunbeam = (name: string): boolean => /^light/i.test(name) || (/^transp/i.test(name) && !/^transp1$/i.test(name));
    // The 2027 square's glow cards: its blue haze over the far field (light5, 46a step 2d) and its street lamps' glow cards (light1 to
    // light4, 2e), each at its see-through amount times the look's slider (the blue haze's glow, the lamps' cards; 1 = the game's own,
    // at most fully drawn), hidden below 0.02 (or, without the game's see-through setter, below 0.3), as the sunbeams; a lamp's card is
    // hidden when the lamp is switched off.
    function squareCards(parts: readonly Part[], p: KaspLobbyPassNames): { want: number; hide: Part[]; faded: Array<{ part: Part; was: number; want?: number }> } {
        const hide: Part[] = [];
        const faded: Array<{ part: Part; was: number; want?: number }> = [];
        for (const part of parts) {
            const lamp = /^light([1-4])$/.exec(part.name);
            const M = look.square?.lamps;
            const k = part.name === 'light5' ? (look.square?.blue?.glow ?? 1) : lamp !== null ? (M != null && lampOf(M, Number(lamp[1]) - 1).on === false ? 0 : (M?.cards ?? 1)) : null;
            if (k === null) continue;
            if (k < 0.02 || (p.alpha === undefined && k < 0.3)) {
                hide.push(part);
                continue;
            }
            if (p.alpha === undefined) continue;
            const was = num(part.node, p.alpha.field);
            const want = Math.min(1, Math.max(0, was * k));
            if (Math.abs(was - want) >= 0.01) faded.push({ part, was, want });
        }
        return { want: 1, hide, faded };
    }
    function sunbeams(parts: readonly Part[], p: KaspLobbyPassNames): { want: number; hide: Part[]; faded: Array<{ part: Part; was: number; want?: number }> } {
        const want = timeState(look.time.hour).beams * (look.overcast?.beams ?? 1);
        const hide: Part[] = [];
        const faded: Array<{ part: Part; was: number }> = [];
        for (const part of parts) {
            if (!isSunbeam(part.name) || hiddenNames().includes(part.name) || (look.outside !== null && OUTSIDE_PARTS.includes(part.name))) continue;
            if (want < 0.03 || (p.alpha === undefined && want < 0.3)) {
                hide.push(part);
                continue;
            }
            if (p.alpha === undefined) continue;
            const was = num(part.node, p.alpha.field);
            if (Math.abs(was - want) >= 0.01) faded.push({ part, was });
        }
        return { want, hide, faded };
    }

    function wrapFrame(renderer: Bag, p: KaspLobbyPassNames): void {
        if (wrapped !== null && wrapped.renderer === renderer) return;
        unwrapFrame();
        const base = renderer[p.frame];
        if (typeof base !== 'function') throw new Error(p.frame);
        const own = Object.prototype.hasOwnProperty.call(renderer, p.frame);
        renderer[p.frame] = function (this: unknown, ...args: unknown[]): unknown {
            // still waiting for the hangar: looked for again right before the game draws (46, loading: the game adds the hangar after
            // the lobby's tick and draws it in the same frame, which then stayed on screen through the game's first build of it, about
            // 0.14 s, without our look)
            // whether this is the lobby is asked before the game adds and draws: its first picture with the hangar can take it longer than
            // LOBBY_TICK_MS on a slow PC. Asked after, our look was left out of that picture, and with Halloween and Christmas, whose
            // sky and town are hidden for our own, the outside was black until the next one (2026-12-24)
            const inLobby = lobbyTicked || performance.now() - lobbyTickAt <= LOBBY_TICK_MS;
            beforePicture();
            const out: unknown = Reflect.apply(base, this, args);
            if (inLobby) afterPicture(args[1]);
            return out;
        };
        wrapped = { renderer, name: p.frame, base, own };
    }
    // run inside the game's own draw call, so through the box: nothing once the lobby is off
    const beforePicture = feature.guard((): void => {
        const s = scene;
        const n = names;
        if (s === null || n === null || broken) return;
        checkParts(s, n);
        try {
            hideOutside(s, n);
        } catch {
            // the game's own outside stays; afterPicture meets the same fault and ends the pass
        }
    });
    function unwrapFrame(): void {
        const w = wrapped;
        wrapped = null;
        if (w === null) return;
        try {
            if (w.own) w.renderer[w.name] = w.base;
            else delete w.renderer[w.name];
        } catch {
            // a frozen object keeps our wrapper, which then does nothing (passBroken)
        }
    }
    // The hangar's own parts: every part whose name is in the hangar's model (hangar_files.ts reads the names from the model the game
    // gets); off, the game's picture holds only the tank and the drone (they are their own objects, not the hangar's). Left out: the
    // tank's base (the game's drag grab test reads it; it lies under the lift's floor cut) and the parts the look keeps off anyway.
    // Empty without the pass or before the model's names are read (then the lift keeps the shapes all the way).
    function hangarParts(): Part[] {
        const ps = passScene;
        const model = kaspHangarPictures?.modelParts;
        if (names?.pass === undefined || ps === null || passBroken || model === undefined || model.size === 0) return [];
        return ps.parts.filter((q) => model.has(q.name) && q.name !== 'tnk_base' && !ps.hidden.includes(q));
    }
    // The hangar's parts off while the waiting room is all in (want), back on when it starts to go (owner 2026-11-28: once the
    // room was in, the shapes the lift keeps round the tank, its gun and the drone let the hangar's pipe and a cloud round the drone
    // through; with the parts off the lift keeps exactly what the game draws). Called in the hangar's update, before the game draws.
    let liftOff: Part[] = [];
    function liftParts(want: boolean): void {
        const p = names?.pass;
        if (want && liftOff.length === 0 && p !== undefined) {
            liftOff = hangarParts();
            for (const part of liftOff) setShown(part, p, false);
        } else if (!want && liftOff.length > 0) {
            const parts = liftOff;
            liftOff = [];
            if (p !== undefined) for (const part of parts) setShown(part, p, true);
        }
    }
    function setShown(part: Part, p: KaspLobbyPassNames, shown: boolean): void {
        try {
            invoke(part.node, p.setShown, [shown]);
        } catch {
            // that part stays as it is
        }
    }

    function showHidden(): void {
        liftParts(false);
        putLampsBack();
        const p = names?.pass;
        const ps = passScene;
        if (p === undefined || ps === null) return;
        for (const part of ps.hidden) {
            try {
                invoke(part.node, p.setShown, [true]);
            } catch {
                // that part stays as it is
            }
        }
        for (const { part, was } of ps.faded) {
            try {
                invoke(part.node, p.alpha?.set ?? '', [was]);
            } catch {
                // that part stays as it is
            }
        }
    }
    // The pass off for the rest of the page's life: the game's frame call and the hidden parts put back.
    function stopPass(): void {
        passBroken = true;
        unwrapFrame();
        showHidden();
        passScene = null;
        try {
            gpu?.dispose();
        } catch {
            // the context may be gone
        }
        gpu = null;
        dropWarmed(null);
    }

    // The night factor pictures (26f2), made once in the page after the hangar model is read, only for a look that uses them.
    let nightPics: ReadonlyMap<string, ImageBitmap> | null = null;
    let nightState: 'none' | 'making' | 'failed' = 'none';
    let nightAsset: KaspLobbyAsset | null = null;
    let nightMs = 0;
    function nightAssetOf(std: KaspLobbyStandard): KaspLobbyAsset | null {
        if (nightAsset !== null) return nightAsset;
        const api = kaspLobbyPass;
        const wanted = look.cleanWall > 0 || (look.night !== null && nightAmount() > 0.01 && look.night.sunOff > 0);
        if (!wanted || nightState !== 'none') return null;
        nightState = 'making';
        const started = performance.now();
        api.nightPictures(std.std).then(
            (made) => {
                nightPics = made;
                mark('night pictures');
                nightMs = Math.round(performance.now() - started);
                nightAsset = { ...std.std, nightPics: made };
            },
            () => {
                nightState = 'failed';
            },
        );
        return null;
    }

    // The overcast's pictures (26g1), only for a look with the overcast: the ring lamp lenses' factor picture (made after the hangar
    // model, at each start) and the game's sky mesh with its picture greyed (made once and saved).
    let lensAsset: KaspLobbyAsset | null = null;
    let lensState: 'none' | 'making' | 'failed' = 'none';
    function lensAssetOf(std: KaspLobbyStandard): KaspLobbyAsset | null {
        if (lensAsset !== null) return lensAsset;
        const O = look.overcast;
        const api = kaspLobbyPass;
        if (O === null || O.lamps >= 1 || lensState !== 'none') return null;
        lensState = 'making';
        api.lensPictures(std.std).then(
            (made) => {
                lensAsset = { ...std.std, lensPics: made };
            },
            () => {
                lensState = 'failed';
            },
        );
        return null;
    }
    let skyAsset: KaspLobbyAsset | null = null;
    let skyState: 'none' | 'making' | 'failed' = 'none';
    let skyMs = 0;
    function ensureSky(): void {
        const O = look.overcast;
        if (O === null || O.sky <= 0 || skyAsset !== null || skyState !== 'none') return;
        const folder = document.documentElement.getAttribute('data-kasp-hangar-folder');
        const api = kaspLobbyPass;
        if (folder === null || !/^https:\/\/[^/]*tankionline\.com\//.test(folder)) return;
        skyState = 'making';
        const started = performance.now();
        api.loadSky(folder, { amount: O.sky, contrast: O.contrast, tint: fromHex(O.tint) }).then(
            (got) => {
                skyAsset = got;
                skyMs = Math.round(performance.now() - started);
            },
            () => {
                skyState = 'failed';
            },
        );
    }

    // The game's own hangar model read once, as soon as hangar_files.ts has seen its folder (loadEarly), or at the first lobby frame.
    // The Halloween lamps (26f4c), read once from the extension's hangars/ folder after the hangar model (for the lamp spots).
    let fixtures: KaspLobbyAsset | null = null;
    let fixturesState: 'none' | 'loading' | 'failed' = 'none';
    function ensureFixtures(std: KaspLobbyStandard): void {
        if (fixtures !== null || fixturesState !== 'none' || look.night === null || look.night.fixtures <= 0) return;
        const base = document.documentElement.getAttribute('data-kasp-hangar-base');
        const api = kaspLobbyPass;
        if (base === null) return;
        fixturesState = 'loading';
        api.loadFixtures(base, std.lamps).then(
            (got) => {
                fixtures = got;
                fixturesState = 'none';
            },
            () => {
                fixturesState = 'failed';
            },
        );
    }

    function ensureStandard(): void {
        if (standard !== null || standardState !== 'none') return;
        // the square's looks never use the normal hangar's model and pictures (46, loading: it was a download and unpacking of a whole
        // hangar for nothing); without it the combo equip show (canShow, its ring lamps are the normal hangar's) is not played there
        if (look.square != null) return;
        const folder = document.documentElement.getAttribute('data-kasp-hangar-folder');
        const api = kaspLobbyPass;
        if (folder === null || !/^https:\/\/[^/]*tankionline\.com\//.test(folder)) return;
        standardState = 'loading';
        api.loadStandard(folder).then(
            (got) => {
                standard = got;
                standardState = 'none';
                mark('hangar read');
                // the night pictures at once (from the saved store after the first start), not at the next lobby frame
                nightAssetOf(got);
                lensAssetOf(got);
                if (nightAmount() > 0.01) ensureFixtures(got);
            },
            () => {
                standardState = 'failed';
            },
        );
    }

    // Everything the look draws with starts loading as soon as hangar_files.ts has seen the hangar's folder, while the game is still
    // loading, not at the lobby's first frame: the hangar model (then the night pictures, the lens picture and the Halloween lamps
    // when the look uses them) and the grey sky. Most of it is read from the saved store, so the look is usually whole from its first
    // frame. With the lobby switched off hangar_files.ts sets no folder, so nothing is loaded.
    // A seasonal outside and the Halloween pumpkins (26k), read once from the extension's hangars/ folder (loadEarly, so the look is
    // whole from its first frame); a failure leaves that piece out.
    let season: KaspLobbySeason | null = null;
    let seasonState: 'none' | 'loading' | 'failed' = 'none';
    let pumpkinSet: KaspLobbyPumpkins | null = null;
    let pumpkinState: 'none' | 'loading' | 'failed' = 'none';
    // the Christmas trees (26l), the same way
    let treeSet: KaspLobbyTrees | null = null;
    let treeState: 'none' | 'loading' | 'failed' = 'none';
    // the Christmas hangar's fireplace (26l), the same way
    let fireSet: KaspLobbyFireplace | null = null;
    let fireState: 'none' | 'loading' | 'failed' = 'none';
    function ensureSeasonal(): void {
        const base = document.documentElement.getAttribute('data-kasp-hangar-base');
        const api = kaspLobbyPass;
        if (base === null) return;
        const O = look.outside;
        if (O !== null && season === null && seasonState === 'none') {
            seasonState = 'loading';
            api.loadSeason(base, O.season).then(
                (got) => {
                    season = got;
                    mark('season read');
                    seasonState = 'none';
                },
                () => {
                    seasonState = 'failed';
                },
            );
        }
        if (look.pumpkins !== null && pumpkinSet === null && pumpkinState === 'none') {
            pumpkinState = 'loading';
            api.loadPumpkins(base).then(
                (got) => {
                    pumpkinSet = got;
                    pumpkinState = 'none';
                },
                () => {
                    pumpkinState = 'failed';
                },
            );
        }
        if (look.tree !== null && treeSet === null && treeState === 'none') {
            treeState = 'loading';
            api.loadTrees(base).then(
                (got) => {
                    treeSet = got;
                    treeState = 'none';
                },
                () => {
                    treeState = 'failed';
                },
            );
        }
        if (look.fireplace !== null && fireSet === null && fireState === 'none') {
            fireState = 'loading';
            api.loadFireplace(base).then(
                (got) => {
                    fireSet = got;
                    fireState = 'none';
                },
                () => {
                    fireState = 'failed';
                },
            );
        }
    }
    // the day sky picture (loadDayPic, below) and whether it is being read; here, before loadEarly can first run
    let dayPic: ImageBitmap | null = null;
    let dayPicState: 'none' | 'loading' | 'failed' = 'none';
    // Our graphics programs built on the game's own context (noted by the injector) as soon as the hangar is on its way, during the
    // loading screen (46, loading: built at the first drawn frame, they froze the lobby about 0.15 s); a context the game makes later
    // is taken when it comes. afterPicture never waits for them then (gpu.ready(false)).
    // The game makes more than one such context (two in the owner's probe, 2026-12-18), so each gets its own, and afterPicture keeps
    // the one of the context the lobby draws on (the others are put away then).
    let gpuEarly = false;
    const warmed = new Map<WebGL2RenderingContext, KaspLobbyGpu>();
    // The first time a PC meets our programs (after an update of the extension, of Chrome or of the graphics driver) Chrome has to build
    // them; after that it knows them, on any context. The game's context comes only a moment before the lobby's first picture: built
    // there, the game's own programs waited behind ours (526 ms for its first hangar picture, about 70 otherwise) and our look came
    // 0.27 s after the hangar, so the game's day hangar was seen first (the owner's measuring, 2026-12-24). So they are built first
    // on a small context of our own, thrown away after, while the loading screen is up; the game's contexts wait for that (never two
    // builds at once) and get theirs from what Chrome knows. Anything that fails, or takes AHEAD_MOST_MS, leaves it as it was before.
    const AHEAD_MOST_MS = 30_000;
    const AHEAD_LOOK_MS = 50;
    let ahead = false;
    const waitingForAhead = new Set<WebGL2RenderingContext>();
    function buildAhead(): void {
        if (typeof OffscreenCanvas === 'undefined') return;
        // the game's own settings (read in its code), so Chrome takes the programs for the same ones
        const own = new OffscreenCanvas(1, 1).getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: true, preserveDrawingBuffer: false });
        if (own === null) return;
        let built: KaspLobbyGpu | null = null;
        const startedAt = performance.now();
        const end = (): void => {
            ahead = false;
            try {
                built?.dispose();
                own.getExtension('WEBGL_lose_context')?.loseContext();
            } catch {
                // the context may be gone
            }
            for (const gl of waitingForAhead) warmGpu(gl);
            waitingForAhead.clear();
        };
        const check = (): void => {
            try {
                if (built !== null && !own.isContextLost() && !built.ready(false) && performance.now() - startedAt < AHEAD_MOST_MS) {
                    feature.timeout(check, AHEAD_LOOK_MS);
                    return;
                }
            } catch {
                // a program was refused: the lobby's own check meets it again and says so
            }
            end();
        };
        ahead = true;
        try {
            // the ones that come later too, so Chrome knows them by then
            built = kaspLobbyPass.make(own, { first: [...lookPrograms.first, ...lookPrograms.soon], soon: [] });
        } catch {
            end();
            return;
        }
        feature.timeout(check, AHEAD_LOOK_MS);
    }
    // A battle's or the garage tank's context, not a lobby's (each has a canvas of its own, on the page by the time the game asks for the
    // context; the garage's is known by the game's id for it). Until 2026-12-26 a page opened straight into a battle had our lobby programs, and our notes on nine of the
    // context's calls, on the battle's own context for the whole battle.
    function notLobby(gl: WebGL2RenderingContext): boolean {
        const canvas = gl.canvas;
        return canvas instanceof Element && canvas.closest(`${having(GAME_CLASS.battleCanvas)}, #tankPreviewCanvas`) !== null;
    }
    function warmGpu(gl: WebGL2RenderingContext | null): void {
        if (gl !== null && notLobby(gl)) {
            if (gl.canvas instanceof Element && gl.canvas.closest(having(GAME_CLASS.battleCanvas)) !== null) letLobbyGo();
            return;
        }
        if (gl !== null && ahead) {
            waitingForAhead.add(gl);
            return;
        }
        if (gl === null || gpu !== null || warmed.has(gl) || passBroken || gl.isContextLost()) return;
        try {
            warmed.set(gl, kaspLobbyPass.make(gl, lookPrograms));
            mark('programs started');
        } catch {
            // built at the first drawn frame instead
        }
    }
    // Our programs on the context the lobby draws on, or null while the graphics card is still working on them. Made during the loading
    // screen they are never waited for (the game's own picture until they are done; the context is made only a moment before the first
    // lobby picture, so that can be the first few frames, more on a slow card); made only now (no early context) they are checked now.
    function passGpu(s: Scene, p: KaspLobbyPassNames): KaspLobbyGpu | null {
        const gl = bag(s.renderer, p.glHolder)[p.glContext];
        if (!(gl instanceof WebGL2RenderingContext)) throw new Error(p.glContext);
        // still being built on our own context: the game's own picture until then
        if (ahead) return null;
        if (gpu === null || gpuGl !== gl) {
            gpu?.dispose();
            const early = warmed.get(gl);
            dropWarmed(gl);
            gpu = early ?? kaspLobbyPass.make(gl, lookPrograms);
            gpuGl = gl;
            // back from a battle the look is on the lobby's first picture: the programs, started early, are waited for there
            gpuEarly = early !== undefined && !cameBack;
        }
        return gpu.ready(!gpuEarly) ? gpu : null;
    }
    // A battle has begun: everything remembered of the lobby it was started from is let go. The game throws its lobby away then, but one
    // reference of ours kept all of it alive through the battle: its scene, its graphics context, its canvas and the page parts round it
    // (battle lag, 2026-12-26). What a new lobby needs at once (the hangar's files, the skies, the made pictures) stays. The game may
    // still draw the lobby for a moment, so it is asked again until its ticks have stopped, or until no battle is on the page any more
    // (it did not start: the same lobby may go on). The page itself is asked: page_marks.ts's mark stands still in a hidden tab.
    const GONE_AFTER_MS = 1500;
    let cameBack = false;
    let going = false;
    function letLobbyGo(): void {
        if (going) return;
        if (performance.now() - lobbyTickAt < GONE_AFTER_MS) {
            going = true;
            feature.timeout(() => {
                going = false;
                if (document.getElementsByClassName(GAME_CLASS.battleCanvas).length > 0) letLobbyGo();
            }, GONE_AFTER_MS);
            return;
        }
        if (scene === null && gpu === null && warmed.size === 0) return;
        cameBack = true;
        unwrapFrame();
        scene = null;
        passScene = null;
        liftOff = [];
        lampMoved.clear();
        sizeParts.clear();
        if (show !== null) dropShow(show);
        droneApi?.reset();
        try {
            gpu?.dispose();
        } catch {
            // the context may be gone
        }
        gpu = null;
        gpuGl = null;
        soonFor = null;
        dropWarmed(null);
    }
    // The look's later programs (the search's, the combo show's, the lightning), one small step at a time once the lobby has stood for
    // a moment, so none of them holds up a picture when it is first needed. 3 s and 0.25 s are our numbers: past the stops of the
    // lobby's start on the slowest PC measured (2026-12-24), before most players start a search.
    const SOON_AFTER_MS = 3000;
    const SOON_EVERY_MS = 250;
    let soonFor: KaspLobbyGpu | null = null;
    function soonStep(): void {
        const pass = soonFor;
        if (pass === null || pass !== gpu || passBroken) return;
        try {
            if (pass.next()) feature.timeout(soonStep, SOON_EVERY_MS);
        } catch {
            // built when they are first drawn instead
        }
    }
    function dropWarmed(keep: WebGL2RenderingContext | null): void {
        for (const [gl, w] of warmed) {
            if (gl === keep) continue;
            try {
                w.dispose();
            } catch {
                // the context may be gone
            }
        }
        warmed.clear();
    }
    function loadEarly(): void {
        mark('hangar asked');
        buildAhead();
        const graphics = window.__kaspGraphics;
        if (graphics !== undefined) {
            graphics.made = feature.guard(warmGpu);
            const gl = graphics.gl;
            graphics.gl = null;
            warmGpu(gl);
        }
        ensureStandard();
        ensureSky();
        ensureSeasonal();
        if (look.square?.day != null) loadDayPic();
    }
    if (document.documentElement.hasAttribute('data-kasp-hangar-folder')) loadEarly();
    else {
        const seen = feature.observe(document.documentElement, { attributes: true, attributeFilter: ['data-kasp-hangar-folder'] }, () => {
            if (!document.documentElement.hasAttribute('data-kasp-hangar-folder')) return;
            seen.disconnect();
            loadEarly();
        });
    }

    // The game's key and fill light from the hour table (the sun or the moon); true when written. Without the pass's names the light
    // stays 26a's.
    function writeTimeLights(s: Scene, n: KaspLobbyNames): boolean {
        const ps = passScene;
        if (ps === null || passBroken) return false;
        const L = look;
        const st = timeState(L.time.hour);
        const d = sunDirection(L.time.hour, ps.box, L.time.sunSide);
        const el = Math.max(10 * DEG, Math.asin(Math.max(-1, Math.min(1, d[2]))));
        const flat = Math.hypot(d[0], d[1]) || 1;
        let dir = [-(d[0] / flat) * Math.cos(el), -(d[1] / flat) * Math.cos(el), -Math.sin(el)];
        let key = st.key;
        // at night the lamps over the tank are the light: the key light turns to come straight down in the lamp colour
        const N = L.night;
        const down = N === null ? 0 : Math.max(0, Math.min(1, 1 - st.beams)) * N.keyDown;
        if (N !== null && down > 0) {
            const g = s.record.lightDir;
            dir = [lerp(dir[0], g.x, down), lerp(dir[1], g.y, down), lerp(dir[2], g.z, down)];
            const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
            dir = dir.map((v) => v / len);
            key = lerp3(st.key, fromHex(N.color), down);
        }
        writeVector(bag(s.system, n.lightDir), n, { x: dir[0], y: dir[1], z: dir[2] });
        const lighting = bag(s.renderer, n.lighting);
        const keyLight = bag(lighting, n.key);
        writeColour(bag(keyLight, n.keyColour), n, key);
        keyLight[n.keyStrength] = st.keyS;
        writeColour(bag(lighting, n.ambient), n, [st.fill[0] * st.fillS, st.fill[1] * st.fillS, st.fill[2] * st.fillS, 1]);
        return true;
    }

    // The stars brighter than the probe's hour table (owner, 2026-11-21: "increase the stars numbers and their glow").
    const STAR_BOOST = 1.4;

    // ---- the shooting star (26f4a), the probe's meteorStep (v1.69) ----
    // One at a time, about every `every` seconds (the first one 4 s after the lobby shows). The sky seen through the door is a thin
    // strip just above the far hills, so each star flies across the doorway and a little more (1200 to either side of the door's middle,
    // seen from the camera) at `height` degrees up, dropping a little, in 2 to 3 seconds. Directions in the door's frame: across, up.
    const MET: { next: number; t0: number; dur: number; a: number[] | null; b: number[] | null } = { next: 0, t0: 0, dur: 0, a: null, b: null };
    function meteorStep(nowMs: number, box: KaspLobbyBox, cam: readonly number[], M: ShootNumbers): KaspLobbyNightExtras['meteor'] {
        const every = Math.max(3, M.every) * 1000;
        if (!MET.next) MET.next = nowMs + Math.min(4000, every);
        if (nowMs >= MET.t0 + MET.dur && nowMs >= MET.next) {
            const azAt = (across: number): number => {
                const dx = box.o[0] * box.wall + box.l[0] * across - cam[0];
                const dy = box.o[1] * box.wall + box.l[1] * across - cam[1];
                return Math.atan2(dx * box.l[0] + dy * box.l[1], dx * box.o[0] + dy * box.o[1]);
            };
            const L = azAt(-1200);
            const R = azAt(1200);
            const side = Math.random() < 0.5 ? -1 : 1;
            const from = side < 0 ? R : L;
            const to = side < 0 ? L : R;
            const el = ((M.height + Math.random() * 0.4) * Math.PI) / 180;
            MET.a = [from + (to - from) * Math.random() * 0.15, el];
            MET.b = [to - (to - from) * Math.random() * 0.15, el - ((0.15 + Math.random() * 0.25) * Math.PI) / 180];
            MET.t0 = nowMs;
            MET.dur = (2000 + Math.random() * 1000) / Math.max(0.05, M.speed);
            MET.next = nowMs + every * (0.6 + Math.random() * 0.8);
        }
        if (MET.a === null || MET.b === null || nowMs >= MET.t0 + MET.dur) return null;
        const t = (nowMs - MET.t0) / MET.dur;
        return {
            a: MET.a,
            b: MET.b,
            t,
            length: M.length,
            width: 0.0011 * Math.max(0.3, M.width),
            bright: M.bright * Math.min(1, t / 0.15) * (1 - Math.max(0, (t - 0.7) / 0.3)),
        };
    }

    // ---- the normal day's leaves (26f3), the probe's leaf simulation (v1.66) ----
    // Each leaf is simulated every frame. The wind blows along the street with gusts that travel down it (a gust reaches the leaves upwind
    // first) and a little turbulence. A leaf lying on the street stays put in a light wind, slides and skitters when the wind is strong
    // enough for it (each leaf needs a different push), and a strong gust lifts it or flips it over. In the air it is pulled toward the
    // wind's speed (harder when it faces the wind), falls slowly when flat and faster when edge-on, rocks to and fro and tumbles; it lands,
    // settles flat on either side and slides to a stop. Leaves blown out at the downwind end come back at the upwind end. Street
    // coordinates: lat = across (the wind's way), out = away from the door.
    interface Leaf {
        lat: number;
        out: number;
        z: number;
        vl: number;
        vo: number;
        vz: number;
        yaw: number;
        pitch: number;
        roll: number;
        wy: number;
        wp: number;
        wr: number;
        ground: boolean;
        need: number;
        size: number;
        type: number;
        hue: number;
        phase: number;
    }
    const LEAF_MAX = 64;
    const LEAVES: { list: Leaf[]; last: number; key: string } = { list: [], last: 0, key: '' };
    const leafWind = (t: number, lat: number, out: number, K: LeafNumbers): { lat: number; out: number; up: number; gust: number } => {
        const base = 230 * K.wind;
        const f = t * 0.9 - lat / 700;
        const g = Math.max(0, Math.sin(f * 0.35) * 0.65 + Math.sin(f * 0.83 + 1.3) * 0.45 + Math.sin(f * 0.17 + 4) * 0.3);
        const gust = g * g * 520 * K.gusts * Math.max(0.3, K.wind);
        const turb = 70 * K.wind * Math.sin(t * 1.7 + lat / 95) * Math.sin(t * 0.93 + out / 140);
        return {
            lat: base + gust + turb,
            out: 0.18 * base * Math.sin(t * 0.37 + lat / 650) + 50 * K.wind * Math.sin(t * 1.3 + lat / 120 + out / 80),
            up: (gust * 0.35 + 40 * K.wind) * Math.sin(t * 2.1 + lat / 160 + out / 110),
            gust: g * g,
        };
    };
    function newLeaf(K: LeafNumbers, box: KaspLobbyBox, lat: number, inAir: boolean): Leaf {
        const r = Math.random;
        return {
            lat,
            out: box.wall - K.inside * 0.6 + r() * Math.max(100, K.dist + K.inside * 0.6),
            z: box.groundZ + 3 + (inAir ? 40 + r() * 200 : 0),
            vl: 0,
            vo: 0,
            vz: 0,
            yaw: r() * Math.PI * 2,
            pitch: r() < 0.5 ? 0 : Math.PI, // which side up
            roll: (r() - 0.5) * 0.3,
            wy: 0,
            wp: 0,
            wr: 0,
            ground: !inAir,
            need: 160 + r() * 200, // how much wind it takes to move this leaf on the street
            size: 0.7 + r() * 0.6,
            type: Math.floor(r() * 3),
            hue: r(),
            phase: r() * 10,
        };
    }
    function leavesStep(nowMs: number, box: KaspLobbyBox, K: LeafNumbers): { n: number; P: Float32Array; A: Float32Array; B: Float32Array } {
        const n = Math.max(0, Math.min(LEAF_MAX, Math.round(K.count)));
        const left = Math.max(box.u[0], -1700);
        const right = Math.min(box.u[1], 1500);
        const street = box.groundZ + 3;
        const floor = (box.floorZ || 0) + 2;
        const groundAt = (out: number): number => (out < box.wall ? floor : street);
        const key = n + '|' + Math.round(K.dist) + '|' + Math.round(K.inside);
        if (LEAVES.key !== key) {
            LEAVES.key = key;
            LEAVES.list = [];
            for (let i = 0; i < n; i++) LEAVES.list.push(newLeaf(K, box, left + Math.random() * (right - left), Math.random() < 0.15));
            LEAVES.last = 0;
        }
        const dt = LEAVES.last ? Math.min(0.05, Math.max(0, (nowMs - LEAVES.last) / 1000)) : 0;
        LEAVES.last = nowMs;
        const t = nowMs / 1000;
        const r = Math.random;
        const maxOut = box.wall + K.dist;
        const minOut = box.wall - K.inside;
        for (const L of LEAVES.list) {
            const ground = groundAt(L.out);
            // inside the hangar the wind is weaker (sheltered), fading in from the door
            const shelter = Math.max(0.25, Math.min(1, 1 - (box.wall - L.out) / Math.max(1, K.inside * 1.3)));
            const W0 = leafWind(t, L.lat, L.out, K);
            const W = { lat: W0.lat * shelter, out: W0.out * shelter, up: W0.up * shelter, gust: W0.gust };
            if (L.ground) {
                const w = Math.hypot(W.lat, W.out);
                if (w > L.need) {
                    // skitter: pulled along at a part of the wind's speed, jerky (the street is rough), turning a little
                    const k = Math.min(1, 2.5 * dt);
                    const share = 0.25 + 0.25 * Math.min(1, (w - L.need) / 300);
                    L.vl += (W.lat * share - L.vl) * k + (r() - 0.5) * 600 * dt;
                    L.vo += (W.out * share - L.vo) * k;
                    L.wy += ((r() - 0.5) * 6 - L.wy) * Math.min(1, 2 * dt);
                    if (r() < dt * 1.2 * Math.max(0, (w - L.need) / 250)) {
                        // a strong gust lifts it
                        L.ground = false;
                        L.vz = 60 + r() * 140 + W.gust * 200;
                        L.wp = (r() - 0.5) * 10;
                        L.wr = (r() - 0.5) * 8;
                    } else if (r() < dt * 0.25 * Math.min(2, (w - L.need) / 200)) {
                        // or it flips over
                        L.ground = false;
                        L.vz = 40 + r() * 50;
                        L.wp = (r() < 0.5 ? -1 : 1) * (8 + r() * 6);
                    }
                } else {
                    const fr = Math.exp(-5 * dt);
                    L.vl *= fr;
                    L.vo *= fr;
                    L.wy *= fr;
                }
                if (L.ground) L.z = ground;
            } else {
                // in the air: how the leaf lies decides how hard the wind pushes it and how slowly it falls
                const flat = Math.abs(Math.cos(L.pitch) * Math.cos(L.roll)); // 1 = broad side down, 0 = edge-on
                const kH = 1.2 + 0.9 * (2 - flat);
                const kV = 1.5 + 8 * flat;
                L.vl += (W.lat - L.vl) * Math.min(1, kH * dt);
                L.vo += (W.out - L.vo) * Math.min(1, kH * dt);
                L.vz += -980 * dt + (W.up - L.vz) * Math.min(1, kV * dt);
                // the falling leaf's rocking: it glides to one side, then the other
                L.vl += Math.sin(t * 3.1 + L.phase) * 220 * flat * dt;
                L.vo += Math.cos(t * 2.7 + L.phase) * 160 * flat * dt;
                // tumbling, driven by the air rushing past, slowly damped
                const rel = Math.hypot(W.lat - L.vl, W.out - L.vo, W.up - L.vz);
                L.wp += ((r() - 0.5) * rel * 0.12 - L.wp * 0.8) * dt + Math.sin(t * 4 + L.phase) * 12 * flat * dt;
                L.wr += ((r() - 0.5) * rel * 0.08 - L.wr * 0.8) * dt;
                L.wy += ((r() - 0.5) * 2 - L.wy * 0.5) * dt;
                L.pitch += L.wp * dt;
                L.roll += L.wr * dt;
            }
            L.yaw += L.wy * dt;
            L.lat += L.vl * dt;
            L.out += L.vo * dt;
            L.z += L.vz * dt;
            if (!L.ground && L.z <= ground) {
                // landing: a small bounce if it came down fast, else it settles flat on whichever side is nearer
                L.z = ground;
                if (L.vz < -160) {
                    L.vz *= -0.2;
                    L.wp *= 0.5;
                } else {
                    L.ground = true;
                    L.vz = 0;
                    L.pitch = Math.round(L.pitch / Math.PI) * Math.PI;
                    L.roll = (r() - 0.5) * 0.25;
                    L.wp = L.wr = 0;
                }
            }
            if (L.out < minOut) {
                L.out = minOut;
                L.vo = Math.abs(L.vo) * 0.3;
            }
            if (L.out > maxOut) L.vo -= (L.out - maxOut) * 20 * dt;
            if (L.z > ground + 900) L.vz = Math.min(L.vz, 0);
            if (L.ground) L.z = groundAt(L.out);
            if (L.lat > right + 100 || L.lat < left - 100) Object.assign(L, newLeaf(K, box, L.lat > right ? left - 80 : right + 80, r() < 0.3));
        }
        // to the GPU: place and size, the leaf's two axes (length, width) in the world with its kind, and its colour
        const P = new Float32Array(LEAF_MAX * 4);
        const A = new Float32Array(LEAF_MAX * 4);
        const B = new Float32Array(LEAF_MAX * 4);
        const o = box.o;
        const l = box.l;
        const toWorld = (vl: number, vo: number): number[] => [l[0] * vl + o[0] * vo, l[1] * vl + o[1] * vo];
        LEAVES.list.forEach((L, i) => {
            const cy = Math.cos(L.yaw);
            const sy = Math.sin(L.yaw);
            const cp = Math.cos(L.pitch);
            const sp = Math.sin(L.pitch);
            const cr = Math.cos(L.roll);
            const sr = Math.sin(L.roll);
            // rotation = turn (yaw) * nose up or down (roll) * over on its length (pitch); a = length axis, b = width axis, in (lat, out, up)
            const a = [cr * cy, cr * sy, -sr];
            const b = [sp * sr * cy - cp * sy, sp * sr * sy + cp * cy, sp * cr];
            const pw = toWorld(L.lat, L.out);
            const aw = toWorld(a[0], a[1]);
            const bw = toWorld(b[0], b[1]);
            P.set([pw[0], pw[1], L.z, L.size], i * 4);
            A.set([aw[0], aw[1], a[2], L.type], i * 4);
            B.set([bw[0], bw[1], b[2], L.hue], i * 4);
        });
        return { n: LEAVES.list.length, P, A, B };
    }

    // ---- the rain's gusts (26g3), the probe's gustNow ----
    // One gust at a time: it rises (1.5 to 3 s), holds (1.5 to 5 s) and falls (2.5 to 5 s), up to a peak of 0.6 to 1; the first one
    // 3 s after the rain starts, the next about `every` seconds after the last one ends (give or take 40 %). A little unrest all the
    // time, so the rain is never perfectly even. level = 0 calm to 1 at the top of a strong gust. drift = the rain's sideways travel
    // added up frame by frame from the wind of that moment, so the drops never jump when the wind changes; last = the frame it was
    // last added up at (0 = not running). It runs only while the lobby's frames are drawn.
    const GUST: {
        g: { readonly t0: number; readonly rise: number; readonly hold: number; readonly fall: number; readonly peak: number } | null;
        next: number;
        level: number;
        drift: number;
        last: number;
        soundAt: number;
    } = { g: null, next: 0, level: 0, drift: 0, last: 0, soundAt: 0 };
    const ease = (t: number): number => {
        const x = Math.max(0, Math.min(1, t));
        return x * x * (3 - 2 * x);
    };
    function gustNow(now: number): number {
        const K = look.gusts;
        if (K === null || look.rain === null) {
            GUST.g = null;
            GUST.next = 0;
            GUST.level = 0;
            return 0;
        }
        if (GUST.next === 0) GUST.next = now + 3000;
        if (GUST.g === null && now >= GUST.next) {
            GUST.g = {
                t0: now,
                rise: 1.5 + Math.random() * 1.5,
                hold: 1.5 + Math.random() * 3.5,
                fall: 2.5 + Math.random() * 2.5,
                peak: 0.6 + 0.4 * Math.random(),
            };
        }
        let v = 0;
        if (GUST.g !== null) {
            const g = GUST.g;
            const t = (now - g.t0) / 1000;
            if (t < g.rise) v = ease(t / g.rise);
            else if (t < g.rise + g.hold) v = 1;
            else if (t < g.rise + g.hold + g.fall) v = 1 - ease((t - g.rise - g.hold) / g.fall);
            else {
                GUST.g = null;
                GUST.next = now + K.every * 1000 * (0.6 + 0.8 * Math.random());
            }
            v *= g.peak;
        }
        v += 0.08 * Math.sin(now * 0.0011) * Math.sin(now * 0.00037 + 1.3);
        GUST.level = Math.max(0, Math.min(1, v));
        return GUST.level;
    }

    // ---- the snow's wind (26j), the probe's SNOWG and snowGustNow ----
    // drift = the snow's sideways travel added up frame by frame (the wind, a slow breeze, the gusts), so the flakes move exactly as
    // fast as the wind says and never jump when it changes; one gust at a time (rise, hold, fall), the next about `every` seconds later
    // (the first 5 s after the snowy lobby shows); level 0 = calm, 1 = the top of a strong gust. Only while the lobby is drawn.
    const SNOWG: {
        drift: number;
        last: number;
        level: number;
        g: { t0: number; rise: number; hold: number; fall: number; peak: number } | null;
        next: number;
        soundAt: number;
    } = { drift: 0, last: 0, level: 0, g: null, next: 0, soundAt: 0 };
    function snowGustNow(now: number): number {
        const K = look.snowGusts;
        if (K === null || look.snow === null) {
            SNOWG.g = null;
            SNOWG.next = 0;
            SNOWG.level = 0;
            return 0;
        }
        if (SNOWG.next === 0) SNOWG.next = now + 5000;
        if (SNOWG.g === null && now >= SNOWG.next) {
            SNOWG.g = {
                t0: now,
                rise: 1 + Math.random() * 1.5,
                hold: K.length * (0.6 + 0.8 * Math.random()),
                fall: 2 + Math.random() * 2,
                peak: 0.7 + 0.3 * Math.random(),
            };
        }
        let v = 0;
        if (SNOWG.g !== null) {
            const g = SNOWG.g;
            const t = (now - g.t0) / 1000;
            if (t < g.rise) v = ease(t / g.rise);
            else if (t < g.rise + g.hold) v = 1 - 0.15 * Math.abs(Math.sin(t * 3.1));
            else if (t < g.rise + g.hold + g.fall) v = 1 - ease((t - g.rise - g.hold) / g.fall);
            else {
                SNOWG.g = null;
                SNOWG.next = now + K.every * 1000 * (0.6 + 0.8 * Math.random());
            }
            v *= g.peak;
        }
        SNOWG.level = Math.max(0, Math.min(1, v));
        return SNOWG.level;
    }

    // ---- the Halloween night (26k) ----
    // Now and then one bat flies in through the door, circles under the ceiling and flies out (the probe's batStep: a smooth curve
    // through set points, 6 to 9 s; the first 6 s after the look shows, then about every `every` seconds, a random side each time).
    const BAT = { t0: 0, dur: 0, next: 0, side: 1 };
    function batStep(now: number, box: KaspLobbyBox, off: readonly number[]): number[] | null {
        const K = look.bats;
        if (K === null || !(K.inside > 0.5)) {
            BAT.next = 0;
            return null;
        }
        if (BAT.next === 0) BAT.next = now + 6000;
        if (now >= BAT.t0 + BAT.dur && now >= BAT.next) {
            BAT.t0 = now;
            BAT.dur = 6000 + Math.random() * 3000;
            BAT.next = now + K.every * 1000 * (0.6 + 0.8 * Math.random());
            BAT.side = Math.random() < 0.5 ? -1 : 1;
        }
        if (BAT.t0 === 0 || now >= BAT.t0 + BAT.dur) return null;
        const s = (now - BAT.t0) / BAT.dur;
        const o = box.o;
        const l = box.l;
        const w = box.wall;
        const sd = BAT.side;
        const C = [
            [w + 1800, -600 * sd, 820],
            [w + 300, -200 * sd, 600],
            [w - 150, -100 * sd, 520],
            [w - 1000, 400 * sd, 820],
            [w - 1700, -200 * sd, 950],
            [w - 900, -700 * sd, 760],
            [w - 100, 250 * sd, 540],
            [w + 400, 450 * sd, 620],
            [w + 1900, 800 * sd, 860],
        ].map(([a, b, z]) => [o[0] * a + l[0] * b, o[1] * a + l[1] * b, z]);
        const seg = s * (C.length - 3);
        const i = Math.min(C.length - 4, Math.floor(seg));
        const u = seg - i;
        const cr = (p0: number, p1: number, p2: number, p3: number): number =>
            0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
        return [0, 1, 2].map((k) => cr(C[i][k], C[i + 1][k], C[i + 2][k], C[i + 3][k]) + off[k]);
    }
    // Haunted lamps: now and then the hangar's light stutters (the lamp flicker, without a thunder; the first 8 s after the look shows).
    const HAUNT = { next: 0 };
    // The look's timed moments (the haunted flicker, a bat, a shooting star, a rain or snow gust) are booked as clock times but checked
    // only in the lobby's frames: after a pause (the garage, a battle, the page out of sight) their time had passed, so the moment came
    // the instant the lobby showed again (owner 2026-11-26: the Halloween lamps went dark on every return; the lightning had the same
    // bug, fixed in stormNow on 2026-11-25). After a pause of more than a second each is booked again from that moment, as when the
    // look first shows; one already running at that moment ends as it would.
    // What counts as a pause between two lobby frames: more than a second, or 3 s while the tab is hidden. Out of sight the game
    // draws from a 33 ms timer (its backgroundTimerCallback) that Chrome may slow to once a second; at 1 s every frame was a pause
    // and "the lobby is not drawn", so the gusts and the thunder were booked again on every frame and never came, and the sound
    // went on and off each second: the rain's bare hiss in short bursts (owner 2026-12-14: one part of the rain kept repeating).
    const pauseMs = (): number => (document.hidden ? 3000 : 1000);
    let lookSeenAt = 0;
    function rebookAfterPause(now: number): void {
        if (lookSeenAt !== 0 && now - lookSeenAt > pauseMs()) {
            HAUNT.next = 0;
            BAT.next = 0;
            MET.next = 0;
            GUST.next = 0;
            SNOWG.next = 0;
            WIN.next = 0;
            SQSHOOT.next = 0;
        }
        lookSeenAt = now;
    }
    // Spooky sounds (the probe's hwSoundsTick): an owl, a far wolf and a creak (credits in HALLOWEEN-SOUNDS-CREDITS.txt), each played
    // about every `every` seconds (the creak half as often; the first 4 s to `every` s in), to one side, at % x 0.06 / its loudness.
    const SPOOKY_FILES: Readonly<Record<'owl' | 'wolf' | 'creak', string>> = { owl: 'halloween-owl.ogg', wolf: 'halloween-wolf.ogg', creak: 'halloween-creak.ogg' };
    const SPOOKY: {
        ctx: AudioContext | null;
        state: 'none' | 'loading' | 'ready';
        bufs: Map<'owl' | 'wolf' | 'creak', { readonly buf: AudioBuffer; readonly norm: number }>;
        next: Map<string, number>;
        // until when the last one is still playing (with a short gap after it)
        busy: number;
    } = { ctx: null, state: 'none', bufs: new Map(), next: new Map(), busy: 0 };
    function spookyTick(nowMs: number): void {
        const K = look.spooky;
        const ctx = sound.ctx;
        if (K === null || !soundWanted()) {
            SPOOKY.next.clear();
            SPOOKY.busy = 0;
            return;
        }
        if (ctx === null) return;
        if (SPOOKY.ctx !== ctx) {
            SPOOKY.ctx = ctx;
            SPOOKY.state = 'none';
            SPOOKY.bufs.clear();
        }
        if (SPOOKY.state === 'none') {
            const base = document.documentElement.getAttribute('data-kasp-hangar-base');
            if (base === null) return;
            SPOOKY.state = 'loading';
            const keys: ReadonlyArray<'owl' | 'wolf' | 'creak'> = ['owl', 'wolf', 'creak'];
            Promise.all(
                keys.map((k) =>
                    loadBuffer(ctx, base, SPOOKY_FILES[k]).then(
                        (buf) => {
                            const d = buf.getChannelData(0);
                            let sum = 0;
                            for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
                            SPOOKY.bufs.set(k, { buf, norm: Math.min(8, 0.06 / Math.max(1e-4, Math.sqrt(sum / d.length))) });
                        },
                        () => {
                            // a missing one is left out
                        },
                    ),
                ),
            ).then(() => {
                SPOOKY.state = 'ready';
            });
            return;
        }
        if (SPOOKY.state !== 'ready' || ctx.state !== 'running') return;
        for (const [k, one] of SPOOKY.bufs) {
            if (!(K[k] > 0)) continue;
            const at = SPOOKY.next.get(k);
            if (at === undefined) {
                SPOOKY.next.set(k, nowMs + (4 + Math.random() * K.every) * 1000);
                continue;
            }
            if (nowMs < at) continue;
            // never two at once (owner 2026-11-21: the wolf and the creak sometimes came together): one that is due while another
            // still plays waits until it has ended, plus 1.5 to 3.5 s
            if (nowMs < SPOOKY.busy) {
                SPOOKY.next.set(k, SPOOKY.busy + Math.random() * 2000);
                continue;
            }
            SPOOKY.busy = nowMs + one.buf.duration * 1000 + 1500;
            SPOOKY.next.set(k, nowMs + K.every * 1000 * (0.7 + 0.9 * Math.random()) * (k === 'creak' ? 1.5 : 1));
            const src = ctx.createBufferSource();
            const g = ctx.createGain();
            const pan = ctx.createStereoPanner();
            src.buffer = one.buf;
            g.gain.value = (K[k] / 100) * one.norm;
            pan.pan.value = (Math.random() * 2 - 1) * 0.7;
            src.connect(g);
            g.connect(pan);
            pan.connect(busOf(ctx));
            src.start();
        }
    }

    // ---- thunder and lightning (26g4), the probe's STORM, strike and makeBolt ----
    // A strike every `every` seconds (give or take `random` of it; the first 4 s after the stormy lobby shows): 2 to 4 flash pulses
    // (the first the strongest, each dying away fast) and a new bolt picture. door = where the doorway is seen from the camera
    // (across, in radians), so the bolt is put where the sky is seen; bolt = the last bolt picture (null until one is made); strikes =
    // how many so far. strike() is the one place a strike starts. It runs only while the lobby's frames are drawn.
    const STORM: {
        next: number;
        t0: number;
        pulses: Array<{ readonly t: number; readonly a: number; readonly tau: number }>;
        door: number;
        bolt: ImageBitmap | null;
        strikes: number;
        // the last thunder recording played (26g4b), so they take turns
        seq: number;
        // the side the lightning shadow comes from, degrees, new every strike (26g4c)
        side: number;
    } = { next: 0, t0: 0, pulses: [], door: 0, bolt: null, strikes: 0, seq: -1, side: 0 };
    // The bolt: a jagged line with branches and a glow, in a picture whose columns are directions across the door (+-0.6 rad) and
    // rows heights; one bolt (two 30 % of the time), the first straight towards the doorway, the others a little to the side.
    function makeBolt(): OffscreenCanvas {
        const W = 512;
        const H = 512;
        const c = new OffscreenCanvas(W, H);
        const g = c.getContext('2d');
        if (g === null) throw new Error('bolt canvas');
        g.fillStyle = '#000';
        g.fillRect(0, 0, W, H);
        const seg = (x0: number, y0: number, x1: number, y1: number, disp: number, out: number[][], depth: number): void => {
            if (depth === 0 || disp < 1.5) {
                out.push([x1, y1]);
                return;
            }
            const mx = (x0 + x1) / 2 + (Math.random() - 0.5) * disp;
            const my = (y0 + y1) / 2 + (Math.random() - 0.5) * disp * 0.4;
            seg(x0, y0, mx, my, disp / 2, out, depth - 1);
            seg(mx, my, x1, y1, disp / 2, out, depth - 1);
        };
        const draw = (pts: number[][], w: number, a: number): void => {
            g.beginPath();
            g.moveTo(pts[0][0], pts[0][1]);
            for (const q of pts.slice(1)) g.lineTo(q[0], q[1]);
            g.lineWidth = w;
            g.strokeStyle = 'rgba(255,255,255,' + a + ')';
            g.stroke();
        };
        g.lineJoin = 'round';
        g.lineCap = 'round';
        const nb = Math.random() < 0.3 ? 2 : 1;
        for (let n = 0; n < nb; n++) {
            const az = STORM.door + (n === 0 ? (Math.random() - 0.5) * 0.1 : (Math.random() < 0.5 ? -1 : 1) * (0.08 + 0.06 * Math.random()));
            const x0 = W * Math.min(0.94, Math.max(0.06, az / 1.2 + 0.5));
            const main: number[][] = [[x0, 0]];
            seg(x0, 0, x0 + (Math.random() - 0.5) * 60, H, 70, main, 7);
            g.shadowColor = '#fff';
            g.shadowBlur = 16;
            draw(main, n === 0 ? 4.5 : 3, 1);
            g.shadowBlur = 0;
            draw(main, 10, 0.14);
            const nBranch = n === 0 ? 2 : 1;
            for (let k = 0; k < nBranch; k++) {
                const i = Math.floor(main.length * (0.15 + 0.45 * Math.random()));
                const b: number[][] = [main[i]];
                const dx = (Math.random() < 0.5 ? -1 : 1) * (20 + 40 * Math.random());
                seg(main[i][0], main[i][1], main[i][0] + dx, main[i][1] + 50 + 70 * Math.random(), 25, b, 5);
                g.shadowBlur = 10;
                g.shadowColor = '#fff';
                draw(b, 1.8, 0.8);
                g.shadowBlur = 0;
                draw(b, 6, 0.1);
            }
        }
        return c;
    }
    // A strike's thunder is on its way (between the flash and the sound); with thunderPlaying it holds the next strike (stormNow).
    let thunderPending = false;
    const THUNDER_GAP = 4;
    // One strike: the flash pulses and a new bolt picture (a picture that cannot be made leaves only the bolt out).
    function strike(): void {
        const n = 2 + Math.floor(Math.random() * 3);
        const pulses: Array<{ t: number; a: number; tau: number }> = [];
        let t = 0;
        for (let i = 0; i < n; i++) {
            pulses.push({ t, a: i === 0 ? 1 : 0.35 + 0.55 * Math.random(), tau: 0.05 + 0.06 * Math.random() });
            t += 0.06 + 0.16 * Math.random();
        }
        STORM.t0 = performance.now();
        STORM.pulses = pulses;
        STORM.strikes++;
        STORM.side = (Math.random() * 2 - 1) * (look.flashShadow?.spread ?? 0);
        // the last strike's bolt goes at once: its new picture is made a frame or two later, and the sky never shows the old one meanwhile
        STORM.bolt?.close();
        STORM.bolt = null;
        try {
            createImageBitmap(makeBolt()).then(
                (bmp) => {
                    STORM.bolt?.close();
                    STORM.bolt = bmp;
                },
                () => {},
            );
        } catch {
            // no bolt this time
        }
        // the thunder (26g4b): the next recording in turn, the nearer the sooner after the flash
        const K = look.storm;
        if (K === null) return;
        STORM.seq = (STORM.seq + 1) % THUNDERS.length;
        const idx = STORM.seq;
        const delay = Math.max(0.2, K.delay * THUNDERS[idx].delayK * (0.8 + 0.4 * Math.random()));
        thunderPending = true;
        feature.timeout(() => {
            thunderPending = false;
            playThunder(idx);
            maybeFlicker(THUNDERS[idx].level);
        }, delay * 1000);
    }
    // The lamp flicker (26g4b, the probe's FLICK, startFlicker, flickerNow, maybeFlicker): a list of [time, brightness] steps played
    // from t0, dips and partial recoveries, then back up to 1 over half a second. null = no flicker.
    const FLICK: { t0: number; steps: Array<readonly [number, number]> | null; end: number } = { t0: 0, steps: null, end: 0 };
    function startFlicker(lvl: number): void {
        const K = look.flicker;
        if (K === null) return;
        const steps: Array<readonly [number, number]> = [];
        let t = 0;
        const end = K.length * (0.75 + 0.5 * Math.random());
        while (t < end) {
            steps.push([t, 1 - K.dark * (0.55 + 0.45 * Math.random()) * lvl]);
            t += 0.03 + 0.11 * Math.random();
            steps.push([t, 0.75 + 0.25 * Math.random()]);
            t += 0.03 + 0.16 * Math.random();
        }
        steps.push([t, 1 - K.dark * 0.35 * lvl]);
        FLICK.t0 = performance.now();
        FLICK.steps = steps;
        FLICK.end = t;
    }
    // how bright the hangar's inside is now (1 = as it is)
    function flickerNow(now: number): number {
        const steps = FLICK.steps;
        if (steps === null) return 1;
        const t = (now - FLICK.t0) / 1000;
        const last = steps[steps.length - 1][1];
        if (t >= FLICK.end + 0.5) {
            FLICK.steps = null;
            return 1;
        }
        if (t >= FLICK.end) return lerp(last, 1, (t - FLICK.end) / 0.5);
        let v = 1;
        for (const [at, x] of steps) {
            if (at <= t) v = x;
            else break;
        }
        return v;
    }
    // a thunder just started: the nearer it is (its recording's level), the likelier the lamps flicker
    function maybeFlicker(lvl: number): void {
        const K = look.flicker;
        if (K === null || K.dark <= 0) return;
        if (Math.random() < K.chance * Math.max(0, Math.min(1, (lvl - 0.4) / 0.6))) startFlicker(lvl);
    }
    // The strike timer and how bright the flash is now (0 = none, at most 1.4 x the look's flash). The timer runs only while the lobby
    // is drawn, but its next strike is a clock time: after a pause (a battle, the page out of sight) that time had passed, so a strike
    // came the very moment the lobby showed again, a full flash in the player's face (owner 2026-11-25). So after a pause (pauseMs)
    // the next strike is booked again from that moment, as when the stormy lobby first shows (4 s).
    let stormSeenAt = 0;
    function stormNow(now: number): number {
        const K = look.storm;
        if (K === null) {
            STORM.next = 0;
            return 0;
        }
        if (STORM.next === 0 || now - stormSeenAt > pauseMs()) STORM.next = now + 4000;
        stormSeenAt = now;
        // one thunder at a time (owner 2026-11-25: they played on top of each other, thunder-medium.ogg lasting a minute): while the
        // last strike's thunder is still to come or still sounding, the next strike (its flash and its thunder) waits, and comes
        // THUNDER_GAP seconds after that thunder has ended
        if (thunderPending || thunderPlaying.size > 0) {
            STORM.next = Math.max(STORM.next, now + THUNDER_GAP * 1000);
        } else if (now >= STORM.next) {
            strike();
            STORM.next = now + K.every * 1000 * (1 + (Math.random() * 2 - 1) * K.random);
        }
        let flash = 0;
        const dt = (now - STORM.t0) / 1000;
        for (const q of STORM.pulses) if (dt >= q.t) flash += q.a * Math.exp(-(dt - q.t) / q.tau);
        return Math.min(1.4, flash) * K.flash;
    }

    // ---- the lobby's sounds: the calm city by day (26f3), the night ambience and the far dog at night (26f4d), from the probe ----
    // Only while the lobby is drawn. Each loop recording is cut into a seamless loop (its last 1.5 s faded into its start, equal power)
    // and played at its target loudness (divided by the file's own loudness) times the look's %, by day or at night. The far dog: one
    // of the two bark groups in its recording, muffled by distance, to one side, a slightly different dog each time, through an outdoor
    // echo, about every `every` seconds (give or take 20 %; the first 3 to 7 s after the night sounds start). The rain's hiss (26g2) is
    // made in the page, no file. Browsers start no sound before a click or a key on the page, so everything waits for the first one.
    // Any failure leaves that sound silent.
    interface SoundLoop {
        readonly file: string;
        readonly target: number;
        // seconds cut from the recording's start before it is made into a loop (the cicada file clicks at 0.5 s)
        readonly skip: number;
        readonly level: () => number;
    }
    const SOUND_LOOPS: Readonly<Record<string, SoundLoop>> = {
        city: { file: 'day-city.ogg', target: 0.015, skip: 0, level: () => (look.city / 100) * (1 - nightAmount()) },
        // the very sunny day's cicadas (26i; credit in DAY-SOUNDS-CREDITS.txt), quieter than the city
        cicada: { file: 'day-cicada.ogg', target: 0.008, skip: 1.2, level: () => (look.cicadas / 100) * (1 - nightAmount()) },
        night: {
            file: 'night-ambience.ogg',
            target: 0.015,
            skip: 0,
            level: () => (look.nightSounds === null ? 0 : look.nightSounds.ambience / 100) * nightAmount(),
        },
        // rain on the roof (26g3): a real recording of rain drumming on a roof heard from inside (credit in RAIN-ROOF-CREDITS.txt);
        // its gain is set with the rain's sounds (rainGains), louder with the gusts
        // the snowy looks' wind and falling snow (26j; credits in SNOW-SOUNDS-CREDITS.txt), by day and at night; the wind louder in
        // a snow gust (set with snowGains, a few times a second)
        wind: {
            file: 'snow-wind.ogg',
            target: 0.02,
            skip: 0,
            level: () =>
                look.snowSounds === null ? 0 : (look.snowSounds.volume / 100) * (look.snowGusts !== null ? 1 + look.snowGusts.sound * SNOWG.level : 1),
        },
        snowfall: { file: 'snow-fall.ogg', target: 0.012, skip: 0, level: () => (look.snowSounds === null ? 0 : look.snowSounds.fall / 100) },
        roof: { file: 'rain-roof.webm', target: 0.14, skip: 0, level: () => (look.rain === null ? 0 : look.roof / 100) },
        // the Christmas fireplace's crackling fire (26l, the probe's v1.88; credit in XMAS-SOUNDS-CREDITS.txt), from its side of the
        // picture (firePan)
        fire: { file: 'xmas-fire.ogg', target: 0.02, skip: 0, level: () => (look.fireplace === null ? 0 : look.fireplace.sound / 100) },
    };
    // where the fireplace's sound comes from, -0.8 (left) to 0.8 (right); set by the frame
    let firePan = 0;
    // the barks in the recording: [start, end] in seconds (two bark groups, each with its short tail)
    const DOG = { file: 'night-dog-far.ogg', barks: [[0.6, 3.0], [4.3, 6.6]] as ReadonlyArray<readonly [number, number]> };
    const sound: {
        ctx: AudioContext | null;
        state: 'none' | 'loading' | 'ready' | 'failed';
        loops: Map<string, { readonly gain: GainNode; readonly norm: number }>;
        dog: { readonly buf: AudioBuffer; readonly norm: number } | null;
        dogBus: GainNode | null;
        rain: GainNode | null;
        firePanner: StereoPannerNode | null;
        next: number;
        barks: number;
    } = { ctx: null, state: 'none', loops: new Map(), dog: null, dogBus: null, rain: null, firePanner: null, next: 0, barks: 0 };
    // The rain's hiss (the probe's rainSound, its numbers): 15 seconds of pink-ish noise per channel (its own seed, so the same every
    // time) with about 180 short ticks a second like drops, its last 0.1 s faded into its start (a seamless loop), brought to one
    // loudness, then a high-pass at 200 Hz and a low-pass at 4500 Hz, as if heard from inside the hangar. Its gain starts at 0.
    // The probe's 4 s loop came round so often that, heard without the gusts and the thunder over it, the same drops were heard
    // again and again (owner 2026-12-14); 15 s is about 5.8 MB of samples, made once when the rain starts.
    function rainHiss(ctx: AudioContext): GainNode {
        const rate = ctx.sampleRate;
        const secs = 15;
        const n = Math.round(rate * secs);
        const lap = Math.round(rate * 0.1);
        const buffer = ctx.createBuffer(2, n, rate);
        for (let ch = 0; ch < 2; ch++) {
            let seed = 0x2545f491 + ch * 7919;
            const rnd = (): number => {
                seed ^= seed << 13;
                seed ^= seed >>> 17;
                seed ^= seed << 5;
                return (seed >>> 0) / 4294967296;
            };
            const raw = new Float32Array(n + lap);
            let b0 = 0;
            let b1 = 0;
            let b2 = 0;
            for (let i = 0; i < raw.length; i++) {
                const w = rnd() * 2 - 1;
                b0 = 0.99765 * b0 + w * 0.099046;
                b1 = 0.963 * b1 + w * 0.2965164;
                b2 = 0.57 * b2 + w * 1.0526913;
                raw[i] = b0 + b1 + b2 + w * 0.1848;
            }
            for (let k = 0; k < secs * 180; k++) {
                const at = Math.floor(rnd() * raw.length);
                const amp = 0.6 + 3 * rnd() ** 3;
                const len = Math.round(rate * (0.002 + 0.005 * rnd()));
                for (let j = 0; j < len && at + j < raw.length; j++) raw[at + j] += (rnd() * 2 - 1) * amp * Math.exp(-j / (len / 4));
            }
            const out = buffer.getChannelData(ch);
            for (let i = 0; i < n; i++) out[i] = raw[i];
            for (let i = 0; i < lap; i++) {
                const t = i / lap;
                out[i] = raw[n + i] * Math.cos((t * Math.PI) / 2) + raw[i] * Math.sin((t * Math.PI) / 2);
            }
            let sum = 0;
            for (let i = 0; i < n; i++) sum += out[i] * out[i];
            const scale = 0.12 / Math.sqrt(sum / n || 1);
            for (let i = 0; i < n; i++) out[i] *= scale;
        }
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 200;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 4500;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(hp);
        hp.connect(lp);
        lp.connect(gain);
        gain.connect(busOf(ctx));
        src.start();
        return gain;
    }
    const wantedLoops = (): string[] =>
        Object.keys(SOUND_LOOPS).filter((k) =>
            k === 'city'
                ? look.city > 0
                : k === 'cicada'
                  ? look.cicadas > 0
                  : k === 'roof'
                    ? look.rain !== null && look.roof > 0
                    : k === 'fire'
                      ? look.fireplace !== null && look.fireplace.sound > 0
                      : k === 'wind' || k === 'snowfall'
                      ? look.snowSounds !== null
                      : look.nightSounds !== null,
        );
    function loadBuffer(ctx: AudioContext, base: string, file: string): Promise<AudioBuffer> {
        return fetch(base + file)
            .then((r) => {
                if (!r.ok) throw new Error(file + ' ' + r.status);
                return r.arrayBuffer();
            })
            .then((data) => ctx.decodeAudioData(data));
    }
    function loadSounds(ctx: AudioContext): void {
        if (look.rain !== null && look.rain.volume > 0) {
            try {
                sound.rain = rainHiss(ctx);
            } catch {
                sound.rain = null;
            }
        }
        const base = document.documentElement.getAttribute('data-kasp-hangar-base');
        if (base === null) {
            sound.state = 'failed';
            return;
        }
        if (look.storm !== null && look.storm.volume > 0) loadThunder(ctx, base);
        sound.state = 'loading';
        const loops = wantedLoops().map((key) =>
            loadBuffer(ctx, base, SOUND_LOOPS[key].file).then((buf) => {
                const rate = buf.sampleRate;
                const from = Math.min(Math.round(SOUND_LOOPS[key].skip * rate), Math.floor(buf.length / 4));
                const len = buf.length - from;
                const lap = Math.min(Math.round(rate * 1.5), Math.floor(len / 3));
                const n = len - lap;
                const out = ctx.createBuffer(buf.numberOfChannels, n, rate);
                let sum = 0;
                for (let ch = 0; ch < buf.numberOfChannels; ch++) {
                    const src = buf.getChannelData(ch);
                    const dst = out.getChannelData(ch);
                    for (let i = 0; i < n; i++) dst[i] = src[from + i];
                    for (let i = 0; i < lap; i++) {
                        const t = i / lap;
                        dst[i] = src[from + n + i] * Math.cos((t * Math.PI) / 2) + src[from + i] * Math.sin((t * Math.PI) / 2);
                    }
                    for (let i = 0; i < n; i++) sum += dst[i] * dst[i];
                }
                const node = ctx.createBufferSource();
                node.buffer = out;
                node.loop = true;
                const gain = ctx.createGain();
                gain.gain.value = 0;
                node.connect(gain);
                if (key === 'fire') {
                    const pan = ctx.createStereoPanner();
                    pan.pan.value = firePan;
                    gain.connect(pan);
                    pan.connect(busOf(ctx));
                    sound.firePanner = pan;
                } else gain.connect(busOf(ctx));
                node.start();
                sound.loops.set(key, { gain, norm: SOUND_LOOPS[key].target / Math.sqrt(sum / (n * buf.numberOfChannels) || 1) });
            }),
        );
        const dog =
            look.nightSounds !== null && look.nightSounds.dogs > 0
                ? loadBuffer(ctx, base, DOG.file).then((buf) => {
                      // loudness of the barks themselves (not the quiet street between them), so every bark plays at about the same level
                      const rate = buf.sampleRate;
                      const d = buf.getChannelData(0);
                      let sum = 0;
                      let cnt = 0;
                      for (const [a, b] of DOG.barks) for (let i = Math.floor(a * rate); i < Math.min(d.length, b * rate); i++) {
                          sum += d[i] * d[i];
                          cnt++;
                      }
                      sound.dog = { buf, norm: 0.08 / Math.sqrt(sum / (cnt || 1) || 1e-6) };
                      // the dogs' way out: straight, plus an outdoor echo (a delay that repeats softly, darker each time)
                      const bus = ctx.createGain();
                      const echo = ctx.createDelay(1);
                      const back = ctx.createGain();
                      const dark = ctx.createBiquadFilter();
                      const wet = ctx.createGain();
                      echo.delayTime.value = 0.32;
                      back.gain.value = 0.32;
                      dark.type = 'lowpass';
                      dark.frequency.value = 1300;
                      wet.gain.value = 0.45;
                      bus.connect(busOf(ctx));
                      bus.connect(echo);
                      echo.connect(dark);
                      dark.connect(back);
                      back.connect(echo);
                      dark.connect(wet);
                      wet.connect(busOf(ctx));
                      sound.dogBus = bus;
                  })
                : Promise.resolve();
        Promise.all([...loops, dog]).then(
            () => {
                sound.state = 'ready';
                applySounds();
            },
            () => {
                sound.state = 'failed';
            },
        );
    }
    // The thunder (26g4b, the probe's THUNDERS): three real recordings (credits in THUNDER-CREDITS.txt), played in turn, soft and far,
    // medium, loud and near. start / dur = the part played (seconds), level = how loud against the others (and how near: the lamps'
    // flicker), delayK = how long after the flash (x the look's delay), fade = the fade out at its end. Each is decoded once; its
    // loudness from its peak in that part. asIs (owner 2026-11-25, his own soft and medium files): the whole file, at 100%, nothing
    // changed (no part, no fade, no loudness match). A file that cannot be loaded leaves only its own thunder silent (the lightning and the
    // flicker go on).
    const THUNDERS: ReadonlyArray<{ readonly file: string; readonly start: number; readonly dur: number; readonly level: number; readonly delayK: number; readonly fade: number; readonly asIs?: boolean }> = [
        { file: 'thunder-soft.ogg', start: 0, dur: 0, level: 0.5, delayK: 1.8, fade: 0, asIs: true },
        { file: 'thunder-medium.ogg', start: 0, dur: 0, level: 0.8, delayK: 1, fade: 0, asIs: true },
        { file: 'thunder-loud.ogg', start: 3.2, dur: 14, level: 1, delayK: 0.55, fade: 3 },
    ];
    const thunder: { state: 'none' | 'loading' | 'ready' | 'failed'; bufs: Array<{ readonly buf: AudioBuffer; readonly norm: number } | null>; played: number } = {
        state: 'none',
        bufs: [],
        played: 0,
    };
    // Each file on its own: one that cannot be read or decoded stays silent, the others still play.
    function loadThunder(ctx: AudioContext, base: string): void {
        thunder.state = 'loading';
        Promise.allSettled(
            THUNDERS.map((t) =>
                loadBuffer(ctx, base, t.file).then((buf) => {
                    const d = buf.getChannelData(0);
                    const r0 = t.asIs === true ? 0 : Math.floor(t.start * buf.sampleRate);
                    const r1 = t.asIs === true ? d.length : Math.min(d.length, Math.floor((t.start + t.dur) * buf.sampleRate));
                    let pk = 0;
                    for (let i = r0; i < r1; i++) pk = Math.max(pk, Math.abs(d[i]));
                    return { buf, norm: 0.9 / (pk || 1) };
                }),
            ),
        ).then((results) => {
            thunder.bufs = results.map((r) => (r.status === 'fulfilled' ? r.value : null));
            thunder.state = thunder.bufs.some((b) => b !== null) ? 'ready' : 'failed';
        });
    }
    // One thunder (the probe's thunderSample): asIs files whole, straight out at 100% (owner 2026-11-25: played as they are); the others
    // their part at the look's % x its level x its loudness, held, then faded out; only while the lobby is drawn.
    function playThunder(idx: number): void {
        const ctx = sound.ctx;
        const K = look.storm;
        const T = THUNDERS[idx];
        const B = thunder.bufs[idx];
        if (ctx === null || K === null || B === undefined || B === null || !soundWanted()) return;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createBufferSource();
        src.buffer = B.buf;
        const now = ctx.currentTime;
        // its own volume knob, so leaving the lobby can fade it out (at 1 an asIs file plays exactly as it is)
        const gain = ctx.createGain();
        src.connect(gain);
        gain.connect(busOf(ctx));
        const playing = { src, gain };
        thunderPlaying.add(playing);
        src.onended = () => thunderPlaying.delete(playing);
        if (T.asIs === true) {
            src.start(now);
        } else {
            const v = (K.volume / 100) * T.level * B.norm;
            gain.gain.setValueAtTime(v, now);
            gain.gain.setValueAtTime(v, now + T.dur - T.fade);
            gain.gain.linearRampToValueAtTime(0.0001, now + T.dur);
            src.start(now, T.start, T.dur);
        }
        thunder.played++;
    }
    // The thunders still sounding (owner 2026-11-25: thunder-medium.ogg is a whole minute, its rain went on in the loading screen and
    // into the battle, because a thunder played to its end; the old parts were 8 to 14 s): when the lobby is no longer drawn they
    // fade out with the rain and the other loops (applySounds) and stop.
    const thunderPlaying = new Set<{ readonly src: AudioBufferSourceNode; readonly gain: GainNode }>();
    function stopThunders(ctx: AudioContext): void {
        for (const p of thunderPlaying) {
            p.gain.gain.cancelScheduledValues(ctx.currentTime);
            p.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
            try {
                p.src.stop(ctx.currentTime + 1.5);
            } catch {
                // already stopped
            }
            thunderPlaying.delete(p);
        }
    }
    // one bark: a part of the recording, faded in and out, muffled by distance, to one side
    function playBark(side: number): void {
        const ctx = sound.ctx;
        const D = sound.dog;
        const F = look.nightSounds;
        if (ctx === null || D === null || sound.dogBus === null || F === null) return;
        const [a, b] = DOG.barks[Math.floor(Math.random() * DOG.barks.length)];
        const far = Math.max(0, Math.min(1, F.far + (Math.random() - 0.5) * 0.3));
        const t0 = ctx.currentTime;
        const dur = b - a;
        const src = ctx.createBufferSource();
        src.buffer = D.buf;
        src.playbackRate.value = 0.94 + Math.random() * 0.12; // a slightly different dog each time
        const g = ctx.createGain();
        const level = (F.dogs / 100) * D.norm * (1 - 0.55 * far) * nightAmount();
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(level, t0 + 0.03);
        g.gain.setValueAtTime(level, t0 + Math.max(0.05, dur - 0.15));
        g.gain.linearRampToValueAtTime(0, t0 + dur);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 4500 - 3700 * far;
        const pan = ctx.createStereoPanner();
        pan.pan.value = side;
        src.connect(lp);
        lp.connect(g);
        g.connect(pan);
        pan.connect(sound.dogBus);
        src.start(t0, a, dur);
        sound.barks++;
    }
    // Whether the lobby's sounds should play: the lobby is drawn and nothing stopped it.
    // The Lobby sounds slider (owner 2026-11-29: players found the lobby too loud, some wanted it off), read twice a second in
    // applySounds so a move of the slider is heard at once, by the page's settings reader (window.__kaspPage, injector.ts: 0 to 100,
    // no key = 100, heard as the square of its share), as lobby_search.ts reads its own. At 0 no sound is wanted: nothing loads, and
    // the sound sleeps once its loops have faded.
    const volumeNow = (): number => window.__kaspPage?.volume('kasp_lobby_volume') ?? 1;
    let volume = volumeNow();
    // Mute when away (owner 2026-12-14, off by default): while the game's window has no focus (another tab, another app), as the
    // game's own "mute when inactive" option does (it follows the window's focus and blur too), the lobby's sounds are not wanted:
    // the bus fades out in about half a second, and after QUIET_PAUSE_MS the sound sleeps; focus back, they come back. Read with
    // the volume twice a second, and at once on blur and focus. The search sound (lobby_search.ts) is not part of it (owner).
    const MUTE_AWAY = 'kasp_lobbymuteaway';
    const awayNow = (): boolean => (window.__kaspPage?.isOn(MUTE_AWAY) ?? false) && !document.hasFocus();
    let away = awayNow();
    const soundWanted = (): boolean =>
        volume > 0 && !away && !broken && !passBroken && passScene !== null && performance.now() - lobbyTickAt < pauseMs();
    // The rain's sounds, louder with the gust of this moment (26g3; the probe's applyRainSound and applyRoof): the hiss at its % x 0.6,
    // the roof at its % x the recording's loudness, both eased over 0.4 s. Also sent
    // from the frame every 120 ms while gusts blow, so they swell smoothly with each gust.
    function rainGains(want: boolean): void {
        const ctx = sound.ctx;
        if (ctx === null) return;
        const R = look.rain;
        const swell = 1 + (look.gusts !== null ? look.gusts.louder * GUST.level : 0);
        if (sound.rain !== null) sound.rain.gain.setTargetAtTime(want && R !== null ? (R.volume / 100) * 0.6 * swell : 0, ctx.currentTime, 0.4);
        const roof = sound.loops.get('roof');
        if (roof !== undefined) roof.gain.gain.setTargetAtTime(want ? SOUND_LOOPS.roof.level() * roof.norm * swell : 0, ctx.currentTime, 0.4);
    }
    // The snow's wind loop to its level now (26j): called a few times a second while the snow gusts, as the probe's applyDaySounds.
    function snowGains(want: boolean): void {
        const ctx = sound.ctx;
        const lp = sound.loops.get('wind');
        if (ctx === null || lp === undefined) return;
        lp.gain.gain.setTargetAtTime(want ? SOUND_LOOPS.wind.level() * lp.norm : 0, ctx.currentTime, 0.8);
    }
    // Every sound of the lobby goes out through one gain (26d step 9), turned down while the game searches (duckLevel) and by the
    // Lobby sounds slider (volume), so the loops, the rain, the thunder, the dog and the spooky sounds all go quieter together.
    let bus: { readonly ctx: AudioContext; readonly gain: GainNode } | null = null;
    function busOf(ctx: AudioContext): GainNode {
        if (bus === null || bus.ctx !== ctx) {
            const gain = ctx.createGain();
            gain.connect(ctx.destination);
            bus = { ctx, gain };
        }
        return bus.gain;
    }
    // the bus to its level now (each half-second tick, and at an equip show's start and end so the dip follows the show at once)
    function busNow(): void {
        const ctx = sound.ctx;
        // away: down in about half a second, as the game's own mute (its 0.5 s ramp)
        if (ctx !== null) busOf(ctx).gain.setTargetAtTime(away ? 0 : duckLevel() * volume, ctx.currentTime, away ? 0.12 : 0.3);
    }
    // Off the lobby, how long the loops get to fade out (0.8 s to a third, so 4 s is silence) before the sound is paused.
    const QUIET_PAUSE_MS = 4000;
    let quietSince = 0;
    // Every half second: each loop fades to its level while the lobby is drawn and nothing stopped it, else to silence; the far dog.
    function applySounds(): void {
        const ctx = sound.ctx;
        volume = volumeNow();
        away = awayNow();
        const want = soundWanted();
        if (want && ctx === null && sound.state === 'none' && unlocked) {
            try {
                const made = new AudioContext();
                sound.ctx = made;
                loadSounds(made);
            } catch {
                sound.state = 'failed';
            }
            return;
        }
        if (ctx === null) return;
        if (want) {
            quietSince = 0;
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        } else if (quietSince === 0) {
            quietSince = performance.now();
        } else if (ctx.state === 'running' && performance.now() - quietSince > QUIET_PAUSE_MS) {
            // off the lobby, once every loop has faded to silence, the sound stops for real (audit 2026-11-26: the silent loops were
            // mixed through every battle); it starts again the moment the lobby is drawn
            ctx.suspend().catch(() => {});
        }
        busNow();
        for (const [key, lp] of sound.loops) {
            if (key !== 'roof') lp.gain.gain.setTargetAtTime(want ? SOUND_LOOPS[key].level() * lp.norm : 0, ctx.currentTime, 0.8);
        }
        if (sound.firePanner !== null) sound.firePanner.pan.setTargetAtTime(firePan, ctx.currentTime, 0.4);
        rainGains(want);
        if (!want) stopThunders(ctx);
        const F = look.nightSounds;
        const now = performance.now();
        if (!want || F === null || !(F.dogs > 0) || sound.state !== 'ready' || nightAmount() <= 0.02) {
            sound.next = 0;
            return;
        }
        if (sound.next === 0) {
            sound.next = now + 3000 + Math.random() * 4000;
            return;
        }
        if (now < sound.next) return;
        playBark((Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.5));
        sound.next = now + F.every * 1000 * (0.8 + 0.4 * Math.random());
    }
    let unlocked = false;
    // The sounds' listeners and their half-second tick, set up once: at start when the look has sounds, or when the tuning panel
    // gives the look its first one.
    let soundsSet = false;
    const lookHasSounds = (): boolean => wantedLoops().length > 0 || (look.rain !== null && look.rain.volume > 0);
    function setUpSounds(): void {
        if (soundsSet) return;
        soundsSet = true;
        let unlockOff: Array<() => void> = [];
        const unlock = (): void => {
            unlocked = true;
            for (const off of unlockOff) off();
            unlockOff = [];
            applySounds();
        };
        unlockOff = [feature.listen(window, 'pointerdown', unlock, true), feature.listen(window, 'keydown', unlock, true)];
        feature.interval(applySounds, 500);
        // Mute when away follows the window's focus at once, not at the next half-second tick
        feature.listen(window, 'blur', applySounds);
        feature.listen(window, 'focus', applySounds);
    }
    if (lookHasSounds()) setUpSounds();

    // The tuning panels' hook (build-plan 46a): from the console, the normal hangar's panel (blueprint/reference/lobby-tune-panel.js;
    // the 2027 square's built-in panel used it too, archived in blueprint/reference/lobby-2027-panel.ts) hand over a whole look (every group, in this file's shape) and it runs from
    // the next frame, or "game" for the game's own light and no pass. The sounds start again when the new look wants other sounds (a new sound context loads what it wants;
    // a changed volume alone is picked up by the sounds' own half-second tick, so a slider never cuts them), the shadows and the
    // hidden parts are written again. A look the panel gets wrong at most stops the look, as a broken game build does.
    function tune(next: unknown, pose?: unknown): string {
        const n = names;
        const s = scene;
        // the camera bar: the seven numbers of a pose, the scene's camera worked out again and the tank turned to it
        if (isBag(pose)) {
            const keys: ReadonlyArray<keyof Pose> = ['near', 'orbit', 'left', 'up', 'aim', 'turn', 'lens'];
            if (keys.some((k) => typeof pose[k] !== 'number' || !Number.isFinite(pose[k]))) return 'not a pose';
            POSE = Object.freeze(Object.fromEntries(keys.map((k) => [k, pose[k]]))) as unknown as Pose;
            if (s !== null && n !== null) {
                scene = { ...s, want: computeCamera(s.record, POSE) };
                bag(bag(s.system, n.platform), n.rotation)[n.z] = Math.atan2(-scene.want.faceX, scene.want.faceY) + POSE.turn * DEG;
            }
        }
        if (next === undefined) return 'ok';
        if (next === 'game') {
            gameOwn = true;
            if (s !== null && n !== null) {
                showHidden();
                s.renderer[n.shadow] = s.rendererRecord.shadowObject;
                setSharpness(s, n, s.rendererRecord.sharpness);
            }
            return 'game';
        }
        if (!isBag(next) || Object.keys(LOOKS[lookName]).some((k) => !(k in next)) || !isBag(next.light) || !isBag(next.time)) return 'not a look';
        const soundsOf = (): string => wantedLoops().join() + (look.rain !== null && look.rain.volume > 0 ? '+rain' : '');
        const soundsWere = soundsOf();
        look = next as unknown as LobbyLook;
        gameOwn = false;
        if (s !== null && n !== null) {
            writeShadows(s, n);
            if (passScene !== null) startPass(s, n);
        }
        if (sound.ctx !== null && soundsOf() !== soundsWere) {
            sound.ctx.close().catch(() => {});
            Object.assign(sound, { ctx: null, state: 'none', loops: new Map(), dog: null, dogBus: null, rain: null, firePanner: null, next: 0 });
        }
        if (lookHasSounds()) setUpSounds();
        return 'ok';
    }

    // The snow's wind of this moment (26j): the wind, a slow breeze (never below a third of it), and the snow gusts, added up into the
    // flakes' drift; the wind sound follows the gusts a few times a second. Once a frame, by buildFrame or buildSquareFrame.
    function stepSnowWind(L: LobbyLook, nowMs: number): void {
        const sg = snowGustNow(nowMs);
        const N = L.snow;
        const SG = L.snowGusts;
        if (N !== null) {
            const t = nowMs / 1000;
            const breeze = 1 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.071 + 1.3);
            const dir = N.wind < 0 ? -1 : 1;
            const speed = N.wind * 120 * breeze + (SG !== null ? dir * sg * SG.strength * 900 : 0);
            if (SNOWG.last !== 0) SNOWG.drift += speed * Math.min(0.1, Math.max(0, (nowMs - SNOWG.last) / 1000));
            SNOWG.last = nowMs;
            if (SG !== null && nowMs - SNOWG.soundAt > 150) {
                SNOWG.soundAt = nowMs;
                snowGains(soundWanted());
            }
        } else SNOWG.last = 0;
    }

    // Street lamp k's move (0 to 3) in a look's lamps group, each missing number at its starting one.
    function lampOf(M: Partial<SquareLamps>, k: number): SquareLamp {
        const key = (['lamp1', 'lamp2', 'lamp3', 'lamp4'] as const)[k] ?? 'lamp1';
        return { ...SQUARE_LAMPS[key], ...M[key] };
    }
    // The street lamps' light points (2e) for the pass: each shown lamp's glow card middle (read with the lamp in its own place), down
    // by its shorten and sink when its iron moves with it (split), then the look's light height on top.
    function lampLights(sq: Square, M: SquareLamps): number[] {
        const out: number[] = [];
        sq.lamps.forEach((lamp, k) => {
            const m = lampOf(M, k);
            if (lamp === null || !m.on) return;
            out.push(lamp.at[0], lamp.at[1], lamp.at[2] - (lamp.split ? m.shorten + m.sink : 0) + M.up);
        });
        return out;
    }

    // The lamps' glass globes (x, y, z, radius each) for the pass: each shown lamp's, moved down with its top by its shorten and sink;
    // none while the look leaves the globes as the game draws them (globe 0) or before the model has come through hangar_files.ts.
    function lampGlobes(M: SquareLamps): number[] {
        const out: number[] = [];
        if (M.globe <= 0) return out;
        for (const l of kaspSquareModel.last()?.lamps ?? []) {
            const m = lampOf(M, l.lamp);
            const g = l.globe;
            if (!m.on || g === null) continue;
            out.push(g[0] ?? 0, g[1] ?? 0, (g[2] ?? 0) - m.shorten - m.sink, g[3] ?? 0);
        }
        return out;
    }

    // The festive lights (2f) for the pass: each kind the look switches on (its missing numbers at their starting ones) with its lights
    // as square_model.ts found them in the model (none until the model has come through hangar_files.ts).
    function festiveLights(L: LobbyLook): KaspLobbySquareFrame['festive'] {
        const found = kaspSquareModel.festive();
        if (found === null || L.square == null) return [];
        const kinds: ReadonlyArray<readonly [Partial<SquareTwinkle> | null | undefined, SquareTwinkle, Float32Array]> = [
            [L.square.garland, SQUARE_GARLAND, found.garland],
            [L.square.baubles, SQUARE_BAUBLES, found.baubles],
            [L.square.star, SQUARE_STAR, found.star],
        ];
        return kinds.flatMap(([v, start, pts]) => (v != null && pts.length >= 4 ? [{ look: { ...start, ...v }, pts }] : []));
    }

    // The lit windows (2g): which ones are lit (on) and how lit each is now (lit, fading to on over the look's fade), the next swap's
    // time (0 = none booked), the last frame's time and the numbers for the pass (16 a window, KaspLobbySquareFrame's windows).
    const WIN: { on: Uint8Array; lit: Float32Array; next: number; last: number; data: Float32Array } = {
        on: new Uint8Array(0),
        lit: new Float32Array(0),
        next: 0,
        last: 0,
        data: new Float32Array(0),
    };
    // The lit windows for the pass: as many dark as the look asks (random ones), and about every `every` seconds a dark one lighting
    // up and a lit one going dark; each fading over `fade` seconds. None until the model has come through hangar_files.ts.
    function windowLights(L: LobbyLook, nowMs: number): KaspLobbySquareFrame['windows'] {
        const found = kaspSquareModel.festive();
        const v = L.square?.windows;
        const n = found === null ? 0 : Math.floor(found.windows.length / 12);
        if (found === null || v == null || n === 0) {
            WIN.last = 0;
            return null;
        }
        const K = { ...SQUARE_WINDOWS, ...v };
        if (WIN.on.length !== n) {
            WIN.on = new Uint8Array(n).fill(1);
            WIN.lit = new Float32Array(n).fill(1);
            WIN.data = new Float32Array(n * 16);
            WIN.next = 0;
        }
        const dt = WIN.last === 0 ? 0 : Math.min(0.1, Math.max(0, (nowMs - WIN.last) / 1000));
        WIN.last = nowMs;
        const pick = (state: number): number => {
            const list = [...WIN.on.keys()].filter((i) => WIN.on[i] === state);
            return list[Math.floor(Math.random() * list.length)] ?? -1;
        };
        const want = Math.min(n, Math.max(0, Math.round(K.dark)));
        let dark = WIN.on.reduce((s, x) => s + (x === 0 ? 1 : 0), 0);
        for (; dark < want; dark++) WIN.on[pick(1)] = 0;
        for (; dark > want; dark--) WIN.on[pick(0)] = 1;
        const gap = (): number => nowMs + K.every * 1000 * (0.5 + Math.random());
        if (K.every > 0 && want > 0 && want < n) {
            if (WIN.next === 0 || WIN.next - nowMs > K.every * 1500) WIN.next = gap();
            else if (nowMs >= WIN.next) {
                const a = pick(0);
                const b = pick(1);
                WIN.on[a] = 1;
                WIN.on[b] = 0;
                WIN.next = gap();
            }
        } else WIN.next = 0;
        const step = K.fade > 0 ? dt / K.fade : 1;
        const w = found.windows;
        for (let i = 0; i < n; i++) {
            const lit = (WIN.lit[i] ?? 1) + Math.max(-step, Math.min(step, (WIN.on[i] ?? 1) - (WIN.lit[i] ?? 1)));
            WIN.lit[i] = lit;
            const o = i * 16;
            const at = i * 12;
            WIN.data.set([w[at] ?? 0, w[at + 1] ?? 0, w[at + 2] ?? 0, lit], o);
            WIN.data.set([w[at + 3] ?? 0, w[at + 4] ?? 0, w[at + 5] ?? 0, 0], o + 4);
            WIN.data.set([w[at + 6] ?? 0, w[at + 7] ?? 0, w[at + 8] ?? 0, 0], o + 8);
            WIN.data.set([w[at + 9] ?? 0, w[at + 10] ?? 0, w[at + 11] ?? 0, 0], o + 12);
        }
        return { look: K, n, data: WIN.data };
    }

    // The square's shooting star (2h): one at a time, about every `every` seconds (the first 3 s after the square shows), starting
    // inside the camera's view (az = the view's way round, half = half its width, radians) between low and high degrees up, flying
    // span degrees to one side and dropping drop degrees, in 2 to 3 seconds at speed 1. Ways round in radians from x, heights over
    // the horizon in radians.
    const SQSHOOT: { next: number; t0: number; dur: number; a: number[] | null; b: number[] | null } = { next: 0, t0: 0, dur: 0, a: null, b: null };
    function squareShoot(nowMs: number, K: SquareShoot, az: number, half: number): NonNullable<KaspLobbySquareFrame['sky']>['meteor'] {
        const every = Math.max(1, K.every) * 1000;
        if (SQSHOOT.next === 0 || SQSHOOT.next - nowMs > every * 1.5) SQSHOOT.next = nowMs + Math.min(3000, every);
        if (nowMs >= SQSHOOT.t0 + SQSHOOT.dur && nowMs >= SQSHOOT.next) {
            const rad = Math.PI / 180;
            const side = Math.random() < 0.5 ? -1 : 1;
            const from = az + (Math.random() - 0.5) * half * 1.4;
            const el = (K.low + Math.random() * Math.max(0, K.high - K.low)) * rad;
            SQSHOOT.a = [from, el];
            SQSHOOT.b = [from + side * K.span * rad, el - K.drop * rad];
            SQSHOOT.t0 = nowMs;
            SQSHOOT.dur = (2000 + Math.random() * 1000) / Math.max(0.05, K.speed);
            SQSHOOT.next = nowMs + every * (0.6 + Math.random() * 0.8);
        }
        if (SQSHOOT.a === null || SQSHOOT.b === null || nowMs >= SQSHOOT.t0 + SQSHOOT.dur) return null;
        const t = (nowMs - SQSHOOT.t0) / SQSHOOT.dur;
        return {
            a: SQSHOOT.a,
            b: SQSHOOT.b,
            t,
            length: K.length,
            width: 0.0011 * Math.max(0.1, K.width),
            bright: K.bright * Math.min(1, t / 0.15) * (1 - Math.max(0, (t - 0.7) / 0.3)),
            color: K.color,
        };
    }
    // The night sky (2h) for the pass: each group the look switches on, its missing numbers at their starting ones; the moons as
    // square_model.ts found them (none until the model has come through hangar_files.ts).
    function squareSky(L: LobbyLook, nowMs: number, az: number, half: number): KaspLobbySquareFrame['sky'] {
        const Q = L.square;
        if (Q == null || (Q.stars == null && Q.moon == null && Q.shoot == null)) {
            SQSHOOT.next = 0;
            return null;
        }
        const shoot = Q.shoot != null ? squareShoot(nowMs, { ...SQUARE_SHOOT, ...Q.shoot }, az, half) : null;
        if (Q.shoot == null) SQSHOOT.next = 0;
        return {
            skyAt: { ...SQUARE_SKY, ...Q.sky }.skyAt,
            stars: Q.stars != null ? { ...SQUARE_STARS, ...Q.stars } : null,
            moon: Q.moon != null ? { ...SQUARE_MOON, ...Q.moon } : null,
            moons: kaspSquareModel.festive()?.moons ?? new Float32Array(0),
            meteor: shoot,
        };
    }

    // The day sky picture (2i, the owner's, in the extension's hangars/ folder), read once: from loadEarly when the look has a day
    // (so it is there from the lobby's first frame), or when a day look first shows.
    function loadDayPic(): void {
        if (dayPic !== null || dayPicState !== 'none') return;
        const base = document.documentElement.getAttribute('data-kasp-hangar-base');
        if (base === null) return;
        dayPicState = 'loading';
        window
            .fetch(base + 'newyear2027-day-sky.webp')
            .then(async (r) => {
                if (!r.ok) throw new Error('day sky ' + r.status);
                return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
            })
            .then(
                (bmp) => {
                    dayPic = bmp;
                    dayPicState = 'none';
                },
                () => {
                    dayPicState = 'failed';
                },
            );
    }
    function squareDay(L: LobbyLook, skyAt: number): KaspLobbySquareFrame['day'] {
        const v = L.square?.day;
        if (v == null) return null;
        loadDayPic();
        return { look: { ...SQUARE_DAY, ...v }, pic: dayPic, tris: kaspSquareModel.festive()?.sky ?? new Float32Array(0), skyAt };
    }

    // The New Year 2027 square's frame (46a step 2b): only what its own stages draw. The snow fills the view of the camera's resting
    // place (want), so the camera's sway and the mouse follow move through the snow instead of carrying it along; how wide and high the
    // view opens comes from the picture's own matrix (its first two rows' lengths are the lens's, whatever way the camera turns).
    // the square snow's view size of the last frame before the search's zoom (h = across, v = up; 0 = none yet)
    const SNOWVIEW = { h: 0, v: 0 };
    function buildSquareFrame(vp: Float32Array, pos: KaspLobbyVector, sq: Square, s: Scene, box: KaspLobbyBox): KaspLobbySquareFrame {
        const nowMs = performance.now();
        rebookAfterPause(nowMs);
        const L = look;
        stepSnowWind(L, nowMs);
        const N = L.snow;
        const SG = L.snowGusts;
        const w = s.want;
        const dx = w.t.x - w.c.x;
        const dy = w.t.y - w.c.y;
        const flat = Math.hypot(dx, dy) || 1;
        const pitch = Math.atan2(w.t.z - w.c.z, flat);
        const tanH = 1 / (Math.hypot(vp[0], vp[4], vp[8]) || 1);
        const tanV = 1 / (Math.hypot(vp[1], vp[5], vp[9]) || 1);
        // the falling and loose snow's view size: the lobby's own, held while the battle search's camera zooms (owner 2026-12-18:
        // the snow raced as the lift came and on cancel). Each flake's fall wraps by the clock (up to an hour of seconds) over a
        // height made from the view, so even a small lens change sent every flake through many falls in a moment.
        if (searchFx.cam <= 0 || SNOWVIEW.h === 0) {
            SNOWVIEW.h = tanH;
            SNOWVIEW.v = tanV;
        }
        const snowH = SNOWVIEW.h;
        const snowV = SNOWVIEW.v;
        // the square's own numbers: the look's (the New Year 2027 looks'), each missing one at its starting number (a look of the normal hangar
        // shown on the square has none)
        const shape: SquareSnow = { ...SQUARE_SNOW, ...L.square?.snow };
        // the snow on the ground (2c): the loose snow at its calm share, rising with the gust of this moment (as the flakes' push)
        const G: SquareGround | null = L.square?.ground != null ? { ...SQUARE_GROUND, ...L.square.ground } : null;
        const F: SquareFog | null = L.square?.fog != null ? { ...SQUARE_FOG, ...L.square.fog } : null;
        const M: SquareLamps | null = L.square?.lamps != null ? { ...SQUARE_LAMPS, ...L.square.lamps } : null;
        const gustNow = SG !== null ? Math.min(1.5, SNOWG.level * SG.strength) : 0;
        // the battle search's lift, as on the normal hangar; all in, the square's own stages are left out (only the tank, the drone
        // and the lift are seen then; the hangar's parts are off)
        const room = roomFrame(box, pos);
        const air: KaspLobbySquareFrame = {
            room,
            vp,
            cam: [pos.x, pos.y, pos.z],
            time: (nowMs % 3600000) / 1000,
            fog: F !== null ? { look: F, floor: sq.ground, l: [w.rightX, w.rightY] } : null,
            lamps: M !== null ? { look: M, at: lampLights(sq, M), fog: F !== null ? F.amount : 0, tank: sq.tank ?? [], globes: lampGlobes(M) } : null,
            festive: festiveLights(L),
            windows: windowLights(L, nowMs),
            sky: squareSky(L, nowMs, Math.atan2(dy, dx), Math.atan(tanH)),
            day: squareDay(L, { ...SQUARE_SKY, ...L.square?.sky }.skyAt),
            ground:
                G !== null
                    ? {
                          look: G,
                          loose: G.loose * Math.max(G.calm, gustNow),
                          drift: SNOWG.drift,
                          l: [w.rightX, w.rightY],
                          floor: sq.ground,
                          tanV: snowV,
                      }
                    : null,
            snow:
                N !== null && N.flakes > 0
                    ? {
                          n: Math.round(N.flakes),
                          speed: 160 * N.speed,
                          size: N.size,
                          sway: N.sway,
                          bright: N.bright,
                          drift: SNOWG.drift,
                          gust: SG !== null ? SNOWG.level * SG.strength : 0,
                          eye: [w.c.x, w.c.y, w.c.z],
                          o: [dx / flat, dy / flat],
                          l: [w.rightX, w.rightY],
                          tan: [(snowH * shape.widen) / Math.max(0.3, Math.cos(pitch)), Math.tan(Math.min(1.4, pitch + Math.atan(snowV)))],
                          ground: sq.ground,
                          top: sq.top,
                          reach: N.reach,
                          shape,
                      }
                    : null,
        };
        if (room === null || room.amount < 0.999) return air;
        return { ...air, snow: null, ground: null, fog: null, lamps: null, festive: [], windows: null, sky: null, day: null };
    }

    // One frame of the pass (the probe's buildFrame, the groups of the day normal look).
    function buildFrame(vp: Float32Array, pos: KaspLobbyVector, ps: PassScene): KaspLobbyPassFrame {
        rebookAfterPause(performance.now());
        const L = look;
        const box = ps.box;
        const mix1 = (v: readonly number[], k: number): number[] => v.map((x) => lerp(1, x, k));
        const hour = L.time.hour;
        const st = timeState(hour);
        const s = L.time.strength;
        let inn = mix1(st.inn, s * L.time.inside);
        let hor = mix1(st.hor, s);
        let zen = mix1(st.zen, s);
        // the hot sun (26h; its colour and glow are 0 on the foggy night, only its dust shows): the light warmer
        const H = L.heat;
        if (H !== null) {
            const w = H.warmth;
            const warm = [1, 1 - 0.05 * w, 1 - 0.16 * w];
            hor = hor.map((x, i) => x * warm[i]);
            zen = zen.map((x, i) => x * lerp(1, warm[i], 0.6));
            inn = inn.map((x, i) => x * lerp(1, warm[i], 0.5));
        }
        // a seasonal outside carries its own time of day (26k): our colours touch it only lightly
        ensureSeasonal();
        const OS = L.outside;
        const seasonOn = OS !== null && season !== null;
        if (OS !== null && season !== null) {
            const keep = Math.max(0, Math.min(1, OS.own));
            hor = hor.map((x) => lerp(x, 1, keep));
            zen = zen.map((x) => lerp(x, 1, keep));
        }
        // the overcast: the whole outside (town, sky, road) darker, the inside darker and a little cooler
        const O = L.overcast;
        if (O !== null) {
            const cool = [0.94, 0.97, 1.04];
            hor = hor.map((x) => x * O.out);
            zen = zen.map((x) => x * O.out);
            inn = inn.map((x, i) => x * O.dark * cool[i]);
        }
        // the lamp flicker (26g4b): the hangar's inside dims and stutters (the tank too), and the night lamps' light with it
        const fk = L.flicker !== null ? flickerNow(performance.now()) : 1;
        if (fk < 1) inn = inn.map((x) => x * fk);
        const night = nightAmount();
        const outLight = [0, 1, 2].map((i) => (hor[i] * 2 + zen[i]) / 3); // how lit the outside is, for colours drawn over it
        const lightOf = (c: readonly number[], m: number): number[] => c.map((x, i) => x * Math.max(m, outLight[i]));
        // the floor into the road: the day numbers by day, the night numbers at night
        const rd: RoadNumbers = L.road;
        const rn = L.roadN;
        const mixN = (k: keyof RoadNumbers): number => lerp(rd[k], rn[k], night);
        const roadAmount = rd.amount * (1 - night) + rn.amount * night;
        const graded = [inn, hor, zen].some((c) => c.some((x) => Math.abs(x - 1) > 0.002));
        const glow = st.glow * s + (H !== null ? 0.9 * H.glare : 0);
        const nowMs = performance.now();
        // the lightning (26g4): where the doorway is seen from the camera (for the next bolt), then the strike timer and the flash
        {
            const dx = box.o[0] * box.wall - box.l[0] * 50 - pos.x;
            const dy = box.o[1] * box.wall - box.l[1] * 50 - pos.y;
            STORM.door = Math.atan2(dx * box.l[0] + dy * box.l[1], dx * box.o[0] + dy * box.o[1]);
        }
        const flash = stormNow(nowMs);
        const Sm = L.storm;
        const Fg = L.fog;
        const atmosOn = O !== null || glow > 0.01 || st.stars * s > 0.01 || flash > 0.003 || Fg !== null || (L.snow !== null && L.snow.cover > 0);
        const door = Math.max(0.02, L.door);
        ensureStandard();
        ensureSky();
        const std = standard;
        const nightAsset = std === null ? null : nightAssetOf(std);
        const lenses = std === null ? null : lensAssetOf(std);
        // the emergency lights while searching (26d step 9): the warm lamp light fades back under them
        const sirenK = sirenOn();
        const warmK = 1 - SIREN.warmOff * sirenK;
        const time = (nowMs % 3600000) / 1000;
        const R = L.rain;
        // the gusts (26g3): the wind of this moment (the extra slant with the wind's own sign), the sideways travel added up from it
        // (from wind x time at the first frame, each frame's time capped at 0.1 s so a pause never makes the drops jump)
        const K = R !== null ? L.gusts : null;
        const gust = gustNow(nowMs);
        const windNow = R === null ? 0 : R.wind + (K !== null ? K.slant * gust * (R.wind < 0 ? -1 : 1) : 0);
        if (R !== null && K !== null) {
            if (GUST.last === 0) GUST.drift = R.wind * time;
            else GUST.drift += windNow * Math.min(0.1, Math.max(0, (nowMs - GUST.last) / 1000));
            GUST.last = nowMs;
            if (nowMs - GUST.soundAt > 120) {
                GUST.soundAt = nowMs;
                rainGains(soundWanted());
            }
        } else GUST.last = 0;
        stepSnowWind(L, nowMs);
        const N = L.snow;
        const SG = L.snowGusts;
        // the Halloween night (26k): the haunted lamps and the spooky sounds
        if (L.haunt !== null && L.flicker !== null) {
            if (HAUNT.next === 0) HAUNT.next = nowMs + 8000;
            if (nowMs >= HAUNT.next) {
                startFlicker(0.8 + 0.2 * Math.random());
                HAUNT.next = nowMs + L.haunt.every * 1000 * (0.6 + 0.8 * Math.random());
            }
        } else HAUNT.next = 0;
        spookyTick(nowMs);
        return roomStrip({
            vp,
            cam: [pos.x, pos.y, pos.z],
            time,
            box,
            doorIn: (seasonOn ? 60 : 900) * door,
            doorOut: 350 * door,
            offset: ps.offset,
            // a seasonal outside (26k), drawn into the picture and depth in place of the game's sky and town
            outside: OS !== null && season !== null ? { asset: season.asset, bright: OS.bright } : null,
            // the floor blend near the door: the season's ground (26k), or else, without a seasonal outside, the road
            floorMix:
                OS !== null && season !== null && std !== null && OS.mix > 0
                    ? {
                          ground: season.ground,
                          std: std.std,
                          amount: OS.mix,
                          depth: OS.mixDepth,
                          bright: OS.bright,
                          tone: OS.tone,
                          fade: OS.fade,
                          inside: OS.inside,
                          wall: box.wall + OS.line,
                          outR: OS.out,
                          lim: OS.feather > 0 ? [OS.x0, OS.x1, OS.feather] : [0, 0, -1],
                      }
                    : OS === null && std !== null && roadAmount > 0.01
                    ? {
                          ground: std.ground,
                          std: std.std,
                          amount: roadAmount,
                          depth: mixN('reach'),
                          bright: mixN('bright'),
                          tone: mixN('tone'),
                          fade: mixN('fade'),
                          inside: mixN('inside'),
                          wall: box.wall + mixN('line'),
                          outR: mixN('out'),
                          lim: [mixN('x0'), mixN('x1'), Math.max(1, mixN('feather'))],
                      }
                    : null,
            grade: graded ? { inn, hor, zen } : null,
            desun:
                ((L.night !== null && night > 0.01 && L.night.sunOff > 0) || L.cleanWall > 0) && nightAsset !== null
                    ? { asset: nightAsset, amount: Math.max(night * (L.night?.sunOff ?? 0), L.cleanWall) }
                    : null,
            lensOff: O !== null && O.lamps < 1 && lenses !== null ? { asset: lenses, amount: 1 - O.lamps } : null,
            sky: O !== null && O.sky > 0 && skyAsset !== null ? { asset: skyAsset } : null,
            // the bolt in the grey sky while the flash lasts (26g4)
            boltSky:
                Sm !== null && Sm.bolt > 0 && flash > 0.003 && skyAsset !== null && STORM.bolt !== null
                    ? { asset: skyAsset, pic: STORM.bolt, top: 0.2 }
                    : null,
            fixtures:
                L.night !== null && night > 0.01 && L.night.fixtures > 0 && std !== null
                    ? ((NL) => {
                          ensureFixtures(std);
                          return fixtures === null
                              ? null
                              : { asset: fixtures, alpha: Math.min(1, night * NL.fixtures), cones: night * NL.fixtures * warmK };
                      })(L.night)
                    : null,
            lamps:
                L.night !== null && night > 0.01 && std !== null && std.lamps.length > 0 && L.night.lamps > 0
                    ? {
                          list: std.lamps,
                          power: night * L.night.lamps * fk * warmK,
                          reach: 420 * L.night.reach,
                          glow: night * L.night.glow,
                          color: fromHex(L.night.color),
                      }
                    : null,
            siren: std === null ? ((sirenWhy = 'no hangar model'), null) : sirenFrame(std.lamps),
            room: roomFrame(box, pos),
            equip: equipFrame(std, pos, ps.offset),
            nightx:
                night > 0.01 && (L.streetLamps !== null || L.search !== null || L.cones !== null || L.red !== null)
                    ? (() => {
                          const t = performance.now() / 1000;
                          const Lm = L.streetLamps;
                          const Rd = L.red;
                          const Sl = L.search;
                          const Cn = L.cones;
                          const at = (sOut: number, side: number, z: number): number[] => [box.o[0] * sOut + box.l[0] * side, box.o[1] * sOut + box.l[1] * side, z];
                          const blink = Rd !== null ? Math.pow(Math.max(0, Math.sin((t / Math.max(0.2, Rd.blink)) * Math.PI * 2)), 0.6) : 0;
                          return {
                              fog: Fg !== null ? Fg.density : 0,
                              fogStart: Fg !== null ? Fg.start : 0,
                              fogCol: Fg !== null ? lightOf(fromHex(Fg.color), 0.12) : [0, 0, 0],
                              lamps:
                                  Lm !== null
                                      ? {
                                            count: Math.max(0, Math.round(Lm.count)),
                                            start: box.wall + Lm.start,
                                            gap: Math.max(100, Lm.gap),
                                            left: Lm.left,
                                            right: Lm.right,
                                            height: Lm.height,
                                            size: 140 * Lm.size,
                                            halo: Lm.halo,
                                            bright: Lm.bright * night,
                                            color: fromHex(Lm.color),
                                            postCol: [0.05, 0.05, 0.06].map((x, i) => x * Math.max(0.3, outLight[i]) * 2),
                                        }
                                      : null,
                              red:
                                  Rd !== null
                                      ? {
                                            pos: [
                                                box.o[0] * (box.wall + Rd.dist) + box.l[0] * Rd.across,
                                                box.o[1] * (box.wall + Rd.dist) + box.l[1] * Rd.across,
                                                Rd.height,
                                            ],
                                            size: 220 * Rd.size,
                                            halo: Rd.halo,
                                            bright: Rd.bright * night * blink,
                                        }
                                      : null,
                              // the searchlight leans across the street (sideways), swinging toward and away from the hangar
                              search:
                                  Sl !== null
                                      ? (() => {
                                            const swing = ((Sl.swing * Math.PI) / 180) * Math.sin(t * Sl.speed * 0.6);
                                            const lean = (Sl.lean * Math.PI) / 180;
                                            const dirH = [
                                                box.l[0] * Math.cos(swing) - box.o[0] * Math.sin(swing),
                                                box.l[1] * Math.cos(swing) - box.o[1] * Math.sin(swing),
                                            ];
                                            return {
                                                amount: Sl.bright * night,
                                                width: Sl.width,
                                                origin: at(box.wall + Sl.dist, Sl.across, box.groundZ),
                                                dir: [dirH[0] * Math.sin(lean), dirH[1] * Math.sin(lean), Math.cos(lean)],
                                                color: fromHex(Sl.color),
                                            };
                                        })()
                                      : null,
                              cones:
                                  Cn !== null && std !== null && std.lamps.length > 0
                                      ? {
                                            amount: Cn.amount * night,
                                            lamps: std.lamps,
                                            angle: Cn.angle,
                                            reach: 420 * Cn.reach,
                                            dust: Cn.dust,
                                            color: sirenK > 0 ? lerp3(fromHex(Cn.color), SIREN.color, sirenK).map((v) => v * (1 + 1.5 * sirenK)) : fromHex(Cn.color),
                                        }
                                      : null,
                          };
                      })()
                    : null,
            // the clear night's extras: only with one of them, as the probe (the rainy night has none, so it draws no stars on the
            // painted sky behind the town); the stars on that painted sky sit under the overcast's cloud layer like the real sky's
            ncx:
                night > 0.01 && (L.windows !== null || L.shoot !== null || (L.pools !== null && L.streetLamps !== null) || L.flies !== null || L.moths !== null)
                    ? (() => {
                          const met = L.shoot === null ? null : meteorStep(performance.now(), box, [pos.x, pos.y, pos.z], L.shoot);
                          return {
                              hor,
                              zen,
                              stars: st.stars * s * STAR_BOOST * (O !== null ? Math.max(0, 1 - O.layer) : 1),
                              windows:
                                  L.windows !== null && L.windows.amount > 0
                                      ? { ...L.windows, amount: L.windows.amount * night }
                                      : null,
                              meteor: met === null ? null : { ...met, bright: met.bright * night },
                              flies:
                                  L.flies !== null && L.flies.count > 0
                                      ? {
                                            n: Math.round(L.flies.count),
                                            near: box.wall + 150,
                                            far: box.wall + L.flies.dist,
                                            span: [Math.max(box.u[0], -2200), Math.min(box.u[1], 2000)],
                                            height: L.flies.height,
                                            size: L.flies.size,
                                            speed: L.flies.speed,
                                            bright: L.flies.bright * night,
                                            color: fromHex(L.flies.color),
                                        }
                                      : null,
                              moths:
                                  L.moths !== null && L.moths.count > 0 && std !== null && std.lamps.length > 0
                                      ? {
                                            lamps: std.lamps,
                                            perLamp: Math.round(L.moths.count),
                                            size: L.moths.size,
                                            speed: L.moths.speed,
                                            alpha: night,
                                            color: fromHex(L.night?.color ?? '#ffffff').map((x) => x * 0.9),
                                        }
                                      : null,
                              pools:
                                  L.pools !== null && L.streetLamps !== null && L.streetLamps.count > 0 && L.pools.amount > 0
                                      ? {
                                            amount: L.pools.amount * night,
                                            r: 260 * L.pools.size,
                                            n: Math.min(24, Math.round(L.streetLamps.count) * 2),
                                            start: box.wall + L.streetLamps.start,
                                            gap: Math.max(100, L.streetLamps.gap),
                                            sides: [L.streetLamps.left, L.streetLamps.right],
                                            h: L.streetLamps.height,
                                            color: fromHex(L.streetLamps.color),
                                        }
                                      : null,
                          };
                      })()
                    : null,
            ndx:
                night < 0.99 && (L.clouds !== null || L.leaves !== null)
                    ? {
                          clouds:
                              L.clouds !== null
                                  ? {
                                        amount: L.clouds.amount * (1 - night),
                                        cover: L.clouds.cover,
                                        size: L.clouds.size,
                                        speed: L.clouds.speed,
                                        color: lightOf([1, 1, 1], 0.4),
                                        shade: lightOf([0.62, 0.68, 0.78], 0.4),
                                    }
                                  : null,
                          leaves:
                              L.leaves !== null && L.leaves.count > 0
                                  ? {
                                        ...leavesStep(performance.now(), box, L.leaves),
                                        size: L.leaves.size,
                                        ground: box.groundZ + 3,
                                        floor: (box.floorZ || 0) + 2,
                                        light: lightOf([1, 1, 1], 0.4),
                                        sun: sunDirection(hour, box, L.time.sunSide),
                                    }
                                  : null,
                      }
                    : null,
            atmos: atmosOn
                ? {
                      stars: st.stars * s * STAR_BOOST,
                      glow,
                      sunDir: sunDirection(hour, box, L.time.sunSide),
                      sunCol: st.sun,
                      fog: Fg !== null ? Fg.density : 0,
                      fogStart: Fg !== null ? Fg.start : 0,
                      fogHeight: Fg !== null ? Fg.height : 1,
                      fogMove: Fg !== null ? Fg.move : 0,
                      fogCol: Fg !== null ? lightOf(fromHex(Fg.color), 0.12) : [0, 0, 0],
                      cover: N !== null ? N.cover : 0,
                      spark: L.sparkle > 0 ? L.sparkle * (1 - night) : 0,
                      coverCol: lightOf([0.93, 0.95, 0.98], 0.18).map((x) => x * (N !== null ? N.coverBright : 1)),
                      coverThick: N !== null ? N.coverThick : 1,
                      groundZ: box.groundZ,
                      skyZ: box.skyZ,
                      // the lightning's flash (26g4), cold blue-white
                      flash,
                      bolt: Sm !== null ? Sm.bolt : 0,
                      flashCol: [0.78, 0.84, 1],
                      // the overcast's drifting cloud layer over the sky
                      cloud: O !== null ? O.layer : 0,
                      cloudK: O !== null ? O.contrast : 0,
                      cloudSpeed: O !== null ? O.speed : 0,
                      // the probe's cloud colour, also lit by the hour's sky colour (owner, 2026-11-21: the upper sky stayed grey on
                      // the rainy night, as in the probe; 1 at noon, so the rainy day is the probe's)
                      cloudCol:
                          O !== null
                              ? fromHex(O.tint).map((x, i) => x * Math.min(1.2, O.out + 0.15) * lerp(1, st.zen[i], s))
                              : [0.5, 0.5, 0.5],
                  }
                : null,
            // the wet floor by the door (26g5): its sky colour for mirrored rays that leave the screen, lit like the outside
            wet:
                L.wet !== null && L.wet.amount > 0
                    ? {
                          amount: L.wet.amount,
                          depth: L.wet.depth,
                          puddles: L.wet.puddles,
                          shine: L.wet.shine,
                          rings: R !== null ? L.wet.rings : 0,
                          floorZ: box.floorZ,
                          lim: [(L.drips?.left ?? -1000) - 60, (L.drips?.right ?? 780) + 60, Math.max(1, mixN('feather'))],
                          sky: (O !== null ? fromHex(O.tint) : [0.72, 0.8, 0.9]).map((x, i) => x * Math.max(0.15, outLight[i]) * 1.15),
                          flash,
                          // The real mirror: the game's town, room and sky (the grey one when the look has it), drawn flipped
                          mirror: std !== null ? { town: std.town, room: std.std, sky: skyAsset ?? std.sky, streetZ: std.streetZ } : null,
                      }
                    : null,
            // the door drips (26g5): from the door's top edge, falling faster and faster, a ring where each lands; in the rain's colour
            drips:
                L.drips !== null && L.drips.count > 0 && R !== null
                    ? {
                          n: Math.round(L.drips.count),
                          top: L.drips.top,
                          at: box.wall + L.drips.out,
                          span: [L.drips.left, L.drips.right],
                          g: 980 * L.drips.speed * L.drips.speed,
                          width: L.drips.size,
                          bright: L.drips.bright,
                          splash: L.drips.splash,
                          wind: windNow,
                          ground: box.floorZ,
                          color: lightOf(fromHex(R.color), 0.3),
                      }
                    : null,
            // the rain (26g2): with gusts (26g3) more drops are drawn and only the first `dens` part of them shows (the rest fade in
            // at the top of a gust); without them every drop shows and the sideways travel is wind x time
            rain:
                R !== null
                    ? {
                          drops: Math.max(0, Math.round(R.drops * (K !== null ? 1 + K.heavier : 1))),
                          dens: K !== null ? (1 + K.heavier * gust) / (1 + K.heavier) : 1,
                          drift: K !== null ? GUST.drift : R.wind * time,
                          speed: R.speed,
                          length: R.length,
                          wind: windNow,
                          width: R.width,
                          bright: R.bright,
                          reachEnd: Math.min(box.far, box.wall + R.reach),
                          splash: R.splash,
                          color: lightOf(fromHex(R.color), 0.3),
                      }
                    : null,
            // the foggy day's extras (26h): floor fog, fog banks, the door's light beam (one pass after the fog); also on at night for
            // the searchlight and the lamps' cones, which it draws
            fogx:
                L.floorFog !== null || L.banks !== null || L.beam !== null || (night > 0.01 && (L.search !== null || L.cones !== null))
                    ? (() => {
                          const Fl = L.floorFog;
                          const Bk = L.banks;
                          const Bm = L.beam;
                          const fc = fromHex(Fg !== null ? Fg.color : '#c3cad3');
                          const dn = Bm !== null ? (Bm.down * Math.PI) / 180 : 0;
                          const sd = Bm !== null ? (Bm.side * Math.PI) / 180 : 0;
                          const o = box.o;
                          const l = box.l;
                          const beamDir = [
                              (-o[0] * Math.cos(sd) + l[0] * Math.sin(sd)) * Math.cos(dn),
                              (-o[1] * Math.cos(sd) + l[1] * Math.sin(sd)) * Math.cos(dn),
                              -Math.sin(dn),
                          ];
                          const day = 1 - night;
                          return {
                              floor: Fl !== null ? Fl.amount : 0,
                              floorH: Fl !== null ? Fl.height : 0,
                              floorDepth: Fl !== null ? Fl.depth : 0,
                              floorSpeed: Fl !== null ? Fl.speed : 0,
                              floorLumps: Fl !== null ? Fl.lumps : 0,
                              floorOut: Fl !== null ? Fl.out : 0,
                              floorIn: fc.map((x, i) => x * inn[i] * (Fl !== null ? Fl.bright : 1)),
                              floorOutCol: lightOf(fc, 0.12).map((x) => x * (Fl !== null ? Fl.bright : 1)),
                              banks: Bk !== null ? Bk.amount : 0,
                              bankSize: Math.max(50, Bk !== null ? Bk.size : 0),
                              bankSpeed: Bk !== null ? Bk.speed : 0,
                              bankGaps: Bk !== null ? Bk.gaps : 0,
                              bankHigh: Bk !== null ? Bk.high : 0,
                              bankStart: Bk !== null ? Bk.start : 0,
                              bankCol: lightOf(fc, 0.12),
                              far: Math.min(box.far, box.wall + 9000),
                              beam: Bm !== null && day > 0.01 ? Bm.amount : 0,
                              pool: Bm !== null && day > 0.01 ? Bm.pool : 0,
                              dust: Bm !== null ? Bm.dust : 0,
                              soft: Math.max(1, Bm !== null ? Bm.soft : 0),
                              beamCol: fromHex(Bm !== null ? Bm.color : '#fff1d6').map((x, i) => x * day * Math.min(1.3, outLight[i])),
                              beamDir,
                              door: Bm !== null ? [Bm.left, Bm.right, Bm.top] : [0, 0, 0],
                          };
                      })()
                    : null,
            // the Christmas night's extras (26l): the tree with its bulbs, star and glow, the gifts, the Christmas lights
            xm:
                L.tree !== null || L.xmasLights !== null || L.gifts !== null
                    ? (() => {
                          const o = box.o;
                          const l = box.l;
                          const off = ps.offset;
                          const at = (sOut: number, side: number, z: number): number[] => [o[0] * sOut + l[0] * side, o[1] * sOut + l[1] * side, z];
                          const hash = (i: number): number => {
                              const x = Math.sin(i * 12.9898) * 43758.5453;
                              return x - Math.floor(x);
                          };
                          const T = L.tree;
                          const TR = treeSet;
                          const out: { -readonly [K in keyof NonNullable<KaspLobbyPassFrame['xm']>]: NonNullable<KaspLobbyPassFrame['xm']>[K] } = {
                              tree: null,
                              treeBulbs: null,
                              star: null,
                              pool: null,
                              gifts: null,
                              lights: null,
                          };
                          // the tree: one of the Christmas hangar's two trees, moved to (x, y), turned and sized; its bulbs on a spiral round it
                          if (T !== null && TR !== null) {
                              const k = T.kind > 0.5 ? 'pine' : 'pineBig';
                              const bd = TR.bounds[k];
                              const ang = (T.turn * Math.PI) / 180;
                              const cs = Math.cos(ang);
                              const sn = Math.sin(ang);
                              const sz = T.size;
                              const cx = (bd.lo[0] + bd.hi[0]) / 2;
                              const cy = (bd.lo[1] + bd.hi[1]) / 2;
                              out.tree = {
                                  asset: {
                                      ...TR[k],
                                      xr: [cs, sn, -sn, cs],
                                      xs: sz,
                                      xt: [T.x - (cs * cx - sn * cy) * sz, T.y - (sn * cx + cs * cy) * sz, -bd.lo[2] * sz],
                                  },
                              };
                              const Ht = (bd.hi[2] - bd.lo[2]) * sz;
                              const R = (Math.max(bd.hi[0] - bd.lo[0], bd.hi[1] - bd.lo[1]) / 2) * sz * 0.85;
                              const n = Math.min(96, Math.round(T.count));
                              const pts = new Float32Array(96 * 4);
                              for (let i = 0; i < n; i++) {
                                  const h = 0.06 + 0.84 * (i / Math.max(1, n - 1));
                                  const a2 = h * Math.PI * 2 * 6 + i * 0.7;
                                  const r = R * (1 - h) * 0.92;
                                  pts.set([T.x + Math.cos(a2) * r + off[0], T.y + Math.sin(a2) * r + off[1], h * Ht + off[2], (i % 4) + hash(i) * 0.999], i * 4);
                              }
                              out.treeBulbs = { pts, n, bright: T.lights * night, blink: T.blink };
                              if (T.star > 0) {
                                  const sp = new Float32Array(96 * 4);
                                  sp.set([T.x + off[0], T.y + off[1], Ht + 18 * sz + off[2], 0.3], 0);
                                  out.star = { pts: sp, n: 1, bright: T.star * night, blink: 0 };
                              }
                              if (T.pool > 0) {
                                  const pp = new Float32Array(128);
                                  pp.set([T.x + off[0], T.y + off[1], Ht * 0.3 + off[2], 0.85 + 0.15 * Math.sin(nowMs / 130)], 0);
                                  out.pool = { pts: pp, r: R * 1.6, amount: T.pool * night, dim: Math.max(0.06, (inn[0] + inn[1] + inn[2]) / 3) };
                              }
                              // the gifts round the tree's foot, on the side that faces the camera
                              const Gf = L.gifts;
                              if (Gf !== null && Gf.count > 0) {
                                  const g = new Float32Array(12 * 4);
                                  const gs = new Float32Array(12 * 4);
                                  const n2 = Math.min(12, Math.round(Gf.count));
                                  const toCam = Math.atan2(pos.y - T.y, pos.x - T.x);
                                  for (let i = 0; i < n2; i++) {
                                      const a3 = toCam + (i / Math.max(1, n2 - 1) - 0.5) * 2.2 + (hash(i + 40) - 0.5) * 0.3;
                                      const rr = R * (0.55 + 0.35 * hash(i + 7));
                                      const w = (45 + 40 * hash(i + 3)) * Gf.size;
                                      const d = (45 + 40 * hash(i + 5)) * Gf.size;
                                      const ht = (35 + 45 * hash(i + 9)) * Gf.size;
                                      g.set([T.x + Math.cos(a3) * rr + off[0], T.y + Math.sin(a3) * rr + off[1], off[2], hash(i + 11) * 3], i * 4);
                                      gs.set([w, d, ht, i % 5], i * 4);
                                  }
                                  out.gifts = { g, s: gs, n: n2 };
                              }
                          }
                          // Christmas lights: strings over the door and along the side wall, red, green, gold and white by turns
                          const Lt = L.xmasLights;
                          if (Lt !== null && night > 0.01) {
                              const pts: number[][] = [];
                              const string = (A: number[], B: number[], sag: number): void => {
                                  const len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
                                  const n = Math.max(2, Math.floor(len / Math.max(30, Lt.gap)));
                                  for (let i = 0; i <= n && pts.length < 96; i++) {
                                      const q = i / n;
                                      const hook = ((q * len) / 450) % 1;
                                      pts.push([
                                          A[0] + (B[0] - A[0]) * q,
                                          A[1] + (B[1] - A[1]) * q,
                                          A[2] + (B[2] - A[2]) * q - sag * 4 * hook * (1 - hook),
                                          (pts.length % 4) + hash(pts.length + 50) * 0.999,
                                      ]);
                                  }
                              };
                              if (Lt.door > 0.5) string(at(box.wall - 130, -1000, Lt.doorZ), at(box.wall - 130, 780, Lt.doorZ), Lt.sag);
                              if (Lt.wall > 0.5) {
                                  const Rm = box.room;
                                  const latMin = Math.min(
                                      ...[
                                          [Rm.minX, Rm.minY],
                                          [Rm.minX, Rm.maxY],
                                          [Rm.maxX, Rm.minY],
                                          [Rm.maxX, Rm.maxY],
                                      ].map((c) => c[0] * l[0] + c[1] * l[1]),
                                  );
                                  string(at(box.wall - 60, latMin + 60, Lt.wallZ), at(box.wall - 2600, latMin + 60, Lt.wallZ), Lt.sag);
                              }
                              const arr = new Float32Array(96 * 4);
                              pts.forEach((q, i) => arr.set([q[0] + off[0], q[1] + off[1], q[2] + off[2], q[3]], i * 4));
                              out.lights = { pts: arr, n: pts.length, bright: Lt.bright * night, blink: Lt.blink };
                          }
                          return out;
                      })()
                    : null,
            // the Christmas hangar's fireplace (26l, the probe's v1.88): its pieces moved, turned and sized onto their spot (the
            // fireplace, the log pile on its side, the rug), then our flames, embers and sparks in its opening, its light. Local places:
            // v = out from the wall, u = along it (the New Year room's y round the fireplace's middle), z = up, all times size.
            fp: (() => {
                const P = L.fireplace;
                const FS = fireSet;
                if (P === null || FS === null) return null;
                const off = ps.offset;
                const t = nowMs / 1000;
                const s = P.size;
                const ang = (P.turn * Math.PI) / 180;
                const cs = Math.cos(ang);
                const sn = Math.sin(ang);
                const Wp = (u: number, v: number, z: number): number[] => [P.x + (cs * v - sn * u) * s + off[0], P.y + (sn * v + cs * u) * s + off[1], z * s + off[2]];
                const hash = (i: number): number => {
                    const x = Math.sin(i * 12.9898) * 43758.5453;
                    return x - Math.floor(x);
                };
                // world = turn(piece - pivot + shift) x size + spot (the pieces' own drawing adds the hangar's offset)
                const place = (A: KaspLobbyAsset, shift: readonly number[]): KaspLobbyAsset => {
                    const lx = (shift[0] - FS.pivot[0]) * s;
                    const ly = (shift[1] - FS.pivot[1]) * s;
                    return { ...A, xr: [cs, sn, -sn, cs], xs: s, xt: [P.x + cs * lx - sn * ly, P.y + sn * lx + cs * ly, 0] };
                };
                const pieces = [place(FS.fire, [0, 0])];
                // the log pile stands at -313 along the wall in the New Year room (the door's side); 1 moves it to +313 (the camera's side)
                if (P.logs > 0.5) pieces.push(place(FS.logs, [0, 626]));
                else if (P.logs < -0.5) pieces.push(place(FS.logs, [0, 0]));
                if (P.rug > 0.5) pieces.push(place(FS.rug, [0, 0]));
                // the flames, the embers under the logs and the sparks: P = where (and a seed), Q = width, height, brightness, kind
                const FPp = new Float32Array(48 * 4);
                const FPq = new Float32Array(48 * 4);
                let m = 0;
                const nF = Math.max(0, Math.min(7, Math.round(P.flames)));
                for (let i = 0; i < nF; i++) {
                    const u = (nF > 1 ? i / (nF - 1) - 0.5 : 0) * 130 + (hash(i + 3) - 0.5) * 14;
                    const mid = 1 - 0.35 * Math.min(1, Math.abs(u) / 70);
                    const w = (26 + 12 * hash(i + 5)) * P.fire * s;
                    const h = (75 + 45 * hash(i + 9)) * P.fire * mid * s;
                    FPp.set([...Wp(u, 62, 28), hash(i + 20)], m * 4);
                    FPq.set([w, h, 0, 0], m * 4);
                    m++;
                }
                if (nF > 0) {
                    FPp.set([...Wp(0, 62, 10), 0.37], m * 4);
                    FPq.set([110 * s, 32 * s, 0, 2], m * 4);
                    m++;
                }
                const nS = nF > 0 ? Math.max(0, Math.min(24, Math.round(P.sparks))) : 0;
                for (let i = 0; i < nS; i++) {
                    const period = 1.6 + 1.4 * hash(i + 60);
                    const ph = (t / period + hash(i + 70)) % 1;
                    const u = (hash(i + 80) - 0.5) * 120 + Math.sin(t * 2 + i) * 12 * ph;
                    const v = 60 + (hash(i + 90) - 0.5) * 24;
                    const z = 35 + ph * 160 * P.fire;
                    const b = Math.pow(1 - ph, 1.6) * (0.6 + 0.4 * Math.sin(t * 20 + i * 3));
                    FPp.set([...Wp(u, v, z), hash(i + 99)], m * 4);
                    FPq.set([2.2 * s, 0, b, 1], m * 4);
                    m++;
                }
                // its light: one strong pool close round the fire and a wide soft one (reach) over the floor and the tank, both flickering
                const flick = 0.82 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + 0.06 * Math.sin(t * 17.9) + 0.04 * Math.sin(t * 31.7 + 2);
                const lc = Wp(0, 150, 70);
                const dim = Math.max(0.06, (inn[0] + inn[1] + inn[2]) / 3);
                const pool = (r: number, amount: number): { pts: Float32Array; r: number; amount: number; dim: number } => {
                    const pts = new Float32Array(128);
                    pts.set([lc[0], lc[1], lc[2], flick], 0);
                    return { pts, r, amount, dim };
                };
                // the crackling fire comes from the fireplace's side of the picture (the camera looks out of the door)
                {
                    const fx = box.o[0] * box.wall - box.l[0] * 50 - pos.x;
                    const fy = box.o[1] * box.wall - box.l[1] * 50 - pos.y;
                    const fl = Math.hypot(fx, fy) || 1;
                    const dx = P.x - pos.x;
                    const dy = P.y - pos.y;
                    firePan = Math.max(-0.8, Math.min(0.8, (((dx * fy) / fl - (dy * fx) / fl) / (Math.hypot(dx, dy) || 1)) * 1.3));
                }
                return {
                    pieces,
                    fire: { P: FPp, Q: FPq, n: m },
                    pull: 12 * s,
                    bright: P.bright,
                    pools: nF > 0 ? [pool(170 * s, P.light), pool(Math.max(100, P.reach), P.light * 0.45)] : [],
                };
            })(),
            // the Halloween night's extras (26k): pumpkins, string lights, webs, wisps, bats
            hw:
                L.pumpkins !== null || L.wisps !== null || L.bats !== null || L.stringLights !== null || L.webs !== null
                    ? (() => {
                          const t = nowMs / 1000;
                          const o = box.o;
                          const l = box.l;
                          const off = ps.offset;
                          const at = (sOut: number, side: number, z: number): number[] => [o[0] * sOut + l[0] * side, o[1] * sOut + l[1] * side, z];
                          const Pk = L.pumpkins;
                          const pk = Pk !== null ? pumpkinSet : null;
                          let pumpkins: NonNullable<KaspLobbyPassFrame['hw']>['pumpkins'] = null;
                          if (Pk !== null && pk !== null) {
                              const n = Math.min(32, pk.candles.length);
                              const candles = new Float32Array(32 * 4);
                              const glowPts = new Float32Array(96 * 4);
                              for (let i = 0; i < n; i++) {
                                  const c = pk.candles[i];
                                  const ph = (i * 0.6180339) % 1;
                                  const k = 1 - Pk.flicker * 0.35 * (0.5 - 0.5 * Math.sin(t * 11 + ph * 18.8) * Math.sin(t * 7.3 + ph * 6.28));
                                  candles.set([c[0] + off[0], c[1] + off[1], c[2] + off[2], k], i * 4);
                                  glowPts.set([c[0] + off[0], c[1] + off[1], c[2] + off[2], ph], i * 4);
                              }
                              pumpkins = {
                                  asset: pk.asset,
                                  n,
                                  candles,
                                  glowPts,
                                  glow: Pk.glow * night,
                                  faces: 1 - Pk.flicker * 0.3 * (0.5 - 0.5 * Math.sin(t * 9.1)),
                                  pool: Pk.pool * night,
                                  dim: Math.max(0.06, (inn[0] + inn[1] + inn[2]) / 3),
                              };
                          }
                          const Wp = L.wisps;
                          const Bt = L.bats;
                          const Lt = L.stringLights;
                          const Wb = L.webs;
                          let lights: NonNullable<KaspLobbyPassFrame['hw']>['lights'] = null;
                          if (Lt !== null && night > 0.01) {
                              const pts: number[][] = [];
                              const hash = (i: number): number => {
                                  const x = Math.sin(i * 12.9898) * 43758.5453;
                                  return x - Math.floor(x);
                              };
                              const string = (A: number[], B: number[], sag: number): void => {
                                  const len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
                                  const n = Math.max(2, Math.floor(len / Math.max(30, Lt.gap)));
                                  for (let i = 0; i <= n && pts.length < 96; i++) {
                                      const q = i / n;
                                      const hook = ((q * len) / 450) % 1;
                                      pts.push([
                                          A[0] + (B[0] - A[0]) * q,
                                          A[1] + (B[1] - A[1]) * q,
                                          A[2] + (B[2] - A[2]) * q - sag * 4 * hook * (1 - hook),
                                          (pts.length % 2) + hash(pts.length) * 0.999,
                                      ]);
                                  }
                              };
                              if (Lt.door > 0.5) string(at(box.wall - 130, -1000, Lt.doorZ), at(box.wall - 130, 780, Lt.doorZ), Lt.sag);
                              if (Lt.wall > 0.5) {
                                  const Rm = box.room;
                                  const latMin = Math.min(
                                      ...[
                                          [Rm.minX, Rm.minY],
                                          [Rm.minX, Rm.maxY],
                                          [Rm.maxX, Rm.minY],
                                          [Rm.maxX, Rm.maxY],
                                      ].map((c) => c[0] * l[0] + c[1] * l[1]),
                                  );
                                  string(at(box.wall - 60, latMin + 60, Lt.wallZ), at(box.wall - 2600, latMin + 60, Lt.wallZ), Lt.sag);
                              }
                              const arr = new Float32Array(96 * 4);
                              pts.forEach((q, i) => arr.set([q[0] + off[0], q[1] + off[1], q[2] + off[2], q[3]], i * 4));
                              lights = { pts: arr, n: pts.length, bright: Lt.bright * night, blink: Lt.blink };
                          }
                          let webs: NonNullable<KaspLobbyPassFrame['hw']>['webs'] = null;
                          if (Wb !== null && Wb.amount > 0) {
                              const w = new Float32Array(8 * 4);
                              const c1 = at(box.wall - 20, Wb.left, Wb.top);
                              const c2 = at(box.wall - 20, Wb.right, Wb.top);
                              w.set([c1[0] + off[0], c1[1] + off[1], c1[2] + off[2], 1], 0);
                              w.set([c2[0] + off[0], c2[1] + off[1], c2[2] + off[2], -1], 4);
                              webs = { w, n: 2, size: Wb.size, amount: Wb.amount, col: [0.78, 0.8, 0.84].map((x, i) => x * Math.max(0.3, inn[i] * 1.2)) };
                          }
                          return {
                              pumpkins,
                              lights,
                              webs,
                              wisps:
                                  Wp !== null && Wp.count > 0 && night > 0.01
                                      ? {
                                            n: Math.round(Wp.count),
                                            near: box.wall + Wp.near,
                                            far: box.wall + Wp.far,
                                            span: [Math.max(box.u[0], -2500), Math.min(box.u[1], 2200)],
                                            height: Wp.height,
                                            size: Wp.size,
                                            speed: Wp.speed,
                                            bright: Wp.bright * night,
                                            color: fromHex(Wp.color),
                                        }
                                      : null,
                              bats:
                                  Bt !== null && Bt.count > 0
                                      ? {
                                            n: Math.round(Bt.count),
                                            near: box.wall + Bt.dist * 0.7,
                                            far: box.wall + Bt.dist * 1.5,
                                            low: Bt.height * 0.75,
                                            high: Bt.height * 1.25,
                                            size: Bt.size,
                                            speed: Bt.speed,
                                            haze: [0.1, 0.1, 0.14].map((x, i) => x + 0.25 * Math.max(0, outLight[i])),
                                            one: batStep(nowMs, box, off),
                                        }
                                      : null,
                          };
                      })()
                    : null,
            // the snow (26j): outside, with the flakes near the street lamps lit by them at night, and blown into the hangar
            snow:
                N !== null
                    ? {
                          flakes: Math.max(0, Math.round(N.flakes)),
                          speed: N.speed,
                          size: N.size,
                          wind: N.wind,
                          drift: SNOWG.drift,
                          glow:
                              L.snowGlow !== null && L.streetLamps !== null && L.streetLamps.count > 0 && nightAmount() > 0.01
                                  ? {
                                        n: Math.min(24, Math.round(L.streetLamps.count) * 2),
                                        start: box.wall + L.streetLamps.start,
                                        gap: Math.max(100, L.streetLamps.gap),
                                        sides: [L.streetLamps.left, L.streetLamps.right],
                                        z: box.groundZ + L.streetLamps.height,
                                        r: 260 * L.snowGlow.reach,
                                        amount: L.snowGlow.amount * nightAmount(),
                                        color: fromHex(L.streetLamps.color).map((x) => x * 0.9),
                                    }
                                  : null,
                          gust: SG !== null ? SNOWG.level * SG.strength : 0,
                          sway: N.sway,
                          bright: N.bright,
                          reach: N.reach,
                          color: lightOf([0.96, 0.97, 1], 0.3),
                      }
                    : null,
            snowIn:
                N !== null && N.inside > 0
                    ? {
                          n: Math.round(N.inside),
                          speed: N.speed,
                          size: N.size,
                          wind: N.wind,
                          sway: N.sway,
                          bright: N.bright,
                          color: [0.96, 0.97, 1].map((x, i) => x * inn[i]),
                      }
                    : null,
            // the snowy day's extras (26j): the icicles on the door's top edge, the snow drift on the floor inside the door
            swx:
                L.icicles !== null || L.snowDrift !== null
                    ? (() => {
                          const Ic = L.icicles;
                          const Dr = L.snowDrift;
                          return {
                              ice:
                                  Ic !== null && Ic.count > 0
                                      ? {
                                            n: Math.round(Ic.count),
                                            top: Ic.top,
                                            at: box.wall + Ic.out,
                                            span: [Ic.left, Ic.right],
                                            len: Ic.length,
                                            width: Ic.width,
                                            glint: Ic.glint,
                                            color: lightOf([0.5, 0.74, 1], 0.4),
                                        }
                                      : null,
                              drift:
                                  Dr !== null && Dr.amount > 0
                                      ? {
                                            amount: Dr.amount,
                                            depth: Dr.depth,
                                            lim: [Dr.left - 60, Dr.right + 60, 150],
                                            floorZ: box.floorZ,
                                            spark: Dr.sparkle,
                                            gust: SG !== null ? SNOWG.level * Math.min(1.5, SG.strength) : 0,
                                            color: [0.95, 0.97, 1].map((x, i) => x * inn[i] * 1.1),
                                        }
                                      : null,
                          };
                      })()
                    : null,
            // the very sunny day's extras (26i), only by day: the heat shimmer and the birds (in the fog's colour when there is fog)
            sunx:
                night < 0.99 && (L.shimmer !== null || L.birds !== null)
                    ? (() => {
                          const day = 1 - night;
                          const Sh = L.shimmer;
                          const Bd = L.birds;
                          return {
                              shimmer: Sh !== null ? { amount: Sh.amount * day, height: Sh.height, speed: Sh.speed } : null,
                              birds:
                                  Bd !== null && Bd.count > 0
                                      ? {
                                            n: Math.round(Bd.count),
                                            near: box.wall + Bd.dist * 0.7,
                                            far: box.wall + Bd.dist * 1.5,
                                            low: Bd.height * 0.75,
                                            high: Bd.height * 1.25,
                                            size: Bd.size,
                                            speed: Bd.speed,
                                            haze: (Fg !== null ? fromHex(Fg.color) : [0.75, 0.82, 0.92]).map((x, i) => x * Math.max(0.3, outLight[i])),
                                        }
                                      : null,
                          };
                      })()
                    : null,
            // the dust floating in the hangar's light (26h, the hot sun's motes)
            motes: H !== null ? { n: Math.max(0, Math.round(H.motes)), bright: 1, color: [1, 0.86, 0.6].map((x, i) => x * inn[i]) } : null,
        });
    }

    // ---- the lobby equip show (31c2) ----
    // The owner's beam (2026-12-01): on Equip in the lobby's Combos window a dense deep-blue beam of light fills the platform's ring up
    // to the lamp ring and turns the tank into light; a phase skin builds up over the tank, the parts are swapped unseen under it, it
    // breaks apart at the boom, and the beam slides down and gives the new tank back; drawn by the lobby pass on the hangar's real rings:
    //   charge (CHARGE ms): a light laps the plate's edge once;
    //   rise (RISE ms): the beam rises from the plate to the lamp ring, dense deep blue from its start (owner 2026-12-02), easing in at
    //     the top; below its top the tank turns into light (a broken edge climbing it, its own light and shade kept in blues); the
    //     beam's light on the floor, the railings and the walls round it; the tank stretches a little;
    //   build (BUILD ms): the phase skin builds up over the tank from the bottom, a bright front climbing it (the way sci-fi shields
    //     and teleports are built: a hexagon grid with glowing edges and pulsing cells, electricity crawling over it, its outline lit),
    //     only on the tank and only inside the beam; only now the equip goes out (sent at the press, a new tank already loaded came in
    //     before anything covered it: live recording 2026-12-01), so the swap is never seen;
    //   wait: the skin shimmers until the game has swapped the parts (at least WAIT ms);
    //   boom (RELEASE ms): a flash, then the skin breaks apart cell by cell, each cell flaring as it goes; HOLD ms;
    //   down (DOWN ms): the beam's top slides back down, slowing as it goes, giving the new tank back from the top, and fades.
    // No rings on the plate at the hits, no lamps flaring (owner 2026-12-01), no glow round the tank (owner 2026-12-02: only on the
    // tank, only inside the beam). The boom comes once the game has answered and, when the answer changed the turret or the hull (or
    // a skin on them), the new one is in the scene: the game keeps the tank's hull and turret nodes and puts the new model inside them
    // (about 1.1 s after the answer), so what is inside them is watched (SWAP_WAIT ms at most after the answer, SETTLE ms after the
    // change); an answer with nothing changed booms the same tank. The tank's place cannot be moved (the game puts it back in every
    // update, live 2026-12-01), only its size: it only stretches a little as the beam rises (owner 2026-12-02).
    // Played SPEED times faster (players asked for speed, owner 2026-12-07: 3x was too fast, 1.5x): the show's beats (charge, rise, build, wait, release,
    // hold, down, other) and the beat numbers written in equipFrame, tankScale and equipStep are the owner's numbers divided by it;
    // the waits for the game (settle, swapWait), the longest show (most) and the camera's jolt stay in real time.
    const SPEED = 1.5;
    const SHOW = {
        charge: 250 / SPEED,
        rise: 400 / SPEED,
        build: 400 / SPEED,
        wait: 150 / SPEED,
        release: 420 / SPEED,
        hold: 100 / SPEED,
        down: 600 / SPEED,
        other: 300 / SPEED,
        settle: 150,
        swapWait: 2000,
        most: 8000,
    } as const;
    const COVER_AT = SHOW.charge + SHOW.rise;
    const SEND_AT = COVER_AT + SHOW.build;
    interface Show {
        readonly start: number;
        send: () => void;
        sentAt: number | null;
        relAt: number | null;
        downAt: number | null;
        report: KaspComboReport | null;
        reportAt: number;
        inside: Bag[] | null;
        changedAt: number | null;
        // the last lobby frame that stepped it
        stepAt: number;
    }
    let show: Show | null = null;
    // no lobby frame for this long: the lobby was left mid-show, which then ends quietly (never played on the way back)
    const SHOW_LOST_MS = 1500;
    function dropShow(S: Show): void {
        if (show !== S) return;
        show = null;
        beamSoundOff(0.3);
        busNow();
    }
    // what is inside the tank's hull and turret nodes (their children, three levels down), in order: a new model there is new objects
    function insideOf(s: Scene, n: KaspLobbyNames, p: KaspLobbyPassNames): Bag[] {
        const out: Bag[] = [];
        const walk = (node: Bag, depth: number): void => {
            const list = node[p.children];
            if (!isBag(list)) return;
            const count = invoke(list, p.size, []);
            if (typeof count !== 'number') return;
            for (let k = 0; k < count; k++) {
                const kid = invoke(list, p.at, [k]);
                if (!isBag(kid)) continue;
                out.push(kid);
                if (depth < 3) walk(kid, depth + 1);
            }
        };
        for (const node of tankNodes(s, n, p)) {
            out.push(node);
            walk(node, 0);
        }
        return out;
    }
    // the tank's hull and turret nodes, found by name under the world's scene root
    function tankNodes(s: Scene, n: KaspLobbyNames, p: KaspLobbyPassNames): Bag[] {
        const world = invoke(s.system, n.world, []);
        if (!isBag(world)) return [];
        const found: Bag[] = [];
        const walk = (node: Bag, depth: number): void => {
            const list = node[p.children];
            if (!isBag(list)) return;
            const count = invoke(list, p.size, []);
            if (typeof count !== 'number') return;
            for (let k = 0; k < count; k++) {
                const kid = invoke(list, p.at, [k]);
                if (!isBag(kid)) continue;
                const name = kid[p.nodeName];
                if (typeof name === 'string' && /^(hull|turret)$/i.test(name)) found.push(kid);
                else if (depth < 4) walk(kid, depth + 1);
            }
        };
        walk(bag(world, p.root), 0);
        return found;
    }
    const sameList = (a: readonly Bag[], b: readonly Bag[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

    // ---- the show's sound: the owner's recording (extension/sounds/equip-beam.ogg, credits in EQUIP-SOUNDS-CREDITS.txt) ----
    // One force-field sound for the whole show: its swell plays from the press (the beam rising, the skin building), its steady hum
    // through the wait (11 s of it, longer than any show), and at the boom it punches up for a moment, then powers down: its pitch
    // drops, its high sounds close off and it fades out as the beam goes down. Its own sound, made in the Equip click; the file is
    // read the first time the Combos window opens (equipPrepare). At the Lobby sounds slider's loudness (none at 0%), its peak
    // brought to the same level as the others, then set by BEAM_LEVEL.
    const BEAM_FILE = 'equip-beam.ogg';
    const BEAM_LEVEL = 0.75;
    let beamAudio: AudioContext | null = null;
    let beamBuffer: { readonly buf: AudioBuffer; readonly norm: number } | 'loading' | 'failed' | null = null;
    let beamVoice: { readonly source: AudioBufferSourceNode; readonly gain: GainNode; readonly tone: BiquadFilterNode } | null = null;
    function equipPrepare(): void {
        const base = document.documentElement.getAttribute('data-kasp-sounds-base');
        if (base === null || beamBuffer !== null || typeof AudioContext === 'undefined') return;
        try {
            beamAudio ??= new AudioContext();
        } catch {
            return;
        }
        beamBuffer = 'loading';
        loadBuffer(beamAudio, base, BEAM_FILE).then(
            (buf) => {
                let peak = 0;
                for (let ch = 0; ch < buf.numberOfChannels; ch++) {
                    const data = buf.getChannelData(ch);
                    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
                }
                beamBuffer = { buf, norm: 0.9 / (peak || 1) };
            },
            () => {
                beamBuffer = 'failed';
            },
        );
    }
    // at the press (inside the Equip click): the sound from its start
    function beamSoundOn(): void {
        beamSoundOff(0);
        const ctx = beamAudio;
        const b = beamBuffer;
        const volume = volumeNow();
        if (ctx === null || b === null || typeof b === 'string' || volume <= 0) return;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const source = ctx.createBufferSource();
        source.buffer = b.buf;
        const tone = ctx.createBiquadFilter();
        tone.type = 'lowpass';
        tone.frequency.value = 18000;
        const gain = ctx.createGain();
        gain.gain.value = b.norm * BEAM_LEVEL * volume;
        source.connect(tone).connect(gain).connect(ctx.destination);
        source.start();
        beamVoice = { source, gain, tone };
    }
    // at the boom: a short punch, then the power-down (pitch down, highs closing, fading out) over `fade` seconds
    function beamSoundBoom(fade: number): void {
        const v = beamVoice;
        const ctx = beamAudio;
        if (v === null || ctx === null) return;
        const t = ctx.currentTime;
        const level = v.gain.gain.value;
        v.gain.gain.cancelScheduledValues(t);
        v.gain.gain.setValueAtTime(level, t);
        v.gain.gain.linearRampToValueAtTime(level * 1.4, t + 0.06);
        v.gain.gain.linearRampToValueAtTime(level * 0.9, t + 0.2);
        v.gain.gain.linearRampToValueAtTime(0, t + fade);
        v.tone.frequency.setValueAtTime(18000, t + 0.06);
        v.tone.frequency.exponentialRampToValueAtTime(300, t + fade);
        v.source.playbackRate.setValueAtTime(1, t + 0.06);
        v.source.playbackRate.linearRampToValueAtTime(0.72, t + fade);
        v.source.stop(t + fade + 0.05);
        beamVoice = null;
    }
    // the show gone some other way: out in `fade` seconds
    function beamSoundOff(fade: number): void {
        const v = beamVoice;
        const ctx = beamAudio;
        beamVoice = null;
        if (v === null || ctx === null) return;
        const t = ctx.currentTime;
        v.gain.gain.cancelScheduledValues(t);
        v.gain.gain.setValueAtTime(v.gain.gain.value, t);
        v.gain.gain.linearRampToValueAtTime(0, t + Math.max(0.01, fade));
        v.source.stop(t + Math.max(0.01, fade) + 0.05);
    }

    // Whether a show can play now (the lobby drawn, the pass and the rings there); else the equip goes out at once with no show.
    function canShow(): boolean {
        const n = names;
        return n !== null && n.pass !== undefined && scene !== null && !broken && !passBroken && standard !== null && standard.rings !== null && performance.now() - lobbyTickAt < 250;
    }
    function startShow(equip: () => Promise<KaspComboReport>): Promise<KaspComboReport> {
        if (!canShow()) return equip();
        beamSoundOn();
        return new Promise<KaspComboReport>((resolve, reject) => {
            const S: Show = {
                start: performance.now(),
                send: () => {
                    if (S.sentAt !== null) return;
                    S.sentAt = performance.now();
                    equip().then(
                        (report) => {
                            S.report = report;
                            S.reportAt = performance.now();
                            resolve(report);
                        },
                        (error: unknown) => {
                            S.report = { ok: false, garage: 'not-loaded', cooldownMs: 0, parts: [] };
                            S.reportAt = performance.now();
                            reject(error instanceof Error ? error : new Error(String(error)));
                        },
                    );
                },
                sentAt: null,
                relAt: null,
                downAt: null,
                report: null,
                reportAt: 0,
                inside: null,
                changedAt: null,
                stepAt: performance.now(),
            };
            show = S;
            busNow();
            // the lobby's frames may stop (another screen): the equip goes out anyway, and the show (its sound) ends by its latest end
            feature.timeout(() => S.send(), SEND_AT + 400);
            feature.timeout(() => {
                if (performance.now() - S.stepAt > SHOW_LOST_MS) dropShow(S);
            }, SHOW.most + SHOW.release + SHOW.hold + SHOW.down + 500);
        });
    }
    function equipStep(s: Scene, n: KaspLobbyNames): void {
        const S = show;
        if (S === null) return;
        const now = performance.now();
        if (now - S.stepAt > SHOW_LOST_MS) {
            dropShow(S);
            return;
        }
        S.stepAt = now;
        const p = n.pass;
        const t = now - S.start;
        if (S.sentAt === null && t >= SEND_AT) {
            // the beam is solid: what is inside the tank's nodes now, then the equip
            if (p !== undefined) S.inside = insideOf(s, n, p);
            S.send();
        }
        if (p !== undefined && S.sentAt !== null && S.relAt === null && S.report !== null && S.changedAt === null) {
            const inside = insideOf(s, n, p);
            if (S.inside === null) S.inside = inside;
            else if (!sameList(S.inside, inside)) S.changedAt = now;
        }
        if (S.relAt === null && S.sentAt !== null && t >= SEND_AT + SHOW.wait && releaseNow(S, now)) {
            S.relAt = now;
            beamSoundBoom((SHOW.release + SHOW.hold + SHOW.down) / 1000);
            S.downAt = now + SHOW.release + SHOW.hold;
        }
        if (S.downAt !== null && now - S.downAt > SHOW.down + 250 / SPEED) {
            show = null;
            beamSoundOff(0.2);
            busNow();
        }
    }
    // whether the beam lets go now (the new parts are in, or nothing changed)
    function releaseNow(S: Show, now: number): boolean {
        if (now - S.start > SHOW.most) return true;
        const R = S.report;
        if (R === null) return false;
        const applied = R.parts.filter((q) => q.status === 'applied');
        if (applied.length === 0) return true;
        const model = applied.some((q) => ['hull', 'hullSkin', 'turret', 'turretSkin'].includes(q.slot));
        if (!model) return now - S.reportAt > SHOW.other;
        if (S.changedAt !== null) return now - S.changedAt > SHOW.settle;
        return now - S.reportAt > SHOW.swapWait;
    }
    // a number along timed keys (ms, value), eased between them
    function along(t: number, keys: ReadonlyArray<readonly [number, number]>): number {
        if (t <= keys[0][0]) return keys[0][1];
        for (let i = 1; i < keys.length; i++) {
            const [t1, v1] = keys[i];
            const [t0, v0] = keys[i - 1];
            if (t <= t1) return lerp(v0, v1, smooth01((t - t0) / (t1 - t0)));
        }
        return keys[keys.length - 1][1];
    }
    const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
    // the show's hit (the release), a time and a strength; none when the beam has come down and the light goes (owner 2026-12-02:
    // no movement at all at the end)
    function hits(S: Show): Array<{ readonly at: number; readonly k: number }> {
        const out: Array<{ readonly at: number; readonly k: number }> = [];
        if (S.relAt !== null) out.push({ at: S.relAt, k: 0.6 });
        return out;
    }
    // The camera's jolt at the hit (a short, fading bounce), added to the lobby's shot.
    function equipJolt(now: number): number {
        const S = show;
        if (S === null) return 0;
        let z = 0;
        for (const h of hits(S)) {
            const age = now - h.at;
            if (age >= 0 && age < 400) z += 2.5 * h.k * Math.exp(-age / 110) * Math.sin(age * 0.075);
        }
        return z;
    }
    function equipFrame(std: KaspLobbyStandard | null, pos: KaspLobbyVector, off: readonly number[]): KaspLobbyPassFrame['equip'] {
        const S = show;
        if (S === null || std === null || std.rings === null) return null;
        const R = std.rings;
        const now = performance.now();
        const t = now - S.start;
        const bottom = R.centre[2];
        const high = R.lamp[2];
        const d = S.downAt === null ? -1 : now - S.downAt;
        const landed = d < 0 ? -1 : d - SHOW.down;
        const g = S.relAt === null ? -1 : now - S.relAt;
        // the beam's top: up after the charge, easing in at the lamp ring; down after the release, slowing toward the plate
        const up = clamp01((t - SHOW.charge) / SHOW.rise);
        const down = clamp01(d / SHOW.down);
        const top = d < 0 ? lerp(bottom, high, 1 - Math.pow(1 - up, 3)) : lerp(high, bottom, 1 - Math.pow(1 - down, 2.2));
        const rising = t >= SHOW.charge && t < COVER_AT;
        const beam = t < SHOW.charge ? 0 : landed < 0 ? 1 : Math.max(0, 1 - landed / (300 / SPEED));
        const edge = rising || (d >= 0 && landed < 0) ? 1 : landed >= 0 ? 0 : 0.3;
        // the tank as light until the boom, then its own colours back at once
        const energy = t < SHOW.charge ? 0 : landed < 0 ? 1 : 0;
        // the phase skin: on once the beam covers the tank, its front climbing it; whole while the parts are swapped; broken apart
        // cell by cell at the boom
        const skin = g < 0 ? along(t, [[COVER_AT, 0], [COVER_AT + 150 / SPEED, 1]]) : along(g, [[0, 1], [SHOW.release, 1], [SHOW.release + 60 / SPEED, 0]]);
        const front = lerp(bottom - 10, bottom + 360, clamp01((t - COVER_AT) / SHOW.build));
        const broken = g < 0 ? 0 : along(g, [[0, 0], [80 / SPEED, 0], [SHOW.release, 1]]);
        const flash = g >= 0 ? Math.exp(-g / (120 / SPEED)) : 0;
        const share = clamp01((top - bottom) / Math.max(1, high - bottom));
        const light = 0.45 * share * beam + 0.25 * skin + flash * 0.5;
        // the lap round the plate's edge during the charge, starting on the side facing the camera; both edges lit while the beam
        // stands, out as it comes down (no flash at the landing)
        const from = Math.atan2(pos.y - (R.centre[1] + off[1]), pos.x - (R.centre[0] + off[0]));
        const trav = smooth01(clamp01(t / SHOW.charge)) * Math.PI * 2;
        const lapA = t < SHOW.charge ? Math.max(0, Math.min(1, t / (40 / SPEED), (SHOW.charge - t) / (30 / SPEED))) : 0;
        const rims = d < 0 ? along(t, [[0, 0], [SHOW.charge, 0.45]]) : 0.45 * (1 - smooth01(down));
        const size = tankScale(now);
        const drone = scene === null ? [0, 0, 0, 0] : droneKeep(scene);
        return {
            rings: R,
            b: [top, beam, edge, (now % 3600000) / 1000],
            e: [energy, flash, light, 0],
            l: [from + trav, lapA, trav, rims],
            k: [size === null ? 1 : size.xy, size === null ? 1 : size.z, 0, 0],
            o: [skin, front, broken, 0],
            drone: [drone[0], drone[1], drone[2], drone[3] > 0 ? 110 : 0],
        };
    }

    // ---- the show's sizes on the tank (31c2) ----
    // The tank's hull and turret nodes (found by name) stretched up a little while the beam rises, and back (taller, the width the
    // other way); nothing else (owner 2026-12-02: no squash, no pop, no bounce). Sizes only (the game puts the tank's places back in
    // every update, but leaves its sizes; it keeps the turret on the hull); written back exactly after it.
    function tankScale(now: number): { readonly xy: number; readonly z: number } | null {
        const S = show;
        if (S === null) return null;
        const t = now - S.start - SHOW.charge;
        if (t < 0 || t > SHOW.rise) return null;
        const z = along(t, [[0, 1], [140 / SPEED, 1.03], [SHOW.rise, 1]]);
        return { xy: 1 / Math.sqrt(z), z };
    }
    const sizeParts = new Map<Bag, KaspLobbyVector>();
    let sizeInfo = 'not played';
    function sizeStep(s: Scene, n: KaspLobbyNames): void {
        const z = tankScale(performance.now());
        if (sizeParts.size === 0 && (z === null || (z.xy === 1 && z.z === 1))) return;
        const p = n.pass;
        const M = window.__kaspShowroomModel;
        const putBack = (): void => {
            for (const [node, size] of sizeParts) {
                try {
                    if (M !== undefined) writeVector(bag(node, M.size), n, size);
                } catch {
                    // that part is gone
                }
            }
            sizeParts.clear();
        };
        if (p === undefined || M === undefined || M.turn !== n.rotation) {
            sizeInfo = 'off: the node names are not known';
            putBack();
            return;
        }
        if (z === null) {
            putBack();
            return;
        }
        const nodes = tankNodes(s, n, p);
        for (const node of nodes) {
            if (!sizeParts.has(node)) sizeParts.set(node, readVector(bag(node, M.size), n));
            const o = sizeParts.get(node);
            if (o !== undefined) writeVector(bag(node, M.size), n, { x: o.x * z.xy, y: o.y * z.xy, z: o.z * z.z });
        }
        sizeInfo = `${nodes.length} parts: ${nodes.map((node) => String(node[p.nodeName])).join(', ')}`;
    }

    // Right after the game's own picture: our pass, for the lobby world's camera only, in a tick where the lobby frame came through.
    function afterPicture(camera: unknown): void {
        const n = names;
        const s = scene;
        const ps = passScene;
        if (n === null || n.pass === undefined || s === null || ps === null || passBroken || broken || gameOwn) return;
        mark('first picture');
        // the hangar not in the scene yet: the game's picture as it is. Our stages painted the outside's colours over it, a dark blue
        // background until the hangar was found (guarded for the 2027 square's looks only until 2026-12-23). A square look also waits
        // for its square.
        if (!ps.found || (ps.square === null && look.square != null)) return;
        const p = n.pass;
        try {
            const world = invoke(s.system, n.world, []);
            if (!isBag(world) || camera !== world[p.worldCamera] || !isBag(camera)) return;
            lobbyTicked = false;
            const vp = camera[p.viewProjection];
            if (!(vp instanceof Float32Array) || vp.length !== 16) throw new Error(p.viewProjection);
            const pos = readVector(bag(camera, p.position), n);
            const pass = passGpu(s, p);
            if (pass === null) return;
            if (ps.square !== null) pass.drawSquare(buildSquareFrame(vp, pos, ps.square, s, ps.box));
            else pass.draw(buildFrame(vp, pos, ps));
            passFrames++;
            mark('first picture with the look');
            if (soonFor !== pass) {
                soonFor = pass;
                feature.timeout(soonStep, SOON_AFTER_MS);
            }
        } catch {
            stopPass();
        }
    }

    // ---- the drone's flight (26c) and its roast bubble (26d step 11): lobby_drone.ts (F-85), made once here ----
    const wrapAngle = (a: number): number => {
        let v = a;
        while (v > Math.PI) v -= 2 * Math.PI;
        while (v < -Math.PI) v += 2 * Math.PI;
        return v;
    };
    const droneApi: KaspLobbyDroneApi | null = (() => {
        try {
            return (
                kaspLobbyDroneMaker({
                    DEG,
                    isBag,
                    bag,
                    num,
                    readVector,
                    writeVector,
                    wrapAngle,
                    names: () => names,
                    scene: () => scene,
                    broken: () => broken,
                    // the waiting room still fading in (the hangar still on the screen): the drone waits where it stopped
                    roomComing: () => kaspSearch.room && searchFx.roomGo < 1,
                }) ?? null
            );
        } catch {
            return null;
        }
    })();

    // Called by hangar_files.ts as soon as the game has asked for its hangar (during the loading screen): the hangar model and the
    // night pictures are read then, so they are ready when the lobby first shows (they were started by the first lobby picture).
    function prepare(): void {
        if (names === null || names.pass === undefined || passBroken) return;
        ensureStandard();
        ensureSky();
    }

    function start(found: KaspLobbyNames): void {
        if (names !== null) return;
        names = Object.freeze({ ...found, shadowFields: Object.freeze([...found.shadowFields]) });
        feature.listen<MouseEvent>(
            window,
            'mousemove',
            (event) => {
                mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
                mouse.y = (event.clientY / window.innerHeight) * 2 - 1;
            },
            { passive: true },
        );
        // away from the lobby itself only: from the garage or a battle, the lobby comes up later as always
        feature.listen(document, 'visibilitychange', () => {
            if (document.hidden && performance.now() - lobbyTickAt < LOBBY_TICK_MS) leftTab = true;
        });
    }

    // Switched off: a show still waiting sends its equip now (its timers are gone, so it would wait for ever) and ends with its sound;
    // the lobby's sounds stop; a new graphics context of the game gets no programs any more, and those built early are put away. The
    // box has taken its listeners, timers and observer away.
    feature.onOff(() => {
        const S = show;
        if (S !== null) {
            S.send();
            dropShow(S);
        }
        sound.ctx?.suspend().catch(() => {});
        const graphics = window.__kaspGraphics;
        if (graphics !== undefined) graphics.made = () => {};
        dropWarmed(null);
    });

    window.__kaspLobby = {
        start: feature.guard(start),
        prepare: feature.guard(prepare),
        removesPart,
        removedTag,
        frame: feature.guard(frame),
        tune: feature.hook(tune, () => 'off'),
        // for the tuning panel: every look's preset (each group's shape) and the camera
        get looks() {
            return LOOKS;
        },
        get pose() {
            return POSE;
        },
        drone: feature.guard((system: unknown): void => droneApi?.drone(system)),
        // off or broken: the equip goes out at once, with no show (the game's own answer)
        equipShow: feature.hook(startShow, (equip: () => Promise<KaspComboReport>) => equip()),
        equipPrepare: feature.guard(equipPrepare),
        get frames() {
            return frames;
        },
        get game() {
            return scene === null ? null : scene.record;
        },
        get state() {
            return Object.freeze({
                ...state,
                bound: scene !== null,
                broken,
                ...(droneApi?.debug() ?? { drone: 'no lobby_drone.js' }),
                passFrames,
                passBroken,
                passParts: passScene === null ? 0 : passScene.parts.length,
                square: passScene === null ? null : passScene.square,
                squareModel: kaspSquareModel.last(),
                hangarModel: standard !== null ? 'ready' : standardState,
                rings: standard === null ? null : standard.rings,
                equipSizes: sizeInfo,
                look: gameOwn ? 'game' : look === LOOKS[lookName] ? lookName : lookName + ' (tuned)',
                loading: { ...loading },
                pictures: [...picturesMade],
                nightPictures: nightPics !== null ? `ready in ${nightMs} ms` : nightState,
                lensPictures: lensAsset !== null ? 'ready' : lensState,
                greySky: skyAsset !== null ? `ready in ${skyMs} ms` : skyState,
                sounds: sound.state,
                soundLevels: Object.fromEntries([...sound.loops].map(([k, v]) => [k, v.gain.gain.value])),
                rainHiss: sound.rain === null ? null : sound.rain.gain.value,
                strikes: STORM.strikes,
                boltPicture: STORM.bolt !== null,
                thunder: thunder.state,
                thunders: thunder.played,
                barks: sound.barks,
                search: { ...kaspSearch },
                searchFx: { ...searchFx },
                siren: sirenWhy,
                sirenPass: gpu === null ? 'no pass' : gpu.siren(),
                latePrograms: gpu === null ? [] : [...gpu.late()],
            });
        },
    };
});
