// MAIN-world content script: the lobby's picture pass (build-plan 26f, see blueprint/context/lobby-restyle-research.md). After the
// game has drawn its whole lobby picture, src/modules/lobby/lobby.ts calls this pass's draw with one frame object, and the pass draws over
// the game's picture with the game's own GL context, reading the game's depth, so what it adds sits behind the tank and the drone
// where it should. It is the lobby probe's own pass (v1.87), ported as it is: the shaders are its text, the stages keep its numbers
// and its order (0a ... 4), and the game's GL state is saved first and put back exactly after, whatever happens. A later lobby
// part fills its own stage without moving the others. 26f1: the depth copy, stage 1 (the time of day colour), stage 1a (the
// hangar floor carried into the road outside) and stage 2 (the atmosphere: the sun's glow; fog, snow on the ground, stars, clouds,
// lightning come with their looks). It also reads the game's own hangar model (the 3ds file of the game's hangar folder, through
// window.fetch, so hangar_files.ts answers it) into triangle lists and pictures. Nothing here spells a game name; nothing is printed.
import { kaspHangarPictures } from './hangar_files';
import type { SquareDay, SquareFog, SquareGround, SquareLamps, SquareMoon, SquareSnow, SquareStars, SquareTwinkle, SquareWindows } from './lobby_presets';

// The lobby's picture pass (build-plan 26f, src/modules/lobby/lobby_pass.ts), driven by src/modules/lobby/lobby.ts.
// A triangle list of one object and one material of a hangar model, with its picture's file name and address; mode 2 = see-through,
// 1 = cut out, 0 = solid.
export interface KaspLobbyBatch {
    readonly name: string;
    readonly pic: string;
    readonly url: string;
    readonly pos: Float32Array;
    readonly uv: Float32Array;
    readonly mode: number;
}

// Pieces of a hangar model and their pictures; back / fwd = how far inside and outside the door a ground's top view reaches.
export interface KaspLobbyAsset {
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
export interface KaspLobbySeason {
    readonly asset: KaspLobbyAsset;
    readonly ground: KaspLobbyAsset;
}

// The Halloween hangar's pumpkins (26k) and a candle point in each.
export interface KaspLobbyPumpkins {
    readonly asset: KaspLobbyAsset;
    readonly candles: ReadonlyArray<readonly number[]>;
}

// The lowest and highest corner of a piece (x, y, z).
export interface KaspLobbyBounds {
    readonly lo: readonly number[];
    readonly hi: readonly number[];
}

// The Christmas hangar's two trees (26l) and how far each reaches.
export interface KaspLobbyTrees {
    readonly pine: KaspLobbyAsset;
    readonly pineBig: KaspLobbyAsset;
    readonly bounds: { readonly pine: KaspLobbyBounds; readonly pineBig: KaspLobbyBounds };
}

// The Christmas hangar's own fireplace (the probe's v1.88 ensureXmFire): pieces of its room taken by area, at their own places in that
// room (the fireplace's back middle on the floor is pivot): the fireplace with its chimney, the log pile beside it, the rug in front.
export interface KaspLobbyFireplace {
    readonly fire: KaspLobbyAsset;
    readonly logs: KaspLobbyAsset;
    readonly rug: KaspLobbyAsset;
    readonly pivot: readonly number[];
}

// Small glowing points (26l): where each is (x, y, z, its colour and phase), how many, how bright, how fast they twinkle.
export interface KaspLobbyBulbs {
    readonly pts: Float32Array;
    readonly n: number;
    readonly bright: number;
    readonly blink: number;
}

// The game's own hangar: its room and floor, and the road's flat ground just outside the door.
export interface KaspLobbyStandard {
    readonly std: KaspLobbyAsset;
    readonly ground: KaspLobbyAsset;
    // A point just under each ring lamp's lens (26f2).
    readonly lamps: ReadonlyArray<readonly number[]>;
    // The platform's and the lamp ring's measures for the lobby equip show (31c2); null when the model lacks one of them.
    readonly rings: KaspLobbyRings | null;
    // The real mirror: the whole town (bg0), the game's own sky mesh, and the street's height in the model's units (the
    // area-weighted middle height of the road's flat ground), for the wet street's flipped copy.
    readonly town: KaspLobbyAsset;
    readonly sky: KaspLobbyAsset | null;
    readonly streetZ: number;
}

// One frame of the lobby equip show (31c2, lobby.ts for lobby_pass.ts), in the model's units: the rings, b = (the beam's top, how
// strong it is, the edge's light, the time in seconds), e = (the tank's light, the flash, the beam's light on the hangar, 0), l = (the
// lap's head angle, its strength, how far round it has gone, both edges' light), k = (the tank's size across, up, 0, 0), o = (the
// phase skin, its building front's height, how far it has broken apart, 0), drone = the drone's ball (world place, radius; radius 0 =
// none).
export interface KaspLobbyEquipShow {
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
export interface KaspLobbyRings {
    readonly centre: readonly [number, number, number];
    readonly plate: number;
    readonly band: number;
    readonly lamp: readonly [number, number, number, number];
}

// The street side of the hangar: o = outward from the door, l = sideways, wall = the door line along o, the ground, the top of the
// town (sky above it), where the sky backdrop begins along o (skyNear) and the room's top (skyLow).
export interface KaspLobbyBox {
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
export interface KaspLobbyRain {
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
export interface KaspLobbyFloorMix {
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
export interface KaspLobbyAtmos {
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
export interface KaspLobbySiren {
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
export interface KaspLobbyRoom {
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

export interface KaspLobbyPassFrame {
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
export interface KaspLobbyWet {
    readonly amount: number;
    readonly depth: number;
    readonly puddles: number;
    readonly shine: number;
    readonly rings: number;
    readonly floorZ: number;
    readonly lim: readonly number[];
    readonly sky: readonly number[];
    readonly flash: number;
    // The real mirror: the pieces drawn flipped under the street (town, sky) and under the floor (room, town, sky); streetZ in
    // the model's units; null = the old screen mirror only.
    readonly mirror: {
        readonly town: KaspLobbyAsset;
        readonly room: KaspLobbyAsset;
        readonly sky: KaspLobbyAsset | null;
        readonly streetZ: number;
    } | null;
}

// n drops along the door's top edge (top) at `at` along o, across span; g = gravity; ground = the floor's top; splash = the rings.
export interface KaspLobbyDrips {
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

export interface KaspLobbyStreetLights {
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
export interface KaspLobbyFogExtras {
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

export interface KaspLobbyNightExtras {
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

export interface KaspLobbyDayExtras {
    readonly clouds: { readonly amount: number; readonly cover: number; readonly size: number; readonly speed: number; readonly color: readonly number[]; readonly shade: readonly number[] } | null;
    // n leaves; P = place and size, A = length axis and kind, B = width axis and hue (4 numbers each, 64 slots)
    readonly leaves: { readonly n: number; readonly P: Float32Array; readonly A: Float32Array; readonly B: Float32Array; readonly size: number; readonly ground: number; readonly floor: number; readonly light: readonly number[]; readonly sun: readonly number[] } | null;
}

// The New Year 2027 square's frame (46a step 2b): an open town square, not a room, so none of the stages above run there; only its
// own short list does (drawSquare).
export interface KaspLobbySquareFrame {
    readonly vp: Float32Array;
    readonly cam: readonly number[];
    readonly time: number;
    // The falling snow, n flakes all inside the camera's view: eye = where the view starts (the camera's resting place, so the snow
    // does not move with the camera's sway), o = the view's direction along the ground, l = to the screen's right, tan = how wide
    // (across, per unit out) and how high (the view's top edge's rise per unit out) the view opens, ground and top = the flakes'
    // lowest and highest heights, reach = how far out they fall; speed in units a second; drift, gust, sway and the rest as the snowy
    // looks' flakes; shape = the square's own numbers (SquareSnow in lobby_presets.ts: where they start, how they share out, the
    // close-up and far ones, sizes, colour), tan already widened by its widen.
    readonly snow: {
        readonly n: number;
        readonly speed: number;
        readonly size: number;
        readonly sway: number;
        readonly bright: number;
        readonly drift: number;
        readonly gust: number;
        readonly eye: readonly number[];
        readonly o: readonly number[];
        readonly l: readonly number[];
        readonly tan: readonly number[];
        readonly ground: number;
        readonly top: number;
        readonly reach: number;
        readonly shape: SquareSnow;
    } | null;
    // The snow on the ground (2c): look = its numbers (SquareGround in lobby_presets.ts), loose = how thick the loose snow is now (its
    // gust already in), drift = its travel along l (the snow's own drift), l = the wind's way along the ground (the view's right),
    // floor = the ground's height, tanV = the view's half height per unit out (a pixel's size far away).
    readonly ground: {
        readonly look: SquareGround;
        readonly loose: number;
        readonly drift: number;
        readonly l: readonly number[];
        readonly floor: number;
        readonly tanV: number;
    } | null;
    // The fog (2d): look = its numbers (SquareFog in lobby_presets.ts), floor = the ground's height, l = the view's right (its drift's
    // way).
    readonly fog: {
        readonly look: SquareFog;
        readonly floor: number;
        readonly l: readonly number[];
    } | null;
    // The street lamps (2e): look = their numbers (SquareLamps in lobby_presets.ts), at = the light points (x, y, z each, at most
    // four; a lamp switched off has none), fog = the low fog's amount now (0 without fog), for the halos' extra glow, tank = the tank's
    // plate (its middle x, y and its top), or empty when the model has none (no tank zone then).
    readonly lamps: {
        readonly look: SquareLamps;
        readonly at: readonly number[];
        readonly fog: number;
        readonly tank: readonly number[];
        // the lamps' glass globes drawn unlit (x, y, z, radius each, square_model.ts; empty when the look leaves them to the game)
        readonly globes: readonly number[];
    } | null;
    // The festive lights (2f): each kind switched on, its numbers (SquareTwinkle in lobby_presets.ts) and its lights (x, y, z, size
    // each, square_model.ts).
    readonly festive: ReadonlyArray<{ readonly look: SquareTwinkle; readonly pts: Float32Array }>;
    // The lit windows (2g): look = their numbers (SquareWindows in lobby_presets.ts), n windows (square_model.ts), 16 numbers each in
    // data: the glass's middle x, y, z and how lit it is now (0 = dark, 1 = lit); half its width along the glass (x, y, z, 0); half
    // its height up the glass (x, y, z, 0); the way it faces out of the house (x, y, z, 0).
    readonly windows: { readonly look: SquareWindows; readonly n: number; readonly data: Float32Array } | null;
    // The night sky (2h): skyAt = a pixel farther than this is the sky; stars and moon = their numbers (lobby_presets.ts) or null
    // (off); moons = each painted moon's middle and radius (square_model.ts); meteor = the shooting star now (a and b = where it flies
    // from and to: the way round from x (radians) and the height over the horizon (radians); t = how far along, 0 to 1; length = its
    // trail's share of the path; width in radians; bright already faded in and out; color) or null.
    readonly sky: {
        readonly skyAt: number;
        readonly stars: SquareStars | null;
        readonly moon: SquareMoon | null;
        readonly moons: Float32Array;
        readonly meteor: {
            readonly a: readonly number[];
            readonly b: readonly number[];
            readonly t: number;
            readonly length: number;
            readonly width: number;
            readonly bright: number;
            readonly color: readonly number[];
        } | null;
    } | null;
    // The day (2i): look = its numbers (SquareDay in lobby_presets.ts), pic = the day sky picture (null while it loads: the day light
    // still drawn), tris = the sky panels' triangles (square_model.ts, 20 numbers each), skyAt = where the sky starts; null = the night.
    readonly day: { readonly look: SquareDay; readonly pic: ImageBitmap | null; readonly tris: Float32Array; readonly skyAt: number } | null;
    // The battle search's waiting room, the launch lift, as on the normal hangar (the same frame and stage), or null (not searching).
    // Once it is all in, lobby.ts sends none of the square's own stages, only the lift.
    readonly room: KaspLobbyRoom | null;
}

// One pass per GL context; draw throws when a stage breaks (the game's GL state is put back first).
export interface KaspLobbyGpu {
    // whether its programs are done (wait: check them now whatever it takes); draw and drawSquare only after it said true
    readonly ready: (wait: boolean) => boolean;
    readonly draw: (frame: KaspLobbyPassFrame) => void;
    // the New Year 2027 square's own stages (46a step 2b), in place of draw
    readonly drawSquare: (frame: KaspLobbySquareFrame) => void;
    readonly dispose: () => void;
    // For the owner's console checks (26d step 9): the emergency lights' program (made, or why not) and how often they were drawn.
    readonly siren: () => { readonly program: string; readonly drawn: number };
}

interface KaspLobbyPassApi {
    readonly make: (gl: WebGL2RenderingContext) => KaspLobbyGpu;
    readonly loadStandard: (folder: string) => Promise<KaspLobbyStandard>;
    // pause: the caller's box pause (lobby.ts's feature.sleep), a breath for the page while a picture is made
    readonly nightPictures: (asset: KaspLobbyAsset, pause: (ms: number) => Promise<void>) => Promise<ReadonlyMap<string, ImageBitmap>>;
    // The Halloween hangar's lamp heads round the ring lamps' spots and their light cones (26f4c), from the extension's hangars/ folder.
    readonly loadFixtures: (base: string, lamps: ReadonlyArray<readonly number[]>) => Promise<KaspLobbyAsset>;
    // The overcast (26g1): the ring lamp lenses' factor picture, and the game's sky mesh with its picture greyed (saved once made).
    readonly lensPictures: (asset: KaspLobbyAsset) => Promise<ReadonlyMap<string, ImageBitmap>>;
    readonly loadSky: (
        folder: string,
        grey: { readonly amount: number; readonly contrast: number; readonly tint: readonly number[] },
        pause: (ms: number) => Promise<void>,
    ) => Promise<KaspLobbyAsset>;
    // A seasonal outside and the Halloween pumpkins (26k), from the extension's hangars/ folder.
    readonly loadSeason: (base: string, season: string) => Promise<KaspLobbySeason>;
    readonly loadPumpkins: (base: string) => Promise<KaspLobbyPumpkins>;
    // The Christmas hangar's two trees (26l), from the extension's hangars/ folder.
    readonly loadTrees: (base: string) => Promise<KaspLobbyTrees>;
    // The Christmas hangar's own fireplace (26l), from the extension's hangars/ folder.
    readonly loadFireplace: (base: string) => Promise<KaspLobbyFireplace>;
}

export const kaspLobbyPass: KaspLobbyPassApi = (function () {
    'use strict';

    // ---- the shaders, the probe's own text ----
    const HASH_GLSL = "uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}\nfloat rnd(uint k){return float(pcg(k))*(1.0/4294967296.0);}\n";
    const FULL_VS = "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}";
    const DEPTH_GLSL = `precision highp float;precision highp int;
uniform highp sampler2D uDepth;uniform mat4 uInv;uniform vec3 uCam;uniform vec2 uViewport;uniform float uWall,uDoorIn,uDoorOut;uniform vec2 uOut;
${HASH_GLSL}
float h3(ivec3 q){return rnd(uint(q.x+70000)*73856093u^uint(q.y+70000)*19349663u^uint(q.z+70000)*83492791u);}
float noise3(vec3 x){ivec3 i=ivec3(floor(x));vec3 f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+ivec3(1,0,0)),f.x),mix(h3(i+ivec3(0,1,0)),h3(i+ivec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+ivec3(0,0,1)),h3(i+ivec3(1,0,1)),f.x),mix(h3(i+ivec3(0,1,1)),h3(i+ivec3(1,1,1)),f.x),f.y),f.z);}
struct Px{float d;vec3 p;vec3 dir;float dist;bool outside;float k;};
// k = how much "outside" a pixel is: 0 deep in the hangar, rising smoothly across the doorway, 1 out on the street (no hard line)
Px look(){Px r;r.d=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r;vec2 n=gl_FragCoord.xy/uViewport*2.-1.;
 vec4 w=uInv*vec4(n,r.d*2.-1.,1.);r.p=w.xyz/w.w;
 vec4 a=uInv*vec4(n,-1.,1.),b=uInv*vec4(n,1.,1.);r.dir=normalize(b.xyz/b.w-a.xyz/a.w);
 r.dist=r.d>=.99999?1e9:distance(r.p,uCam);
 float s=dot(r.p.xy,uOut);
 r.outside=r.d>=.99999||s>uWall+5.;
 r.k=r.d>=.99999?1.:smoothstep(uWall-uDoorIn,uWall+uDoorOut,s);return r;}
// one star field for the whole sky (owner 2026-11-21: more stars, more glow): a star in about 6 % of the cells (1/260 rad), a sharp
// core and a soft halo; the 3 x 3 cells round the pixel are read so a halo is never cut at a cell's edge
float starAt(vec3 dir,float t){vec2 sp=vec2(atan(dir.y,dir.x)*260.,dir.z*260.);vec2 c0=floor(sp);float sum=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=c0+vec2(float(i),float(j));
  uint k=uint(int(c.x)+70000)*73856093u^uint(int(c.y)+70000)*19349663u;
  if(rnd(k)<=.94)continue;
  vec2 ctr=c+.5+.35*(vec2(rnd(k+1u),rnd(k+2u))-.5);float r=length(sp-ctr);
  float tw=.6+.4*sin(t*(1.5+rnd(k+3u)*3.)+rnd(k+4u)*6.28);
  sum+=tw*(exp(-r*r*30.)*1.5+exp(-r*r*4.)*.35)*(.4+.6*rnd(k+5u));}
 return sum;}
`;
    const GRADE_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec3 uIn,uHor,uZen;out vec4 o;
void main(){Px x=look();vec3 out_=mix(uHor,uZen,smoothstep(-.02,.35,x.dir.z));o=vec4(mix(uIn,out_,x.k),1.);}`;
    const ATMOS_FS = `#version 300 es
${DEPTH_GLSL}
uniform float uTime,uStars,uFog,uFogStart,uFogHeight,uFogMove,uCover,uGlow,uGroundZ,uSkyZ,uSkyNear,uSkyLow,uZones,uCloud,uCloudK,uCloudSpeed,uFlash,uBolt,uSpark;
uniform vec3 uFogCol,uSunDir,uSunCol,uCoverCol,uCloudCol,uFlashCol;uniform float uCoverThick;uniform vec2 uLatD;uniform sampler2D uBoltTex;out vec4 o;
vec3 posAt(ivec2 q){q=clamp(q,ivec2(0),ivec2(uViewport)-1);float d=texelFetch(uDepth,q,0).r;vec2 n=(vec2(q)+.5)/uViewport*2.-1.;vec4 w=uInv*vec4(n,d*2.-1.,1.);return w.xyz/w.w;}
void main(){
 Px x=look();
 bool sky=x.outside&&(x.d>=.99999||x.p.z>uSkyZ||(dot(x.p.xy,uOut)>uSkyNear-60.&&x.p.z>uSkyLow));
 vec4 acc=vec4(0.);
 // v1.49: the old snow pattern, but near the door the pattern itself is lowered BEFORE it is turned into patches (not the patches faded
 // or cut after): a patch near the entrance narrows and ends with its own soft ragged edge like everywhere else, never a straight cut.
 // At the door line (uWall + 5) the lowering is more than the pattern can ever reach, so no snow touches the entrance; it eases off over
 // 300 units, about as slowly as the pattern itself changes, so the patch edges there stay wavy, not lined up with the door.
 // Owner fix 2026-11-22 (jagged steps on the sidewalk's ends in the snowy looks): the surface's facing is found per pixel from its four
 // neighbours (on each axis the one on the same surface, the smaller jump), not from the 2 x 2 block derivatives that mixed two surfaces
 // at an edge; snow fades in over a slope range (.65 to .8) instead of a hard cut at .7; and on a real edge (a neighbour far off in
 // depth) it is halved, as the game's own smoothed edges.
 if(uCover>0.&&!sky&&x.d<.99999){
  ivec2 q=ivec2(gl_FragCoord.xy);
  vec3 pl=posAt(q-ivec2(1,0)),pr=posAt(q+ivec2(1,0)),pd=posAt(q-ivec2(0,1)),pu=posAt(q+ivec2(0,1));
  float el=distance(x.p,pl),er=distance(pr,x.p),ed=distance(x.p,pd),eu=distance(pu,x.p);
  // at the picture's edge the clamped neighbour is the pixel itself (0): the other side is used
  if(el<=0.)el=er;if(er<=0.)er=el;if(ed<=0.)ed=eu;if(eu<=0.)eu=ed;
  vec3 n=cross(er<el||x.p==pl?pr-x.p:x.p-pl,eu<ed||x.p==pd?pu-x.p:x.p-pd);
  float flat_=abs(n.z)/max(length(n),.00001);
  float edge=smoothstep(2.,6.,max(max(el,er)/max(min(el,er),.001),max(ed,eu)/max(min(ed,eu),.001)));
  float ramp=smoothstep(.65,.8,flat_)*(1.-.5*edge);
  if(ramp>0.){
  float nn=noise3(vec3(x.p.xy/180.,0.))*.65+noise3(vec3(x.p.xy/45.,3.))*.35;
  float push=1.6*(1.-smoothstep(uWall+5.,uWall+305.,dot(x.p.xy,uOut)));
  float c=smoothstep(1.-uCover,1.-uCover+.18,nn*(.75+.25*flat_)+uCover*.35-push)*(1.-smoothstep(4000.,9000.,x.dist))*.92;
  c=min(1.,c*uCoverThick)*ramp;acc=vec4(uCoverCol*c,c);
  if(uSpark>0.&&c>.25){vec2 cl=floor(x.p.xy/22.);uint kk=uint(int(cl.x)+70000)*73856093u^uint(int(cl.y)+70000)*19349663u;
   float tw=pow(max(0.,sin(uTime*(1.2+rnd(kk+1u)*3.)+rnd(kk+2u)*6.28)),10.);
   acc.rgb+=vec3(1.,.98,.92)*step(.965,rnd(kk))*tw*uSpark*c*(1.-smoothstep(2000.,7000.,x.dist));}}}
 // fogF = how much fog covers this pixel; the stars below shine only through what it leaves (owner 2026-11-21: on the foggy night the
 // stars, added after the fog, made the upper sky look clear)
 float fogF=0.;
 if(uFog>0.&&x.k>.001){
  float hz=sky?.25:exp(-max(x.p.z-uGroundZ,0.)/max(uFogHeight,1.));
  float mv=noise3(vec3(x.p.xy*.0005+vec2(uTime*uFogMove*.03,0.),x.p.z*.0008+uTime*uFogMove*.01));
  float f=sky?min(1.,uFog*.85):1.-exp(-max(x.dist-uFogStart,0.)*uFog*.00045*mix(.35,1.,hz)*mix(.55,1.45,mv));
  f*=x.k;fogF=f;
  acc=vec4(uFogCol*f,f)+acc*(1.-f);}
 // the sun's glare is seen by the camera over the whole picture (a lens glow), so it does not stop at the doorway; the sun's disc only in the sky
 float s=max(dot(x.dir,uSunDir),0.);
 acc.rgb+=uSunCol*uGlow*((sky?pow(s,900.)*2.5:0.)+(pow(s,60.)*.35+pow(s,8.)*.12)*mix(.55,1.,x.k));
 if(uStars>0.&&sky)acc.rgb+=vec3(.9,.95,1.)*uStars*starAt(x.dir,uTime)*(1.-fogF);
 // the overcast sky: grey cloud over the blue sky (a flat cloud layer seen from below, drifting; lighter toward the horizon)
 if(uCloud>0.&&sky){
  vec2 q=x.dir.xy/(max(x.dir.z,0.)+.32)*.9+vec2(uTime*uCloudSpeed*.02,0.);
  float cn=noise3(vec3(q*1.6,0.))*.55+noise3(vec3(q*3.4,7.))*.3+noise3(vec3(q*7.,3.))*.15;
  vec3 cc=uCloudCol*mix(1.,.55+.9*cn,uCloudK)*mix(1.15,.85,smoothstep(0.,.9,x.dir.z));
  acc=vec4(cc*uCloud,uCloud)+acc*(1.-uCloud);}
 // lightning: the whole picture lit by the flash (the sky most, the street a lot, the hangar a little), and the bolt drawn in the sky by direction
 if(uFlash>0.){
  acc.rgb+=uFlashCol*uFlash*(sky?.45:mix(.5,.8,x.k));
 }
 if(uZones>0.){vec3 z=sky?vec3(0.,0.,1.):mix(vec3(0.,1.,0.),vec3(1.,0.,0.),x.k);acc=vec4(z*.35,.35)+acc*.65;}
 o=acc;}`;
    const MESH_VS = `#version 300 es
precision highp float;
in vec3 aP;in vec2 aT;uniform mat4 uVP;uniform vec3 uOff,uXt;uniform vec4 uXr;uniform float uXs;out vec2 vT;
void main(){vT=aT;vec3 p=vec3(mat2(uXr.x,uXr.y,uXr.z,uXr.w)*aP.xy*uXs,aP.z*uXs)+uXt;gl_Position=uVP*vec4(p+uOff,1.);}`;
    const MESH_FS = `#version 300 es
precision highp float;
in vec2 vT;uniform sampler2D uTex;uniform int uMode;uniform float uBright,uAmt,uAlpha;out vec4 o;
void main(){vec4 c=texture(uTex,vT);
 if(uMode==0){o=vec4(c.rgb*uBright,uAlpha);return;}
 if(uMode==1){if(c.a<.5)discard;o=vec4(c.rgb*uBright,uAlpha);return;}
 if(uMode==2){o=vec4(c.rgb*uBright*c.a*uAlpha,c.a*uAlpha);return;}
 if(uMode==4){float e=smoothstep(.62,.85,c.g)*smoothstep(.8,.95,c.r)*(1.-smoothstep(.35,.55,c.b));o=vec4(vec3(1.,.62,.2)*e*uAmt,0.);return;}
 o=vec4(mix(vec3(1.),c.rgb,uAmt),1.);}`;
    // 31c2: the lobby equip show, the owner's beam (lobby_combos.ts's Equip; lobby.ts runs its phases), on the hangar's real rings
    // (findRings), each part where it really is by the picture's depth. Two draws:
    //  uMode 0, light (multiplied, like real light on the surfaces): the beam's light on everything round it, falling off with the
    //    distance out of its wall, more on surfaces facing it;
    //  uMode 1, over the picture (premultiplied): the tank turned into light below the beam's top, its own light and shade kept (read
    //    from a copy of the picture, uCol) in deep blues, bands running up it, a thin broken edge where it turns; over it, while the
    //    parts are swapped, its phase skin (the way sci-fi shields and teleports are built: a hexagon grid with crisp glowing edges
    //    and pulsing cells, electricity crawling over it, its outline lit, built up from the bottom with a bright leading edge, broken
    //    apart cell by cell at the boom, the cells simply going), only on the tank and only inside the beam; the beam itself,
    //    dense deep blue from its start (owner 2026-12-02: no see-through layer), thicker the longer the view's way through it, so its
    //    border fades by itself, strands rising on its wall, its inner threads only up to the tank's height, a thin ring at its top;
    //    on the plate the lap, both edges and its glow.
    // No stair steps: a surface's facing is taken from its neighbour on the same surface, the tank's light is softened over the pixel
    // and its four neighbours, and the skin's lines are cut one pixel soft (worked out with no branch, so fwidth is known).
    // "The tank" is every surface over the plate within the longest barrel's reach (560 from the middle, 330 high), leaving out the
    // platform's railings and the drone (a ball round it).
    // uC = the plate's middle and top, uRims = how far the plate and the band round it reach, uLR = the lamp ring (middle, height,
    // radius), uB = (the beam's top, how strong it is, the edge's light, the time), uE = (the tank's light, the flash, the beam's light
    // on the hangar), uL = (the lap's head angle, its strength, how far round it has gone, both edges' light), uK = (the tank's size
    // across, up), uO = (the skin, its building front's height, how far it has broken apart), uDrone = the drone's ball, uHasCol = the
    // copy was made.
    const EQUIP_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec3 uC;uniform vec2 uRims;uniform vec4 uLR,uB,uE,uL,uK,uO,uDrone;uniform int uMode;uniform float uHasCol;out vec4 o;
uniform highp sampler2D uCol;
float line(float d,float w){return exp(-d*d/(w*w))+.25*exp(-abs(d)/(3.*w));}
float tankPart(vec3 p){
 vec2 q=p.xy-uC.xy;float r=length(q);float dz=p.z-uC.z;
 float R=560.*max(uK.x,.08)+20.,H=330.*max(uK.y,1.);
 float w=smoothstep(3.,9.,dz)*(1.-smoothstep(H-30.,H,dz))*(1.-smoothstep(R-40.,R,r));
 if(dz<95.&&r>uRims.y+5.&&r<uRims.y+32.)w=0.;
 if(uDrone.w>0.&&distance(p,uDrone.xyz)<uDrone.w)w=0.;
 return w;}
vec3 posAt(ivec2 ip){ip=clamp(ip,ivec2(0),ivec2(uViewport)-1);float dd=texelFetch(uDepth,ip,0).r;
 vec2 nd=(vec2(ip)+.5)/uViewport*2.-1.;vec4 w=uInv*vec4(nd,dd*2.-1.,1.);return w.xyz/w.w;}
// a hexagon grid: the point's place in its cell (xy) and the cell (zw)
vec4 hexCell(vec2 p){const vec2 s=vec2(1.,1.7320508);
 vec4 hc=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;
 vec4 h=vec4(p-hc.xy*s,p-(hc.zw+.5)*s);
 return dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,hc.xy):vec4(h.zw,hc.zw+.5);}
// how far inside its hexagon a point is: 0 on the edge, .5 in the middle
float hexIn(vec2 q){q=abs(q);return .5-max(dot(q,vec2(.5,.8660254)),q.x);}
float h21(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
void main(){
 Px x=look();
 float t=uB.w;
 float m=(uLR.w-uRims.x)/max(uLR.z-uC.z,1.);
 vec3 c=uCam;vec3 d=x.dir;
 bool solid=x.d<.99999;
 ivec2 ip=ivec2(gl_FragCoord.xy);
 vec3 pR=posAt(ip+ivec2(1,0)),pL=posAt(ip-ivec2(1,0)),pU=posAt(ip+ivec2(0,1)),pD=posAt(ip-ivec2(0,1));
 vec3 ex=distance(pR,x.p)<distance(x.p,pL)?pR-x.p:x.p-pL;
 vec3 ey=distance(pU,x.p)<distance(x.p,pD)?pU-x.p:x.p-pD;
 vec3 nn=cross(ex,ey);float ln=length(nn);vec3 n=ln>0.?nn/ln:vec3(0.,0.,1.);if(dot(n,uCam-x.p)<0.)n=-n;
 if(uMode==0){
  if(!solid)discard;
  vec3 p=x.p;
  float top=max(uB.x,uC.z);
  float zc=clamp(p.z,uC.z,top);vec2 q=p.xy-uC.xy;float ra=length(q);float Rz=uRims.x+(zc-uC.z)*m;
  float dOut=max(0.,ra-Rz)+max(0.,p.z-top)*.8;
  vec3 toAxis=normalize(vec3(-q,zc-p.z)+vec3(0.,0.,.001));
  float face=clamp(dot(n,toAxis)*.7+.3,0.,1.);
  float L=uE.z*face/(1.+dOut*dOut/(300.*300.))*(1.-smoothstep(1400.,2600.,dOut));
  o=vec4(vec3(.36,.68,1.)*L*(1.-x.k),1.);return;}
 // ---- the phase skin's pattern, for every pixel (no branch): hexagons laid on the surface from the three directions, each by how
 // much the surface faces it; electricity along the noise's level lines ----
 vec3 lp=x.p-uC;
 vec3 wt=pow(abs(n),vec3(4.));wt/=max(wt.x+wt.y+wt.z,1e-4);
 vec4 hx=hexCell(lp.yz/26.),hy=hexCell(lp.xz/26.),hz=hexCell(lp.xy/26.);
 float ix=hexIn(hx.xy),iy=hexIn(hy.xy),iz=hexIn(hz.xy);
 float fx=fwidth(ix)+.004,fy=fwidth(iy)+.004,fz=fwidth(iz)+.004;
 float stroke=(1.-smoothstep(.035-fx,.035+fx,ix))*wt.x+(1.-smoothstep(.035-fy,.035+fy,iy))*wt.y+(1.-smoothstep(.035-fz,.035+fz,iz))*wt.z;
 float inner=ix*wt.x+iy*wt.y+iz*wt.z;
 vec2 cid=wt.x>wt.y&&wt.x>wt.z?hx.zw+vec2(17.,0.):wt.y>wt.z?hy.zw+vec2(0.,29.):hz.zw;
 float hc=h21(cid);
 float an=noise3(lp*.03+vec3(0.,0.,-t*3.2))+.5*noise3(lp*.07+vec3(t*2.,0.,0.));
 float ad=abs(an-.75);float fa=fwidth(ad)+.002;
 float arc=(1.-smoothstep(.015-fa,.015+fa,ad))*smoothstep(.5,.72,noise3(lp*.011+vec3(t*.8)));
 vec3 add=vec3(0.);
 vec3 tc=vec3(0.);float ta=0.;vec3 sc=vec3(0.);float sa=0.;
 if(solid){
  float lineZ=uB.x+(noise3(vec3(x.p.xy*.045,t*1.7))-.5)*22.;
  float w0=tankPart(x.p),wR=tankPart(pR),wL=tankPart(pL),wU=tankPart(pU),wD=tankPart(pD);
  float bl0=1.-smoothstep(lineZ-4.,lineZ+4.,x.p.z);
  float bR=1.-smoothstep(lineZ-4.,lineZ+4.,pR.z),bL=1.-smoothstep(lineZ-4.,lineZ+4.,pL.z),bU=1.-smoothstep(lineZ-4.,lineZ+4.,pU.z),bD=1.-smoothstep(lineZ-4.,lineZ+4.,pD.z);
  float wAll=(w0*2.+wR+wL+wU+wD)/6.;
  float eAll=(w0*bl0*2.+wR*bR+wL*bL+wU*bU+wD*bD)/6.;
  float fres=1.-abs(dot(n,d));
  if(wAll>0.&&uE.x>0.){
   float scan=pow(.5+.5*sin(x.p.z*.13-t*15.),12.);
   float flow=noise3(vec3(x.p.xy*.018,x.p.z*.028-t*2.4));
   float lum=uHasCol>.5?dot(texture(uCol,gl_FragCoord.xy/uViewport).rgb,vec3(.3,.59,.11)):.3;
   float v=clamp(lum*1.25+fres*.4+scan*.3+flow*.12,0.,1.);
   vec3 ec=mix(vec3(.01,.06,.22),vec3(.06,.42,1.),smoothstep(0.,.55,v));
   ec=mix(ec,vec3(.6,.88,1.),smoothstep(.66,1.,v));
   ec*=1.+uE.y*.9;
   ta=eAll*uE.x*.94;
   tc=ec*ta;
   add+=vec3(.5,.85,1.)*exp(-pow((x.p.z-lineZ)/4.,2.))*uB.z*wAll*uE.x*(.9+1.1*noise3(vec3(x.p.xy*.08,t*4.)));}
  // the phase skin: only on the tank, only inside the beam
  float top0=max(uB.x,uC.z);float zc2=clamp(x.p.z,uC.z,top0);float Rz2=uRims.x+(zc2-uC.z)*m;
  float inB=(1.-smoothstep(Rz2-25.,Rz2,length(x.p.xy-uC.xy)))*(1.-smoothstep(top0-10.,top0+4.,x.p.z));
  float M=wAll*inB*uO.x;
  if(M>0.){
   float built=1.-smoothstep(uO.y-6.,uO.y+6.,x.p.z);
   float front=exp(-pow((x.p.z-uO.y)/7.,2.));
   float alive=smoothstep(uO.z,uO.z+.08,hc);
   float pulse=.5+.5*sin(t*7.+hc*40.);
   vec3 skin=vec3(.06,.36,1.)*(.35+.5*pulse*pulse+.6*inner)+vec3(.6,.92,1.)*stroke*1.5+vec3(.9,.98,1.)*arc*1.7+vec3(.35,.75,1.)*pow(fres,3.)*1.1;
   skin*=1.+uE.y*1.2;
   sa=M*built*alive*.93;
   sc=skin*sa;
   add+=vec3(.7,.95,1.)*front*1.3*wAll*inB*uO.x*(1.-uO.z)+skin*sa*.3;}
  vec2 q=x.p.xy-uC.xy;float r=length(q);float dz=x.p.z-uC.z;
  float onTop=1.-smoothstep(12.,30.,abs(dz));
  float wl=max(2.5,x.dist*.0032);
  float behind=mod(uL.x-atan(q.y,q.x),6.2831853);
  add+=vec3(.45,.8,1.)*onTop*line(r-uRims.x,wl)*exp(-behind*1.4)*step(behind,uL.z+.05)*uL.y*1.2;
  add+=vec3(.45,.8,1.)*onTop*(line(r-uRims.x,wl)+line(r-uRims.y,wl))*uL.w*.8;
  add+=vec3(.2,.55,1.)*onTop*step(r,uRims.x)*(.05+.22*smoothstep(.3*uRims.x,uRims.x,r))*uB.y*(.5+.5*min(uE.z*2.,1.));}
 vec3 surf=sc+tc*(1.-sa);float surfA=sa+ta*(1.-sa);
 // the beam: dense deep blue from its start, thicker the longer the view's way through it
 vec3 be=vec3(0.);float ba=0.;
 float top=uB.x;
 if(uB.y>0.&&top>uC.z+1.){
  vec2 b=c.xy-uC.xy;float A=uRims.x+(c.z-uC.z)*m,B=d.z*m;
  float qa=dot(d.xy,d.xy)-B*B,qb=2.*(dot(d.xy,b)-A*B),qc=dot(b,b)-A*A;float disc=qb*qb-4.*qa*qc;
  if(disc>0.&&abs(qa)>1e-6){
   float sq=sqrt(disc);float t1=(-qb-sq)/(2.*qa),t2=(-qb+sq)/(2.*qa);if(t1>t2){float k=t1;t1=t2;t2=k;}
   float lo=0.,hi=x.dist;
   if(abs(d.z)>1e-5){float za=(uC.z-c.z)/d.z,zb=(top-c.z)/d.z;lo=max(lo,min(za,zb));hi=min(hi,max(za,zb));}
   else if(c.z<uC.z||c.z>top)hi=-1.;
   float s0=max(t1,lo),s1=min(t2,hi);
   if(s1>s0){
    float L=s1-s0;
    vec3 pf=c+d*s0;vec3 pm=c+d*((s0+s1)*.5);
    float af=atan(pf.y-uC.y,pf.x-uC.x),am=atan(pm.y-uC.y,pm.x-uC.x);
    float s1n=1.-abs(noise3(vec3(af*13.,pf.z*.006-t*1.3,1.))*2.-1.);
    float s2n=1.-abs(noise3(vec3(am*27.,pm.z*.012-t*2.1,7.))*2.-1.);
    // the inner threads stop at the tank's height (owner 2026-12-02: they cover the tank, none rise on to the lamp ring)
    float st=pow(s1n,9.)*1.2+pow(s2n,14.)*1.1*(1.-smoothstep(190.,250.,pm.z-uC.z));
    float wave=.9+.1*sin(pm.z*.02-t*6.);
    float thick=clamp(L/(2.*uRims.x),0.,1.);
    float soft=smoothstep(0.,70.,top-pm.z)*smoothstep(0.,25.,pm.z-uC.z+25.);
    ba=clamp(1.-exp(-L/200.),0.,.97)*uB.y*soft;
    vec3 dc=mix(vec3(.08,.36,1.),vec3(.55,.85,1.),clamp(thick*.65+st*.45,0.,1.))*(.88+.2*wave)+vec3(.8,.95,1.)*st*.22;
    be=dc*ba*(1.+uE.y*.5);}}
  if(abs(d.z)>1e-4){float tt=(top-c.z)/d.z;
   if(tt>0.&&tt<x.dist){vec2 q=c.xy+d.xy*tt-uC.xy;float R=uRims.x+(top-uC.z)*m;float dr=length(q)-R;
    add+=vec3(.55,.86,1.)*(line(dr,max(2.,tt*.0024))*.8+exp(-abs(dr)/(14.+tt*.01))*.12)*uB.y*(.8+.5*uB.z)*smoothstep(0.,80.,top-uC.z);}}}
 o=vec4(be+surf*(1.-ba)+add,ba+surfA*(1.-ba));}`;
    const LAMP_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec3 uLamp[8];uniform int uN,uMode;uniform float uPower,uReach,uGlow;uniform vec3 uCol;uniform mat4 uVP;out vec4 o;
void main(){
 if(uMode==0){
  Px x=look();if(x.d>=.99999)discard;
  vec3 n=cross(dFdx(x.p),dFdy(x.p));float ln=length(n);n=ln>0.?n/ln:vec3(0.,0.,1.);if(dot(n,uCam-x.p)<0.)n=-n;
  float L=0.;
  for(int i=0;i<8;i++){if(i>=uN)break;vec3 d=uLamp[i]-x.p;float dist=length(d);vec3 l=d/max(dist,1.);
   float cone=smoothstep(.05,.6,l.z);
   float fall=1./(1.+dist*dist/(uReach*uReach))*(1.-smoothstep(uReach*2.,uReach*4.,dist));
   L+=cone*fall*(.35+.65*max(dot(n,l),0.));}
  o=vec4(uCol*(L*uPower*(1.-x.k)),1.);return;}
 vec3 acc=vec3(0.);
 for(int i=0;i<8;i++){if(i>=uN)break;vec4 c=uVP*vec4(uLamp[i],1.);if(c.w<=1.)continue;vec3 s=c.xyz/c.w;if(abs(s.x)>1.3||abs(s.y)>1.3)continue;
  vec2 px=(s.xy*.5+.5)*uViewport;ivec2 ip=ivec2(clamp(px,vec2(0.),uViewport-1.));
  float vis=(s.z*.5+.5)<=texelFetch(uDepth,ip,0).r+.0004?1.:0.;
  float r=distance(gl_FragCoord.xy,px)/max(2.,uViewport.y*45./c.w);
  acc+=uCol*vis*(exp(-r*r*3.)*1.2+exp(-r*1.6)*.22);}
 o=vec4(acc*uGlow,0.);}`;
    // 26d step 9: the rotating warning beacon while the game searches (ours, not a probe's), multiplied like the lamps' light: its
    // turning beam, a narrow wedge sweeping the ground and the walls round it, reaching far, plus its faint glow all round, nearer.
    const SIREN_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec3 uLamp[8];uniform vec3 uRot[8];uniform vec3 uStb[8];uniform vec2 uDir[8];uniform int uN;
uniform float uReach,uBeamReach,uBeam;out vec4 o;
void main(){
 Px x=look();if(x.d>=.99999)discard;
 vec3 n=cross(dFdx(x.p),dFdy(x.p));float ln=length(n);n=ln>0.?n/ln:vec3(0.,0.,1.);if(dot(n,uCam-x.p)<0.)n=-n;
 vec3 L=vec3(0.);
 for(int i=0;i<8;i++){if(i>=uN)break;vec3 d=uLamp[i]-x.p;float dist=length(d);vec3 l=d/max(dist,1.);
  float face=.3+.7*max(dot(n,l),0.);
  float nr=1./(1.+dist*dist/(uReach*uReach));
  float fr=1./(1.+dist*dist/(uBeamReach*uBeamReach));
  vec2 h=x.p.xy-uLamp[i].xy;float hl=length(h);
  float beam=hl>1.?pow(max(dot(h/hl,uDir[i]),0.),uBeam)*smoothstep(20.,140.,hl):0.;
  L+=(uRot[i]*(beam*fr)+uStb[i]*nr)*face;}
 o=vec4(L*(1.-x.k),1.);}`;
    // 26d step 10: the waiting room, the launch lift. Every pixel that is not the tank (a cylinder round the tank base over the floor,
    // from the game's depth, and a band from it along the way its front points, for a long gun) or the drone (a ball round it) shows, as far as the room has faded in, what the pixel's own line of
    // sight from the camera meets first in our lift: the tall square shaft (along the hangar's two ways, uW from the tank each way),
    // the lift's floor filling it from wall to wall 320 under the tank, and on it the tank's stand (uDeck from the tank each way, ST
    // deep) on four steel legs round a hydraulic ram, military steel stairs from the stand down to the floor on its side to the
    // screen's right, going down towards the player (a landing, seven grating treads with yellow edges, side plates, yellow rails),
    // and a supply crate stack in each corner. The stand: tread plate, a hazard
    // border, a ring with amber lights, the tank's soft shadow, hazard stripes on its sides. The floor: grating, hazard stripes
    // along the walls, the stand's shadow. The crates: olive, framed, each corner its own white symbol (a cross, a shield, a double
    // arrow, a lightning bolt). The walls: olive steel panels with rivets, grime streaks, rust, scorch marks, bullet dents, two
    // pipes, and on the wall behind the tank only (where the line from the camera through the tank meets it) the Tanki logo alone
    // (uLogo, its shape painted in bone white; owner 2026-11-24: no ring, no chevrons), in the middle of that wall (u 0: clear of the
    // rails at 0.55 and the pipes at 0.78 of uW), every 3200 up (between two girders, sliding down with the wall), a girder every 800
    // (warning stripes on every other one), two guide rails, a row of work lamps under each
    // girder (every fourth a red warning lamp) lighting the walls round them, darker corners; all sliding down by uRise (the lift
    // rising). A dark pit below, the bright way out far above, the beacon's beam on everything; the lift brighter by uRow (a lamp row
    // near).
    const ROOM_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec3 uBase,uBeamCol;uniform vec2 uBeamDir,uFace;uniform vec4 uDrone;uniform float uR,uFloor,uTop,uSoft,uAmt,uExact,uW,uRise,uRow,uDeck,uHasLogo;
uniform highp sampler2D uLogo;out vec4 o;
const float FD=320.;const vec3 INK=vec3(.8,.76,.62);const float GUN_W=90.,GUN_Z=40.,GUN_L=750.;
// the stand's thickness (owner 2026-11-25: its side as tall on screen as the striped band on its top looks; it was 40)
const float ST=26.;
// the stairs: SR up each step, SG along, SW wide, their first tread SS along the stand's side (their landing just before)
// (owner 2026-11-24: the landing at the far end of the stand's side, so SS = -460 + SW; the stand is 460 each way)
const float SR=40.,SG=58.,SW=170.,SS=-290.;
// world units a pixel covers where the ray hits (for the logo's sharpness)
float gPx=1.;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}
// the Tanki logo's paint (0..1) at q from its middle (y up), hh = half its height; the picture is 400 x 388
float logo(vec2 q,float hh){
 if(uHasLogo<.5)return 0.;
 vec2 uv=vec2(q.x/(hh*2.0619)+.5,.5-q.y/(hh*2.));
 if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return 0.;
 return textureLod(uLogo,uv,log2(max(194./hh*gPx,1.))).a;}
// a capsule (a hand rail) from pa to pb, r thick (worked in hundredths so the numbers stay small)
float cap(vec3 ro,vec3 rd,vec3 pa,vec3 pb,float r,out vec3 nr){
 const float K=.01;vec3 ba=(pb-pa)*K;vec3 oa=(ro-pa)*K;r*=K;nr=vec3(0.,0.,1.);
 float baba=dot(ba,ba),bard=dot(ba,rd),baoa=dot(ba,oa),rdoa=dot(rd,oa),oaoa=dot(oa,oa);
 float aa=baba-bard*bard,bb=baba*rdoa-baoa*bard,cc=baba*oaoa-baoa*baoa-r*r*baba,h=bb*bb-aa*cc;
 if(h<0.||aa<1e-7)return 1e9;
 float t=(-bb-sqrt(h))/aa;float y=baoa+t*bard;
 if(y<0.||y>baba){vec3 oc=y<=0.?oa:oa-ba;bb=dot(rd,oc);cc=dot(oc,oc)-r*r;h=bb*bb-cc;if(h<0.)return 1e9;t=-bb-sqrt(h);}
 if(t<=0.)return 1e9;
 vec3 p=oa+rd*t;nr=normalize(p-ba*clamp(dot(p,ba)/baba,0.,1.));return t/K;}
float box(vec3 ro,vec3 rd,vec3 lo,vec3 hi,out vec3 nr){
 vec3 r2=mix(rd,vec3(1e-6),step(abs(rd),vec3(1e-6)));
 vec3 t0=(lo-ro)/r2;vec3 t1=(hi-ro)/r2;vec3 tn=min(t0,t1);vec3 tf=max(t0,t1);
 float a=max(max(tn.x,tn.y),tn.z);float b=min(min(tf.x,tf.y),tf.z);
 nr=vec3(0.,0.,1.);if(b<a||a<=0.)return 1e9;
 nr=a==tn.x?vec3(-sign(rd.x),0.,0.):a==tn.y?vec3(0.,-sign(rd.y),0.):vec3(0.,0.,-sign(rd.z));return a;}
float cyl(vec3 ro,vec3 rd,vec2 c,float r,float z0,float z1,out vec3 nr){
 vec2 oc=ro.xy-c;float a=dot(rd.xy,rd.xy);float b=dot(oc,rd.xy);float cc=dot(oc,oc)-r*r;float h=b*b-a*cc;
 nr=vec3(0.,0.,1.);if(a<1e-8||h<0.)return 1e9;
 float t=(-b-sqrt(h))/a;if(t<=0.)return 1e9;
 float z=ro.z+rd.z*t;if(z<z0||z>z1)return 1e9;
 nr=vec3((oc+rd.xy*t)/r,0.);return t;}
float hazard(float s){return step(.5,fract(s/90.));}
vec3 stripes(float s){return mix(vec3(.02),vec3(.85,.62,.05)*.6,hazard(s));}
vec3 wall(float u,float v,float side,float back){
 vec2 q=vec2(u/300.,v/400.);vec2 cell=floor(q);vec2 f=fract(q);
 float pan=.6+.3*hs(cell+side*17.);
 float seam=smoothstep(0.,.012,f.x)*smoothstep(0.,.012,1.-f.x)*smoothstep(0.,.01,f.y)*smoothstep(0.,.01,1.-f.y);
 vec3 col=vec3(.085,.1,.085)*pan*(.55+.45*seam);
 vec2 rc=(f-.5)*vec2(300.,400.);
 col+=(1.-smoothstep(5.,8.,length(abs(rc)-vec2(135.,185.))))*.035;
 float gr=vn(vec2(u/70.,v/900.)+side*7.);float sc=vn(vec2(u/520.,v/520.)+side*3.);
 col*=.65+.45*gr;
 col=mix(col,vec3(.13,.07,.03)*.8,smoothstep(.7,.95,gr)*.5);
 col*=1.-.6*smoothstep(.62,.85,sc);
 vec2 dc=floor(vec2(u,v)/120.);vec2 dp=vec2(u,v)-dc*120.-60.-(vec2(hs(dc+3.1),hs(dc+7.7))-.5)*70.;
 float dent=step(hs(dc+side)*1.,.07)*(1.-smoothstep(5.,8.,length(dp)));
 col=mix(col,vec3(.015),dent);
 float pu=abs(abs(u)-uW*.78);float pipe=1.-smoothstep(26.,30.,pu);
 col=mix(col,vec3(.07,.08,.07)*(.45+.9*sqrt(max(0.,1.-pu*pu/900.))),pipe);
 if(side==back){
  float k=floor(v/3200.);float ev=v-3200.*k-432.;
  float paint=logo(vec2(u,ev),170.);
  col=mix(col,INK*(.55+.45*gr),paint*.55);}
 float g=fract(v/800.);float band=smoothstep(0.,.01,g)*(1.-smoothstep(.07,.08,g));
 col=mix(col,vec3(.14,.15,.14)*(1.-.5*smoothstep(0.,.075,g)),band);
 if(mod(floor(v/800.),2.)<1.)col=mix(col,stripes(u+v),band);
 float rail=1.-smoothstep(18.,26.,abs(abs(u)-uW*.55));col=mix(col,vec3(.045,.05,.045),rail);
 col*=.45+.55*smoothstep(0.,uW*.35,uW-abs(u));
 float lv=v-740.-floor((v-740.)/800.+.5)*800.;
 float li=floor(u/260.+.5);float lu=u-li*260.;
 float lamp=exp(-(lu*lu+lv*lv*4.)/180.);
 float wash=exp(-lv*lv/(260.*260.));
 vec3 lc=mod(li,4.)<1.?vec3(1.,.08,.04)*2.6:vec3(1.,.85,.6)*2.2;
 return col*(.35+1.1*wash)+lc*lamp;}
vec3 stand(vec3 p,vec3 nr){
 vec3 col;
 if(nr.z>.5){
  float r=length(p.xy);
  vec2 dq=fract(vec2(p.x+p.y,p.x-p.y)/46.)-.5;
  col=vec3(.12,.125,.12)*(.85+.25*smoothstep(.2,.08,abs(dq.x)+abs(dq.y)));
  col*=.75+.35*vn(p.xy/90.);
  float e=uDeck-max(abs(p.x),abs(p.y));
  col=mix(col,stripes(p.x+p.y),smoothstep(0.,3.,e)*(1.-smoothstep(50.,54.,e)));
  float seg=step(.35,fract(atan(p.y,p.x)/6.2831853*32.));
  col+=vec3(1.,.55,.08)*(1.-smoothstep(6.,10.,abs(r-uDeck+85.)))*seg*1.4;
  col*=mix(.3,1.,smoothstep(160.,uDeck-40.,r));
 } else {
  // the stand's sides, top to bottom: the yellow and black hazard stripes of its top border (owner 2026-11-25: no red light strip),
  // slanting the other way (minus the height), and at the top edge (height 0) the same value as the top's p.x+p.y there, so every
  // stripe goes on round the edge in the same colour
  col=stripes(p.x+p.y-p.z);
 }
 return col;}
// a tread or the landing of the stairs: steel grating, a yellow edge where it steps down (l = along the stand's side)
vec3 tread(vec3 p,vec3 nr,float l){
 vec2 g=abs(fract(p.xy/22.)-.5);
 vec3 c=vec3(.1,.105,.1)*(.55+.45*smoothstep(.3,.4,max(g.x,g.y)));
 float nose=nr.z<.5?1.:l>SS?smoothstep(.8,.83,fract((l-SS)/SG)):smoothstep(-22.,-19.,l-SS);
 return mix(c,vec3(.85,.62,.05)*.7,nose);}
// a box of the stairs from l0 to l1 along the stand's side (st), n0 to n1 out from it (sn), z0 to z1 high
float sbox(vec3 ro,vec3 rd,vec2 st,vec2 sn,vec4 ln,vec2 z,out vec3 nr){
 vec2 c0=st*ln.x+sn*(uDeck+ln.z);vec2 c1=st*ln.y+sn*(uDeck+ln.w);
 return box(ro,rd,vec3(min(c0,c1),z.x),vec3(max(c0,c1),z.y),nr);}
vec3 floorCol(vec3 p){
 vec2 g=abs(fract(p.xy/60.)-.5);
 vec3 col=vec3(.07,.075,.07)*(.6+.4*smoothstep(.42,.46,max(g.x,g.y)));
 col*=.8+.3*vn(p.xy/150.);
 float e=uW-max(abs(p.x),abs(p.y));
 col=mix(col,stripes(p.x+p.y),1.-smoothstep(80.,84.,e));
 float sh=max(abs(p.x),abs(p.y))-uDeck;
 col*=mix(.25,1.,smoothstep(-40.,140.,sh));
 return col;}
vec3 crate(vec3 p,vec3 nr,vec3 c,vec3 hb,float kind){
 vec3 q=p-c;
 vec2 uv=abs(nr.z)>.5?q.xy:(abs(nr.x)>.5?q.yz:q.xz);
 vec2 hsz=abs(nr.z)>.5?hb.xy:(abs(nr.x)>.5?hb.yz:hb.xz);
 vec2 e=hsz-abs(uv);
 vec3 col=vec3(.16,.18,.1)*(.8+.3*vn(p.xy/40.+p.z/40.));
 col=mix(col,vec3(.07,.08,.05),1.-smoothstep(10.,13.,min(e.x,e.y)));
 if(abs(nr.z)<.5){
  vec2 s=uv/min(hsz.x,hsz.y);float d;
  if(kind<.5)d=min(max(abs(s.x)-.45,abs(s.y)-.13),max(abs(s.x)-.13,abs(s.y)-.45));
  else if(kind<1.5)d=max(length(vec2(s.x,max(s.y,0.)))-.42,max(abs(s.x)+max(-s.y,0.)*.9-.42,-s.y-.5));
  else if(kind<2.5){vec2 a=vec2(abs(s.x),s.y);d=min(max(abs(a.y-.15-(.4-a.x)*.9)-.08,a.x-.4),max(abs(a.y+.25-(.4-a.x)*.9)-.08,a.x-.4));}
  else{d=max(abs(s.x+s.y*.35-(s.y>0.?.1:-.1))-.1,abs(s.y)-.5);}
  col=mix(col,vec3(.8,.8,.72),1.-smoothstep(-.02,.02,d));}
 return col;}
void main(){
 Px x=look();
 float keep=0.;
 if(x.d<.99999){
  float r=length(x.p.xy-uBase.xy);
  keep=(1.-smoothstep(uR-uSoft,uR,r))*smoothstep(uFloor,uFloor+uSoft*.4,x.p.z)*(1.-smoothstep(uTop-uSoft,uTop,x.p.z));
  // the gun: a long gun reaches out of the cylinder (owner 2026-11-25: facing the camera in the search, and turned by the drag,
  // its front was painted over by the lift); a band from the tank along the way its front points (uFace), GUN_W each side, out to
  // GUN_L, GUN_Z above the floor cut, keeps it whichever way the tank turns
  vec2 rel=x.p.xy-uBase.xy;
  float across=abs(rel.x*uFace.y-rel.y*uFace.x),along=dot(rel,uFace);
  keep=max(keep,(1.-smoothstep(GUN_W-uSoft,GUN_W,across))*step(0.,along)*(1.-smoothstep(GUN_L-uSoft,GUN_L,along))*smoothstep(uFloor+GUN_Z,uFloor+GUN_Z+uSoft*.4,x.p.z)*(1.-smoothstep(uTop-uSoft,uTop,x.p.z)));
  if(uDrone.w>0.)keep=max(keep,1.-smoothstep(uDrone.w-20.,uDrone.w,distance(x.p,uDrone.xyz)));
  // all in, the hangar's parts are off (lobby.ts liftParts): the game drew only the tank, its gun and the drone, kept exactly
  // (owner 2026-11-28: the shapes let the hangar's pipe and a cloud round the drone through once the room was in)
  if(uExact>.5)keep=smoothstep(uFloor,uFloor+uSoft*.4,x.p.z);}
 float a=uAmt*(1.-keep);
 if(a<.002)discard;
 vec2 ax=normalize(uOut);vec2 ay=vec2(-ax.y,ax.x);
 vec3 ro=vec3(dot(uCam.xy-uBase.xy,ax),dot(uCam.xy-uBase.xy,ay),uCam.z-uBase.z);
 vec3 rd=vec3(dot(x.dir.xy,ax),dot(x.dir.xy,ay),x.dir.z);
 vec3 L=normalize(vec3(normalize(ro.xy+vec2(.001))*.5,1.));
 float tx=abs(rd.x)>1e-5?((rd.x>0.?uW:-uW)-ro.x)/rd.x:1e9;
 float ty=abs(rd.y)>1e-5?((rd.y>0.?uW:-uW)-ro.y)/rd.y:1e9;
 float t=max(min(tx,ty),0.);int what=0;vec3 nr=vec3(0.,0.,1.);
 if(rd.z<0.){float tf=(-FD-ro.z)/rd.z;if(tf>0.&&tf<t){t=tf;what=1;nr=vec3(0.,0.,1.);}}
 vec3 n4;float t4;
 t4=box(ro,rd,vec3(-uDeck,-uDeck,-ST),vec3(uDeck,uDeck,0.),n4);if(t4<t){t=t4;what=2;nr=n4;}
 t4=cyl(ro,rd,vec2(0.),95.,-FD,-ST,n4);if(t4<t){t=t4;what=3;nr=n4;}
 for(int i=0;i<4;i++){vec2 c=vec2(i<2?1.:-1.,mod(float(i),2.)<1.?1.:-1.)*(uDeck-70.);
  t4=cyl(ro,rd,c,34.,-FD,-ST,n4);if(t4<t){t=t4;what=4;nr=n4;}}
 // the stairs (owner 2026-11-24, drawn on his screenshot), on the stand's side to the screen's right (sn out of it, from the camera),
 // going down along it towards the player (st): a landing at the stand's top, seven treads, two side plates, yellow hand rails (high
 // and middle) on the outer side and at the landing's end, on posts
 vec4 ra=uInv*vec4(1.,0.,0.,1.),rb=uInv*vec4(-1.,0.,0.,1.);vec3 rw=ra.xyz/ra.w-rb.xyz/rb.w;
 vec2 st=abs(ro.x)>abs(ro.y)?vec2(sign(ro.x),0.):vec2(0.,sign(ro.y));
 vec2 sn=vec2(-st.y,st.x);if(dot(sn,vec2(dot(rw.xy,ax),dot(rw.xy,ay)))<0.)sn=-sn;
 t4=sbox(ro,rd,st,sn,vec4(SS-SW,SS,0.,SW),vec2(-14.,0.),n4);if(t4<t){t=t4;what=6;nr=n4;}
 for(int i=0;i<7;i++){
  t4=sbox(ro,rd,st,sn,vec4(SS+float(i)*SG-3.,SS+float(i+1)*SG+3.,6.,SW-6.),vec2(-float(i+1)*SR-8.,-float(i+1)*SR),n4);
  if(t4<t){t=t4;what=6;nr=n4;}}
 float dn=dot(rd.xy,sn);
 if(abs(dn)>1e-5)for(int j=0;j<2;j++){
  float tp=(uDeck+(j==0?4.:SW)-dot(ro.xy,sn))/dn;
  if(tp>0.&&tp<t){vec3 pp=ro+rd*tp;float l=dot(pp.xy,st);float zl=-(l-SS)*SR/SG;
   if(l>SS+4.&&l<SS+7.6*SG&&pp.z<zl+10.&&pp.z>max(zl-80.,-FD)){t=tp;what=7;nr=vec3(-sign(dn)*sn,0.);}}}
 vec3 rA=vec3(st*SS+sn*(uDeck+SW-8.),0.);vec3 rB=vec3(st*(SS+7.*SG)+sn*(uDeck+SW-8.),-7.*SR);
 vec3 rC=vec3(st*(SS-SW+8.)+sn*(uDeck+SW-8.),0.);vec3 rD=vec3(st*(SS-SW+8.)+sn*(uDeck+8.),0.);
 for(int j=0;j<2;j++){vec3 h=vec3(0.,0.,j==0?95.:50.);
  t4=cap(ro,rd,rA+h,rB+h,5.,n4);if(t4<t){t=t4;what=8;nr=n4;}
  t4=cap(ro,rd,rC+h,rA+h,5.,n4);if(t4<t){t=t4;what=8;nr=n4;}
  t4=cap(ro,rd,rD+h,rC+h,5.,n4);if(t4<t){t=t4;what=8;nr=n4;}}
 for(int j=0;j<5;j++){vec3 b=j==0?rD:j==1?rC:j==2?rA:j==3?mix(rA,rB,.5):rB;
  t4=cyl(ro,rd,b.xy,6.,b.z,b.z+95.,n4);if(t4<t){t=t4;what=8;nr=n4;}}
 float kind=0.;vec3 cc=vec3(0.);vec3 ch=vec3(0.);
 for(int i=0;i<4;i++){vec2 s=vec2(i<2?1.:-1.,mod(float(i),2.)<1.?1.:-1.);
  vec3 c0=vec3(s*(uW-170.),-FD+75.);vec3 h0=vec3(110.,110.,75.);
  t4=box(ro,rd,c0-h0,c0+h0,n4);if(t4<t){t=t4;what=5;nr=n4;kind=float(i);cc=c0;ch=h0;}
  vec3 c1=vec3(s*(uW-190.)+s.yx*vec2(-25.,20.),-FD+150.+60.);vec3 h1=vec3(80.,80.,60.);
  t4=box(ro,rd,c1-h1,c1+h1,n4);if(t4<t){t=t4;what=5;nr=n4;kind=float(3-i);cc=c1;ch=h1;}}
 vec3 hp=ro+rd*t;vec3 col;
 gPx=t*1.2/uViewport.y;
 float lit=.45+.75*max(dot(nr,L),0.);
 if(what==0){
  bool onX=tx<ty;
  float u=onX?hp.y*sign(rd.x):-hp.x*sign(rd.y);
  float side=onX?(rd.x>0.?0.:2.):(rd.y>0.?1.:3.);
  // the wall behind the tank: the one the line from the camera through the tank meets (only it has the logo)
  vec2 fb=-ro.xy;float back=abs(fb.x)>abs(fb.y)?(fb.x>0.?0.:2.):(fb.y>0.?1.:3.);
  col=wall(u,hp.z+uRise,side,back);
  col=mix(col,vec3(0.),1.-smoothstep(-4500.,-600.,hp.z));
  col=mix(col,vec3(.75,.8,.85),smoothstep(3000.,14000.,hp.z));}
 else if(what==1)col=floorCol(hp)*(.6+.8*uRow);
 else if(what==2)col=stand(hp,nr)*(.6+.8*uRow);
 else if(what==3){float band=step(.5,fract((hp.z+FD)/120.));col=mix(vec3(.5,.52,.55),vec3(.2,.21,.22),band*.6)*lit*(.6+.8*uRow);
  col+=vec3(.9)*pow(max(dot(reflect(rd,nr),L),0.),30.)*.4;}
 else if(what==4){col=vec3(.09,.1,.09)*lit;col=mix(col,stripes(hp.z*2.),step(hp.z,-FD+70.));col*=.6+.8*uRow;}
 else if(what==5)col=crate(hp,nr,cc,ch,kind)*lit*(.6+.8*uRow);
 else if(what==6)col=tread(hp,nr,dot(hp.xy,st))*lit*(.6+.8*uRow);
 else if(what==7)col=vec3(.07,.075,.07)*(.85+.3*step(.5,fract(dot(hp.xy,st)/60.)))*lit*(.6+.8*uRow);
 else{col=vec3(.8,.58,.06)*.75*lit*(.6+.8*uRow);col+=vec3(.9)*pow(max(dot(reflect(rd,nr),L),0.),24.)*.3;}
 vec2 bd=vec2(dot(uBeamDir,ax),dot(uBeamDir,ay));float hl=length(hp.xy);
 float bm=hl>1.?pow(max(dot(hp.xy/hl,bd),0.),10.)*exp(-abs(hp.z)/1800.):0.;
 col+=uBeamCol*bm*(col*3.+.05);
 o=vec4(col*a,a);}`;
    const MIX_VS = `#version 300 es
precision highp float;
in vec3 aP;in vec2 aT;uniform mat4 uVP;uniform vec3 uOff;out vec3 vW;
void main(){vW=aP+uOff;gl_Position=uVP*vec4(vW,1.);}`;
    const MIX_FS = `#version 300 es
precision highp float;
in vec3 vW;uniform sampler2D uMap;uniform vec2 uOut,uLat;uniform float uWall,uDepth,uAmt,uOutR,uFade,uInside;uniform vec4 uBox;uniform vec3 uTint,uTintIn,uLim;uniform float uTone;out vec4 o;
// uFade < 0: the first way (the copy stops at uOutR past the line). uFade >= 0 (the road, v1.29): inside it fades in by uAmt over uDepth; at the door it goes on to full cover (the floor strip outside the door is no floor at all), holds to uOutR past the line, then fades out over uFade into the game's own road
void main(){float s=dot(vW.xy,uOut);if(s>uWall+uOutR+max(uFade,0.))discard;float l=dot(vW.xy,uLat);
 float m=uWall+abs(uWall-s);vec2 uv=vec2((l-uBox.x)/(uBox.y-uBox.x),(m-uBox.z)/(uBox.w-uBox.z));
 vec4 g=texture(uMap,uv);float ain=clamp(uAmt*smoothstep(uWall-uDepth,uWall-10.,s),0.,1.);float a=uFade<0.?g.a*ain:g.a*mix(ain,1.,smoothstep(uWall,uWall+120.,s))*(1.-smoothstep(uWall+uOutR,uWall+uOutR+uFade,s));if(uLim.z>=0.)a*=smoothstep(uLim.x,uLim.x+uLim.z,l)*(1.-smoothstep(uLim.y-uLim.z,uLim.y,l));if(a<.003)discard;
 vec3 tn=mix(uTint,uTintIn,uTone*smoothstep(0.,1.,clamp((uWall-s)/uDepth,0.,1.)));
 tn*=mix(1.,uInside,smoothstep(uWall,uWall-250.,s));
 o=vec4(g.rgb*tn,a);}`;

    // ---- the 3ds reader and the triangle lists ----
    interface Group {
        readonly material: string;
        readonly faces: number[];
    }
    interface ModelObject {
        readonly name: string;
        v: Float32Array | null;
        f: Uint16Array | null;
        uv: Float32Array | null;
        readonly groups: Group[];
    }
    interface Material {
        name: string;
        texture: string | null;
        opacityMap: string | null;
    }
    // 26f4b: the night's lights out on the street (the probe's NIGHTX_VS / NIGHTX_FS, as text): mode 0 = the street lamps' posts (thin,
    // dark, facing the camera, fogged by their distance), mode 1 = the lamps' glow (a small bright core and a wide soft halo), mode 2 =
    // the red warning light far out (the same glow, blinking). All hidden behind buildings by the game's depth.
    const NIGHTX_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uOut,uLat;uniform int uMode;
uniform float uStart,uGap,uH,uGround,uSize,uRedSize;uniform vec2 uSides;uniform vec3 uRed;
out vec2 vQ;out float vDist;
void main(){
 int i=gl_InstanceID;vec3 p;
 if(uMode==2)p=uRed;
 else{float side=(i%2==0)?uSides.x:uSides.y;float sAt=uStart+float(i/2)*uGap+(i%2==1?uGap*.5:0.);
  p=vec3(uOut*sAt+uLat*side,uGround+(uMode==0?0.:uH));}
 vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);vQ=q;vDist=distance(uCam,p);
 vec3 to=uCam-p;
 if(uMode==0){vec3 r=normalize(vec3(-to.y,to.x,0.)+vec3(1e-4,0.,0.));
  gl_Position=uVP*vec4(p+r*q.x*8.+vec3(0.,0.,(q.y*.5+.5)*(uH+10.)),1.);return;}
 vec3 f=normalize(to),r=normalize(cross(vec3(0.,0.,1.),f)),u=cross(f,r);
 float sz=uMode==2?uRedSize:uSize;
 gl_Position=uVP*vec4(p+f*30.+(r*q.x+u*q.y)*sz,1.);}`;
    const NIGHTX_FS = `#version 300 es
precision highp float;precision highp int;
uniform int uMode;uniform vec3 uCol,uPostCol,uFogCol;uniform float uBright,uFog,uFogStart,uHalo;
in vec2 vQ;in float vDist;out vec4 o;
void main(){
 float fog=1.-exp(-max(vDist-uFogStart,0.)*uFog*.00045);
 if(uMode==0){o=vec4(mix(uPostCol,uFogCol,fog),1.);return;}
 float r=length(vQ);if(r>1.)discard;
 float core=exp(-r*r*180.)*(1.-fog*.75),halo=exp(-r*r*6.)*.22*uHalo*(.5+fog);
 vec3 c=uCol*uBright*(core*3.+halo);if(max(c.r,max(c.g,c.b))<.002)discard;
 o=vec4(c,0.);}`;
    // 26f4c: small living things at night (the probe's NCB_VS / NCB_FS, as text), hidden by the game's depth. Mode 0: fireflies, low
    // over the street outside the door, wandering slowly, each blinking now and then (a bright core and a soft glow, added). Mode 1:
    // moths fluttering round the four ring lamps (two flapping wings and a body, lit by the lamps).
    const NCB_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uOut,uLat,uSpan,uDist;uniform float uTime,uGround,uSize,uH,uSpeed,uSlow;uniform int uMode,uLampN;
uniform vec3 uLamp[8];
out vec2 vQ;out float vA;out float vSeed;
${HASH_GLSL}
void main(){
 uint id=uint(gl_InstanceID)*7u+(uMode==0?911u:1733u)+uint(uSlow*500.);
 float a=rnd(id),b=rnd(id+1u),c=rnd(id+2u),d=rnd(id+3u),e=rnd(id+4u);
 vec3 p;float sz;
 if(uMode==0){
  float t=uTime*uSpeed;
  float sOut=mix(uDist.x,uDist.y,a)+sin(t*.13+b*6.28)*120.+sin(t*.31+c*6.28)*50.;
  float lat=mix(uSpan.x,uSpan.y,b)+sin(t*.11+d*6.28)*160.+sin(t*.27+e*6.28)*60.;
  p=vec3(uOut*sOut+uLat*lat,uGround+mix(20.,uH,c)+sin(t*.4+a*6.28)*25.);
  float per=mix(2.5,6.,d),ph=fract(uTime/per+e);
  vA=mix(smoothstep(0.,.08,ph)*(1.-smoothstep(.15,.45,ph)),pow(.5+.5*sin(uTime*.45+e*6.28),2.),uSlow);
  sz=uSize*24.;
 }else{
  int L=gl_InstanceID%max(uLampN,1);vec3 lp=uLamp[L];
  float t=uTime*uSpeed*mix(.8,1.3,a);
  float ang=t*mix(2.,3.5,b)*(c<.5?-1.:1.)+d*6.28+sin(t*1.7+e*9.)*1.2;
  float r=mix(18.,55.,e)+sin(t*2.3+a*5.)*12.;
  p=lp+vec3(cos(ang)*r,sin(ang)*r,-25.+sin(t*1.9+b*7.)*18.+sin(t*5.1+c*3.)*6.);
  vA=1.;sz=uSize*mix(3.,4.5,a);
 }
 vSeed=a;
 vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);vQ=q;
 vec3 f=normalize(uCam-p),r=normalize(cross(vec3(0.,0.,1.),f)),u=cross(f,r);
 gl_Position=uVP*vec4(p+(r*q.x+u*q.y)*sz,1.);}`;
    const NCB_FS = `#version 300 es
precision highp float;precision highp int;
uniform int uMode;uniform vec3 uCol;uniform float uBright,uTime;
in vec2 vQ;in float vA;in float vSeed;out vec4 o;
void main(){
 if(uMode==0){float r=length(vQ);if(r>1.)discard;
  vec3 c=uCol*uBright*vA*(exp(-r*r*90.)*2.5+exp(-r*r*9.)*.22);
  if(max(c.r,max(c.g,c.b))<.003)discard;o=vec4(c,0.);return;}
 float flap=abs(sin(uTime*mix(28.,40.,vSeed)+vSeed*30.));
 vec2 q=vQ;float ax=abs(q.x);
 float wing=1.-smoothstep(.8,1.,length(vec2((ax-.45)/(.12+.4*flap),(q.y-.05)/.6)));
 float body=1.-smoothstep(.8,1.,length(vec2(q.x/.12,q.y/.55)));
 float a=max(wing*.85,body)*uBright;if(a<.02)discard;
 vec3 c=mix(vec3(.18,.14,.1),uCol,mix(.55,.8,wing));o=vec4(c*a,a);}`;
    // 26f4a: the clear night's extras (the probe's NCX_FS, as text). Mode 0 (multiplies, like light): the street lamps' light on the
    // street (26f4b). Mode 1 (added): lit windows in the town's buildings (a grid on each wall, some lit; not on trees or the painted
    // sky, told by the picture's own colour with the night colours taken out) and a shooting star (a bright head and a fading trail).
    const NCX_FS = `#version 300 es
${DEPTH_GLSL}
uniform sampler2D uPic;uniform float uHasPic,uTime,uGroundZ,uSkyZ,uSkyNear,uSkyLow;uniform vec2 uLat;uniform int uMode;uniform vec3 uHor,uZen;
uniform float uWnAmt,uWnDense,uWnSize,uWnNear,uWnFar,uWnChange;
uniform vec4 uMet;uniform float uMetT,uMetB,uMetLen,uMetW;
uniform float uPlAmt,uPlR,uPlStart,uPlGap,uPlH;uniform vec2 uPlSides;uniform int uPlN;uniform vec3 uPlCol;uniform float uStars;
out vec4 o;
// the 3D point under a pixel, read from the depth picture (no 2 x 2 block derivatives)
bool posAt(ivec2 c,out vec3 p){c=clamp(c,ivec2(0),ivec2(uViewport)-1);float d=texelFetch(uDepth,c,0).r;if(d>=.99999)return false;
 vec2 q=(vec2(c)+.5)/uViewport*2.-1.;vec4 w=uInv*vec4(q,d*2.-1.,1.);p=w.xyz/w.w;return true;}
// a wall for the lit windows (owner 2026-11-21: dashes on roof edges while the camera moved): the surface's direction worked out on
// each side of the pixel, 2 pixels away, from the depth picture; both must agree (the pixel lies well inside one flat surface) and
// stand upright. The 2 x 2 block derivatives changed with the camera's sub-pixel moves and mixed roof and wall at the edges.
bool wallAt(vec3 p0){ivec2 c=ivec2(gl_FragCoord.xy);vec3 pl,pr,pd,pu;
 if(!posAt(c-ivec2(2,0),pl)||!posAt(c+ivec2(2,0),pr)||!posAt(c-ivec2(0,2),pd)||!posAt(c+ivec2(0,2),pu))return false;
 vec3 n1=cross(p0-pl,pu-p0),n2=cross(pr-p0,p0-pd);float l1=length(n1),l2=length(n2);if(l1<=0.||l2<=0.)return false;
 n1/=l1;n2/=l2;if(dot(n1,n2)<.98)return false;
 return abs(normalize(n1+n2).z)<.3;}
void main(){
 Px x=look();
 float s=dot(x.p.xy,uOut);
 bool sky=x.outside&&(x.d>=.99999||x.p.z>uSkyZ||(s>uSkyNear-60.&&x.p.z>uSkyLow));
 vec3 g=mix(uHor,uZen,smoothstep(-.02,.35,x.dir.z));
 vec3 n=cross(dFdx(x.p),dFdy(x.p));float ln=length(n);n=ln>0.?n/ln:vec3(0.,0.,1.);if(dot(n,uCam-x.p)<0.)n=-n;
 if(uMode==0){
  if(sky||x.d>=.99999||x.k<.01)discard;
  float L=0.;
  for(int i=0;i<24;i++){if(i>=uPlN)break;
   float side=(i%2==0)?uPlSides.x:uPlSides.y;float sAt=uPlStart+float(i/2)*uPlGap+(i%2==1?uPlGap*.5:0.);
   vec3 lp=vec3(uOut*sAt+uLat*side,uGroundZ+uPlH);vec3 d=lp-x.p;if(d.z<5.)continue;
   float r=length(d.xy);L+=(max(dot(n,normalize(d)),0.)*.75+.25)*exp(-r*r/(uPlR*uPlR));}
  if(L<.002)discard;
  float gm=max(.06,(g.r+g.g+g.b)/3.);
  o=vec4(uPlCol*L*uPlAmt*x.k*.6/gm,1.);return;}
 vec3 acc=vec3(0.);
 vec3 c0=uHasPic>.5?texelFetch(uPic,ivec2(gl_FragCoord.xy),0).rgb/max(g,vec3(.02)):vec3(.5);
 // the painted sky behind the town: clearly sky-blue (a pale building with a blue tint is not), far out, as a 0 to 1 amount
 float skyBlue=uHasPic>.5?smoothstep(.16,.24,c0.b-c0.r)*step(.35,c0.b):0.;
 bool bluish=skyBlue>.01;
 float painted=x.outside&&!sky&&s>uSkyNear-60.?skyBlue:0.;
 if(uWnAmt>0.&&x.outside&&!sky&&x.d<.99999){
  float h=x.p.z-uGroundZ;
  if(s>uWall+uWnNear&&s<min(uWall+uWnFar,uSkyNear-60.)&&wallAt(x.p)&&h>100.&&!(uHasPic>.5&&(c0.g>max(c0.r,c0.b)*1.1||bluish))){
   // one coordinate along any wall facing the street or across it (no choice from the pixel's own normal, which is noisy far away)
   float u_=dot(x.p.xy,uLat+uOut);
   vec2 q=vec2(u_,h-100.)/(vec2(120.,140.)*uWnSize),c=floor(q),fq=fract(q);
   uint k=uint(int(c.x)+70000)*73856093u^uint(int(c.y)+70000)*19349663u;
   float per=mix(40.,150.,rnd(k+1u))/max(uWnChange,.05),T=uTime/per+rnd(k+2u),e=floor(T);
   float cur=step(rnd(k+uint(int(e)+1000)*7919u),uWnDense),prev=step(rnd(k+uint(int(e)+999)*7919u),uWnDense);
   float on=mix(prev,cur,smoothstep(0.,.4/per,fract(T)));
   if(on>.001){
    vec2 w=fwidth(q)+1e-4;
    float bx=smoothstep(.27-w.x,.27+w.x,fq.x)*(1.-smoothstep(.73-w.x,.73+w.x,fq.x));
    float by=smoothstep(.3-w.y,.3+w.y,fq.y)*(1.-smoothstep(.75-w.y,.75+w.y,fq.y));
    float win=mix(bx*by,.2,smoothstep(.25,.6,max(w.x,w.y)));
    float r3=rnd(k+3u);vec3 wc=r3<.6?vec3(1.,.7,.36):(r3<.88?vec3(1.,.86,.62):vec3(.62,.76,1.));
    float fl=r3>=.88?.8+.2*sin(uTime*(3.+rnd(k+4u)*5.)+rnd(k+5u)*20.):1.;
    acc+=wc*on*win*fl*mix(.55,1.,rnd(k+6u))*uWnAmt;}}}
 if(uStars>0.&&painted>.01)acc+=vec3(.9,.95,1.)*uStars*starAt(x.dir,uTime)*painted;
 if(uMetB>0.&&x.outside&&(sky||painted>.01)){
  vec2 P=vec2(atan(dot(x.dir.xy,uLat),dot(x.dir.xy,uOut)),asin(clamp(x.dir.z,-1.,1.)));
  vec2 d=P-uMet.xy,ab=uMet.zw-uMet.xy;float len=max(length(ab),1e-4);vec2 dv=ab/len;
  float along=dot(d,dv),across=abs(d.x*dv.y-d.y*dv.x),behind=uMetT*len-along,tl=max(uMetLen*len,1e-4);
  if(behind>-uMetW*4.&&behind<tl){
   float a=exp(-across*across/(uMetW*uMetW))*(behind<0.?exp(-behind*behind/(uMetW*uMetW)):pow(1.-behind/tl,2.)*(.35+.65*exp(-behind/(uMetW*6.))));
   acc+=vec3(.85,.92,1.)*a*uMetB*(sky?1.:painted);}}
 if(max(acc.r,max(acc.g,acc.b))<.002)discard;
 o=vec4(acc,0.);}`;
    // 26f3: the normal day's extras (the probe's CLOUDX_FS, LEAF_VS, LEAF_FS, as text)
    const CLOUDX_FS = `#version 300 es
${DEPTH_GLSL}
uniform float uTime,uAmt,uCover,uSize,uSpeed,uSkyZ,uSkyNear,uSkyLow,uHasPic;uniform vec3 uCol,uShade;uniform sampler2D uPic;out vec4 o;
void main(){
 Px x=look();
 bool sky=x.outside&&(x.d>=.99999||x.p.z>uSkyZ||(dot(x.p.xy,uOut)>uSkyNear-60.&&x.p.z>uSkyLow));
 float blue=1.;
 if(!sky&&uHasPic>.5&&x.outside&&x.dir.z>-.03&&dot(x.p.xy,uOut)>uWall+3000.){
  vec3 c=texelFetch(uPic,ivec2(gl_FragCoord.xy),0).rgb;
  blue=smoothstep(.04,.14,c.b-c.r)*smoothstep(.45,.6,c.b)*step(c.g,c.b+.02);
  sky=blue>.01;}
 if(!sky)discard;
 vec2 q=x.dir.xy/(max(x.dir.z,0.)+.25)*uSize*.9+vec2(uTime*uSpeed*.015,0.);
 float n=noise3(vec3(q*1.3,0.))*.55+noise3(vec3(q*2.9,5.))*.3+noise3(vec3(q*6.5,2.))*.15;
 float c=smoothstep(1.-uCover-.06,1.-uCover+.16,n);
 float a=c*uAmt*blue;
 if(a<.004)discard;
 vec3 col=mix(uShade,uCol,smoothstep(.4,.9,n));
 o=vec4(col*a,a);}`;
    const LEAF_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec4 uP[64],uA[64],uB[64];uniform float uSize,uGround,uFloor,uWall;uniform vec2 uOut;uniform int uMode;
out vec2 vQ;out vec3 vN;out float vType;out float vHue;out float vH;out float vDist;
void main(){
 int i=gl_InstanceID;vec4 P=uP[i],A=uA[i],B=uB[i];
 int row=gl_VertexID>>1,col=gl_VertexID&1;
 vec2 q=vec2(float(row)*.5-1.,float(col)*2.-1.);vQ=q;
 float s=P.w*uSize*9.;vec3 a=A.xyz,b=B.xyz,n=normalize(cross(a,b));
 float gz=dot(P.xy,uOut)<uWall?uFloor:uGround;
 vType=A.w;vHue=B.w;vH=P.z-gz;
 if(uMode==1){
  vec3 af=vec3(a.xy,0.),bf=vec3(b.xy,0.);
  float la=max(length(af),.3),lb=max(length(bf),.3);
  af=normalize(af+vec3(1e-4,0.,0.))*la;bf=normalize(bf+vec3(0.,1e-4,0.))*lb;
  vec3 p=vec3(P.xy,gz+.8)+(af*q.x+bf*q.y)*s*.95;
  vDist=distance(uCam,p);vN=vec3(0.,0.,1.);gl_Position=uVP*vec4(p,1.);return;}
 float curl=(q.y*q.y*.22+q.x*q.x*.06)*s;
 vec3 p=P.xyz+(a*q.x+b*q.y)*s+n*curl+vec3(0.,0.,s*.1+1.5);
 vN=n;vDist=distance(uCam,p);gl_Position=uVP*vec4(p,1.);}`;
    const LEAF_FS = `#version 300 es
precision highp float;precision highp int;
uniform vec3 uLight,uSun;uniform int uMode;
in vec2 vQ;in vec3 vN;in float vType;in float vHue;in float vH;in float vDist;out vec4 o;
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y);}
float shape(vec2 q,int ty){
 float u=q.x,v=q.y;
 if(ty==2){vec2 p=vec2(u+.25,v);float r=length(p),th=atan(p.y,p.x);
  float R=.78*(.38+.62*pow(abs(cos(th*2.5)),1.6))*(1.-.25*smoothstep(2.3,3.1,abs(th)));
  return (R-r)*1.2;}
 float t=(u+.8)/1.75;if(t<0.||t>1.)return -1.;
 float w;
 if(ty==1){w=1.15*pow(t,.45)*pow(1.-t,.55);w*=.5+.5*pow(abs(sin(t*3.1416*4.5+.35)),.6);}
 else{w=1.25*pow(t,.55)*pow(1.-t,.85);w*=1.-.08*pow(abs(sin(t*48.)),3.);}
 return w*.95-abs(v);}
void main(){
 int ty=int(vType+.5);
 float d=shape(vQ,ty);
 float aw=fwidth(d)*1.2+1e-4;
 float stem=(1.-smoothstep(.025,.05,abs(vQ.y)))*step(vQ.x,-.62)*step(-1.,vQ.x)*(ty==2?step(vQ.x,-.85):1.);
 float a=max(smoothstep(0.,aw,d),stem);
 if(uMode==1){float sh=smoothstep(-.15,.25,d)*.2*exp(-max(vH,0.)/70.);if(sh<.01)discard;o=vec4(0.,0.,0.,sh);return;}
 if(a<.02)discard;
 vec3 c=vHue<.25?vec3(.55,.33,.13):vHue<.5?vec3(.86,.58,.18):vHue<.72?vec3(.82,.33,.09):vHue<.9?vec3(.95,.77,.25):vec3(.56,.62,.2);
 c*=.82+.36*vn(vQ*vec2(6.,9.)+vHue*40.);
 c*=mix(.68,1.,smoothstep(0.,.12,d));
 float rib=1.-smoothstep(.015,.035,abs(vQ.y));
 if(ty!=2){c=mix(c,c*1.22+.03,rib*step(-.8,vQ.x));
  float vv=abs(fract((vQ.x-abs(vQ.y)*1.1)*4.)-.5);c*=mix(.86,1.,smoothstep(0.,.08,vv));}
 else{vec2 pm=vec2(vQ.x+.25,vQ.y);float th=atan(pm.y,pm.x);float rv=abs(fract(th*2.5/3.1416+.5)-.5);c*=mix(.85,1.,smoothstep(0.,.05,rv*length(pm)));}
 if(!gl_FrontFacing)c=mix(c,vec3(dot(c,vec3(.33))),.35)*1.12;
 c=mix(c,vec3(.25,.18,.1),stem*(1.-smoothstep(0.,aw,d)));
 float lit=.5+.5*abs(dot(normalize(vN),normalize(uSun)));
 c*=uLight*lit;
 a*=1.-.4*smoothstep(4000.,9000.,vDist);
 o=vec4(c*a,a);}`;

    // 26g2: the rain (the probe's STREAK_VS / STREAK_FS / SPLASH_FS, as text). One drop = one thin streak (4 corners), all made on the
    // graphics card from the drop's number, in a box over the street outside the door (never in the hangar), hidden by the game's
    // depth. The splashes: a whole-screen pass that reads the game's depth; every flat bit of ground outside gets short rings now and
    // then (80-unit cells), like drops landing.
    const STREAK_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uViewport;
uniform float uTime,uSpeed,uLen,uWind,uWidth,uBright,uDrift,uDens,uCount;
uniform vec2 uOut,uLat;uniform vec4 uRange;uniform vec2 uZ;
out vec2 vQ;out float vA;
${HASH_GLSL}
void main(){
 uint id=uint(gl_InstanceID)*5u+11u;
 float a=rnd(id),b=rnd(id+1u),c=rnd(id+2u),d=rnd(id+3u),e=rnd(id+4u);
 float v=uSpeed*mix(.8,1.2,c);
 float w=uWind*v*.35;
 float span=max(uRange.w-uRange.z,1.),height=max(uZ.y-uZ.x,1.);
 float s=uRange.x+30.+max(uRange.y-uRange.x-30.,1.)*pow(a,1.35);
 // uDrift = the wind added up over time (wind x time while the wind does not change), so a gust's changing wind never makes the drops jump
 float u=uRange.z+span*fract(b+v*.35*uDrift/span);
 float phase=fract(d+v*uTime/height);
 vec3 head=vec3(uOut*s+uLat*u,uZ.y-phase*height);
 vec3 axis=normalize(vec3(uLat*w,-v));
 vec3 tail=head-axis*v*.022*uLen;
 vec3 toCam=uCam-head;float dist=length(toCam);
 vec3 side=cross(axis,toCam);side=length(side)<.001?vec3(uLat,0.):normalize(side);
 vec4 ch=uVP*vec4(head,1.),cs=uVP*vec4(head+side,1.);
 if(ch.w<1.||cs.w<1.){gl_Position=vec4(2.,2.,2.,1.);vQ=vec2(0.);vA=0.;return;}
 float ppu=length((cs.xy/cs.w-ch.xy/ch.w)*uViewport*.5);
 float wide=uWidth*mix(.9,1.6,e);
 float cover=min(1.,wide*ppu/.75);
 wide=max(wide,.75/max(ppu,.0001));
 float sgn=float(gl_VertexID&1)*2.-1.,along=float(gl_VertexID>>1);
 gl_Position=uVP*vec4(mix(head,tail,along)+side*sgn*wide,1.);
 vQ=vec2(sgn,along);
 vA=uBright*(.22+.28*e)*cover*smoothstep(0.,.06,phase)*(1.-smoothstep(.94,1.,phase))*smoothstep(120.,500.,dist)*(1.-smoothstep(9000.,14000.,dist));
 // gusts (v1.51): only the first uDens part of the drops shows; the others fade in as a gust gets heavier
 if(uDens<.9999)vA*=1.-smoothstep(uDens-.03,uDens,(float(gl_InstanceID)+.5)/max(uCount,1.));
}`;
    const STREAK_FS = `#version 300 es
precision highp float;
in vec2 vQ;in float vA;uniform vec3 uColor;out vec4 o;
void main(){
 float a=vA*(1.-smoothstep(.35,1.,abs(vQ.x)))*smoothstep(0.,.08,vQ.y)*(1.-.6*vQ.y);
 if(a<.002)discard;
 o=vec4(uColor*a,a);
}`;
    const SPLASH_FS = `#version 300 es
precision highp float;precision highp int;
uniform highp sampler2D uDepth;uniform mat4 uInv;uniform vec3 uCam;uniform vec2 uViewport;
uniform float uTime,uRate,uBright,uWall;uniform vec2 uOut;uniform vec3 uColor;
out vec4 o;
${HASH_GLSL}
void main(){
 float d=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r;
 vec4 wp=uInv*vec4(gl_FragCoord.xy/uViewport*2.-1.,d*2.-1.,1.);
 vec3 p=wp.xyz/wp.w;
 vec3 n=cross(dFdx(p),dFdy(p));
 if(d>=.99999)discard;
 if(dot(p.xy,uOut)<uWall+20.)discard;
 float dist=distance(p,uCam);if(dist>7000.)discard;
 float flat_=abs(n.z)/max(length(n),.00001);if(flat_<.75)discard;
 vec2 cell=floor(p.xy/80.);
 uint key=uint(int(cell.x)+40000)*73856093u^uint(int(cell.y)+40000)*19349663u;
 float period=.3+rnd(key)*.45;
 float age=fract(uTime/period+rnd(key+1u))*period;
 if(age>.16||rnd(key+2u)>uRate)discard;
 vec2 c=(cell+.2+.6*vec2(rnd(key+3u),rnd(key+4u)))*80.;
 float r=length(p.xy-c)/(4.+age*170.);
 if(r>1.)discard;
 float ring=smoothstep(.55,.8,r)*(1.-smoothstep(.85,1.,r));
 float dot_=exp(-r*r*40.)*(1.-smoothstep(0.,.05,age));
 float a=(ring*.6+dot_*.5)*smoothstep(0.,.01,age)*(1.-smoothstep(.06,.16,age))*flat_*uBright*(1.-smoothstep(3500.,7000.,dist));
 o=vec4(uColor*a,a);
}`;
    // 26g4a: the lightning bolt (the probe's BOLT_VS / BOLT_FS, as text): the grey sky mesh drawn again, each pixel looking up the bolt
    // picture by its direction across the door and its height, added while the flash lasts.
    const BOLT_VS = `#version 300 es
precision highp float;
in vec3 aP;in vec2 aT;uniform mat4 uVP;uniform vec3 uOff;out vec3 vW;
void main(){vW=aP+uOff;gl_Position=uVP*vec4(vW,1.);}`;
    const BOLT_FS = `#version 300 es
precision highp float;
in vec3 vW;uniform sampler2D uBoltTex;uniform vec3 uCam;uniform vec2 uOut,uLat;uniform float uBolt,uFlash,uTop;out vec4 o;
void main(){vec3 d=normalize(vW-uCam);float az=atan(dot(d.xy,uLat),dot(d.xy,uOut)),el=asin(clamp(d.z,-1.,1.));
 vec2 q=vec2(az/1.2+.5,.5-el/(2.*uTop));if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.)discard;
 float b=texture(uBoltTex,q).r,g=textureLod(uBoltTex,q,5.).r;
 o=vec4(vec3(.86,.9,1.)*(b*1.7+g*1.6)*uBolt*pow(clamp(uFlash,0.,1.),.5),0.);}`;
    // 26g5: the wet floor by the door (the probe's WET_FS, as text): a whole-screen pass over the copied depth: the flat floor from a
    // ragged reach inside to the door, and the street outside fading out far away, darker, with puddles that mirror the picture drawn
    // so far (walked along the mirrored ray), lit in a flash, small rings in the puddles while it rains.
    const WET_FS = `#version 300 es
${DEPTH_GLSL}
uniform sampler2D uCol;uniform mat4 uVP;uniform vec2 uLat;uniform vec3 uLim,uSky,uFlashCol;
uniform float uAmt,uDepthW,uPud,uShine,uFloorZ,uFlash,uTime,uHasCol,uRings;out vec4 o;
uniform sampler2D uMir;uniform float uHasMir;
// The real mirror: the flipped copy, street below (half 0), floor above (half .5)
vec3 mirAt(vec2 uv,float h){uv=clamp(uv,vec2(.002),vec2(.998));return texture(uMir,vec2(uv.x,uv.y*.5+h)).rgb;}
void main(){
 Px x=look();if(x.d>=.99999)discard;
 float s=dot(x.p.xy,uOut);
 // inside: from the ragged reach to the door; outside (the street, out in the rain): wet all over, fading out far away, so there is no line
 // where the hangar's floor ends
 if(s<uWall-uDepthW*1.6-200.||s>uWall+2600.)discard;
 if(x.p.z>uFloorZ+6.||x.p.z<uFloorZ-300.)discard;
 vec3 n=cross(dFdx(x.p),dFdy(x.p));if(abs(n.z)/max(length(n),1e-5)<.9)discard;
 float l=dot(x.p.xy,uLat);
 float side=smoothstep(uLim.x,uLim.x+uLim.z,l)*(1.-smoothstep(uLim.y-uLim.z,uLim.y,l));
 side=mix(side,1.,smoothstep(uWall,uWall+300.,s));
 float nz=noise3(vec3(x.p.xy/260.,1.))*.6+noise3(vec3(x.p.xy/70.,5.))*.4;
 float reach=uWall-uDepthW*(.55+.9*nz);
 float w=smoothstep(reach-60.,reach+160.,s)*side*uAmt*(1.-smoothstep(uWall+1400.,uWall+2600.,s));
 if(w<.003)discard;
 float pn=noise3(vec3(x.p.xy/150.,9.))*.7+noise3(vec3(x.p.xy/45.,2.))*.3;
 float pud=smoothstep(.52,.66,pn)*uPud*smoothstep(reach,reach+300.,s);
 float F=.04+.96*pow(1.-abs(x.dir.z),5.);
 vec3 rd=vec3(x.dir.xy,-x.dir.z);
 vec2 rip=(vec2(noise3(vec3(x.p.xy/16.,uTime*1.3)),noise3(vec3(x.p.xy/16.+7.,uTime*1.3)))-.5)*mix(.06,.02,pud);
 rd.xy+=rip;
 rd=normalize(rd);
 bool useMir=uHasMir>.5;
 vec2 suv=gl_FragCoord.xy/uViewport+rip*.2;
 vec3 mS=useMir?mirAt(suv,0.):uSky;
 vec3 rc=useMir?mirAt(suv,.5):uSky;
 if(uHasCol>.5&&(!useMir||x.k<.999)){
  vec3 q=x.p+vec3(0.,0.,1.);float stepL=25.;
  for(int i=0;i<40;i++){
   q+=rd*stepL;stepL*=1.09;
   vec4 c=uVP*vec4(q,1.);if(c.w<=1.)break;
   vec3 ss=c.xyz/c.w;if(abs(ss.x)>1.||abs(ss.y)>1.)break;
   vec2 uv=ss.xy*.5+.5;
   float sd=texelFetch(uDepth,ivec2(uv*uViewport),0).r;
   if(ss.z*.5+.5>sd){
    vec4 wp=uInv*vec4(ss.xy,sd*2.-1.,1.);
    float gap=distance(uCam,q)-distance(uCam,wp.xyz/wp.w);
    if(gap<stepL*1.5+40.){
     float edge=1.-smoothstep(.8,1.,max(abs(ss.x),abs(ss.y)));
     rc=mix(rc,texture(uCol,uv).rgb,edge);}
    break;}
  }
 }
 if(useMir)rc=mix(rc,mS,x.k);
 rc+=uFlashCol*uFlash*1.2;
 float ring=0.;
 if(uRings>0.&&pud>.05){
  vec2 cell=floor(x.p.xy/55.);
  uint key=uint(int(cell.x)+40000)*73856093u^uint(int(cell.y)+40000)*19349663u;
  float period=.5+rnd(key)*.9,age=fract(uTime/period+rnd(key+1u))*period;
  if(age<.5&&rnd(key+2u)<.45*uRings){
   vec2 c=(cell+.2+.6*vec2(rnd(key+3u),rnd(key+4u)))*55.;
   float r=length(x.p.xy-c)/(2.+age*60.);
   ring=smoothstep(.6,.85,r)*(1.-smoothstep(.9,1.,r))*(1.-age/.5)*pud;}
 }
 // damp concrete mirrors a little at a low look; standing water mirrors a lot more (at least a quarter, more at a low look)
 float refl=w*uShine*mix(F*.6,.25+.75*F,pud);
 float dark=w*(.3+.25*pud);
 o=vec4(rc*refl+uSky*ring*.5*w,dark);
}`;
    // The real mirror: hangar pieces drawn flipped under a flat plane (uPlane, the street or the floor) into a hidden picture,
    // which the wet floor reads; what lies at or under the plane (the ground itself, kerbs) is left out, and each point gets the
    // time of day colour it gets when seen directly (stage 1's rule).
    const MIRROR_VS = `#version 300 es
precision highp float;
in vec3 aP;in vec2 aT;uniform mat4 uVP;uniform vec3 uOff;uniform float uPlane;out vec2 vT;out vec3 vW;
void main(){vT=aT;vec3 p=aP+uOff;vW=p;gl_Position=uVP*vec4(p.xy,2.*uPlane-p.z,1.);}`;
    const MIRROR_FS = `#version 300 es
precision highp float;
in vec2 vT;in vec3 vW;uniform sampler2D uTex;uniform int uMode;uniform float uPlane,uWall,uDoorIn,uDoorOut;uniform vec2 uOut;
uniform vec3 uCam,uIn,uHor,uZen;out vec4 o;
void main(){
 if(vW.z<uPlane+1.)discard;
 vec3 n=cross(dFdx(vW),dFdy(vW));if(vW.z<uPlane+40.&&abs(n.z)>.9*max(length(n),1e-5))discard;
 vec4 c=texture(uTex,vT);if(uMode==1&&c.a<.5)discard;
 vec3 d=normalize(vW-uCam);float k=smoothstep(uWall-uDoorIn,uWall+uDoorOut,dot(vW.xy,uOut));
 o=vec4(c.rgb*mix(uIn,mix(uHor,uZen,smoothstep(-.02,.35,d.z)),k),1.);}`;
    // 26g5: the door drips (the probe's DRIP_VS / DRIP_FS, as text): each drop lets go from a spot on the door's top edge now and then,
    // falls faster and faster (a streak that gets longer as it speeds up), and makes a small ring on the floor where it lands.
    const DRIP_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uViewport;
uniform float uTime,uG,uTop,uGround,uAt,uWidth,uBright,uWind,uSplash;
uniform vec2 uOut,uLat,uSpan;
out vec2 vQ;out float vA;flat out int vKind;
${HASH_GLSL}
void main(){
 uint id=uint(gl_InstanceID)*6u+501u;
 float a=rnd(id),b=rnd(id+1u),c=rnd(id+2u),e=rnd(id+4u);
 float h=max(uTop-uGround,10.),T=sqrt(2.*h/uG);
 float period=T*mix(1.15,3.2,b);
 float age=fract(uTime/period+c)*period;
 float u=mix(uSpan.x,uSpan.y,a);
 float sgn=float(gl_VertexID&1)*2.-1.,along=float(gl_VertexID>>1);
 vQ=vec2(0.);vA=0.;vKind=0;gl_Position=vec4(2.,2.,2.,1.);
 float push=uWind*35.;
 if(age<T){
  float z=uTop-.5*uG*age*age,vel=uG*age;
  float drift=push*(age/T)*(age/T);
  vec3 head=vec3(uOut*uAt+uLat*(u+drift),z);
  vec3 tail=head+vec3(0.,0.,max(6.,vel*.04));
  vec3 toCam=uCam-head;float dist=length(toCam);
  vec3 side=cross(vec3(0.,0.,1.),toCam);side=length(side)<.001?vec3(uLat,0.):normalize(side);
  vec4 ch=uVP*vec4(head,1.),cs=uVP*vec4(head+side,1.);
  if(ch.w<1.||cs.w<1.)return;
  float ppu=length((cs.xy/cs.w-ch.xy/ch.w)*uViewport*.5);
  float wide=uWidth*mix(1.4,2.4,e);
  float cover=min(1.,wide*ppu/.75);wide=max(wide,.75/max(ppu,.0001));
  gl_Position=uVP*vec4(mix(head,tail,along)+side*sgn*wide,1.);
  vQ=vec2(sgn,1.-along);
  vA=uBright*mix(.35,.6,e)*cover*smoothstep(0.,.08,age/T)*smoothstep(80.,300.,dist);
  return;
 }
 float k=(age-T)/.22;
 if(uSplash<=0.||k>=1.)return;
 vec2 q=vec2(sgn,along*2.-1.);
 float r=mix(3.,26.,sqrt(k))*uSplash;
 vec3 ctr=vec3(uOut*uAt+uLat*(u+push),uGround+1.5);
 gl_Position=uVP*vec4(ctr+(vec3(uOut,0.)*q.x+vec3(uLat,0.)*q.y)*r,1.);
 vQ=q;vKind=1;
 vA=uBright*.7*uSplash*(1.-k)*smoothstep(80.,300.,distance(uCam,ctr));
}`;
    const DRIP_FS = `#version 300 es
precision highp float;
in vec2 vQ;in float vA;flat in int vKind;uniform vec3 uColor;out vec4 o;
void main(){float a;
 if(vKind==0)a=vA*(1.-smoothstep(.3,1.,abs(vQ.x)))*mix(.3,1.,vQ.y);
 else{float r=length(vQ);a=vA*(smoothstep(.55,.82,r)*(1.-smoothstep(.86,1.,r))*.8+exp(-r*r*30.)*.35);}
 if(a<.002)discard;o=vec4(uColor*a,a);}`;
    // the foggy looks' extras (26h): mode 0 = the door beam's lit patch (multiplies), mode 1 = the floor fog, the fog banks, the light
    // shaft through the door, the night's searchlight and the ring lamps' cones (laid over); the probe's own text
    const FOGX_FS = `#version 300 es
${DEPTH_GLSL}
uniform mat4 uVP;uniform vec2 uLat;uniform vec3 uRoomMax;uniform float uTime,uFloorZ,uGroundZ,uFar;uniform int uMode;
uniform float uFlAmt,uFlH,uFlDepth,uFlSpeed,uFlLump,uFlOutR;uniform vec3 uFlIn,uFlOutC;
uniform float uBkAmt,uBkSize,uBkSpeed,uBkGap,uBkHigh,uBkStart;uniform vec3 uBkCol;
uniform float uBmAmt,uBmPool,uBmDust,uBmSoft;uniform vec3 uBmCol,uBmDir,uDoor;
uniform float uSkyZ,uSkyNear,uSkyLow;
uniform float uSlAmt,uSlW;uniform vec3 uSlO,uSlD,uSlCol;
uniform float uCnAmt,uCnTan,uCnReach,uCnDust;uniform vec3 uCnCol;uniform vec3 uCnLamp[8];uniform int uCnN;
out vec4 o;
float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
// how much of the door's light reaches q: 1 inside the shaft, soft at its edges, weaker the further it has come in
float shaft(vec3 q,out float ray){
 ray=1.;float s=dot(q.xy,uOut);if(s>uWall)return 0.;
 vec3 bk=-uBmDir;float bo=dot(bk.xy,uOut);if(bo<.02)return 0.;
 float t=(uWall-s)/bo;vec3 d=q+bk*t;float l=dot(d.xy,uLat);
 // rays: where the light came through the door (across its width, a little up and down) decides a streak, so the streaks run along the light
 ray=noise3(vec3(l/70.,d.z/420.,uTime*.06))*.7+noise3(vec3(l/23.,d.z/160.,uTime*.1+4.))*.3;
 return smoothstep(uDoor.x,uDoor.x+uBmSoft,l)*(1.-smoothstep(uDoor.y-uBmSoft,uDoor.y,l))
  *(1.-smoothstep(uDoor.z-uBmSoft,uDoor.z,d.z))*step(uFloorZ-60.,d.z)*exp(-t/1800.);}
// 0 when something drawn in the picture (the tank, the platform) stands between p and the door along the light
float unshaded(vec3 p){vec3 q=p+vec3(0.,0.,3.);float st=18.;
 for(int i=0;i<24;i++){q-=uBmDir*st;st*=1.12;
  if(dot(q.xy,uOut)>uWall)return 1.;
  vec4 c=uVP*vec4(q,1.);if(c.w<=1.)return 1.;vec3 ss=c.xyz/c.w;if(abs(ss.x)>1.||abs(ss.y)>1.)return 1.;
  float sd=texelFetch(uDepth,ivec2(clamp((ss.xy*.5+.5)*uViewport,vec2(0.),uViewport-1.)),0).r;
  if(ss.z*.5+.5>sd){vec4 w=uInv*vec4(ss.xy,sd*2.-1.,1.);float gap=distance(uCam,q)-distance(uCam,w.xyz/w.w);if(gap>4.&&gap<140.)return 0.;}}
 return 1.;}
void main(){
 Px x=look();vec3 nr=cross(dFdx(x.p),dFdy(x.p));
 if(uMode==0){
  if(x.d>=.99999||dot(x.p.xy,uOut)>uWall)discard;
  float ln=length(nr);vec3 n=ln>0.?nr/ln:vec3(0.,0.,1.);if(dot(n,uCam-x.p)<0.)n=-n;
  float ray;float face=max(dot(n,-uBmDir),0.),sh=shaft(x.p,ray)*face*mix(1.,.55+.9*ray,uBmDust*.6);
  if(sh<.003)discard;
  sh*=unshaded(x.p);if(sh<.003)discard;
  o=vec4(uBmCol*sh*uBmPool,1.);return;}
 float L=x.d>=.99999?1e7:x.dist;vec3 c=uCam,dv=x.dir;float j=ign();
 float s0=dot(c.xy,uOut),ds=dot(dv.xy,uOut);
 float tau=0.;vec3 col=vec3(0.);
 if(uFlAmt>0.){
  float top=uFloorZ+uFlH*3.,t0=-1.,t1=min(L,6000.);
  if(c.z<top)t0=0.;else if(dv.z<-1e-4)t0=(top-c.z)/dv.z;
  if(dv.z>1e-4&&c.z<top)t1=min(t1,(top-c.z)/dv.z);
  if(t0>=0.&&t1>t0){float dt=(t1-t0)/10.;
   for(int i=0;i<10;i++){vec3 q=c+dv*(t0+(float(i)+j)*dt);float s=dot(q.xy,uOut);
    float front=uWall-uFlDepth*(.5+noise3(vec3(dot(q.xy,uLat)/650.,uTime*uFlSpeed*.025,1.)));
    float m=smoothstep(front-200.,front+300.,s)*(1.-smoothstep(uWall+uFlOutR*.35,uWall+uFlOutR+1.,s));
    if(m<.001)continue;
    vec3 nq=vec3((q.xy+uOut*uTime*uFlSpeed*22.)/170.,q.z/70.+uTime*uFlSpeed*.05);
    float n=noise3(nq)*.65+noise3(nq*2.3+5.)*.35;
    float a=exp(-max(q.z-uFloorZ,0.)/max(uFlH,1.))*m*mix(1.,smoothstep(.25,.8,n)*1.8,uFlLump)*dt*.006*uFlAmt;
    tau+=a;col+=a*mix(uFlIn,uFlOutC,smoothstep(uWall-400.,uWall+300.,s));}}}
 if(uBkAmt>0.&&ds>1e-3){
  float tA=max(0.,(uWall+max(uBkStart,40.)-s0)/ds),tB=min(L,(uFar-s0)/ds);
  if(tB>tA){float dt=(tB-tA)/14.;
   for(int i=0;i<14;i++){vec3 q=c+dv*(tA+(float(i)+j)*dt);
    vec3 nq=vec3((q.xy+uLat*uTime*uBkSpeed*45.)/uBkSize,q.z/(uBkSize*.5)+uTime*uBkSpeed*.012);
    float n=noise3(nq)*.7+noise3(nq*2.1+3.)*.3;
    float a=exp(-max(q.z-uGroundZ,0.)/max(uBkHigh,1.))*mix(1.,smoothstep(.4,.68,n)*2.6,uBkGap)*dt*.0003*uBkAmt;
    tau+=a;col+=a*uBkCol;}}}
 vec3 add=vec3(0.);
 // v1.59 the searchlight: a beam from far out in the town, leaning and swinging slowly, seen where it passes in front of what the pixel
 // shows (the sky counts as endless); brightest near its foot, softer and wider higher up
 if(uSlAmt>0.){
  bool sky=x.d>=.99999||x.p.z>uSkyZ||(dot(x.p.xy,uOut)>uSkyNear-60.&&x.p.z>uSkyLow);
  float Lb=sky?1e7:L;
  vec3 w0=c-uSlO;float b=dot(dv,uSlD),d1=dot(dv,w0),e1=dot(uSlD,w0),den=max(1.-b*b,1e-4);
  float t=(b*e1-d1)/den,u=(e1-b*d1)/den;
  if(t>0.&&t<Lb&&u>0.){
   float dist=length(c+dv*t-(uSlO+uSlD*u)),w=uSlW*(45.+u*.055);
   float k=exp(-dist*dist/(w*w)*1.6)*smoothstep(0.,400.,u)*(1.-smoothstep(9000.,16000.,u))*(70./(45.+u*.02));
   float n=noise3(vec3(u/500.-uTime*.15,dist/90.,uTime*.05));
   add+=uSlCol*k*mix(.75,1.25,n)*uSlAmt*.55;}}
 // v1.59 the hangar lamps' cones: each lamp shines down, and the fog inside lights up in a cone under it (with slow swirls)
 if(uCnAmt>0.&&uCnN>0&&s0<uWall){
  float tE=min(L,4000.);if(ds>1e-4)tE=min(tE,(uWall-s0)/ds);
  float dt=tE/16.,sum=0.;
  for(int i=0;i<16;i++){vec3 q=c+dv*((float(i)+j)*dt);if(q.z<uFloorZ)continue;
   float lit=0.;
   for(int k=0;k<8;k++){if(k>=uCnN)break;vec3 v=q-uCnLamp[k];float down=-v.z;if(down<5.)continue;
    float r=length(v.xy),edge=down*uCnTan+12.;
    lit+=(1.-smoothstep(edge*.65,edge,r))/(1.+down*down/(uCnReach*uCnReach))*smoothstep(5.,40.,down);}
   if(lit<.001)continue;
   float n=noise3(vec3((q.xy+uLat*uTime*8.)/90.,q.z/90.+uTime*.04));
   sum+=lit*mix(1.,.4+1.2*n,uCnDust)*dt;}
  add+=uCnCol*sum*.0011*uCnAmt;}
 if(uBmAmt>0.&&s0<uWall){
  float tE=min(L,5000.);if(ds>1e-4)tE=min(tE,(uWall-s0)/ds);
  float dt=tE/14.,sum=0.;
  for(int i=0;i<14;i++){vec3 q=c+dv*((float(i)+j)*dt);if(q.z>uRoomMax.z||q.z<uFloorZ)continue;
   float ray;float sh=shaft(q,ray);if(sh<.001)continue;
   float n=noise3(vec3((q.xy-uLat*uTime*12.)/120.,q.z/120.+uTime*.03));
   sum+=sh*mix(1.,smoothstep(.3,.75,ray)*1.6+.1,uBmDust)*mix(1.,.6+.8*n,uBmDust*.5)*dt;}
  add=uBmCol*sum*.00012*uBmAmt;}
 float f=1.-exp(-tau);vec3 fc=tau>0.?col/tau:vec3(0.);
 if(f<.002&&dot(add,vec3(1.))<.002)discard;
 o=vec4(fc*f+add*(1.-f),f);}`;
    // falling and floating specks: mode 0 = snow outside, mode 1 = the dust floating in the hangar's light (26h), mode 2 = snow blown
    // inside; the probe's own text
    const FLAKE_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uViewport;uniform float uTime,uSpeed,uSize,uWind,uSway,uBright,uDrift,uGust;uniform int uMode;
uniform int uLampN;uniform float uLampStart,uLampGap,uLampZ,uLampR,uLampGlow;uniform vec2 uLampSides;
uniform vec2 uOut,uLat;uniform vec4 uRange;uniform vec2 uZ;uniform vec3 uRoomMin,uRoomMax;
out vec2 vQ;out float vA;out float vRot;out float vShape;out float vWarm;
${HASH_GLSL}
void main(){
 vWarm=0.;
 uint id=uint(gl_InstanceID)*7u+101u;
 float a=rnd(id),b=rnd(id+1u),c=rnd(id+2u),d=rnd(id+3u),e=rnd(id+4u),g=rnd(id+5u);
 vec3 pos;float size,alpha,flk=0.,rot=0.;
 if(uMode!=1){
  // v1.50 snow made more real: mostly small flakes and a few big clumps (the big ones fall a little faster and swing wider); each flake
  // circles as it falls (a spiral, its own speed and width); gusts come and go for all flakes together; a flake tumbles as it falls,
  // so it flickers as its flat side turns to the light; its outline is ragged, not a perfect dot; flakes near the eye are bigger and
  // softer (out of focus)
  float big=pow(e,3.);
  float v=uSpeed*mix(.75,1.25,c)*mix(.9,1.3,big);
  float gust=1.+uGust*1.5;
  float ph=e*6.2832+uTime*mix(.5,1.4,g),sw=uSway*mix(20.,60.,d)*mix(1.,1.6,big)*gust;
  vec2 spiral=vec2(sin(ph),cos(ph))*sw;
  if(uMode==0){
   float span=max(uRange.w-uRange.z,1.),height=max(uZ.y-uZ.x,1.);
   float s=uRange.x+30.+max(uRange.y-uRange.x-30.,1.)*pow(a,1.35);
   float u=uRange.z+span*fract(b+uDrift/span);
   float phase=fract(d+v*uTime/height);
   pos=vec3(uOut*(s+spiral.y*.5)+uLat*(u+spiral.x),uZ.y-phase*height);
   alpha=smoothstep(0.,.05,phase)*(1.-smoothstep(.95,1.,phase));
   // v1.74 near a street lamp a flake is lit by it (warm, brighter): the lamps stand where the street lamps are drawn
   if(uLampN>0){float w=0.;
    for(int i=0;i<24;i++){if(i>=uLampN)break;
     float sd=(i%2==0)?uLampSides.x:uLampSides.y,sAt=uLampStart+float(i/2)*uLampGap+(i%2==1?uLampGap*.5:0.);
     vec3 d=pos-vec3(uOut*sAt+uLat*sd,uLampZ);w+=exp(-dot(d,d)/(uLampR*uLampR))*(d.z<0.?1.:.6);}
    vWarm=min(3.,w*uLampGlow);}
  }else{
   // inside: spread through the hangar's room like the dust in the light, falling slowly (sheltered), drifting with the wind,
   // fading in at the roof, out at the floor and at the room's sides (so a flake that wraps round never pops)
   vec3 ext=max(uRoomMax-uRoomMin,vec3(1.));
   float phase=fract(d+v*.6*uTime/ext.z);
   vec2 xy=fract(vec2(a,b)+uLat*uDrift*.5/ext.xy);
   pos=vec3(uRoomMin.xy+ext.xy*xy+vec2(spiral.x,spiral.y*.5),uRoomMax.z-phase*ext.z);
   alpha=smoothstep(0.,.08,phase)*(1.-smoothstep(.92,1.,phase))
    *smoothstep(0.,.06,xy.x)*(1.-smoothstep(.94,1.,xy.x))*smoothstep(0.,.06,xy.y)*(1.-smoothstep(.94,1.,xy.y));
  }
  size=uSize*mix(3.5,10.,e*e)*mix(1.,1.4,big);
  float tumble=abs(sin(uTime*mix(1.5,4.,c)+g*6.2832));
  alpha*=uBright*mix(.55,1.,g)*mix(.5,1.,tumble);
  rot=a*6.2832+uTime*mix(-1.5,1.5,b);flk=1.;
 }else{
  pos=uRoomMin+(uRoomMax-uRoomMin)*vec3(a,b,c)+vec3(sin(uTime*.13*mix(.5,1.5,d)+e*6.28),cos(uTime*.11*mix(.5,1.5,e)+g*6.28),sin(uTime*.09+d*6.28))*60.;
  size=uSize*mix(1.2,3.,e);
  alpha=uBright*mix(.15,.6,g)*(.5+.5*sin(uTime*mix(.5,2.,a)+d*6.28));
 }
 vec3 toCam=uCam-pos;float dist=length(toCam);
 vec4 ch=uVP*vec4(pos,1.);
 vRot=rot;vShape=0.;
 if(ch.w<1.){gl_Position=vec4(2.,2.,2.,1.);vQ=vec2(0.);vA=0.;return;}
 if(flk>.5){float near=1.-smoothstep(150.,700.,dist);size*=1.+.6*near;alpha*=1.-.35*near;vShape=1.+near;}
 vec3 side=cross(vec3(0.,0.,1.),toCam);side=length(side)<.001?vec3(1.,0.,0.):normalize(side);vec3 up=normalize(cross(toCam,side));
 vec4 cs=uVP*vec4(pos+side,1.);float ppu=length((cs.xy/cs.w-ch.xy/ch.w)*uViewport*.5);
 float cover=min(1.,size*ppu/1.5);size=max(size,1.5/max(ppu,.0001));
 vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);
 gl_Position=uVP*vec4(pos+(side*q.x+up*q.y)*size,1.);vQ=q;
 vA=alpha*cover*smoothstep(60.,250.,dist);
}`;
    const FLAKE_FS = `#version 300 es
precision highp float;
in vec2 vQ;in float vA;in float vRot;in float vShape;in float vWarm;uniform vec3 uColor,uLampCol;uniform float uAlphaMul;out vec4 o;
void main(){
 float a;
 if(vShape<.5){a=vA*(1.-smoothstep(.25,1.,length(vQ)));}
 else{
  // a snowflake: a ragged, slowly turning outline with a brighter core; out of focus (near the eye) = rounder and softer
  float blur=vShape-1.;
  vec2 q=mat2(cos(vRot),sin(vRot),-sin(vRot),cos(vRot))*vQ;
  float r=length(q),an=atan(q.y,q.x);
  float edge=mix(.8+.1*sin(an*6.)+.07*sin(an*3.+1.7),.92,blur);
  a=vA*min(1.,(1.-smoothstep(mix(.3,.05,blur)*edge,edge,r))*.8+.35*exp(-r*r*mix(14.,5.,blur)));
 }
 a*=1.+vWarm*.6;if(a<.003)discard;o=vec4((uColor+uLampCol*vWarm)*a,min(1.,a*uAlphaMul));}`;
    // The New Year 2027 square's snow (46a step 2b; ours, not the probe's): the flakes of FLAKE_VS's snow outside (the same spiral,
    // gusts, tumble, sizes and the soft near ones, drawn by FLAKE_FS unchanged), but placed in the camera's view over the whole open
    // square instead of a box outside a door. Each flake keeps its own distance out from the view's start (from uStart to the reach,
    // shared out by uSpread), its own place across the view's width at that distance (the wind's drift wraps round inside it) and falls
    // from a little above the view's top at that distance to the ground; the far ones fade out before the reach's end. Every number of
    // its look is a setting (SquareSnow in lobby_presets.ts): uNear = hidden closer than / fully shown from, uClose = the close-up
    // distance, how much bigger and dimmer, uSizes = the smallest and biggest flake.
    const SQ_FLAKE_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam,uEye,uClose;uniform vec2 uViewport,uOut,uLat,uTan,uZ,uNear,uSizes;
uniform float uTime,uSpeed,uSize,uSway,uBright,uDrift,uGust,uReach,uStart,uSpread,uSpill,uFar,uSwirl,uFlicker,uLampR,uLampGlow;
uniform vec3 uLamp[4];uniform int uLampN;
out vec2 vQ;out float vA;out float vRot;out float vShape;out float vWarm;
${HASH_GLSL}
void main(){
 vWarm=0.;
 uint id=uint(gl_InstanceID)*7u+101u;
 float a=rnd(id),b=rnd(id+1u),c=rnd(id+2u),d=rnd(id+3u),e=rnd(id+4u),g=rnd(id+5u);
 float big=pow(e,3.);
 float v=uSpeed*mix(.75,1.25,c)*mix(.9,1.3,big);
 float gust=1.+uGust*uSwirl;
 float ph=e*6.2832+uTime*mix(.5,1.4,g),sw=uSway*mix(20.,60.,d)*mix(1.,1.6,big)*gust;
 vec2 spiral=vec2(sin(ph),cos(ph))*sw;
 float start=max(uStart,0.),reach=max(uReach,start+200.);
 float s=mix(start,reach,pow(a,max(uSpread,.05)));
 float half_=s*uTan.x+max(uSpill,0.);
 float u=(fract(b+uDrift/(2.*half_))-.5)*2.*half_;
 float top=min(uZ.y,uEye.z+s*uTan.y+max(uSpill,0.)),height=max(top-uZ.x,1.);
 float phase=fract(d+v*uTime/height);
 vec3 pos=vec3(uEye.xy+uOut*(s+spiral.y*.5)+uLat*(u+spiral.x),top-phase*height);
 float alpha=smoothstep(0.,.05,phase)*(1.-smoothstep(.95,1.,phase))*(1.-smoothstep(clamp(uFar,0.,.99),1.,s/reach));
 // 2e: a flake passing near a street lamp is lit by it (warm, brighter), as the snowy looks' flakes by their street lamps
 if(uLampN>0&&uLampGlow>0.){float w=0.,r2=max(uLampR*uLampR,1.);
  for(int i=0;i<4;i++){if(i>=uLampN)break;vec3 dl=pos-uLamp[i];w+=exp(-dot(dl,dl)/r2)*(dl.z<0.?1.:.6);}
  vWarm=min(3.,w*uLampGlow);}
 float size=uSize*mix(uSizes.x,uSizes.y,e*e)*mix(1.,1.4,big);
 float tumble=abs(sin(uTime*mix(1.5,4.,c)+g*6.2832));
 alpha*=uBright*mix(.55,1.,g)*mix(1.-clamp(uFlicker,0.,1.),1.,tumble);
 vec3 toCam=uCam-pos;float dist=length(toCam);
 vec4 ch=uVP*vec4(pos,1.);
 vRot=a*6.2832+uTime*mix(-1.5,1.5,b);vShape=0.;
 if(ch.w<1.){gl_Position=vec4(2.,2.,2.,1.);vQ=vec2(0.);vA=0.;return;}
 float cz=max(uClose.x,1.),near=1.-smoothstep(cz*.21,cz,dist);size*=1.+uClose.y*near;alpha*=1.-clamp(uClose.z,0.,1.)*near;vShape=1.+near;
 vec3 side=cross(vec3(0.,0.,1.),toCam);side=length(side)<.001?vec3(1.,0.,0.):normalize(side);vec3 up=normalize(cross(toCam,side));
 vec4 cs=uVP*vec4(pos+side,1.);float ppu=length((cs.xy/cs.w-ch.xy/ch.w)*uViewport*.5);
 float cover=min(1.,size*ppu/1.5);size=max(size,1.5/max(ppu,.0001));
 vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);
 gl_Position=uVP*vec4(pos+(side*q.x+up*q.y)*size,1.);vQ=q;
 vA=alpha*cover*smoothstep(uNear.x,max(uNear.y,uNear.x+1.),dist);
}`;
    // The New Year 2027 square's snow on the ground (46a step 2c; ours), one pass over the whole picture with the game's depth and a
    // copy of its picture (uCol): which spots are snow or ice is read from the colour the game painted there. Every number of its
    // look is a setting (SquareGround in lobby_presets.ts).
    // 1. Glints on the snow: on what faces up (uUp) and is bright (uLevel) and pale (uSnowSat, not warmer than uWarm; not the gifts, the
    //    wood, the dark cobbles), a grid of uCell-unit cells, a share uChance of them with a glint at its own spot that flashes now and
    //    then (uSharp = how short, uRate = how often, uHalo = its soft light); the camera's direction is in its timing (uTurn), so the
    //    glints change as the camera sways, like real snow; a glint is never smaller than a pixel and a half.
    // 2. Glints on the ice sculptures: on what is bright and clearly blue (uIceSat, bluer by uBlue), whatever way it faces.
    // 3. The loose snow blown along the ground: a thin layer from the ground to uHeight over it, read along the view's ray up to what is
    //    drawn there (10 steps), its wisps long along the wind (uStreak) and uWisp across, moving with the falling snow's drift,
    //    churning (uChurn), with clear ground between (uGap), thinning upward (uFall); laid over the glints, so it veils the ground, the
    //    platform and the tank's foot like the real thing. Glints and loose snow fade out between uFade's two distances.
    const SQ_GROUND_FS = `#version 300 es
${DEPTH_GLSL}
uniform sampler2D uCol;uniform float uHasCol,uTime,uSpark,uSize,uLevel,uUp,uSnowSat,uWarm,uCell,uChance,uSharp,uHalo,uRate,uTurn;
uniform float uIce,uIceSize,uIceRate,uIceSat,uBlue,uLoose,uHeight,uFall,uStreak,uWisp,uGap,uChurn,uDrift,uFloor,uPix;
uniform vec2 uLat,uFade;uniform vec3 uSparkCol,uIceCol,uSnowCol;out vec4 o;
float glint(vec2 q,float r0,float pix,vec3 dir,float t,float rate){
 float cs=max(uCell,1.);vec2 c0=floor(q/cs);float sum=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=c0+vec2(float(i),float(j));
  uint k=uint(int(c.x)+70000)*73856093u^uint(int(c.y)+70000)*19349663u;
  if(rnd(k)<1.-uChance)continue;
  vec2 at=(c+vec2(rnd(k+1u),rnd(k+2u)))*cs;
  float d=length(q-at)/max(r0,pix*1.5);
  float ph=rnd(k+3u)*6.2832+t*rate*(.6+rnd(k+4u))+dot(dir,vec3(rnd(k+5u),rnd(k+6u),rnd(k+7u))-.5)*uTurn;
  sum+=pow(max(0.,sin(ph)),max(uSharp,1.))*(exp(-d*d*3.)+uHalo*exp(-d*d*.4))*(.5+.5*rnd(k+8u));}
 return sum;}
void main(){
 Px x=look();if(x.d>=.99999)discard;
 vec3 c=uHasCol>.5?texelFetch(uCol,ivec2(gl_FragCoord.xy),0).rgb:vec3(.6,.65,.75);
 float lum=dot(c,vec3(.3,.59,.11));
 float mx=max(c.r,max(c.g,c.b)),sat=(mx-min(c.r,min(c.g,c.b)))/max(mx,.001);
 vec3 n=cross(dFdx(x.p),dFdy(x.p));n/=max(length(n),1e-5);
 float up=abs(n.z),pix=x.dist*uPix;
 float fade=1.-smoothstep(uFade.x,max(uFade.y,uFade.x+1.),x.dist);
 vec3 g=vec3(0.);
 if(uSpark>0.&&up>uUp){
  float snow=smoothstep(uLevel,uLevel+.12,lum)*(1.-smoothstep(uSnowSat,uSnowSat+.15,sat))*step(c.r,c.b+uWarm);
  if(snow>0.)g+=uSparkCol*glint(x.p.xy,uSize*1.6,pix,x.dir,uTime,uRate)*uSpark*snow*fade;}
 if(uIce>0.){
  float ice=smoothstep(uLevel,uLevel+.12,lum)*smoothstep(uIceSat,uIceSat+.15,sat)*step(c.r+uBlue,c.b);
  if(ice>0.){vec2 q=up>uUp?x.p.xy:vec2(dot(x.p.xy,vec2(-n.y,n.x)/max(length(n.xy),.001)),x.p.z);
   g+=uIceCol*glint(q,uIceSize*1.6,pix,x.dir,uTime,uIceRate)*uIce*ice*fade;}}
 float a=0.;
 if(uLoose>0.&&abs(x.dir.z)>1e-4){
  float t0=(uFloor-uCam.z)/x.dir.z,t1=(uFloor+uHeight-uCam.z)/x.dir.z;
  float ta=max(min(t0,t1),0.),tb=min(max(t0,t1),x.dist);
  if(tb>ta){
   vec2 ac=vec2(-uLat.y,uLat.x);float dt=(tb-ta)/10.,dens=0.;
   for(int i=0;i<10;i++){vec3 p=uCam+x.dir*(ta+(float(i)+.5)*dt);
    float h=(p.z-uFloor)/max(uHeight,1.);
    vec3 q=vec3((dot(p.xy,uLat)-uDrift)/(90.*max(uStreak,.05)),dot(p.xy,ac)/max(uWisp,1.),h*1.5+uTime*uChurn);
    float w=noise3(q)*.65+noise3(q*vec3(2.3,2.1,1.7)+vec3(4.1,7.3,1.9))*.35;
    dens+=smoothstep(uGap,uGap+.35,w)*exp(-h*uFall)*dt;}
   a=(1.-exp(-dens*.012*uLoose))*(1.-smoothstep(uFade.x,max(uFade.y,uFade.x+1.),ta));}}
 if(a<.002&&dot(g,vec3(1.))<.002)discard;
 o=vec4(g*(1.-a)+uSnowCol*a,a);}`;
    // The New Year 2027 square's fog (46a step 2d; ours): two layers along the view's ray, each thickest on the ground and thinning
    // upward (an exponential height fog, worked out exactly along the ray, not stepped). The low fog (uLow = amount, from, height) lies
    // on the field from its distance on, patchy by a moving noise read at three places along the ray (uLumps, uLumpSize, uDrift along
    // the view's right, uChurn); the far haze (uHaze) covers the forest and the town from farther out. The ray is read up to uEnd, so
    // the sky's horizon gets the fog of that far and the sky above it less (a ray rising out of the layers); a pixel past uSkyAt (or
    // nothing drawn) is the sky, where uSky of the fog shows. The haze is laid first, the low fog over it.
    const SQ_FOG_FS = `#version 300 es
${DEPTH_GLSL}
uniform float uTime,uFloor,uEnd,uSkyAt,uSky,uLumps,uLumpSize,uDrift,uChurn;uniform vec3 uLow,uHaze,uLowCol,uHazeCol;uniform vec2 uLat;out vec4 o;
float fogTau(float t0,float t1,vec3 dir,float dens,float h){
 if(t1<=t0||dens<=0.)return 0.;
 h=max(h,1.);
 float z0=uCam.z+dir.z*t0-uFloor,z1=uCam.z+dir.z*t1-uFloor;
 float e0=exp(-max(z0,0.)/h),e1=exp(-max(z1,0.)/h);
 float tau=abs(z1-z0)<1.?(t1-t0)*.5*(e0+e1):(t1-t0)*h*(e0-e1)/(z1-z0);
 return dens*.0005*max(tau,0.);}
void main(){
 Px x=look();
 bool sky=x.d>=.99999||x.dist>uSkyAt;
 float d=x.d>=.99999?uEnd:min(x.dist,uEnd);
 float tf=max(uLow.y,0.);
 float tl=fogTau(tf,d,x.dir,uLow.x,uLow.z);
 if(tl>0.&&uLumps>0.){
  float ls=max(uLumpSize,1.),n=0.;
  for(int i=0;i<3;i++){vec3 p=uCam+x.dir*mix(tf,d,(float(i)+.5)/3.);
   n+=noise3(vec3((p.xy-uLat*uTime*uDrift)/ls,(p.z-uFloor)/(ls*.4)+uTime*uChurn));}
  tl*=max(0.,mix(1.-uLumps,1.+uLumps,n/3.));}
 float th=fogTau(max(uHaze.y,0.),d,x.dir,uHaze.x,uHaze.z);
 float fl=1.-exp(-tl),fh=1.-exp(-th);
 if(sky){fl*=uSky;fh*=uSky;}
 float a=fl+fh*(1.-fl);
 if(a<.002)discard;
 o=vec4(uLowCol*fl+uHazeCol*fh*(1.-fl),a);}`;
    // The New Year 2027 square's street lamps (46a step 2e; ours), two full-picture stages over the game's depth copy, lit from up to
    // four light points (uLamp). uMode 0, before the fog: the lamps' light on what is round them (the snow, the walls, the platform),
    // strongest near, fading over uPoolR, on what faces the lamp (uFace = how much that counts; the facing from the depth's
    // derivatives), given as the share to add, so the blend (the picture times it, added) warms each surface by its own colour; round
    // the tank (uTank = its plate's middle and top, w = 1 when there is one) only uTankK.x of it, in a zone uTankK.y wide from the
    // plate's middle, ending over uTankK.z sideways, from uTankK.w over the plate's top, starting over uTankRise upward. uMode 1,
    // after the fog: the halo round each lamp head, from how near the pixel's ray passes the light point (a bright core uHaloR wide
    // and a wide soft glow uTailR wide), stronger by uFogGlow, hidden where something stands more than uMargin in front of the lamp.
    const SQ_LAMP_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec3 uLamp[4];uniform int uLampN,uMode;uniform vec3 uCol;uniform float uPool,uPoolR,uFace,uHalo,uHaloR,uTail,uTailR,uFogGlow,uMargin;
uniform vec4 uTank,uTankK;uniform float uTankRise;out vec4 o;
void main(){
 Px x=look();
 vec3 add=vec3(0.);
 if(uMode==0){
  if(x.d>=.99999)discard;
  vec3 n=cross(dFdx(x.p),dFdy(x.p));n/=max(length(n),1e-5);if(dot(n,x.dir)>0.)n=-n;
  float k=0.,r2=max(uPoolR*uPoolR,1.);
  for(int i=0;i<4;i++){if(i>=uLampN)break;vec3 l=uLamp[i]-x.p;float d2=dot(l,l);
   k+=exp(-d2/r2)*mix(1.,max(dot(n,l*inversesqrt(max(d2,1.))),0.),clamp(uFace,0.,1.));}
  add=uCol*uPool*k;
  if(uTank.w>0.){float r=length(x.p.xy-uTank.xy);
   float w=clamp((uTankK.y-r)/max(uTankK.z,1.),0.,1.)*clamp((x.p.z-uTank.z-uTankK.w)/max(uTankRise,1.),0.,1.);
   add*=mix(1.,uTankK.x,w);}
 }else{
  float g=0.;
  for(int i=0;i<4;i++){if(i>=uLampN)break;vec3 l=uLamp[i]-uCam;float t=dot(l,x.dir);if(t<=0.)continue;
   float perp=length(x.dir*t-l),ld=length(l);
   float vis=clamp((x.dist-(ld-uMargin))/max(uMargin,1.),0.,1.);
   g+=vis*(exp(-perp*perp/max(uHaloR*uHaloR,1.))+uTail*exp(-perp/max(uTailR,1.)));}
  add=uCol*uHalo*g*uFogGlow;
 }
 if(dot(add,vec3(1.))<.002)discard;
 o=vec4(add,0.);}`;
    // The New Year 2027 square's festive lights (46a step 2f; ours): a glow over each light, up to 128 lights a draw (uPts: x, y, z,
    // size; uBase = the first one's number, for its own twinkle). Hidden where the game's depth at its middle stands more than uMargin
    // in front of it; its colour = the picture's own at its middle (from the colour copy), made fuller by uSat and normalised, mixed
    // with uColor by uOwn; its size = its own size times uSize on screen, never under uMinPx pixels (the vertical scale read from
    // the picture's matrix); its brightness = uGlow, twinkling: each light its own phase and (by uSpread) speed, the wave raised to
    // uSharp (short flashes), never below uSteady. Added to the picture before the fog, so the fog veils the far ones.
    const SQ_TWINKLE_VS = `#version 300 es
precision highp float;precision highp int;
${HASH_GLSL}
uniform vec4 uPts[128];uniform int uBase;uniform highp sampler2D uDepth,uColTex;uniform mat4 uVP,uInv;uniform vec3 uCam,uColor;uniform vec2 uViewport;
uniform float uTime,uGlow,uSize,uMinPx,uSpeed,uSpread,uSharp,uSteady,uOwn,uSat,uMargin,uHasCol;
out vec2 vQ;out vec3 vCol;out float vK;
void main(){
 vec4 P=uPts[gl_InstanceID];vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 vQ=q;vK=0.;vCol=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);
 vec4 c=uVP*vec4(P.xyz,1.);if(c.w<=1.)return;
 vec2 n=c.xy/c.w;ivec2 px=clamp(ivec2((n*.5+.5)*uViewport),ivec2(0),ivec2(uViewport)-1);
 float d=texelFetch(uDepth,px,0).r;vec4 w=uInv*vec4(n,d*2.-1.,1.);
 float scene=d>=.99999?1e9:distance(w.xyz/w.w,uCam);
 float vis=clamp((scene-(distance(P.xyz,uCam)-uMargin))/max(uMargin,1.),0.,1.);
 vec3 own=uHasCol>.5?texelFetch(uColTex,px,0).rgb:uColor;float l=dot(own,vec3(.299,.587,.114));
 own=max(mix(vec3(l),own,1.+uSat),vec3(0.));own/=max(max(own.r,max(own.g,own.b)),.001);
 vCol=mix(uColor,own,clamp(uOwn,0.,1.));
 uint id=uint(uBase+gl_InstanceID);float h1=rnd(id*2u+1u),h2=rnd(id*2u+2u);
 float tw=pow(.5+.5*sin(uTime*uSpeed*max(0.,1.+uSpread*(h2-.5))+6.2832*h1),max(uSharp,.01));
 vK=vis*uGlow*mix(clamp(uSteady,0.,1.),1.,tw);if(vK<.001)return;
 float k=length(vec3(uVP[0][1],uVP[1][1],uVP[2][1]));
 float r=max(P.w*.5*uSize*k/c.w*uViewport.y*.5,uMinPx);
 gl_Position=vec4(n+q*r/(uViewport*.5),0.,1.);}`;
    // The New Year 2027 square's lit windows (46a step 2g; ours): a quad over each window's glass (up to 16 a draw; uWin = 4 numbers
    // of 4 a window, as the frame's data), grown by uGrow units past the glass. uMode 0: a dark window's glass, the picture times
    // uOff (blended as a product), as far as the window is dark, only where the picture's surface lies on the glass (within uEdge)
    // and shows lit glass (its brightness plus uWarmth times its red over blue, from uMaskFrom, fully over uMaskSoft more, from the
    // colour copy taken before any of ours). uMode 1: the glow round a lit window (added), full on the glass and fading past its edge
    // over uGlowR, hidden where something stands more than uEdge in front of it.
    const SQ_WINDOW_VS = `#version 300 es
precision highp float;
uniform vec4 uWin[64];uniform mat4 uVP;uniform float uGrow;
out vec2 vQ;out vec2 vHalf;out vec3 vW;out float vLit;
void main(){
 int i=gl_InstanceID*4;vec4 C=uWin[i],A=uWin[i+1],U=uWin[i+2];
 vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 vec2 h=vec2(length(A.xyz),length(U.xyz)),Q=q*(1.+uGrow/max(h,vec2(1.)));vec3 p=C.xyz+A.xyz*Q.x+U.xyz*Q.y;
 vHalf=h;vQ=Q;vW=p;vLit=C.w;
 gl_Position=uVP*vec4(p,1.);}`;
    const SQ_WINDOW_FS = `#version 300 es
precision highp float;
uniform highp sampler2D uDepth,uColTex;uniform mat4 uInv;uniform vec3 uCam,uOff,uCol;uniform vec2 uViewport;uniform int uMode;
uniform float uEdge,uHasCol,uMaskFrom,uMaskSoft,uWarmth,uGlow,uGlowR,uGlass,uSheen,uSheenW,uSheenAt,uInside;uniform vec3 uGTop,uGLow;
in vec2 vQ;in vec2 vHalf;in vec3 vW;in float vLit;out vec4 o;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);float d=texelFetch(uDepth,px,0).r;
 vec4 w=uInv*vec4(gl_FragCoord.xy/uViewport*2.-1.,d*2.-1.,1.);
 float scene=d>=.99999?1e9:distance(w.xyz/w.w,uCam),own=distance(vW,uCam);
 if(uMode==0){
  if(max(abs(vQ.x),abs(vQ.y))>1.||abs(scene-own)>uEdge)discard;
  vec3 c=texelFetch(uColTex,px,0).rgb;
  float m=uHasCol>.5?smoothstep(uMaskFrom,uMaskFrom+max(uMaskSoft,.001),dot(c,vec3(.299,.587,.114))+uWarmth*(c.r-c.b)):1.;
  float k=clamp(1.-vLit,0.,1.)*m;if(k<.002)discard;
  if(uGlass>0.){
   vec3 g=mix(uGLow,uGTop,smoothstep(-1.,1.,vQ.y));float s=(vQ.x*.5+vQ.y)*.5-uSheenAt;
   g+=vec3(uSheen*exp(-s*s/max(uSheenW*uSheenW,1e-4)));
   g*=mix(1.,.6+.6*dot(c,vec3(.299,.587,.114)),clamp(uInside,0.,1.));
   float a=k*clamp(uGlass,0.,1.);o=vec4(g*a,a);
  }else o=vec4(mix(vec3(1.),uOff,k),1.);
 }else{
  if(scene<own-uEdge)discard;
  vec2 past=max(abs(vQ)-1.,0.)*vHalf;
  float k=vLit*uGlow*exp(-dot(past,past)/max(uGlowR*uGlowR,1.));if(k<.002)discard;
  o=vec4(uCol*k,0.);}}`;
    // The New Year 2027 square's lamp globes drawn unlit (ours): a quad facing the camera over each globe (uGlobe = x, y, z, radius
    // each, up to 4), each pixel's ray met with the globe's ball; only where the picture's surface lies on the ball (within uEdge) and
    // shows the white glass (its darkest colour from uMask, fully over uSoft more, from the colour copy taken before any of ours):
    // frosted glass, uLit where it faces the sky and uShade underneath, the sky's reflection uRimCol on its edge by uRim, a soft shine
    // of the sky on its top (uShine bright, uSharp small); mixed over the picture by uAmt.
    const SQ_GLOBE_VS = `#version 300 es
precision highp float;
uniform vec4 uGlobe[4];uniform mat4 uVP;uniform vec3 uCam;
out vec3 vW;flat out vec4 vG;
void main(){
 vec4 G=uGlobe[gl_InstanceID];vec3 d=normalize(G.xyz-uCam),r=normalize(cross(d,vec3(0.,0.,1.))),u=cross(r,d);
 vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 vec3 p=G.xyz-d*G.w+(r*q.x+u*q.y)*G.w*1.5;vW=p;vG=G;
 gl_Position=uVP*vec4(p,1.);}`;
    const SQ_GLOBE_FS = `#version 300 es
precision highp float;
uniform highp sampler2D uDepth,uColTex;uniform mat4 uInv;uniform vec3 uCam,uLit,uShade,uRimCol;uniform vec2 uViewport;
uniform float uHasCol,uAmt,uEdge,uMask,uSoft,uRim,uShine,uSharp;
in vec3 vW;flat in vec4 vG;out vec4 o;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);float d=texelFetch(uDepth,px,0).r;
 vec4 w=uInv*vec4(gl_FragCoord.xy/uViewport*2.-1.,d*2.-1.,1.);
 float scene=d>=.99999?1e9:distance(w.xyz/w.w,uCam);
 vec3 dir=normalize(vW-uCam),oc=uCam-vG.xyz;float b=dot(oc,dir),h=b*b-dot(oc,oc)+vG.w*vG.w;if(h<0.)discard;
 float t=-b-sqrt(h);if(abs(scene-t)>uEdge)discard;
 vec3 c=uHasCol>.5?texelFetch(uColTex,px,0).rgb:vec3(1.);
 float m=smoothstep(uMask,uMask+max(uSoft,.001),min(c.r,min(c.g,c.b)))*clamp(uAmt,0.,1.);if(m<.002)discard;
 vec3 n=normalize(uCam+dir*t-vG.xyz);
 vec3 col=mix(uShade,uLit,.5+.5*n.z);
 col=mix(col,uRimCol,clamp(pow(1.-max(dot(n,-dir),0.),3.)*uRim,0.,1.));
 col+=vec3(pow(max(reflect(dir,n).z,0.),max(uSharp,1.))*uShine);
 o=vec4(col*m,m);}`;
    // the light out of the lit windows on what is in front of them (full picture, up to 16 windows a draw, uWin as above): round a
    // point uAhead out of each window and uDown below its middle, fading over uReach; only in front of the glass (fading in over uSoft
    // out of it) and no wider than the window plus uSpread per unit out (its edge uSoft soft); on what faces it by uFace; given as the
    // share to add, so the blend (the picture times it, added) warms each surface by its own colour, as the lamps' light
    const SQ_SPILL_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec4 uWin[64];uniform int uWinN;uniform vec3 uCol;uniform float uSpill,uAhead,uDown,uReach,uSpread,uSoft,uFace;out vec4 o;
void main(){
 Px x=look();if(x.d>=.99999)discard;
 vec3 n=cross(dFdx(x.p),dFdy(x.p));n/=max(length(n),1e-5);if(dot(n,x.dir)>0.)n=-n;
 float k=0.,r2=max(uReach*uReach,1.),sf=max(uSoft,1.);
 for(int i=0;i<16;i++){if(i>=uWinN)break;
  vec4 C=uWin[i*4],A=uWin[i*4+1],N=uWin[i*4+3];if(C.w<.002)continue;
  vec3 d=x.p-C.xyz;float ahead=dot(d,N.xyz);if(ahead<=0.)continue;
  float la=length(A.xyz),lim=la+ahead*uSpread,side=abs(dot(d,A.xyz/max(la,1e-3)));
  vec3 l=C.xyz+N.xyz*uAhead-vec3(0.,0.,uDown)-x.p;float d2=dot(l,l);
  k+=C.w*exp(-d2/r2)*(1.-smoothstep(lim,lim+sf,side))*smoothstep(0.,sf,ahead)
   *mix(1.,max(dot(n,l*inversesqrt(max(d2,1.))),0.),clamp(uFace,0.,1.));}
 vec3 add=uCol*uSpill*k;if(dot(add,vec3(1.))<.002)discard;
 o=vec4(add,0.);}`;
    // The New Year 2027 square's night sky (46a step 2h; ours), full picture, on the sky only (a pixel farther than uSkyAt), read with
    // the colour copy of the game's own picture. uMode 0 (the picture times it, added): the painted stars made brighter now and then,
    // a painted star being a pixel uPaintFrom brighter than the ring uPaintRing pixels round it, each twinkling by its own place in the
    // sky. uMode 1 (added): our own star field on the sky's dark parts (a star in uShare of the cells, uCells a radian; full where the
    // picture is darker than uDarkBelow, gone uDarkSoft brighter; fading in from the horizon up to uLow degrees), the glow round each
    // painted moon (uMoon: middle and radius; a bright glow uMoonSize times the moon wide and a soft one uMoonHaloSize times; uMoonOver
    // of it over what stands in front of the sky) and the shooting star (a bright head and a fading trail, as the clear night's).
    const SQ_SKY_FS = `#version 300 es
${DEPTH_GLSL}
uniform sampler2D uColTex;uniform float uHasCol,uTime,uSkyAt;uniform int uMode;
uniform float uStars,uCells,uShare,uSharp,uHaloS,uTw,uTwSpeed,uDarkBelow,uDarkSoft,uLow;uniform vec3 uStarCol;
uniform float uPainted,uPaintFrom,uPaintRing,uPaintSpeed;
uniform vec4 uMoon[3];uniform int uMoonN;uniform float uMoonGlow,uMoonSize,uMoonHalo,uMoonHaloSize,uMoonOver;uniform vec3 uMoonCol;
uniform vec4 uMet;uniform float uMetT,uMetB,uMetLen,uMetW;uniform vec3 uMetCol;out vec4 o;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 pic(ivec2 p){return texelFetch(uColTex,clamp(p,ivec2(0),ivec2(uViewport)-1),0).rgb;}
float field(vec2 sp0){vec2 sp=sp0*uCells;vec2 c0=floor(sp);float sum=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=c0+vec2(float(i),float(j));
  uint k=uint(int(c.x)+70000)*73856093u^uint(int(c.y)+70000)*19349663u;
  if(rnd(k)>uShare)continue;
  vec2 ctr=c+.5+.35*(vec2(rnd(k+1u),rnd(k+2u))-.5);float r=length(sp-ctr);
  float tw=1.-clamp(uTw,0.,1.)*(.5+.5*sin(uTime*uTwSpeed*(.5+rnd(k+3u))+rnd(k+4u)*6.2832));
  sum+=tw*(exp(-r*r*max(uSharp,.1))+uHaloS*exp(-r*r*4.))*(.4+.6*rnd(k+5u));}
 return sum;}
void main(){
 Px x=look();bool sky=x.dist>uSkyAt;ivec2 px=ivec2(gl_FragCoord.xy);
 vec3 c=uHasCol>.5?pic(px):vec3(0.);
 vec2 ae=vec2(atan(x.dir.y,x.dir.x),asin(clamp(x.dir.z,-1.,1.)));
 if(uMode==0){
  if(!sky||uHasCol<.5)discard;
  float ring=0.;for(int i=0;i<8;i++){float a=float(i)*.7854;ring+=lum(pic(px+ivec2(round(vec2(cos(a),sin(a))*uPaintRing))));}
  float m=smoothstep(uPaintFrom,uPaintFrom+.1,lum(c)-ring/8.);if(m<.002)discard;
  uvec2 q=uvec2(ivec2(floor(ae*300.))+70000);uint k=q.x*73856093u^q.y*19349663u;
  float tw=.5+.5*sin(uTime*uPaintSpeed*(.6+.8*rnd(k))+6.2832*rnd(k+1u));
  o=vec4(vec3(m*uPainted*tw),0.);return;}
 vec3 acc=vec3(0.);
 if(sky&&uStars>0.){
  float dark=uHasCol>.5?1.-smoothstep(uDarkBelow,uDarkBelow+max(uDarkSoft,.001),lum(c)):1.;
  float up=smoothstep(0.,max(uLow,.1),degrees(ae.y));
  if(dark*up>.002)acc+=uStarCol*uStars*dark*up*field(ae);}
 for(int i=0;i<3;i++){if(i>=uMoonN)break;vec4 M=uMoon[i];vec3 l=M.xyz-uCam;float ld=length(l);
  float ang=acos(clamp(dot(x.dir,l/ld),-1.,1.)),r=M.w/ld;
  float g=uMoonGlow*exp(-pow(ang/max(r*uMoonSize,1e-5),2.))+uMoonHalo*exp(-ang/max(r*uMoonHaloSize,1e-5));
  acc+=uMoonCol*g*(sky?1.:uMoonOver);}
 if(sky&&uMetB>0.){
  vec2 d=ae-uMet.xy;d.x=mod(d.x+3.14159265,6.2831853)-3.14159265;
  vec2 ab=uMet.zw-uMet.xy;ab.x=mod(ab.x+3.14159265,6.2831853)-3.14159265;float len=max(length(ab),1e-4);vec2 dv=ab/len;
  float along=dot(d,dv),across=abs(d.x*dv.y-d.y*dv.x),behind=uMetT*len-along,tl=max(uMetLen*len,1e-4);
  if(behind>-uMetW*4.&&behind<tl){
   float a=exp(-across*across/(uMetW*uMetW))*(behind<0.?exp(-behind*behind/(uMetW*uMetW)):pow(1.-behind/tl,2.)*(.35+.65*exp(-behind/(uMetW*6.))));
   acc+=uMetCol*a*uMetB;}}
 if(max(acc.r,max(acc.g,acc.b))<.002)discard;
 o=vec4(acc,0.);}`;
    // The New Year 2027 square's day (46a step 2i; ours), full picture, the first of the square's stages. uMode 0, on the sky (a pixel
    // farther than uSkyAt): the day sky picture laid on the sky's own panels (the pixel's ray met with each of the uTriN triangles in
    // uTri, 5 numbers of 4 each, its picture place read there), uSkyBright bright, uSky of it over the night sky; with drifting clouds
    // above the city (a soft noise in the sky's directions, uCover of it, uCloudSize, moving uCloudSpeed a second, lit uCloudCol at
    // the top and uCloudShade below, between uCloudLow and uCloudHigh degrees, uClouds of it). uMode 1, on everything else: the day
    // light from the colour copy of the game's picture (uBright, uContrast round the middle grey, uSat, times uTint, the darkest
    // parts raised by uLift).
    const SQ_DAY_FS = `#version 300 es
${DEPTH_GLSL}
uniform sampler2D uTex;uniform int uMode,uTriN;uniform vec4 uTri[30];uniform float uSkyAt,uSky,uSkyBright,uTime;
uniform float uClouds,uCover,uCloudSize,uCloudSpeed,uCloudLow,uCloudHigh,uHasTex;uniform vec3 uCloudCol,uCloudShade;
uniform float uBright,uContrast,uSat,uLift;uniform vec3 uTint;out vec4 o;
float fbm(vec2 p){return .5*noise3(vec3(p,1.3))+.25*noise3(vec3(p*2.1,3.7))+.15*noise3(vec3(p*4.3,7.9))+.1*noise3(vec3(p*8.7,11.2));}
void main(){
 Px x=look();bool sky=x.dist>uSkyAt;
 if(uMode==0){
  if(!sky)discard;
  vec3 col=vec3(0.);float a=0.;
  if(uHasTex>.5){
   for(int i=0;i<6;i++){if(i>=uTriN)break;
    vec3 p0=uTri[i*5].xyz,p1=uTri[i*5+1].xyz,p2=uTri[i*5+2].xyz;vec4 t01=uTri[i*5+3];vec2 t2=uTri[i*5+4].xy;
    vec3 e1=p1-p0,e2=p2-p0,pv=cross(x.dir,e2);float det=dot(e1,pv);if(abs(det)<1e-6)continue;
    vec3 tv=uCam-p0;float b1=dot(tv,pv)/det;if(b1<-.001||b1>1.001)continue;
    vec3 qv=cross(tv,e1);float b2=dot(x.dir,qv)/det;if(b2<-.001||b1+b2>1.002)continue;
    if(dot(e2,qv)/det<=0.)continue;
    vec2 uv=t01.xy*(1.-b1-b2)+t01.zw*b1+t2*b2;
    a=clamp(uSky,0.,1.);col=texture(uTex,uv).rgb*uSkyBright*a;break;}}
  float el=degrees(asin(clamp(x.dir.z,-1.,1.)));
  float band=smoothstep(uCloudLow,uCloudLow+5.,el)*(1.-smoothstep(uCloudHigh-5.,uCloudHigh,el));
  if(uClouds>0.&&band>0.){
   vec2 q=vec2(atan(x.dir.y,x.dir.x)*6.,x.dir.z*12.)/max(uCloudSize,.05)+vec2(uTime*uCloudSpeed,0.);
   float n=fbm(q),c=smoothstep(1.-uCover,1.-uCover+.25,n)*band*clamp(uClouds,0.,1.);
   float top=smoothstep(.3,.8,fbm(q+vec2(0.,.08)))*.5+.5;
   vec3 cc=mix(uCloudShade,uCloudCol,top);
   col=col*(1.-c)+cc*c;a=a+c*(1.-a);}
  if(a<.002)discard;
  o=vec4(col,a);return;}
 if(sky)discard;
 vec3 c=texelFetch(uTex,ivec2(gl_FragCoord.xy),0).rgb*uBright;
 c=(c-.5)*uContrast+.5;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,uSat)*uTint;
 c=c+uLift*(1.-c);
 o=vec4(max(c,vec3(0.)),1.);}`;
    // the glow's shape: a bright middle (uCore of its radius) and a soft halo (uHalo, fading as (1 - r) to the power uHaloSoft)
    const SQ_TWINKLE_FS = `#version 300 es
precision highp float;
in vec2 vQ;in vec3 vCol;in float vK;uniform float uCore,uHalo,uHaloSoft;out vec4 o;
void main(){float r=length(vQ);if(r>=1.||vK<.001)discard;
 float g=exp(-r*r/max(uCore*uCore,1e-4))+uHalo*pow(1.-r,max(uHaloSoft,.01));
 o=vec4(vCol*g*vK,0.);}`;
    // the very sunny day's heat shimmer (26i): the picture drawn so far read again, shifted by small rising ripples low over the
    // street; the probe's own text
    const SUNX_FS = `#version 300 es
${DEPTH_GLSL}
uniform sampler2D uCol;uniform float uTime,uGroundZ,uSkyZ,uSkyNear,uSkyLow;
uniform float uShAmt,uShH,uShSpeed;out vec4 o;
void main(){
 Px x=look();if(x.d>=.99999)discard;
 bool sky=x.p.z>uSkyZ||(dot(x.p.xy,uOut)>uSkyNear-60.&&x.p.z>uSkyLow);if(sky)discard;
 float h=x.p.z-uGroundZ;if(x.k<.3||h>uShH*3.||x.dist<500.)discard;
 float m=x.k*exp(-max(h,0.)/max(uShH,1.))*smoothstep(500.,2500.,x.dist)*uShAmt;
 if(m<.01)discard;
 // ripples of a fixed size on the screen (wide and flat, rising), so they wobble the same near and far
 vec3 nq=vec3(gl_FragCoord.x/26.,gl_FragCoord.y/9.-uTime*uShSpeed*3.,uTime*.4);
 vec2 off=(vec2(noise3(nq),noise3(nq+vec3(5.2,1.3,7.7)))-.5)*m*vec2(4.,2.);
 vec2 uv=clamp((gl_FragCoord.xy+off)/uViewport,vec2(0.),vec2(1.));
 float a=min(1.,m*1.5);o=vec4(texture(uCol,uv).rgb*a,a);}`;
    // birds flying over the street (26i; the Halloween bats later use its uBat), hidden by the game's depth; the probe's own text
    const BIRD_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uOut,uLat,uDist,uZ,uSpan;uniform float uTime,uSize,uSpeed,uBat;uniform vec4 uOne;
out vec2 vQ;out float vFlap;out float vDist;
${HASH_GLSL}
void main(){
 uint id=uint(gl_InstanceID)*5u+211u;float a=rnd(id),b=rnd(id+1u),c=rnd(id+2u),d=rnd(id+3u),e=rnd(id+4u);
 float w=max(uSpan.y-uSpan.x,1.),dir=d<.5?-1.:1.,v=uSpeed*mix(220.,420.,e);
 float lat=uSpan.x+w*fract(c+dir*v*uTime/w);
 float sOut=mix(uDist.x,uDist.y,a),z=mix(uZ.x,uZ.y,b)+sin(uTime*.6+a*6.28)*40.;
 vec3 p=vec3(uOut*sOut+uLat*lat,z);
 p.z+=uBat*sin(uTime*2.3+a*9.)*70.;if(uOne.w>.5&&gl_InstanceID==0)p=uOne.xyz;
 vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);vQ=q;
 vFlap=mix(sin(uTime*mix(7.,11.,e)+a*20.)*step(.3,fract(uTime*.13+b))+ (1.-step(.3,fract(uTime*.13+b)))*.15,sin(uTime*mix(16.,22.,e)+a*20.),uBat);vDist=distance(uCam,p);
 vec3 f=normalize(uCam-p),r=normalize(cross(vec3(0.,0.,1.),f)),u=cross(f,r);
 float sz=uSize*mix(35.,60.,c);gl_Position=uVP*vec4(p+(r*q.x+u*q.y*.7)*sz,1.);}`;
    const BIRD_FS = `#version 300 es
precision highp float;
uniform vec3 uHaze;in vec2 vQ;in float vFlap;in float vDist;out vec4 o;
void main(){float ax=abs(vQ.x);if(ax>1.)discard;
 float yw=vFlap*.55*ax-.18*ax*(1.-ax);float th=mix(.16,.05,ax);
 float a=1.-smoothstep(th*.5,th,abs(vQ.y-yw));
 a=max(a,1.-smoothstep(.1,.16,length(vQ*vec2(1.,1.6))));
 if(a<.02)discard;float far=smoothstep(2000.,11000.,vDist);
 vec3 c=mix(vec3(.07,.07,.08),uHaze,far*.7);a*=mix(1.,.55,far);o=vec4(c*a,a);}`;
    // the snowy day's icicles hanging from the door's top edge (26j); the probe's own text
    const ICE_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uOut,uLat,uSpan;uniform float uTop,uAt,uLen,uWidth,uN;
out vec2 vQ;out float vSeed;
${HASH_GLSL}
void main(){
 uint id=uint(gl_InstanceID)*5u+2711u;
 float a=rnd(id),b=rnd(id+1u),c=rnd(id+2u);
 float u=mix(uSpan.x,uSpan.y,(float(gl_InstanceID)+a*.9)/max(uN,1.));
 float cl=.5+.5*abs(sin(u/230.+b*3.)*sin(u/97.+c*5.));
 float len=uLen*mix(.2,1.,pow(b,1.6))*cl;
 vec3 head=vec3(uOut*uAt+uLat*u,uTop+3.);
 vec3 to=uCam-head;vec3 side=cross(vec3(0.,0.,1.),to);side=length(side)<.001?vec3(uLat,0.):normalize(side);
 vec2 q=gl_VertexID==0?vec2(-1.,0.):(gl_VertexID==1?vec2(1.,0.):vec2(0.,1.));
 vQ=q;vSeed=a;
 gl_Position=uVP*vec4(head+side*q.x*uWidth*mix(7.,15.,c)-vec3(0.,0.,q.y*len),1.);}`;
    const ICE_FS = `#version 300 es
precision highp float;
uniform vec3 uColor;uniform float uTime,uGlint;in vec2 vQ;in float vSeed;out vec4 o;
void main(){
 float sx=vQ.x/max(1.-vQ.y,.02);
 float body=.5+.4*(1.-abs(sx))+.35*vQ.y;
 float g=pow(max(0.,sin(uTime*1.1+vSeed*60.)),30.)*uGlint*smoothstep(.45,1.,vQ.y);
 vec3 c=uColor*body+vec3(1.)*g;float a=.8;
 o=vec4(c*a,a);}`;
    // the snow blown in on the floor just inside the door (26j); the probe's own text
    const DRIFT_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec2 uLat;uniform vec3 uLim,uCol;
uniform float uAmt,uDepthW,uGust,uFloorZ,uTime,uSpark;out vec4 o;
void main(){
 Px x=look();if(x.d>=.99999)discard;
 float s=dot(x.p.xy,uOut);
 if(s<uWall-uDepthW*2.4-100.||s>uWall+200.)discard;
 if(x.p.z>uFloorZ+8.||x.p.z<uFloorZ-60.)discard;
 vec3 n=cross(dFdx(x.p),dFdy(x.p));if(abs(n.z)/max(length(n),1e-5)<.9)discard;
 float l=dot(x.p.xy,uLat);
 float side=smoothstep(uLim.x,uLim.x+uLim.z,l)*(1.-smoothstep(uLim.y-uLim.z,uLim.y,l));
 float t1=noise3(vec3(l/110.,s/520.,3.))*.6+noise3(vec3(l/38.,s/180.,8.))*.4;
 float reach=uWall-uDepthW*(.45+.9*t1)*(1.+.5*uGust);
 float f=clamp((s-reach)/max(uWall-reach,1.),0.,1.);
 float cov=smoothstep(.0,.35,f)*smoothstep(.25,.55,t1*.8+f*.55);
 cov*=1.-smoothstep(uWall-10.,uWall+200.,s);
 float a=cov*side*uAmt;
 if(a<.004)discard;
 float shade=mix(.8,1.,cov)*(.9+.1*noise3(vec3(x.p.xy/14.,1.)));
 vec2 cell=floor(x.p.xy/11.);
 uint k=uint(int(cell.x)+70000)*73856093u^uint(int(cell.y)+70000)*19349663u;
 float gl2=step(.975,rnd(k))*pow(max(0.,sin(uTime*(1.5+rnd(k+1u)*3.)+rnd(k+2u)*6.28)),8.);
 vec3 col=uCol*shade+vec3(1.)*gl2*uSpark;
 a=min(1.,a);o=vec4(col*a,a);}`;
    // the seasonal outside (26k): the game's depth emptied beyond the door before the season's own sky and town are drawn; the probe's own text
    const CLEAR_FS = `#version 300 es
${DEPTH_GLSL}
out vec4 o;void main(){Px x=look();if(x.d>=.99999||dot(x.p.xy,uOut)<uWall+40.)discard;gl_FragDepth=1.;o=vec4(0.);}`;
    // the Halloween night (26k): the pumpkins' candle light on what is round them (multiplies); the probe's own text
    const HWX_FS = `#version 300 es
${DEPTH_GLSL}
uniform vec4 uC[32];uniform int uN;uniform float uR,uAmt,uDim;uniform vec3 uCol;out vec4 o;
void main(){Px x=look();if(x.d>=.99999)discard;
 vec3 n=cross(dFdx(x.p),dFdy(x.p));float ln=length(n);n=ln>0.?n/ln:vec3(0.,0.,1.);if(dot(n,uCam-x.p)<0.)n=-n;
 float L=0.;
 for(int i=0;i<32;i++){if(i>=uN)break;vec3 d=uC[i].xyz-x.p;float r=length(d);
  L+=(max(dot(n,d/max(r,1.)),0.)*.8+.2)/(1.+r*r/(uR*uR))*(1.-smoothstep(uR*1.5,uR*3.,r))*uC[i].w;}
 if(L<.003)discard;o=vec4(uCol*L*uAmt*.5/uDim,1.);}`;
    // small glowing points facing the camera (26k): mode 0 the pumpkins' candles, mode 1 the string lights; the probe's own text
    const GLOW_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec4 uP[96];uniform float uSize,uPull;
out vec2 vQ;out float vI;
void main(){vec4 P=uP[gl_InstanceID];vec3 p=P.xyz;vec3 f=normalize(uCam-p);p+=f*uPull;
 vec3 r=normalize(cross(vec3(0.,0.,1.),f)),u=cross(f,r);
 vec2 q=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);vQ=q;vI=P.w;
 gl_Position=uVP*vec4(p+(r*q.x+u*q.y)*uSize,1.);}`;
    const GLOW_FS = `#version 300 es
precision highp float;precision highp int;
uniform vec3 uC0,uC1;uniform float uBright,uTime,uBlink;uniform int uMode;in vec2 vQ;in float vI;out vec4 o;
void main(){float r=length(vQ);if(r>1.)discard;
 float ph=fract(vI)*6.2832,k;vec3 col;
 if(uMode==0){k=.75+.25*sin(uTime*11.+ph*3.)*sin(uTime*7.3+ph)+.1*sin(uTime*23.+ph*5.);col=uC0;}
 else if(uMode==2){vec3 pal[4]=vec3[4](vec3(1.,.15,.1),vec3(.2,1.,.3),vec3(1.,.75,.2),vec3(.95,.95,1.));col=pal[int(floor(vI))%4];
  k=uBlink>.01?.35+.65*(.5+.5*sin(uTime*uBlink*2.+ph)):1.;}
 else if(uMode==3){col=uC0;k=.85+.15*sin(uTime*2.+ph);}
 else{k=uBlink>.01?.3+.7*smoothstep(-.2,.2,sin(uTime*uBlink*2.+ph)):1.;col=floor(vI)>.5?uC1:uC0;}
 vec3 c=col*uBright*k*(uMode==0?exp(-r*r*4.)*.3:uMode==3?exp(-r*r*25.)*2.5+exp(-r*r*3.)*.4:exp(-r*r*40.)*2.+exp(-r*r*5.)*.25);
 if(max(c.r,max(c.g,c.b))<.003)discard;o=vec4(c,0.);}`;
    // the spider webs in the door's top corners (26k); the probe's own text
    const WEB_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec4 uW[8];uniform vec2 uLat;uniform float uSize;out vec2 vU;
void main(){vec4 W=uW[gl_InstanceID];vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vU=q;
 gl_Position=uVP*vec4(W.xyz+(vec3(uLat*W.w,0.)*q.x-vec3(0.,0.,1.)*q.y)*uSize,1.);}`;
    const WEB_FS = `#version 300 es
precision highp float;
uniform vec3 uCol;uniform float uAmt,uTime;in vec2 vU;out vec4 o;
void main(){float r=length(vU);if(r>1.)discard;float an=atan(vU.y,vU.x);
 float k=an/1.5708*7.;float ds=abs(fract(k+.5)-.5)/7.*1.5708*r;
 float rr=r+.025*sin(fract(k)*3.1416)+.004*sin(uTime*.8+r*20.);
 float dr=(r<.93&&r>.06)?abs(fract(rr/.1+.5)-.5)*.1:1.;
 float w=fwidth(r)*1.1+.0015,line=min(ds,dr);
 float a=(1.-smoothstep(w*.4,w*1.4,line))*uAmt*(1.-smoothstep(.85,1.,r));
 if(a<.01)discard;o=vec4(uCol*a,a);}`;
    // the wrapped gifts under the Christmas tree (26l): a box each, a ribbon round it both ways, lit from above; the probe's own text
    const GIFT_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec4 uG[12],uGs[12];out vec3 vL;out vec3 vN;flat out int vI;
void main(){int f=gl_VertexID/6,k=gl_VertexID%6;int c=k==0?0:k==1?1:k==2?2:k==3?2:k==4?1:3;
 vec2 q=vec2(float(c&1),float(c>>1))*2.-1.;vec3 n,p;
 if(f==0){n=vec3(1.,0.,0.);p=vec3(1.,q.x,q.y);}else if(f==1){n=vec3(-1.,0.,0.);p=vec3(-1.,q.y,q.x);}
 else if(f==2){n=vec3(0.,1.,0.);p=vec3(q.y,1.,q.x);}else if(f==3){n=vec3(0.,-1.,0.);p=vec3(q.x,-1.,q.y);}
 else if(f==4){n=vec3(0.,0.,1.);p=vec3(q.x,q.y,1.);}else{n=vec3(0.,0.,-1.);p=vec3(q.y,q.x,-1.);}
 vec4 G=uG[gl_InstanceID],Z=uGs[gl_InstanceID];float cs=cos(G.w),sn=sin(G.w);
 vec3 l=p*Z.xyz*.5;l.z+=Z.z*.5;vL=p;vI=int(Z.w+.5);
 vN=vec3(cs*n.x-sn*n.y,sn*n.x+cs*n.y,n.z);
 gl_Position=uVP*vec4(G.xyz+vec3(cs*l.x-sn*l.y,sn*l.x+cs*l.y,l.z),1.);}`;
    const GIFT_FS = `#version 300 es
precision highp float;precision highp int;
uniform vec3 uLight;in vec3 vL;in vec3 vN;flat in int vI;out vec4 o;
void main(){vec3 pal[5]=vec3[5](vec3(.75,.08,.08),vec3(.1,.5,.18),vec3(.12,.25,.7),vec3(.85,.65,.15),vec3(.8,.82,.86));
 vec3 c=pal[vI%5],rb=vI%5==3?vec3(.75,.1,.1):vec3(.95,.8,.3);
 float band=max(1.-smoothstep(.1,.14,abs(vL.x)),1.-smoothstep(.1,.14,abs(vL.y)));
 c=mix(c,rb,band);float sh=.45+.55*max(dot(normalize(vN),normalize(vec3(.3,.45,.85))),0.);
 o=vec4(c*sh*uLight,1.);}`;
    // the fireplace's fire (26l, the probe's v1.88 FIRE, its own text): moving flames (tall soft tongues that bend and flicker,
    // white-yellow at the heart, orange, then deep red at the edges, breaking up at the top), the glowing bed of embers under the logs
    // and the sparks rising from it; added over the picture after the night's colours, so they glow
    const FIRE_VS = `#version 300 es
precision highp float;precision highp int;
uniform mat4 uVP;uniform vec3 uCam;uniform vec4 uP[48],uQ[48];uniform float uTime,uPull;
out vec2 vQ;flat out vec4 vD;
void main(){vec4 P=uP[gl_InstanceID],Q=uQ[gl_InstanceID];vec3 p=P.xyz;vec3 f=uCam-p;int mode=int(Q.w+.5);
 vec2 c=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1));vec3 r,u;
 if(mode==1){vec3 fn=normalize(f);r=normalize(cross(vec3(0.,0.,1.),fn));u=cross(fn,r);c.y=c.y*2.-1.;}
 else{vec3 fh=normalize(vec3(f.xy,0.)+vec3(1e-4,0.,0.));r=normalize(cross(vec3(0.,0.,1.),fh));u=vec3(0.,0.,1.);}
 vQ=c;vD=vec4(P.w,Q.z,Q.w,0.);
 float h=Q.y;if(mode==0)h*=.85+.15*sin(uTime*7.+P.w*40.)+.08*sin(uTime*13.1+P.w*17.);
 p+=normalize(f)*uPull;
 gl_Position=uVP*vec4(p+r*c.x*Q.x+u*(mode==1?c.y*Q.x:c.y*h),1.);}`;
    const FIRE_FS = `#version 300 es
precision highp float;precision highp int;
uniform float uTime,uBright;in vec2 vQ;flat in vec4 vD;out vec4 o;
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+3.7)*.3+vn(p*4.3+1.3)*.15;}
vec3 ramp(float t){return t<.33?mix(vec3(.25,.02,0.),vec3(.95,.25,.03),t/.33):t<.66?mix(vec3(.95,.25,.03),vec3(1.,.62,.15),(t-.33)/.33):mix(vec3(1.,.62,.15),vec3(1.,.93,.7),(t-.66)/.34);}
void main(){int mode=int(vD.z+.5);float s=vD.x,t=uTime;vec3 col;
 if(mode==0){float y=vQ.y,x=vQ.x;
  float n=fbm(vec2(x*1.6+s*13.,y*2.2-t*2.4)),n2=fbm(vec2(x*3.5-s*7.,y*4.5-t*3.6));
  float xx=x+(n-.5)*.9*y+(n2-.5)*.25*y;
  float w=.95*pow(max(1.-y,0.),.75)*sqrt(smoothstep(-.02,.12,y));
  float d=1.-abs(xx)/max(w,.001);
  float top=1.-smoothstep(.35,1.,y+(n2-.5)*.5);
  float I=smoothstep(0.,.55,d)*top;if(I<.004)discard;
  float tmp=clamp(I*(1.15-y*.55),0.,1.);col=ramp(tmp)*(.35+1.1*tmp)*I;
 }else if(mode==2){float y=vQ.y,x=vQ.x;
  float e=max(1.-x*x,0.)*(1.-smoothstep(.3,1.,y))*smoothstep(0.,.15,y);
  float n=fbm(vec2(x*6.+s*5.,y*3.+t*.25));float pulse=.6+.4*sin(t*1.7+n*9.);
  float I=e*(.35+.9*n*pulse);if(I<.004)discard;col=ramp(clamp(I*.75,0.,.8))*I*.9;
 }else{float r=length(vQ);if(r>1.)discard;col=vec3(1.,.6,.2)*vD.y*(exp(-r*r*12.)*2.+exp(-r*r*3.)*.3);}
 col*=uBright;if(max(col.r,max(col.g,col.b))<.003)discard;o=vec4(col,0.);}`;
    interface Model {
        readonly objects: ModelObject[];
        readonly materials: Record<string, Material>;
    }
    interface WalkContext {
        readonly mat?: Material;
        readonly map?: 'texture' | 'opacityMap';
        readonly obj?: ModelObject;
    }

    function parse3ds(ab: ArrayBuffer): Model {
        const dv = new DataView(ab);
        const bytes = new Uint8Array(ab);
        const objects: ModelObject[] = [];
        const materials: Record<string, Material> = {};
        const str = (o: number): [string, number] => {
            let e = o;
            while (e < bytes.length && bytes[e]) e++;
            return [String.fromCharCode(...bytes.subarray(o, e)), e + 1];
        };
        const walk = (start: number, end: number, ctx: WalkContext | null): void => {
            let p = start;
            while (p + 6 <= end) {
                const id = dv.getUint16(p, true);
                const len = dv.getUint32(p + 2, true);
                const b = p + 6;
                if (len < 6 || p + len > end) break;
                if (id === 0x4d4d || id === 0x3d3d || id === 0x4100) walk(b, p + len, ctx);
                else if (id === 0xafff) {
                    const m: Material = { name: '', texture: null, opacityMap: null };
                    walk(b, p + len, { mat: m });
                    materials[m.name] = m;
                } else if (id === 0xa000 && ctx?.mat) ctx.mat.name = str(b)[0];
                else if (id === 0xa200 || id === 0xa210) walk(b, p + len, { ...ctx, map: id === 0xa200 ? 'texture' : 'opacityMap' });
                else if (id === 0xa300 && ctx?.mat && ctx.map) ctx.mat[ctx.map] = str(b)[0];
                else if (id === 0x4000) {
                    const [n, after] = str(b);
                    const o: ModelObject = { name: n, v: null, f: null, uv: null, groups: [] };
                    objects.push(o);
                    walk(after, p + len, { obj: o });
                } else if (id === 0x4110 && ctx?.obj) {
                    const n = dv.getUint16(b, true);
                    const v = new Float32Array(n * 3);
                    for (let i = 0; i < n * 3; i++) v[i] = dv.getFloat32(b + 2 + i * 4, true);
                    ctx.obj.v = v;
                } else if (id === 0x4140 && ctx?.obj) {
                    const n = dv.getUint16(b, true);
                    const t = new Float32Array(n * 2);
                    for (let i = 0; i < n * 2; i++) t[i] = dv.getFloat32(b + 2 + i * 4, true);
                    ctx.obj.uv = t;
                } else if (id === 0x4120 && ctx?.obj) {
                    const n = dv.getUint16(b, true);
                    const f = new Uint16Array(n * 3);
                    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = dv.getUint16(b + 2 + i * 8 + k * 2, true);
                    ctx.obj.f = f;
                    let q = b + 2 + n * 8;
                    while (q + 6 <= p + len) {
                        const sid = dv.getUint16(q, true);
                        const slen = dv.getUint32(q + 2, true);
                        if (sid === 0x4130) {
                            const [mn, a] = str(q + 6);
                            const c = dv.getUint16(a, true);
                            const faces = new Array<number>(c);
                            for (let i = 0; i < c; i++) faces[i] = dv.getUint16(a + 2 + i * 2, true);
                            ctx.obj.groups.push({ material: mn, faces });
                        }
                        if (slen < 6) break;
                        q += slen;
                    }
                }
                p += len;
            }
        };
        walk(0, ab.byteLength, null);
        return { objects, materials };
    }

    type Keep = (name: string, centre: number[], normal: number[], zTop: number) => boolean;

    // The chosen objects as triangle lists, one batch per object and material; picture coordinates flipped to the picture's own rows.
    function batchesOf(model: Model, names: readonly string[], fileOf: (pic: string) => string, keep?: Keep): KaspLobbyBatch[] {
        const out: KaspLobbyBatch[] = [];
        for (const o of model.objects) {
            const ov = o.v;
            const of = o.f;
            if (!names.includes(o.name) || of === null || ov === null) continue;
            for (const g0 of o.groups) {
                const g = keep
                    ? {
                          ...g0,
                          faces: g0.faces.filter((f) => {
                              const P = [0, 1, 2].map((k) => [ov[of[f * 3 + k] * 3], ov[of[f * 3 + k] * 3 + 1], ov[of[f * 3 + k] * 3 + 2]]);
                              const c = [0, 1, 2].map((a) => (P[0][a] + P[1][a] + P[2][a]) / 3);
                              const e1 = P[1].map((v, a) => v - P[0][a]);
                              const e2 = P[2].map((v, a) => v - P[0][a]);
                              const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
                              const nl = Math.hypot(...n) || 1;
                              return keep(o.name, c, n.map((v) => v / nl), Math.max(P[0][2], P[1][2], P[2][2]));
                          }),
                      }
                    : g0;
                const m = model.materials[g.material];
                if (m === undefined || !m.texture || !g.faces.length) continue;
                const pos = new Float32Array(g.faces.length * 9);
                const uv = new Float32Array(g.faces.length * 6);
                const ouv = o.uv;
                g.faces.forEach((f, n) => {
                    for (let k = 0; k < 3; k++) {
                        const i = of[f * 3 + k];
                        pos[n * 9 + k * 3] = ov[i * 3];
                        pos[n * 9 + k * 3 + 1] = ov[i * 3 + 1];
                        pos[n * 9 + k * 3 + 2] = ov[i * 3 + 2];
                        uv[n * 6 + k * 2] = ouv ? ouv[i * 2] : 0;
                        uv[n * 6 + k * 2 + 1] = ouv ? 1 - ouv[i * 2 + 1] : 0;
                    }
                });
                const pic = m.texture.toLowerCase().replace(/\.(png|jpg|tga)$/, '.webp');
                // 2 = see-through (light rays, glows, mist), 1 = cut out (tree outlines), 0 = solid
                out.push({
                    name: o.name,
                    pic,
                    url: fileOf(pic),
                    pos,
                    uv,
                    mode: /^(transp|glow|light)/i.test(o.name) || /^bl\./.test(pic) ? 2 : m.opacityMap ? 1 : 0,
                });
            }
        }
        return out;
    }

    // Each model file and each picture is downloaded and read only once and shared.
    const modelCache = new Map<string, Promise<Model>>();
    const picCache = new Map<string, Promise<ImageBitmap>>();
    function sharedModel(url: string): Promise<Model> {
        let pr = modelCache.get(url);
        if (pr === undefined) {
            pr = window.fetch(url).then(async (res) => {
                if (!res.ok) throw new Error('model ' + res.status);
                return parse3ds(await res.arrayBuffer());
            });
            modelCache.set(url, pr);
            pr.catch(() => modelCache.delete(url));
        }
        return pr;
    }
    function sharedPic(url: string): Promise<ImageBitmap> {
        let pr = picCache.get(url);
        if (pr === undefined) {
            pr = window.fetch(url).then(async (r) => {
                if (!r.ok) throw new Error('picture ' + r.status);
                return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
            });
            picCache.set(url, pr);
            pr.catch(() => picCache.delete(url));
        }
        return pr;
    }
    async function pictures(batches: readonly KaspLobbyBatch[]): Promise<Map<string, ImageBitmap>> {
        const wanted = [...new Map(batches.map((b) => [b.pic, b.url])).entries()];
        const got = await Promise.all(wanted.map(([, url]) => sharedPic(url)));
        const pics = new Map<string, ImageBitmap>();
        wanted.forEach(([pic], i) => pics.set(pic, got[i]));
        return pics;
    }

    // The game's own hangar, read once from its folder: the room and the floor (the floor blend draws the floor again), and the
    // road's flat ground just outside (its upward faces under 160, as the probe's ensureRoad), seen from above for the blend.
    async function loadStandard(folder: string): Promise<KaspLobbyStandard> {
        const modelUrl = folder + '/object.3ds';
        const fileOf = (pic: string): string => folder + '/' + pic;
        const model = await sharedModel(modelUrl);
        const lamps = findLamps(model);
        const stdBatches = batchesOf(model, ['room0', 'floor0'], fileOf);
        const groundBatches = batchesOf(model, ['bg0'], fileOf, (_name, _c, n, zTop) => zTop < 160 && Math.abs(n[2]) > 0.6).filter((b) => b.mode !== 2);
        const townBatches = batchesOf(model, ['bg0'], fileOf).filter((b) => b.mode !== 2);
        const skyBatches = batchesOf(model, ['Sky0'], fileOf);
        const [stdPics, groundPics, skyPics] = await Promise.all([pictures(stdBatches), pictures(batchesOf(model, ['bg0'], fileOf)), pictures(skyBatches)]);
        // The real mirror: the street's height = the area-weighted middle height of the road's flat ground
        const zs: Array<[number, number]> = [];
        for (const b of groundBatches)
            for (let i = 0; i + 8 < b.pos.length; i += 9) {
                const P = b.pos;
                const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2];
                const bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2];
                const area = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2;
                if (area > 0) zs.push([(P[i + 2] + P[i + 5] + P[i + 8]) / 3, area]);
            }
        zs.sort((a, b) => a[0] - b[0]);
        const half = zs.reduce((a, z) => a + z[1], 0) / 2;
        let acc = 0;
        let streetZ = zs.length > 0 ? zs[zs.length - 1][0] : 0;
        for (const [z, a] of zs) {
            acc += a;
            if (acc >= half) {
                streetZ = z;
                break;
            }
        }
        return {
            lamps,
            rings: findRings(model, lamps),
            std: { key: 'standard', batches: stdBatches, pics: stdPics },
            ground: { key: 'standard:ground', batches: groundBatches, pics: groundPics, back: 600, fwd: 6200 },
            town: { key: 'standard:town', batches: townBatches, pics: groundPics },
            sky: skyBatches.length > 0 ? { key: 'standard:sky', batches: skyBatches, pics: skyPics } : null,
            streetZ,
        };
    }

    // ---- the night pictures (26f2), the probe's makeNightPictures ----
    // The hangar's wall and floor pictures with their painted sunlight taken out, kept as a factor per pixel (night / day, 255 =
    // unchanged) that stage 0b multiplies the game's walls and floor by. Made once in the page from the game's own pictures (as the
    // game got them, so the floor is the cleaned one where the look has it). The wall: the sunlit places (bright and warm over cooler
    // shade) brought to the colour of the plain wall's shade round them, bricks kept orange, detail kept (nightPicture, since
    // 2026-11-22 no longer the probe's: that one left dark spots under the screen stand); the floor: its sunlight removed and its light
    // flattened by hangar_files.ts's own two steps (removeSun, flattenPicture: the same code and numbers as the probe's).
    interface NightOptions {
        readonly lum: readonly [number, number];
        readonly warm: readonly [number, number];
        readonly radius: number;
        readonly sun?: true;
        readonly flatten?: true;
    }
    const NIGHT_OPTIONS: Readonly<Record<string, NightOptions>> = {
        'gar1.webp': { lum: [0.45, 0.75], warm: [0.05, 0.18], radius: 14 },
        'flr1.webp': { lum: [0.26, 0.48], warm: [-0.04, 0.07], radius: 14, sun: true, flatten: true },
    };

    function nightPicture(px: Uint8ClampedArray, W: number, H: number, o: NightOptions): void {
        const sm = (a: number, b: number, x: number): number => {
            const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
            return t * t * (3 - 2 * t);
        };
        // Two grids: Q (4 x 4 pixels) for the sun's outline and the light, Q2 (2 x 2) for the fine match at the sun's soft edges.
        const Q = 4;
        const w = Math.ceil(W / Q);
        const h = Math.ceil(H / Q);
        const Q2 = 2;
        const w2 = Math.ceil(W / Q2);
        const h2 = Math.ceil(H / Q2);
        const bg = [px[(W - 1) * 4], px[(W - 1) * 4 + 1], px[(W - 1) * 4 + 2]];
        const mFull = new Float32Array(W * H);
        const cells = (): Float32Array => new Float32Array(w * h);
        const three = (): [Float32Array, Float32Array, Float32Array] => [cells(), cells(), cells()];
        const Lm = cells();
        const Ln = cells();
        // The light is read on the plain wall only (owner 2026-11-22): pixels that are not dark (the stand's bars, the cables, the
        // painted shadows, the dark strip along the wall's foot) and not strongly coloured (the bricks, rust). Shade samples: plain
        // pixels with no sun of their own; sun samples: plain pixels in full sun. Reading the light on everything round a sun spot
        // took in those dark things and painted the spot nearly black; reading it like with like also keeps the bricks orange.
        const shN = cells();
        const suN = cells();
        const PS = three();
        const PU = three();
        const P2 = new Float32Array(w2 * h2);
        const N2 = [new Float32Array(w2 * h2), new Float32Array(w2 * h2), new Float32Array(w2 * h2)];
        // Bricks (owner 2026-11-22: a brighter orange ring was left round the dark block beside the stand): a brick in full sun is
        // bright orange, which the brightness test above reads as only half sun. Next to a sun spot a brick's sun is read on its
        // red instead, between the bricks in shade and the bricks in sun round it (both must be there, so an orange machine part
        // elsewhere on the picture is never taken for a sunlit brick). Here: the red of each, summed per cell.
        const brick = (r: number, g: number, b: number): number => (1 - sm(0.7, 0.85, g / Math.max(r, 1e-3))) * sm(0.15, 0.3, r - b);
        const bS = cells();
        const bSr = cells();
        const bU = cells();
        const bUr = cells();
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                const r = px[i] / 255;
                const g = px[i + 1] / 255;
                const b = px[i + 2] / 255;
                const content = Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 10 ? 1 : 0;
                const lum = 0.3 * r + 0.59 * g + 0.11 * b;
                const m = content * sm(o.lum[0], o.lum[1], lum) * sm(o.warm[0], o.warm[1], r - b);
                mFull[y * W + x] = m;
                const j = ((y / Q) | 0) * w + ((x / Q) | 0);
                Lm[j] += m;
                Ln[j] += content;
                const cb = content * brick(r, g, b);
                if (cb > 0) {
                    const shade = cb * (1 - sm(0.45, 0.6, r));
                    const sun = cb * sm(0.8, 0.9, r);
                    bS[j] += shade;
                    bSr[j] += r * shade;
                    bU[j] += sun;
                    bUr[j] += r * sun;
                }
                const p = content * sm(0.28, 0.36, lum) * sm(0.7, 0.85, g / Math.max(r, 1e-3));
                if (p === 0) continue;
                const sh = p * (1 - m) * (1 - m);
                const su = p * m * m;
                shN[j] += sh;
                suN[j] += su;
                PS[0][j] += r * sh;
                PS[1][j] += g * sh;
                PS[2][j] += b * sh;
                PU[0][j] += r * su;
                PU[1][j] += g * su;
                PU[2][j] += b * su;
                const j2 = ((y / Q2) | 0) * w2 + ((x / Q2) | 0);
                P2[j2] += p;
                N2[0][j2] += p / Math.max(r, 1 / 255);
                N2[1][j2] += p / Math.max(g, 1 / 255);
                N2[2][j2] += p / Math.max(b, 1 / 255);
            }
        for (let j = 0; j < w * h; j++) {
            for (let c = 0; c < 3; c++) {
                PS[c][j] /= shN[j] || 1;
                PU[c][j] /= suN[j] || 1;
            }
            shN[j] /= Q * Q;
            suN[j] /= Q * Q;
            Lm[j] /= Q * Q;
            Ln[j] /= Q * Q;
        }
        const blur = (src: Float32Array, gw: number, gh: number, r: number): Float32Array => {
            const tmp = new Float32Array(gw * gh);
            const out = new Float32Array(gw * gh);
            for (let y = 0; y < gh; y++) {
                let s = 0;
                for (let x = -r; x <= r; x++) s += src[y * gw + Math.min(gw - 1, Math.max(0, x))];
                for (let x = 0; x < gw; x++) {
                    tmp[y * gw + x] = s / (2 * r + 1);
                    s += src[y * gw + Math.min(gw - 1, x + r + 1)] - src[y * gw + Math.max(0, x - r)];
                }
            }
            for (let x = 0; x < gw; x++) {
                let s = 0;
                for (let y = -r; y <= r; y++) s += tmp[Math.min(gh - 1, Math.max(0, y)) * gw + x];
                for (let y = 0; y < gh; y++) {
                    out[y * gw + x] = s / (2 * r + 1);
                    s += tmp[Math.min(gh - 1, y + r + 1) * gw + x] - tmp[Math.max(0, y - r) * gw + x];
                }
            }
            return out;
        };
        const soft = (a: Float32Array, r: number): Float32Array => blur(blur(a, w, h, r), w, h, r);
        const mb = soft(Lm, 2);
        const m = cells();
        for (let j = 0; j < w * h; j++) m[j] = Math.min(1, Math.max(Lm[j], mb[j] * 2.2)) * (Ln[j] > 0.2 ? 1 : 0);
        const wShade = cells();
        for (let j = 0; j < w * h; j++) wShade[j] = (1 - m[j]) * shN[j];
        const scale = (r: number): { ch: Array<[Float32Array, Float32Array]>; ns: Float32Array; nu: Float32Array } => {
            const ch = [0, 1, 2].map((c): [Float32Array, Float32Array] => {
                const a = cells();
                const u = cells();
                for (let j = 0; j < w * h; j++) {
                    a[j] = PS[c][j] * wShade[j];
                    u[j] = PU[c][j] * suN[j];
                }
                return [soft(a, r), soft(u, r)];
            });
            return { ch, ns: soft(wShade, r), nu: soft(suN, r) };
        };
        const near = scale(o.radius);
        const far = scale(o.radius * 4);
        // the light over the whole picture, for a spot with no plain wall near it (a wooden plank, a lamp)
        const whole = [0, 1, 2].map((c) => {
            let s = 0;
            let ws = 0;
            let u = 0;
            let wu = 0;
            for (let j = 0; j < w * h; j++) {
                s += PS[c][j] * wShade[j];
                ws += wShade[j];
                u += PU[c][j] * suN[j];
                wu += suN[j];
            }
            return ws > 0 && wu > 0 && u > 0 ? Math.min(1, s / ws / (u / wu)) : 1;
        });
        // per cell: the light's ratio (shade / sun), the plain wall's shade colour, and whether that colour is known
        const LUM = [0.3, 0.59, 0.11];
        const ratio = three();
        const shadeCol = three();
        const known = cells();
        for (let j = 0; j < w * h; j++) {
            const pick = near.ns[j] > 0.06 ? near : far;
            const ns = pick.ns[j];
            const nu = pick.nu[j];
            const shade = [0, 0, 0];
            const sun = [0, 0, 0];
            let lumS = 0;
            let lumU = 0;
            for (let c = 0; c < 3; c++) {
                shade[c] = ns > 1e-4 ? pick.ch[c][0][j] / ns : 0;
                sun[c] = nu > 1e-4 ? pick.ch[c][1][j] / nu : 0;
                lumS += LUM[c] * shade[c];
                lumU += LUM[c] * sun[c];
            }
            const both = ns > 0.01 && nu > 0.01;
            known[j] = both && lumU > lumS + 0.05 ? 1 : 0;
            for (let c = 0; c < 3; c++) {
                ratio[c][j] = both && sun[c] > 1e-3 ? Math.max(0.15, Math.min(1, shade[c] / sun[c])) : whole[c];
                shadeCol[c][j] = known[j] * shade[c];
            }
        }
        const at = (a: Float32Array, gw: number, gh: number, fx: number, fy: number): number => {
            const x0 = Math.max(0, Math.min(gw - 1, Math.floor(fx)));
            const y0 = Math.max(0, Math.min(gh - 1, Math.floor(fy)));
            const x1 = Math.min(gw - 1, x0 + 1);
            const y1 = Math.min(gh - 1, y0 + 1);
            const tx = Math.max(0, Math.min(1, fx - x0));
            const ty = Math.max(0, Math.min(1, fy - y0));
            return (a[y0 * gw + x0] * (1 - tx) + a[y0 * gw + x1] * tx) * (1 - ty) + (a[y1 * gw + x0] * (1 - tx) + a[y1 * gw + x1] * tx) * ty;
        };
        // The fine match (2 x 2 cells): the gain that brings the plain wall exactly to the plain shade colour beside it, smoothed so
        // the wall's own detail stays. It follows the sun's soft edges, where one light ratio for the whole spot left light outlines.
        // Trusted where plain wall is near and its shade colour is known; elsewhere (inside a wide brick patch) the light ratio alone.
        const plain2 = new Float32Array(w2 * h2);
        const known2 = new Float32Array(w2 * h2);
        for (let y2 = 0; y2 < h2; y2++)
            for (let x2 = 0; x2 < w2; x2++) {
                const j2 = y2 * w2 + x2;
                const fx = (x2 * Q2 + Q2 / 2) / Q - 0.5;
                const fy = (y2 * Q2 + Q2 / 2) / Q - 0.5;
                for (let c = 0; c < 3; c++) N2[c][j2] = (N2[c][j2] * at(shadeCol[c], w, h, fx, fy)) / (Q2 * Q2);
                plain2[j2] = P2[j2] / (Q2 * Q2);
                known2[j2] = at(known, w, h, fx, fy);
            }
        const soft2 = (a: Float32Array): Float32Array => blur(blur(a, w2, h2, 2), w2, h2, 2);
        const plainNear = soft2(plain2);
        const gain = N2.map((n) => {
            const s = soft2(n);
            for (let j2 = 0; j2 < w2 * h2; j2++) s[j2] = Math.min(1, s[j2] / Math.max(plainNear[j2], 1e-6));
            return s;
        });
        const trust = new Float32Array(w2 * h2);
        for (let j2 = 0; j2 < w2 * h2; j2++) trust[j2] = Math.min(1, plainNear[j2] / 0.3) * known2[j2];
        // the bricks' red in shade and in sun round each cell, known where both are near and clearly apart
        const sS = soft(bS, o.radius);
        const sU = soft(bU, o.radius);
        const redS = soft(bSr, o.radius);
        const redU = soft(bUr, o.radius);
        const knownB = cells();
        for (let j = 0; j < w * h; j++) {
            redS[j] /= Math.max(sS[j], 1e-6);
            redU[j] /= Math.max(sU[j], 1e-6);
            knownB[j] = sS[j] / (Q * Q) > 0.02 && sU[j] / (Q * Q) > 0.02 && redU[j] > redS[j] + 0.3 ? 1 : 0;
        }
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) {
                const fx = (x + 0.5) / Q - 0.5;
                const fy = (y + 0.5) / Q - 0.5;
                const i = (y * W + x) * 4;
                const kb = at(knownB, w, h, fx, fy);
                // a brick's sun read on its red (kept in mFull, so the last touch below sees it too)
                let bSun = 0;
                if (kb > 0) {
                    const r = px[i] / 255;
                    const rs = at(redS, w, h, fx, fy);
                    const sun = Math.max(0, Math.min(1, (r - rs) / Math.max(at(redU, w, h, fx, fy) - rs, 0.05)));
                    bSun = kb * brick(r, px[i + 1] / 255, px[i + 2] / 255) * sun;
                    if (bSun > mFull[y * W + x]) mFull[y * W + x] = bSun;
                }
                const k = Math.max(mFull[y * W + x], at(m, w, h, fx, fy));
                if (k < 0.01) continue;
                const gx = (x + 0.5) / Q2 - 0.5;
                const gy = (y + 0.5) / Q2 - 0.5;
                const mix = at(trust, w2, h2, gx, gy) * Math.min(1, (k - 0.01) * 4);
                for (let c = 0; c < 3; c++) {
                    const R = at(ratio[c], w, h, fx, fy);
                    let light = 1 - k + k * R;
                    // a half-lit brick: its red grows with the light, so taking the sun out is a division (the straight line above
                    // under-darkens it and leaves a lighter ring where the sun faded)
                    if (bSun > 0) light = Math.min(light, R / (R + bSun * (1 - R)));
                    px[i + c] = Math.round(px[i + c] * ((1 - mix) * light + mix * at(gain[c], w2, h2, gx, gy)));
                }
            }
        // The last touch inside the old sun spots (owner 2026-11-22: no light or yellowish places at all). Everything is matched to
        // the wall that never had sun round it (the game's own pixels there, untouched): the plaster takes the never-lit plaster's
        // colour (its own light and dark detail kept, never more than a little lighter), and a brick gets the colour balance and
        // brightness of the never-lit bricks (each colour scaled, so its pattern and the mortar stay). The sun's warm light left
        // the cleaned places short of blue, which the cool night light shows as a yellow tint; the never-lit wall has no such cast.
        const grey = (r: number, g: number): number => sm(0.7, 0.85, g / Math.max(r, 1e-3));
        // per Q cell: never-lit plaster (nP), never-lit bricks (nB, painted shadows left out: they are darker than the wall's
        // shade) and cleaned bricks (cB), each colour summed with its weight
        const nPw = cells();
        const nP = three();
        const nBw = cells();
        const nB = three();
        const cBw = cells();
        const cB = three();
        const kAt = (x: number, y: number): number => Math.max(mFull[y * W + x], at(m, w, h, (x + 0.5) / Q - 0.5, (y + 0.5) / Q - 0.5));
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                const r = px[i] / 255;
                const g = px[i + 1] / 255;
                const b = px[i + 2] / 255;
                const lum = 0.3 * r + 0.59 * g + 0.11 * b;
                const gr = grey(r, g);
                const p = sm(0.28, 0.36, lum) * gr;
                const q = (1 - gr) * sm(0.1, 0.15, lum);
                if (p === 0 && q === 0) continue;
                const j = ((y / Q) | 0) * w + ((x / Q) | 0);
                const k = kAt(x, y);
                const col = [r, g, b];
                if (k < 0.01) {
                    const n = q * sm(0.17, 0.2, lum);
                    nPw[j] += p;
                    nBw[j] += n;
                    for (let c = 0; c < 3; c++) {
                        nP[c][j] += col[c] * p;
                        nB[c][j] += col[c] * n;
                    }
                } else {
                    const cw = q * Math.min(1, (k - 0.01) * 4);
                    cBw[j] += cw;
                    for (let c = 0; c < 3; c++) cB[c][j] += col[c] * cw;
                }
            }
        // a mean colour per cell: read near (o.radius) where enough of it is near, else far out (a sun spot can be wide); smooth,
        // so the change has no edge of its own
        const meanOf = (sums: Float32Array[], weight: Float32Array, min: number, farOnly = false): { col: Float32Array[]; ok: Float32Array } => {
            const nearW = soft(weight, o.radius);
            const farW = soft(weight, o.radius * 4);
            const nearC = sums.map((s) => soft(s, o.radius));
            const farC = sums.map((s) => soft(s, o.radius * 4));
            const col = [cells(), cells(), cells()];
            const ok = cells();
            for (let j = 0; j < w * h; j++) {
                const useNear = !farOnly && nearW[j] / (Q * Q) > min;
                const wj = useNear ? nearW[j] : farW[j];
                ok[j] = wj / (Q * Q) > min * 0.1 ? 1 : 0;
                for (let c = 0; c < 3; c++) col[c][j] = ok[j] ? (useNear ? nearC[c][j] : farC[c][j]) / wj : 0;
            }
            return { col, ok };
        };
        const plainRef = meanOf(nP, nPw, 0.02);
        // the bricks over one wide round each, the same for both, so the correction is even across a sun spot
        const brickRef = meanOf(nB, nBw, 0.02, true);
        const brickNow = meanOf(cB, cBw, 0.02, true);
        // the never-lit bricks close by, for the yellow test below (their colour changes across the wall)
        const brickNear = meanOf(nB, nBw, 0.02);
        // a brick's gain per colour (never-lit / cleaned): the colour balance always, the brightness only down
        const brickGain = three();
        for (let j = 0; j < w * h; j++) {
            if (!brickRef.ok[j] || !brickNow.ok[j]) {
                for (let c = 0; c < 3; c++) brickGain[c][j] = 1;
                continue;
            }
            const L = (a: Float32Array[]): number => 0.3 * a[0][j] + 0.59 * a[1][j] + 0.11 * a[2][j];
            const down = Math.max(1, L(brickRef.col) / Math.max(L(brickNow.col), 1e-3));
            for (let c = 0; c < 3; c++) brickGain[c][j] = brickRef.col[c][j] / Math.max(brickNow.col[c][j], 1e-3) / down;
        }
        const knee = (v: number, cap: number): number => (v > cap ? cap + (v - cap) * 0.25 : v);
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) {
                const k = kAt(x, y);
                if (k < 0.01) continue;
                const region = Math.min(1, (k - 0.01) * 4);
                const fx = (x + 0.5) / Q - 0.5;
                const fy = (y + 0.5) / Q - 0.5;
                const i = (y * W + x) * 4;
                const r = px[i] / 255;
                const g = px[i + 1] / 255;
                const b = px[i + 2] / 255;
                const lum = 0.3 * r + 0.59 * g + 0.11 * b;
                const gr = grey(r, g);
                const ref = [at(plainRef.col[0], w, h, fx, fy), at(plainRef.col[1], w, h, fx, fy), at(plainRef.col[2], w, h, fx, fy)];
                const LL = 0.3 * ref[0] + 0.59 * ref[1] + 0.11 * ref[2];
                const wp = LL > 0.05 ? region * gr * at(plainRef.ok, w, h, fx, fy) : 0;
                const wb = region * (1 - gr);
                const lumP = knee(lum, LL * 1.03);
                const own = [r, g, b];
                const v = [0, 0, 0];
                for (let c = 0; c < 3; c++) {
                    const plaster = (ref[c] * lumP) / Math.max(LL, 1e-3);
                    const bricked = own[c] * at(brickGain[c], w, h, fx, fy);
                    v[c] = own[c] * (1 - wp - wb) + plaster * wp + bricked * wb;
                }
                // No pixel yellower than the never-lit wall of its kind next to it: the excess yellow ((red + green) / 2 over blue,
                // for its brightness) is taken out by raising the blue and lowering red and green a little, its brightness kept.
                const yel = (c3: readonly number[]): number => ((c3[0] + c3[1]) / 2 - c3[2]) / Math.max(0.3 * c3[0] + 0.59 * c3[1] + 0.11 * c3[2], 1e-3);
                const refB = [at(brickNear.col[0], w, h, fx, fy), at(brickNear.col[1], w, h, fx, fy), at(brickNear.col[2], w, h, fx, fy)];
                const okP = LL > 0.05 && at(plainRef.ok, w, h, fx, fy) > 0.5;
                const okB = at(brickNear.ok, w, h, fx, fy) > 0.5;
                if (okP || okB) {
                    const yRef = okP && okB ? gr * yel(ref) + (1 - gr) * yel(refB) : okP ? yel(ref) : yel(refB);
                    const vL = 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2];
                    const extra = yel(v) - yRef;
                    if (extra > 0) {
                        const s = 0.11 / 0.89;
                        const t = (region * extra * vL) / (1 + s);
                        v[0] -= t * s;
                        v[1] -= t * s;
                        v[2] += t;
                    }
                }
                for (let c = 0; c < 3; c++) px[i + c] = Math.round(255 * Math.max(0, v[c]));
            }
    }

    // The factor pictures, one per picture with options; a picture the floor steps are missing for is left out.
    async function nightPictures(asset: KaspLobbyAsset, pause: (ms: number) => Promise<void>): Promise<ReadonlyMap<string, ImageBitmap>> {
        const out = new Map<string, ImageBitmap>();
        const floorSteps = kaspHangarPictures;
        for (const [pic, bmp] of asset.pics) {
            const o = NIGHT_OPTIONS[pic];
            if (o === undefined) continue;
            if ((o.sun || o.flatten) && floorSteps === undefined) continue;
            const make = async (): Promise<Blob | null> => {
                const c = new OffscreenCanvas(bmp.width, bmp.height);
                const g = c.getContext('2d', { willReadFrequently: true });
                if (g === null) return null;
                g.drawImage(bmp, 0, 0);
                const img = g.getImageData(0, 0, bmp.width, bmp.height);
                const day = new Uint8ClampedArray(img.data);
                if (o.sun) floorSteps?.removeSun(img.data, bmp.width, bmp.height);
                else nightPicture(img.data, bmp.width, bmp.height, o);
                if (o.flatten) floorSteps?.flattenPicture(img.data, bmp.width, bmp.height);
                // kept as the factor night / day (255 = unchanged); a factor can only dim: where the night picture is brighter than
                // the game's in one colour, all three are scaled down together, so the colour stays the night picture's
                const px = img.data;
                for (let i = 0; i < px.length; i += 4) {
                    const s = Math.min(1, day[i] / Math.max(px[i], 1), day[i + 1] / Math.max(px[i + 1], 1), day[i + 2] / Math.max(px[i + 2], 1));
                    for (let k = 0; k < 3; k++) px[i + k] = day[i + k] ? Math.min(255, Math.round((255 * s * px[i + k]) / day[i + k])) : 255;
                    px[i + 3] = 255;
                }
                // saved without loss (PNG), so a saved factor is the made one, byte for byte
                g.putImageData(img, 0, 0);
                await pause(0);
                return c.convertToBlob({ type: 'image/png' });
            };
            // made once and saved (hangar_files.ts's store); the floor's input depends on whether the floor is the cleaned one, the
            // wall's on what was changed on it (the Christmas cleaning, the banners)
            const name = `night-${pic}-${floorSteps?.floorCleaned === true ? 'clean' : 'game'}${pic === 'gar1.webp' ? (floorSteps?.wallTag ?? '') : ''}.png`;
            const blob = floorSteps === undefined ? await make() : await floorSteps.saved(name, make);
            if (blob === null) continue;
            out.set(pic, await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
        }
        return out;
    }

    // ---- the overcast's pictures (26g1), the probe's makeLensPictures and skyGrey ----
    // The four lamp lenses under the round rail are painted into the wall picture (one spot of the 4096 x 4096 sheet, x 760-1300,
    // y 3795-3895): a factor picture, white everywhere and dark on that spot, multiplied over the wall like the night pictures
    // (1024 x 1024). Made once and saved like every made hangar picture (owner 2026-11-21: "for all of the hangar lobby textures,
    // without exception"; hangar_files.ts's store), lossless (PNG), so the saved one is the made one.
    async function lensPictures(asset: KaspLobbyAsset): Promise<ReadonlyMap<string, ImageBitmap>> {
        const room = asset.batches.find((b) => b.name === 'room0');
        if (room === undefined) return new Map();
        const Z = 1024;
        const make = async (): Promise<Blob | null> => {
            const c = new OffscreenCanvas(Z, Z);
            const g = c.getContext('2d');
            if (g === null) return null;
            g.fillStyle = '#fff';
            g.fillRect(0, 0, Z, Z);
            g.filter = 'blur(1.5px)';
            g.fillStyle = '#161616';
            g.fillRect(760 / 4 - 2, 3795 / 4 - 2, (1300 - 760) / 4 + 4, (3895 - 3795) / 4 + 4);
            return c.convertToBlob({ type: 'image/png' });
        };
        const store = kaspHangarPictures;
        const blob = store === undefined ? await make() : await store.saved(`lens-${room.pic}-760-3795-1300-3895.png`, make);
        if (blob === null) return new Map();
        return new Map([[room.pic, await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })]]);
    }

    // Turns the blue sky of the hangar's sky picture into a cloudy grey one (the skyline, hills and trees stay).
    interface SkyGrey {
        readonly amount: number;
        readonly contrast: number;
        readonly tint: readonly number[];
    }
    function skyGrey(d: Uint8ClampedArray, W: number, H: number, o: SkyGrey): void {
        const N = W * H;
        const ss = (a: number, b: number, x: number): number => {
            const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
            return t * t * (3 - 2 * t);
        };
        const m0 = new Float32Array(N);
        const lum = new Float32Array(N);
        for (let i = 0; i < N; i++) {
            const r = d[i * 4];
            const g = d[i * 4 + 1];
            const b = d[i * 4 + 2];
            lum[i] = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
            m0[i] = ss(0.04, 0.28, (b - r) / 255) * (1 - ss(0, 0.06, (g - b) / 255));
        }
        const blur = (src: Float32Array, rad: number): Float32Array => {
            const tmp = new Float32Array(N);
            const out = new Float32Array(N);
            const w = 2 * rad + 1;
            for (let y = 0; y < H; y++) {
                let s = 0;
                const row = y * W;
                for (let x = -rad; x <= rad; x++) s += src[row + Math.min(W - 1, Math.max(0, x))];
                for (let x = 0; x < W; x++) {
                    tmp[row + x] = s / w;
                    s += src[row + Math.min(W - 1, x + rad + 1)] - src[row + Math.max(0, x - rad)];
                }
            }
            for (let x = 0; x < W; x++) {
                let s = 0;
                for (let y = -rad; y <= rad; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
                for (let y = 0; y < H; y++) {
                    out[y * W + x] = s / w;
                    s += tmp[Math.min(H - 1, y + rad + 1) * W + x] - tmp[Math.max(0, y - rad) * W + x];
                }
            }
            return out;
        };
        const bl = blur(blur(m0, 12), 12);
        const k = 0.3 + o.contrast * 1.1;
        for (let i = 0; i < N; i++) {
            const r = d[i * 4];
            const g = d[i * 4 + 1];
            const b = d[i * 4 + 2];
            const y = Math.floor(i / W) / H;
            const warm = ss(0, 0.05, (r - b) / 255);
            const cloud = ss(0.45, 0.7, lum[i]) * (1 - warm) * ss(0.25, 0.5, bl[i]);
            const M = Math.max(m0[i], cloud) * o.amount;
            if (M < 0.002) continue;
            let f = ss(0.15, 0.95, Math.min(1, Math.max(0, (lum[i] - 0.22) / 0.7)));
            f = 0.5 + (f - 0.5) * k;
            const hz = ss(0.15, 0.72, y);
            const sc = 0.62 + 0.62 * f + 0.18 * hz;
            d[i * 4] = r + (Math.min(255, o.tint[0] * 255 * sc) - r) * M;
            d[i * 4 + 1] = g + (Math.min(255, o.tint[1] * 255 * sc) - g) * M;
            d[i * 4 + 2] = b + (Math.min(255, o.tint[2] * 255 * sc) - b) * M;
        }
    }

    // The game's sky mesh (Sky0) read from its hangar model with its picture greyed, made once and saved (hangar_files.ts's store;
    // the name holds the numbers, so other numbers make a new one).
    async function loadSky(folder: string, o: SkyGrey, pause: (ms: number) => Promise<void>): Promise<KaspLobbyAsset> {
        const model = await sharedModel(folder + '/object.3ds');
        const batches = batchesOf(model, ['Sky0'], (pic) => folder + '/' + pic);
        if (batches.length === 0) throw new Error('no sky');
        const pics = await pictures(batches);
        const pic = batches[0].pic;
        const orig = pics.get(pic);
        if (orig === undefined) throw new Error('no sky picture');
        const make = async (): Promise<Blob | null> => {
            const c = new OffscreenCanvas(orig.width, orig.height);
            const g = c.getContext('2d', { willReadFrequently: true });
            if (g === null) return null;
            g.drawImage(orig, 0, 0);
            const img = g.getImageData(0, 0, orig.width, orig.height);
            skyGrey(img.data, orig.width, orig.height, o);
            g.putImageData(img, 0, 0);
            await pause(0);
            return c.convertToBlob({ type: 'image/png' });
        };
        const store = kaspHangarPictures;
        const name = `sky-grey-${pic}-${o.amount}-${o.contrast}-${o.tint.map((x) => x.toFixed(4)).join('-')}.png`;
        const blob = store === undefined ? await make() : await store.saved(name, make);
        if (blob === null) throw new Error('sky not made');
        const grey = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        return { key: 'standard-sky', batches, pics: new Map([[pic, grey]]) };
    }

    // The lamps under the ring: the faces of room0 that show the lamp lens (one spot of the 4096 x 4096 wall picture), grouped; a
    // point just under each lens, where the light starts.
    function findLamps(model: Model): number[][] {
        const r = model.objects.find((o) => o.name === 'room0');
        if (r === undefined || r.uv === null || r.f === null || r.v === null) return [];
        const rf = r.f;
        const rv = r.v;
        const ruv = r.uv;
        const groups: Array<{ c: number[]; n: number }> = [];
        for (let f = 0; f < rf.length / 3; f++) {
            let u = 0;
            let v = 0;
            const c = [0, 0, 0];
            for (let k = 0; k < 3; k++) {
                const i = rf[f * 3 + k];
                u += ruv[i * 2] / 3;
                v += ruv[i * 2 + 1] / 3;
                for (let a = 0; a < 3; a++) c[a] += rv[i * 3 + a] / 3;
            }
            const px = u * 4096;
            const py = (1 - v) * 4096;
            if (px < 760 || px > 1300 || py < 3795 || py > 3895) continue;
            let g = groups.find((q) => Math.hypot(q.c[0] / q.n - c[0], q.c[1] / q.n - c[1], q.c[2] / q.n - c[2]) < 120);
            if (g === undefined) {
                g = { c: [0, 0, 0], n: 0 };
                groups.push(g);
            }
            for (let a = 0; a < 3; a++) g.c[a] += c[a];
            g.n++;
        }
        return groups
            .filter((g) => g.n >= 4)
            .slice(0, 8)
            .map((g) => [g.c[0] / g.n, g.c[1] / g.n, g.c[2] / g.n - 15]);
    }

    // The lobby equip show's two rings (31c2), measured on the hangar model so its light sits exactly on them: the plate the tank
    // stands on (tnk_base: its middle, its top, how far its top reaches) with the ring band round it (tnk_plat: how far its points
    // level with the plate's top reach), and the ring of lamps above (room0's points round the four lamps' height, fitted to a circle
    // three times, each time keeping the points within 25 of the last circle). Null when one of them is not in the model.
    function findRings(model: Model, lamps: number[][]): KaspLobbyRings | null {
        const base = model.objects.find((o) => o.name === 'tnk_base')?.v ?? null;
        const plat = model.objects.find((o) => o.name === 'tnk_plat')?.v ?? null;
        const room = model.objects.find((o) => o.name === 'room0')?.v ?? null;
        if (base === null || plat === null || room === null || lamps.length < 3) return null;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, top = -Infinity;
        for (let i = 0; i < base.length; i += 3) {
            minX = Math.min(minX, base[i]);
            maxX = Math.max(maxX, base[i]);
            minY = Math.min(minY, base[i + 1]);
            maxY = Math.max(maxY, base[i + 1]);
            top = Math.max(top, base[i + 2]);
        }
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        let plate = 0;
        for (let i = 0; i < base.length; i += 3) if (base[i + 2] > top - 10) plate = Math.max(plate, Math.hypot(base[i] - cx, base[i + 1] - cy));
        let band = 0;
        for (let i = 0; i < plat.length; i += 3) if (Math.abs(plat[i + 2] - top) < 6) band = Math.max(band, Math.hypot(plat[i] - cx, plat[i + 1] - cy));
        // the lamps' list holds a point 15 under each lens
        const lx = lamps.reduce((s, l) => s + l[0], 0) / lamps.length;
        const ly = lamps.reduce((s, l) => s + l[1], 0) / lamps.length;
        const lz = lamps.reduce((s, l) => s + l[2], 0) / lamps.length + 15;
        const lr = lamps.reduce((s, l) => s + Math.hypot(l[0] - lx, l[1] - ly), 0) / lamps.length;
        let pts: number[][] = [];
        for (let i = 0; i < room.length; i += 3) {
            const d = Math.hypot(room[i] - lx, room[i + 1] - ly);
            if (room[i + 2] > lz - 40 && room[i + 2] < lz + 30 && d > lr * 0.8 && d < lr * 1.6) pts.push([room[i], room[i + 1], room[i + 2]]);
        }
        // a circle through points: x^2 + y^2 + D x + E y + F = 0 by least squares
        const circle = (p: number[][]): [number, number, number] | null => {
            const A = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
            for (const [x, y] of p) {
                const row = [x, y, 1];
                for (let i = 0; i < 3; i++) {
                    for (let j = 0; j < 3; j++) A[i][j] += row[i] * row[j];
                    A[i][3] -= row[i] * (x * x + y * y);
                }
            }
            for (let i = 0; i < 3; i++) {
                let m = i;
                for (let k = i + 1; k < 3; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k;
                [A[i], A[m]] = [A[m], A[i]];
                if (Math.abs(A[i][i]) < 1e-9) return null;
                for (let k = 0; k < 3; k++) {
                    if (k === i) continue;
                    const f = A[k][i] / A[i][i];
                    for (let j = i; j < 4; j++) A[k][j] -= f * A[i][j];
                }
            }
            const x0 = -A[0][3] / A[0][0] / 2;
            const y0 = -A[1][3] / A[1][1] / 2;
            const rr = x0 * x0 + y0 * y0 - A[2][3] / A[2][2];
            return rr > 0 ? [x0, y0, Math.sqrt(rr)] : null;
        };
        let c: [number, number, number] | null = null;
        for (let pass = 0; pass < 3; pass++) {
            if (pts.length < 12) return null;
            c = circle(pts);
            if (c === null) return null;
            const [x0, y0, r0] = c;
            pts = pts.filter((q) => Math.abs(Math.hypot(q[0] - x0, q[1] - y0) - r0) < 25);
        }
        if (c === null || pts.length < 12 || plate <= 0 || band <= plate) return null;
        const ringZ = pts.reduce((s, q) => s + q[2], 0) / pts.length;
        return { centre: [cx, cy, top], plate, band, lamp: [c[0], c[1], ringZ, c[2]] };
    }

    // ---- the GPU pass ----
    function invert4(m: Float32Array, out: Float32Array): boolean {
        const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
        const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
        const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
        const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
        const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
        let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
        if (!det || !Number.isFinite(det)) return false;
        det = 1 / det;
        out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
        out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
        out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
        out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
        out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
        out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
        out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
        out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
        out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
        out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
        out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
        out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
        out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
        out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
        out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
        out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
        return true;
    }

    interface Program {
        readonly p: WebGLProgram;
        readonly u: Readonly<Record<string, WebGLUniformLocation | null>>;
    }
    interface Piece {
        readonly vao: WebGLVertexArrayObject;
        readonly count: number;
        readonly tex: WebGLTexture;
        readonly mode: number;
        readonly name: string;
        readonly pic: string;
        // the night factor picture, uploaded the first time the piece is drawn at night
        ntex: WebGLTexture | null;
        // the lens factor picture (26g1), uploaded the first time the lenses are made dark
        ltex: WebGLTexture | null;
    }
    interface GroundMap {
        readonly tex: WebGLTexture;
        readonly box: readonly [number, number, number, number];
    }
    // The game's GL state the pass changes, saved before and put back after (the probe's save / restore).
    interface Saved {
        prog: WebGLProgram | null;
        vao: WebGLVertexArrayObject | null;
        unit: number;
        tex2: WebGLTexture | null;
        sampler2: WebGLSampler | null;
        tex: WebGLTexture | null;
        sampler: WebGLSampler | null;
        blend: boolean;
        bs: number;
        bd: number;
        bsa: number;
        bda: number;
        be: number;
        bea: number;
        depth: boolean;
        dmask: boolean;
        dfunc: number;
        caps: Array<[number, boolean]>;
        cmask: boolean[];
        viewport: Int32Array;
        draw: WebGLFramebuffer | null;
        read: WebGLFramebuffer | null;
        abuf: WebGLBuffer | null;
        po: [number, number];
    }

    function make(gl: WebGL2RenderingContext): KaspLobbyGpu {
        const UNIT = Math.max(0, Math.min(15, (gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) as number) - 1));
        const PANO = Math.max(0, UNIT - 1);
        // The programs are compiled and linked without waiting for any of them (46, loading: waiting for each of the 41 in turn froze
        // the lobby's first drawn frame about 0.15 s): make() can run during the loading screen (it only creates, it binds nothing),
        // and ready() tells when all are done, without waiting where the card can say so (KHR_parallel_shader_compile); only then are
        // they checked and their uniforms read (finish). A refused one with a fail is left out (only its part of the look), as its
        // try below did before; any other stops the pass, as before.
        const parallel = gl.getExtension('KHR_parallel_shader_compile');
        const COMPLETION_STATUS = 0x91b1;
        interface Pending {
            readonly p: WebGLProgram;
            readonly vs: WebGLShader;
            readonly fs: WebGLShader;
            readonly names: readonly string[];
            readonly u: Record<string, WebGLUniformLocation | null>;
            readonly fail: ((why: string) => void) | null;
        }
        const pending: Pending[] = [];
        const shader = (type: number, src: string): WebGLShader => {
            const s = gl.createShader(type);
            if (s === null) throw new Error('shader');
            gl.shaderSource(s, src);
            gl.compileShader(s);
            return s;
        };
        const programs: WebGLProgram[] = [];
        const program = (
            vsSrc: string,
            fsSrc: string,
            names: readonly string[],
            attribs?: ReadonlyArray<readonly [number, string]>,
            fail?: (why: string) => void,
        ): Program => {
            const vs = shader(gl.VERTEX_SHADER, vsSrc);
            const fs = shader(gl.FRAGMENT_SHADER, fsSrc);
            const p = gl.createProgram();
            if (p === null) {
                gl.deleteShader(vs);
                gl.deleteShader(fs);
                throw new Error('program');
            }
            gl.attachShader(p, vs);
            gl.attachShader(p, fs);
            for (const [at, name] of attribs ?? []) gl.bindAttribLocation(p, at, name);
            gl.linkProgram(p);
            programs.push(p);
            const u: Record<string, WebGLUniformLocation | null> = {};
            pending.push({ p, vs, fs, names, u, fail: fail ?? null });
            return { p, u };
        };
        // the first program not yet known to be done, and whether all were checked
        let waiting = 0;
        let finished = false;
        function finish(): void {
            for (const x of pending) {
                if (gl.getProgramParameter(x.p, gl.LINK_STATUS) !== true) {
                    const why = `lobby program: ${gl.getShaderInfoLog(x.vs) ?? ''} ${gl.getShaderInfoLog(x.fs) ?? ''} ${gl.getProgramInfoLog(x.p) ?? ''}`;
                    if (x.fail === null) throw new Error(why);
                    x.fail(why);
                    continue;
                }
                for (const n of x.names) x.u[n] = gl.getUniformLocation(x.p, n);
            }
            for (const x of pending) {
                gl.deleteShader(x.vs);
                gl.deleteShader(x.fs);
            }
            pending.length = 0;
        }
        // Whether the programs can be used now: with wait, they are checked now whatever it takes (made at the first drawn frame, as
        // before); without, false while the card still works on one (made early, during the loading screen).
        function ready(wait: boolean): boolean {
            if (finished) return true;
            if (!wait && parallel !== null) {
                while (waiting < pending.length && gl.getProgramParameter(pending[waiting].p, COMPLETION_STATUS) === true) waiting++;
                if (waiting < pending.length) return false;
            }
            finish();
            finished = true;
            return true;
        }
        const uni = (pr: Program, name: string): WebGLUniformLocation | null => pr.u[name] ?? null;
        const DEPTH_U = ['uDepth', 'uInv', 'uCam', 'uViewport', 'uWall', 'uOut', 'uDoorIn', 'uDoorOut'];
        const grade = program(FULL_VS, GRADE_FS, [...DEPTH_U, 'uIn', 'uHor', 'uZen']);
        const atmos = program(FULL_VS, ATMOS_FS, [
            ...DEPTH_U, 'uTime', 'uStars', 'uFog', 'uFogStart', 'uFogHeight', 'uFogMove', 'uCover', 'uGlow', 'uGroundZ', 'uSkyZ', 'uSkyNear',
            'uSkyLow', 'uZones', 'uCloud', 'uCloudK', 'uCloudSpeed', 'uCloudCol', 'uFlash', 'uBolt', 'uFlashCol', 'uLatD', 'uBoltTex', 'uFogCol',
            'uSunDir', 'uSunCol', 'uCoverCol', 'uCoverThick', 'uSpark',
        ]);
        const lampProg = program(FULL_VS, LAMP_FS, [...DEPTH_U, 'uLamp', 'uN', 'uMode', 'uPower', 'uReach', 'uGlow', 'uCol', 'uVP']);
        const lampArray = new Float32Array(24);
        // The emergency lights (26d step 9): made on their own, so a graphics card that refuses them leaves only them out.
        let sirenProg: Program | null = null;
        let sirenState = 'made';
        let sirenDrawn = 0;
        try {
            sirenProg = program(FULL_VS, SIREN_FS, [...DEPTH_U, 'uLamp', 'uRot', 'uStb', 'uDir', 'uN', 'uReach', 'uBeamReach', 'uBeam'], undefined, (why) => {
                sirenProg = null;
                sirenState = 'refused: ' + why.slice(0, 300);
            });
        } catch (e) {
            sirenProg = null;
            sirenState = 'refused: ' + String(e instanceof Error ? e.message : e).slice(0, 300);
        }
        const sirenLamps = new Float32Array(24);
        // The lobby equip show (31c2), made on its own the same way.
        let equipProg: Program | null = null;
        try {
            equipProg = program(FULL_VS, EQUIP_FS, [...DEPTH_U, 'uC', 'uRims', 'uLR', 'uB', 'uE', 'uL', 'uK', 'uO', 'uDrone', 'uMode', 'uCol', 'uHasCol'], undefined, () => (equipProg = null));
        } catch {
            equipProg = null;
        }
        // The waiting room (26d step 10), made on its own the same way.
        let roomProg: Program | null = null;
        try {
            roomProg = program(FULL_VS, ROOM_FS, [...DEPTH_U, 'uBase', 'uBeamCol', 'uBeamDir', 'uFace', 'uDrone', 'uR', 'uFloor', 'uTop', 'uSoft', 'uAmt', 'uExact', 'uW', 'uRise', 'uRow', 'uDeck', 'uLogo', 'uHasLogo'], undefined, () => (roomProg = null));
        } catch {
            roomProg = null;
        }
        // the Tanki logo's texture for the room, made once from its picture
        let logoTex: WebGLTexture | null = null;
        let logoPic: ImageBitmap | null = null;
        const nightxProg = program(NIGHTX_VS, NIGHTX_FS, [
            'uVP', 'uCam', 'uOut', 'uLat', 'uMode', 'uStart', 'uGap', 'uH', 'uGround', 'uSize', 'uRedSize', 'uSides', 'uRed', 'uCol', 'uPostCol',
            'uFogCol', 'uBright', 'uFog', 'uFogStart', 'uHalo',
        ]);
        const ncbProg = program(NCB_VS, NCB_FS, [
            'uSlow', 'uVP', 'uCam', 'uOut', 'uLat', 'uSpan', 'uDist', 'uTime', 'uGround', 'uSize', 'uH', 'uSpeed', 'uMode', 'uLampN', 'uLamp', 'uCol',
            'uBright',
        ]);
        const ncxProg = program(FULL_VS, NCX_FS, [
            ...DEPTH_U, 'uPic', 'uHasPic', 'uTime', 'uGroundZ', 'uSkyZ', 'uSkyNear', 'uSkyLow', 'uLat', 'uMode', 'uHor', 'uZen', 'uWnAmt', 'uWnDense',
            'uWnSize', 'uWnNear', 'uWnFar', 'uWnChange', 'uMet', 'uMetT', 'uMetB', 'uMetLen', 'uMetW', 'uPlAmt', 'uPlR', 'uPlStart', 'uPlGap', 'uPlH',
            'uPlSides', 'uPlN', 'uPlCol', 'uStars',
        ]);
        const cloudxProg = program(FULL_VS, CLOUDX_FS, [...DEPTH_U, 'uTime', 'uAmt', 'uCover', 'uSize', 'uSpeed', 'uSkyZ', 'uSkyNear', 'uSkyLow', 'uCol', 'uShade', 'uPic', 'uHasPic']);
        const leafProg = program(LEAF_VS, LEAF_FS, ['uVP', 'uCam', 'uP', 'uA', 'uB', 'uSize', 'uGround', 'uFloor', 'uWall', 'uOut', 'uMode', 'uLight', 'uSun']);
        const streakProg = program(STREAK_VS, STREAK_FS, [
            'uVP', 'uCam', 'uViewport', 'uTime', 'uSpeed', 'uLen', 'uWind', 'uWidth', 'uBright', 'uOut', 'uLat', 'uRange', 'uZ', 'uColor', 'uDrift',
            'uDens', 'uCount',
        ]);
        const wetProg = program(FULL_VS, WET_FS, [
            ...DEPTH_U, 'uCol', 'uVP', 'uLat', 'uLim', 'uSky', 'uFlashCol', 'uAmt', 'uDepthW', 'uPud', 'uShine', 'uFloorZ', 'uFlash', 'uTime', 'uHasCol',
            'uRings', 'uMir', 'uHasMir',
        ]);
        const dripProg = program(DRIP_VS, DRIP_FS, [
            'uVP', 'uCam', 'uViewport', 'uTime', 'uG', 'uTop', 'uGround', 'uAt', 'uWidth', 'uBright', 'uWind', 'uSplash', 'uOut', 'uLat', 'uSpan', 'uColor',
        ]);
        const fogxProg = program(FULL_VS, FOGX_FS, [
            ...DEPTH_U, 'uVP', 'uLat', 'uRoomMax', 'uTime', 'uFloorZ', 'uGroundZ', 'uFar', 'uMode', 'uFlAmt', 'uFlH', 'uFlDepth', 'uFlSpeed', 'uFlLump',
            'uFlOutR', 'uFlIn', 'uFlOutC', 'uBkAmt', 'uBkSize', 'uBkSpeed', 'uBkGap', 'uBkHigh', 'uBkStart', 'uBkCol', 'uBmAmt', 'uBmPool', 'uBmDust',
            'uBmSoft', 'uBmCol', 'uBmDir', 'uDoor', 'uSkyZ', 'uSkyNear', 'uSkyLow', 'uSlAmt', 'uSlW', 'uSlO', 'uSlD', 'uSlCol', 'uCnAmt', 'uCnTan',
            'uCnReach', 'uCnDust', 'uCnCol', 'uCnLamp', 'uCnN',
        ]);
        const sunxProg = program(FULL_VS, SUNX_FS, [...DEPTH_U, 'uCol', 'uTime', 'uGroundZ', 'uSkyZ', 'uSkyNear', 'uSkyLow', 'uShAmt', 'uShH', 'uShSpeed']);
        const birdProg = program(BIRD_VS, BIRD_FS, ['uBat', 'uOne', 'uVP', 'uCam', 'uOut', 'uLat', 'uDist', 'uZ', 'uSpan', 'uTime', 'uSize', 'uSpeed', 'uHaze']);
        const clearProg = program(FULL_VS, CLEAR_FS, DEPTH_U);
        const hwxProg = program(FULL_VS, HWX_FS, [...DEPTH_U, 'uC', 'uN', 'uR', 'uAmt', 'uDim', 'uCol']);
        const glowProg = program(GLOW_VS, GLOW_FS, ['uVP', 'uCam', 'uP', 'uSize', 'uPull', 'uC0', 'uC1', 'uBright', 'uTime', 'uBlink', 'uMode']);
        const webProg = program(WEB_VS, WEB_FS, ['uVP', 'uW', 'uLat', 'uSize', 'uCol', 'uAmt', 'uTime']);
        const giftProg = program(GIFT_VS, GIFT_FS, ['uVP', 'uG', 'uGs', 'uLight']);
        const fireProg = program(FIRE_VS, FIRE_FS, ['uVP', 'uCam', 'uP', 'uQ', 'uTime', 'uPull', 'uBright']);
        const iceProg = program(ICE_VS, ICE_FS, ['uVP', 'uCam', 'uOut', 'uLat', 'uSpan', 'uTop', 'uAt', 'uLen', 'uWidth', 'uN', 'uColor', 'uTime', 'uGlint']);
        const driftProg = program(FULL_VS, DRIFT_FS, [...DEPTH_U, 'uLat', 'uLim', 'uCol', 'uAmt', 'uDepthW', 'uGust', 'uFloorZ', 'uTime', 'uSpark']);
        const flakeProg = program(FLAKE_VS, FLAKE_FS, [
            'uDrift', 'uGust', 'uLampN', 'uLampStart', 'uLampGap', 'uLampZ', 'uLampR', 'uLampGlow', 'uLampSides', 'uLampCol', 'uVP', 'uCam', 'uViewport',
            'uTime', 'uSpeed', 'uSize', 'uWind', 'uSway', 'uBright', 'uMode', 'uOut', 'uLat', 'uRange', 'uZ', 'uRoomMin', 'uRoomMax', 'uColor', 'uAlphaMul',
        ]);
        const sqFlakeProg = program(SQ_FLAKE_VS, FLAKE_FS, [
            'uVP', 'uCam', 'uEye', 'uViewport', 'uOut', 'uLat', 'uTan', 'uZ', 'uTime', 'uSpeed', 'uSize', 'uSway', 'uBright', 'uDrift', 'uGust', 'uReach',
            'uStart', 'uSpread', 'uSpill', 'uNear', 'uClose', 'uFar', 'uSizes', 'uSwirl', 'uFlicker', 'uColor', 'uLampCol', 'uAlphaMul', 'uLamp', 'uLampN',
            'uLampR', 'uLampGlow',
        ]);
        const sqGroundProg = program(FULL_VS, SQ_GROUND_FS, [
            ...DEPTH_U, 'uCol', 'uHasCol', 'uTime', 'uSpark', 'uSize', 'uLevel', 'uUp', 'uSnowSat', 'uWarm', 'uCell', 'uChance', 'uSharp', 'uHalo', 'uRate',
            'uTurn', 'uSparkCol', 'uIce', 'uIceSize', 'uIceRate', 'uIceSat', 'uBlue', 'uIceCol', 'uFade', 'uLoose', 'uHeight', 'uFall', 'uStreak', 'uWisp',
            'uGap', 'uChurn', 'uSnowCol', 'uDrift', 'uFloor', 'uPix', 'uLat',
        ]);
        const sqLampProg = program(FULL_VS, SQ_LAMP_FS, [
            ...DEPTH_U, 'uLamp', 'uLampN', 'uMode', 'uCol', 'uPool', 'uPoolR', 'uFace', 'uHalo', 'uHaloR', 'uTail', 'uTailR', 'uFogGlow', 'uMargin',
            'uTank', 'uTankK', 'uTankRise',
        ]);
        // the festive lights' program (2f, new): if the card refuses it, only the festive lights are left out, never the whole pass
        let sqTwinkleProg: Program | null = null;
        try {
            sqTwinkleProg = program(SQ_TWINKLE_VS, SQ_TWINKLE_FS, [
                'uPts', 'uBase', 'uDepth', 'uColTex', 'uVP', 'uInv', 'uCam', 'uColor', 'uViewport', 'uTime', 'uGlow', 'uSize', 'uMinPx', 'uSpeed',
                'uSpread', 'uSharp', 'uSteady', 'uOwn', 'uSat', 'uMargin', 'uHasCol', 'uCore', 'uHalo', 'uHaloSoft',
            ], undefined, () => (sqTwinkleProg = null));
        } catch {
            sqTwinkleProg = null;
        }
        // the day's program (2i, new): if the card refuses it, only the day's sky and light are left out
        let sqDayProg: Program | null = null;
        try {
            sqDayProg = program(FULL_VS, SQ_DAY_FS, [
                ...DEPTH_U, 'uTex', 'uMode', 'uTriN', 'uTri', 'uSkyAt', 'uSky', 'uSkyBright', 'uTime', 'uClouds', 'uCover', 'uCloudSize', 'uCloudSpeed',
                'uCloudLow', 'uCloudHigh', 'uHasTex', 'uCloudCol', 'uCloudShade', 'uBright', 'uContrast', 'uSat', 'uLift', 'uTint',
            ], undefined, () => (sqDayProg = null));
        } catch {
            sqDayProg = null;
        }
        // the night sky's program (2h, new): if the card refuses it, only the sky is left out
        let sqSkyProg: Program | null = null;
        try {
            sqSkyProg = program(FULL_VS, SQ_SKY_FS, [
                ...DEPTH_U, 'uColTex', 'uHasCol', 'uTime', 'uSkyAt', 'uMode', 'uStars', 'uCells', 'uShare', 'uSharp', 'uHaloS', 'uTw', 'uTwSpeed',
                'uDarkBelow', 'uDarkSoft', 'uLow', 'uStarCol', 'uPainted', 'uPaintFrom', 'uPaintRing', 'uPaintSpeed', 'uMoon', 'uMoonN', 'uMoonGlow',
                'uMoonSize', 'uMoonHalo', 'uMoonHaloSize', 'uMoonOver', 'uMoonCol', 'uMet', 'uMetT', 'uMetB', 'uMetLen', 'uMetW', 'uMetCol',
            ], undefined, () => (sqSkyProg = null));
        } catch {
            sqSkyProg = null;
        }
        // the lit windows' programs (2g, new): if the card refuses one, only that part of the windows is left out
        let sqWindowProg: Program | null = null;
        let sqSpillProg: Program | null = null;
        try {
            sqWindowProg = program(SQ_WINDOW_VS, SQ_WINDOW_FS, [
                'uWin', 'uVP', 'uGrow', 'uDepth', 'uColTex', 'uInv', 'uCam', 'uOff', 'uCol', 'uViewport', 'uMode', 'uEdge', 'uHasCol', 'uMaskFrom',
                'uMaskSoft', 'uWarmth', 'uGlow', 'uGlowR', 'uGlass', 'uSheen', 'uSheenW', 'uSheenAt', 'uInside', 'uGTop', 'uGLow',
            ], undefined, () => (sqWindowProg = null));
        } catch {
            sqWindowProg = null;
        }
        // the lamp globes' program (unlit glass by day, new): if the card refuses it, the globes stay as the game draws them
        let sqGlobeProg: Program | null = null;
        try {
            sqGlobeProg = program(SQ_GLOBE_VS, SQ_GLOBE_FS, [
                'uGlobe', 'uVP', 'uCam', 'uDepth', 'uColTex', 'uInv', 'uViewport', 'uLit', 'uShade', 'uRimCol', 'uHasCol', 'uAmt', 'uEdge',
                'uMask', 'uSoft', 'uRim', 'uShine', 'uSharp',
            ], undefined, () => (sqGlobeProg = null));
        } catch {
            sqGlobeProg = null;
        }
        try {
            sqSpillProg = program(FULL_VS, SQ_SPILL_FS, [...DEPTH_U, 'uWin', 'uWinN', 'uCol', 'uSpill', 'uAhead', 'uDown', 'uReach', 'uSpread', 'uSoft', 'uFace'], undefined, () => (sqSpillProg = null));
        } catch {
            sqSpillProg = null;
        }
        const sqFogProg = program(FULL_VS, SQ_FOG_FS, [
            ...DEPTH_U, 'uTime', 'uFloor', 'uEnd', 'uSkyAt', 'uSky', 'uLumps', 'uLumpSize', 'uDrift', 'uChurn', 'uLow', 'uHaze', 'uLowCol', 'uHazeCol', 'uLat',
        ]);
        const splashProg = program(FULL_VS, SPLASH_FS, ['uDepth', 'uInv', 'uCam', 'uViewport', 'uTime', 'uRate', 'uBright', 'uWall', 'uOut', 'uColor']);
        const PIECE_ATTRIBS: ReadonlyArray<readonly [number, string]> = [[0, 'aP'], [1, 'aT']];
        const meshProg = program(MESH_VS, MESH_FS, ['uVP', 'uOff', 'uTex', 'uMode', 'uBright', 'uAmt', 'uAlpha', 'uXr', 'uXs', 'uXt'], PIECE_ATTRIBS);
        const mirrorProg = program(MIRROR_VS, MIRROR_FS, ['uVP', 'uOff', 'uPlane', 'uTex', 'uMode', 'uWall', 'uDoorIn', 'uDoorOut', 'uOut', 'uCam', 'uIn', 'uHor', 'uZen'], PIECE_ATTRIBS);
        const boltProg = program(BOLT_VS, BOLT_FS, ['uVP', 'uOff', 'uBoltTex', 'uCam', 'uOut', 'uLat', 'uBolt', 'uFlash', 'uTop'], PIECE_ATTRIBS);
        const mixProg = program(MIX_VS, MIX_FS, ['uVP', 'uOff', 'uMap', 'uOut', 'uLat', 'uWall', 'uDepth', 'uAmt', 'uBox', 'uTint', 'uTintIn', 'uTone', 'uLim', 'uOutR', 'uFade', 'uInside'], PIECE_ATTRIBS);
        const aP = 0;
        const aT = 1;
        const makeVao = (): WebGLVertexArrayObject => {
            const v = gl.createVertexArray();
            if (v === null) throw new Error('vertex array');
            return v;
        };
        const makeBuffer = (): WebGLBuffer => {
            const b = gl.createBuffer();
            if (b === null) throw new Error('buffer');
            return b;
        };
        const makeTexture = (): WebGLTexture => {
            const t = gl.createTexture();
            if (t === null) throw new Error('texture');
            return t;
        };
        const vao = makeVao();
        const inv = new Float32Array(16);
        const pieceCache = new Map<string, Piece[]>();
        const picTex = new Map<ImageBitmap, WebGLTexture>();
        const pieceBufs: WebGLBuffer[] = [];
        const groundMaps = new Map<string, GroundMap>();
        let sheet: WebGLVertexArrayObject | null = null;
        let depthTex: WebGLTexture | null = null;
        // the lightning bolt's picture as a texture (26g4a): a new one each strike, the last one deleted
        let boltTex: WebGLTexture | null = null;
        let boltPic: ImageBitmap | null = null;
        let depthFbo: WebGLFramebuffer | null = null;
        let dW = 0;
        let dH = 0;
        let dFmt = 0;
        let depthReady = false;
        let depthChecked = false;
        let depthBroken = false;

        // The road beyond the floor's end: a flat sheet just over the street, showing the same ground picture.
        function roadSheet(f: KaspLobbyPassFrame): WebGLVertexArrayObject {
            if (sheet !== null) return sheet;
            const o = f.box.o;
            const l = f.box.l;
            const s0 = f.box.wall + 150;
            const s1 = f.box.wall + 6800;
            const z = f.box.groundZ + 3.5;
            const L = 1800;
            const P = (s: number, t: number): number[] => [o[0] * s + l[0] * t, o[1] * s + l[1] * t, z];
            const pts = [P(s0, -L), P(s0, L), P(s1, L), P(s0, -L), P(s1, L), P(s1, -L)];
            const vaoS = makeVao();
            gl.bindVertexArray(vaoS);
            const pb = makeBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, pb);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts.flat()), gl.STATIC_DRAW);
            gl.enableVertexAttribArray(aP);
            gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
            const tb = makeBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, tb);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(12), gl.STATIC_DRAW);
            gl.enableVertexAttribArray(aT);
            gl.vertexAttribPointer(aT, 2, gl.FLOAT, false, 0, 0);
            pieceBufs.push(pb, tb);
            gl.bindVertexArray(vao);
            sheet = vaoS;
            return vaoS;
        }

        // The ground just outside the door seen from above once (lateral x outward), for the floor blend.
        function groundMapOf(f: KaspLobbyPassFrame, ground: KaspLobbyAsset): GroundMap {
            const cached = groundMaps.get(ground.key);
            if (cached !== undefined) return cached;
            const back = ground.back ?? 0;
            const fwd = ground.fwd ?? 1500;
            const MW = 1024;
            const MH = Math.round((512 * (back + fwd)) / 1500);
            const lMin = -1800;
            const lMax = 1800;
            const sMin = f.box.wall - back;
            const sMax = f.box.wall + fwd;
            const tex = makeTexture();
            gl.activeTexture(gl.TEXTURE0 + PANO);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, MW, MH);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            const rb = gl.createRenderbuffer();
            gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
            gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, MW, MH);
            const fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
            gl.viewport(0, 0, MW, MH);
            gl.colorMask(true, true, true, true);
            gl.clearColor(0, 0, 0, 0);
            gl.depthMask(true);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            gl.disable(gl.BLEND);
            // straight down: x = across the door, y = out from the door, higher ground in front
            const o = f.box.o;
            const l = f.box.l;
            const ax = 2 / (lMax - lMin);
            const ay = 2 / (sMax - sMin);
            const top = new Float32Array([l[0] * ax, o[0] * ay, 0, 0, l[1] * ax, o[1] * ay, 0, 0, 0, 0, -1 / 1000, 0, -lMin * ax - 1, -sMin * ay - 1, 0, 1]);
            drawPieces({ ...f, vp: top }, ground, 'solid', 1, 0, 1);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.deleteFramebuffer(fbo);
            gl.deleteRenderbuffer(rb);
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.colorMask(true, true, true, false);
            const m: GroundMap = { tex, box: [lMin, lMax, sMin, sMax] };
            groundMaps.set(ground.key, m);
            return m;
        }

        function uploadPicture(bmp: ImageBitmap): WebGLTexture {
            const known = picTex.get(bmp);
            if (known !== undefined) return known;
            const t = makeTexture();
            gl.activeTexture(gl.TEXTURE0 + PANO);
            gl.bindTexture(gl.TEXTURE_2D, t);
            const fields = [
                gl.UNPACK_FLIP_Y_WEBGL,
                gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
                gl.UNPACK_ALIGNMENT,
                gl.UNPACK_ROW_LENGTH,
                gl.UNPACK_SKIP_ROWS,
                gl.UNPACK_SKIP_PIXELS,
                gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,
            ];
            const old = fields.map((x) => gl.getParameter(x) as number);
            const pbo = gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING) as WebGLBuffer | null;
            gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
            gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
            gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
            gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
            gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
            try {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
            } finally {
                fields.forEach((x, i) => gl.pixelStorei(x, old[i]));
                gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, pbo);
            }
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
            picTex.set(bmp, t);
            return t;
        }

        function piecesOf(asset: KaspLobbyAsset): Piece[] {
            const cached = pieceCache.get(asset.key);
            if (cached !== undefined) return cached;
            const list: Piece[] = [];
            for (const b of asset.batches) {
                const bmp = asset.pics.get(b.pic);
                if (bmp === undefined) continue;
                const v = makeVao();
                gl.bindVertexArray(v);
                const pb = makeBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, pb);
                gl.bufferData(gl.ARRAY_BUFFER, b.pos, gl.STATIC_DRAW);
                gl.enableVertexAttribArray(aP);
                gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
                const tb = makeBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, tb);
                gl.bufferData(gl.ARRAY_BUFFER, b.uv, gl.STATIC_DRAW);
                gl.enableVertexAttribArray(aT);
                gl.vertexAttribPointer(aT, 2, gl.FLOAT, false, 0, 0);
                pieceBufs.push(pb, tb);
                list.push({ vao: v, count: b.pos.length / 3, tex: uploadPicture(bmp), mode: b.mode, name: b.name, pic: b.pic, ntex: null, ltex: null });
            }
            gl.bindVertexArray(vao);
            pieceCache.set(asset.key, list);
            return list;
        }

        // Draws the loaded pieces; only = 'solid' (modes 0 and 1), 'sun' (every piece with a night picture, as the night multiply) or
        // 'lens' (every piece with a lens picture, the same multiply); alpha fades the pieces in (1 = fully there).
        function drawPieces(
            f: KaspLobbyPassFrame,
            asset: KaspLobbyAsset,
            only: 'solid' | 'clear' | 'sun' | 'lens' | 'glow',
            bright: number,
            amt: number,
            alpha: number,
        ): void {
            const list = piecesOf(asset);
            gl.useProgram(meshProg.p);
            gl.uniformMatrix4fv(uni(meshProg, 'uVP'), false, f.vp);
            gl.uniform3fv(uni(meshProg, 'uOff'), f.offset);
            // where a piece is moved to: a turn or a mirror (2 x 2, column by column), a size and a move (the mirrored copies of a
            // seasonal sky); every other piece stays where it was made
            gl.uniform4fv(uni(meshProg, 'uXr'), asset.xr ?? [1, 0, 0, 1]);
            gl.uniform1f(uni(meshProg, 'uXs'), asset.xs ?? 1);
            gl.uniform3fv(uni(meshProg, 'uXt'), asset.xt ?? [0, 0, 0]);
            gl.uniform1i(uni(meshProg, 'uTex'), PANO);
            gl.uniform1f(uni(meshProg, 'uBright'), bright);
            gl.uniform1f(uni(meshProg, 'uAmt'), amt);
            gl.uniform1f(uni(meshProg, 'uAlpha'), alpha);
            gl.activeTexture(gl.TEXTURE0 + PANO);
            gl.bindSampler(PANO, null);
            for (const p of list) {
                if (only === 'solid' && p.mode === 2) continue;
                if (only === 'clear' && p.mode !== 2) continue;
                if (only === 'sun') {
                    if (p.mode === 2) continue;
                    if (p.ntex === null) {
                        const n = asset.nightPics?.get(p.pic);
                        if (n === undefined) continue;
                        p.ntex = uploadPicture(n);
                    }
                }
                if (only === 'glow' && p.mode === 2) continue;
                if (only === 'lens') {
                    if (p.mode === 2) continue;
                    if (p.ltex === null) {
                        const n = asset.lensPics?.get(p.pic);
                        if (n === undefined) continue;
                        p.ltex = uploadPicture(n);
                    }
                }
                gl.uniform1i(uni(meshProg, 'uMode'), only === 'sun' || only === 'lens' ? 3 : only === 'glow' ? 4 : p.mode);
                gl.bindTexture(gl.TEXTURE_2D, only === 'sun' && p.ntex !== null ? p.ntex : only === 'lens' && p.ltex !== null ? p.ltex : p.tex);
                gl.bindVertexArray(p.vao);
                gl.drawArrays(gl.TRIANGLES, 0, p.count);
            }
            gl.bindVertexArray(vao);
            gl.activeTexture(gl.TEXTURE0 + UNIT);
        }

        const depthUniforms = (pr: Program, f: KaspLobbyPassFrame, W: number, H: number): void => {
            gl.uniform1i(uni(pr, 'uDepth'), UNIT);
            gl.uniformMatrix4fv(uni(pr, 'uInv'), false, inv);
            gl.uniform3fv(uni(pr, 'uCam'), f.cam);
            gl.uniform2f(uni(pr, 'uViewport'), W, H);
            gl.uniform1f(uni(pr, 'uWall'), f.box.wall);
            gl.uniform2f(uni(pr, 'uOut'), f.box.o[0], f.box.o[1]);
            gl.uniform1f(uni(pr, 'uDoorIn'), f.doorIn);
            gl.uniform1f(uni(pr, 'uDoorOut'), f.doorOut);
        };

        // The game's settings the pass must put back that the browser can only answer by waiting for the graphics card to finish all its
        // queued work (2026-11-26, the owner's trace of a first battle search: 345 ms of a 383 ms freeze were save()'s getParameter
        // waiting on a card busy with the game's first-time pictures). They are kept here instead, written each time anyone sets them
        // on this context (the game's renderer and the pass both call these on the same object), read once from the card at the start.
        // The bindings, the active unit and the switched-on capabilities stay read from the browser, which answers them from its own
        // copy at once. For the first VERIFY_FRAMES frames the copy is checked against the card; one difference and the pass goes back
        // to asking the card, as before, for the rest of the page's life (a game build that sets one of these some other way).
        const VERIFY_FRAMES = 120;
        const kept = {
            bs: gl.getParameter(gl.BLEND_SRC_RGB) as number,
            bd: gl.getParameter(gl.BLEND_DST_RGB) as number,
            bsa: gl.getParameter(gl.BLEND_SRC_ALPHA) as number,
            bda: gl.getParameter(gl.BLEND_DST_ALPHA) as number,
            be: gl.getParameter(gl.BLEND_EQUATION_RGB) as number,
            bea: gl.getParameter(gl.BLEND_EQUATION_ALPHA) as number,
            dmask: gl.getParameter(gl.DEPTH_WRITEMASK) as boolean,
            dfunc: gl.getParameter(gl.DEPTH_FUNC) as number,
            cmask: [...(gl.getParameter(gl.COLOR_WRITEMASK) as boolean[])],
            viewport: Int32Array.from(gl.getParameter(gl.VIEWPORT) as Int32Array),
            po: [gl.getParameter(gl.POLYGON_OFFSET_FACTOR) as number, gl.getParameter(gl.POLYGON_OFFSET_UNITS) as number] as [number, number],
        };
        let keptFrames = 0;
        let keptOff = false;
        const ctx = gl as unknown as Record<string, unknown>;
        // what each wrapper replaced, so dispose() puts the context back as it was (independent review 2026-11-26)
        const wrapped: Array<{ readonly name: string; readonly own: unknown; readonly hadOwn: boolean; readonly wrapper: unknown }> = [];
        const keep = (name: string, record: (a: readonly unknown[]) => void): void => {
            const own = ctx[name];
            if (typeof own !== 'function') {
                keptOff = true;
                return;
            }
            const hadOwn = Object.prototype.hasOwnProperty.call(ctx, name);
            const wrapper = function (this: unknown, ...a: unknown[]): unknown {
                record(a);
                return Reflect.apply(own, this, a);
            };
            ctx[name] = wrapper;
            wrapped.push({ name, own, hadOwn, wrapper });
        };
        // the game's own setters back on the context (only where ours is still the one there)
        const unwrap = (): void => {
            for (const w of wrapped) {
                if (ctx[w.name] !== w.wrapper) continue;
                if (w.hadOwn) ctx[w.name] = w.own;
                else delete ctx[w.name];
            }
            wrapped.length = 0;
        };
        const n = (v: unknown): number => Number(v);
        keep('blendFunc', (a) => {
            kept.bs = kept.bsa = n(a[0]);
            kept.bd = kept.bda = n(a[1]);
        });
        keep('blendFuncSeparate', (a) => {
            kept.bs = n(a[0]);
            kept.bd = n(a[1]);
            kept.bsa = n(a[2]);
            kept.bda = n(a[3]);
        });
        keep('blendEquation', (a) => {
            kept.be = kept.bea = n(a[0]);
        });
        keep('blendEquationSeparate', (a) => {
            kept.be = n(a[0]);
            kept.bea = n(a[1]);
        });
        keep('depthMask', (a) => {
            kept.dmask = Boolean(a[0]);
        });
        keep('depthFunc', (a) => {
            kept.dfunc = n(a[0]);
        });
        keep('colorMask', (a) => {
            kept.cmask = [Boolean(a[0]), Boolean(a[1]), Boolean(a[2]), Boolean(a[3])];
        });
        keep('viewport', (a) => {
            kept.viewport = Int32Array.of(n(a[0]), n(a[1]), n(a[2]), n(a[3]));
        });
        keep('polygonOffset', (a) => {
            kept.po = [n(a[0]), n(a[1])];
        });
        // the kept settings, or the card's own while checking (and for good after a difference)
        const settings = (): Pick<Saved, 'bs' | 'bd' | 'bsa' | 'bda' | 'be' | 'bea' | 'dmask' | 'dfunc' | 'cmask' | 'viewport' | 'po'> => {
            if (!keptOff && keptFrames >= VERIFY_FRAMES) return { ...kept, cmask: [...kept.cmask], viewport: Int32Array.from(kept.viewport), po: [kept.po[0], kept.po[1]] };
            const real = {
                bs: gl.getParameter(gl.BLEND_SRC_RGB) as number,
                bd: gl.getParameter(gl.BLEND_DST_RGB) as number,
                bsa: gl.getParameter(gl.BLEND_SRC_ALPHA) as number,
                bda: gl.getParameter(gl.BLEND_DST_ALPHA) as number,
                be: gl.getParameter(gl.BLEND_EQUATION_RGB) as number,
                bea: gl.getParameter(gl.BLEND_EQUATION_ALPHA) as number,
                dmask: gl.getParameter(gl.DEPTH_WRITEMASK) as boolean,
                dfunc: gl.getParameter(gl.DEPTH_FUNC) as number,
                cmask: [...(gl.getParameter(gl.COLOR_WRITEMASK) as boolean[])],
                viewport: Int32Array.from(gl.getParameter(gl.VIEWPORT) as Int32Array),
                po: [gl.getParameter(gl.POLYGON_OFFSET_FACTOR) as number, gl.getParameter(gl.POLYGON_OFFSET_UNITS) as number] as [number, number],
            };
            if (!keptOff) {
                keptFrames++;
                const same =
                    real.bs === kept.bs && real.bd === kept.bd && real.bsa === kept.bsa && real.bda === kept.bda && real.be === kept.be &&
                    real.bea === kept.bea && real.dmask === kept.dmask && real.dfunc === kept.dfunc &&
                    real.cmask.every((v, i) => v === kept.cmask[i]) && real.viewport.every((v, i) => v === kept.viewport[i]) &&
                    real.po[0] === kept.po[0] && real.po[1] === kept.po[1];
                if (!same) keptOff = true;
            }
            return real;
        };

        const save = (): Saved => {
            const prog = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
            const v = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
            const unit = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
            gl.activeTexture(gl.TEXTURE0 + PANO);
            const tex2 = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
            const sampler2 = gl.getParameter(gl.SAMPLER_BINDING) as WebGLSampler | null;
            gl.activeTexture(gl.TEXTURE0 + UNIT);
            return {
                ...settings(),
                prog,
                vao: v,
                unit,
                tex2,
                sampler2,
                tex: gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null,
                sampler: gl.getParameter(gl.SAMPLER_BINDING) as WebGLSampler | null,
                blend: gl.isEnabled(gl.BLEND),
                depth: gl.isEnabled(gl.DEPTH_TEST),
                caps: [gl.CULL_FACE, gl.STENCIL_TEST, gl.SCISSOR_TEST, gl.POLYGON_OFFSET_FILL, gl.SAMPLE_ALPHA_TO_COVERAGE, gl.RASTERIZER_DISCARD].map((c): [number, boolean] => [c, gl.isEnabled(c)]),
                draw: gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null,
                read: gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null,
                abuf: gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null,
            };
        };
        const restore = (s: Saved): void => {
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.draw);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.read);
            gl.viewport(s.viewport[0], s.viewport[1], s.viewport[2], s.viewport[3]);
            gl.activeTexture(gl.TEXTURE0 + PANO);
            gl.bindTexture(gl.TEXTURE_2D, s.tex2);
            gl.bindSampler(PANO, s.sampler2);
            gl.activeTexture(gl.TEXTURE0 + UNIT);
            gl.bindTexture(gl.TEXTURE_2D, s.tex);
            gl.bindSampler(UNIT, s.sampler);
            gl.activeTexture(s.unit);
            gl.bindVertexArray(s.vao);
            gl.useProgram(s.prog);
            if (s.blend) gl.enable(gl.BLEND);
            else gl.disable(gl.BLEND);
            gl.blendFuncSeparate(s.bs, s.bd, s.bsa, s.bda);
            gl.blendEquationSeparate(s.be, s.bea);
            if (s.depth) gl.enable(gl.DEPTH_TEST);
            else gl.disable(gl.DEPTH_TEST);
            gl.depthMask(s.dmask);
            gl.depthFunc(s.dfunc);
            for (const [c, on] of s.caps) {
                if (on) gl.enable(c);
                else gl.disable(c);
            }
            gl.colorMask(s.cmask[0], s.cmask[1], s.cmask[2], s.cmask[3]);
            gl.bindBuffer(gl.ARRAY_BUFFER, s.abuf);
            gl.polygonOffset(s.po[0], s.po[1]);
        };

        // Copies the game's depth (the canvas's own) into our texture, so the stages can read it.
        // the canvas's depth size never changes: asked of the card once, not each frame (each ask waits for the card)
        let depthFormat = 0;
        function copyDepth(W: number, H: number): boolean {
            if (depthFormat === 0) depthFormat = (gl.getParameter(gl.DEPTH_BITS) as number) > 24 ? gl.DEPTH32F_STENCIL8 : gl.DEPTH24_STENCIL8;
            const fmt = depthFormat;
            if (depthTex === null || dW !== W || dH !== H || dFmt !== fmt) {
                if (depthTex !== null) gl.deleteTexture(depthTex);
                if (depthFbo !== null) gl.deleteFramebuffer(depthFbo);
                depthTex = makeTexture();
                depthFbo = gl.createFramebuffer();
                dW = W;
                dH = H;
                dFmt = fmt;
                gl.activeTexture(gl.TEXTURE0 + UNIT);
                gl.bindTexture(gl.TEXTURE_2D, depthTex);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, W, H);
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, depthFbo);
                gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
                gl.drawBuffers([gl.NONE]);
                depthReady = gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
            }
            if (!depthReady) return false;
            if (!depthChecked) for (let i = 0; i < 8 && gl.getError(); i++);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, depthFbo);
            gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
            if (!depthChecked) {
                depthChecked = true;
                if (gl.getError()) depthBroken = true;
            }
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
            return !depthBroken;
        }

        // A copy of the picture drawn so far (the probe's copyColour), for the clouds' sky test by colour; false when it cannot be made.
        let colTex: WebGLTexture | null = null;
        let colFbo: WebGLFramebuffer | null = null;
        let cW = 0;
        let cH = 0;
        let colReady = false;
        let colChecked = false;
        let colBroken = false;
        function copyColour(W: number, H: number): boolean {
            if (colBroken) return false;
            if (colTex === null || cW !== W || cH !== H) {
                if (colTex !== null) gl.deleteTexture(colTex);
                if (colFbo !== null) gl.deleteFramebuffer(colFbo);
                colTex = makeTexture();
                colFbo = gl.createFramebuffer();
                cW = W;
                cH = H;
                gl.activeTexture(gl.TEXTURE0 + PANO);
                gl.bindTexture(gl.TEXTURE_2D, colTex);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                // a multisampled canvas can only be copied into the same pixel format: RGB8 when the canvas has no alpha
                const attrs = gl.getContextAttributes();
                gl.texStorage2D(gl.TEXTURE_2D, 1, attrs !== null && attrs.alpha === false ? gl.RGB8 : gl.RGBA8, W, H);
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, colFbo);
                gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colTex, 0);
                colReady = gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
                gl.activeTexture(gl.TEXTURE0 + UNIT);
            }
            if (!colReady) {
                colBroken = true;
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
                return false;
            }
            if (!colChecked) for (let i = 0; i < 8 && gl.getError(); i++);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, colFbo);
            gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
            if (!colChecked) {
                colChecked = true;
                if (gl.getError()) colBroken = true;
            }
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
            return !colBroken;
        }

        // The real mirror: the hidden picture (half size; the street's flipped copy in its bottom half, the floor's in its top half)
        // and its depth; the unit it is read from in the wet floor step, whose own binding is put back after.
        const MIR = Math.max(0, UNIT - 2);
        let mirTex: WebGLTexture | null = null;
        let mirFbo: WebGLFramebuffer | null = null;
        let mirRb: WebGLRenderbuffer | null = null;
        let mW = 0;
        let mH = 0;
        let mirBroken = false;
        function drawMirror(f: KaspLobbyPassFrame, M: NonNullable<KaspLobbyWet['mirror']>, W: number, H: number): boolean {
            if (mirBroken) return false;
            const w = Math.max(1, W >> 1);
            const h = Math.max(1, H >> 1);
            if (mirTex === null || mW !== w || mH !== h) {
                if (mirTex !== null) gl.deleteTexture(mirTex);
                if (mirFbo !== null) gl.deleteFramebuffer(mirFbo);
                if (mirRb !== null) gl.deleteRenderbuffer(mirRb);
                mirTex = makeTexture();
                mW = w;
                mH = h;
                gl.activeTexture(gl.TEXTURE0 + PANO);
                gl.bindTexture(gl.TEXTURE_2D, mirTex);
                gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h * 2);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                mirRb = gl.createRenderbuffer();
                gl.bindRenderbuffer(gl.RENDERBUFFER, mirRb);
                gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h * 2);
                mirFbo = gl.createFramebuffer();
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, mirFbo);
                gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirTex, 0);
                gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirRb);
                gl.activeTexture(gl.TEXTURE0 + UNIT);
                if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
                    mirBroken = true;
                    return false;
                }
            }
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, mirFbo);
            const blendWas = gl.isEnabled(gl.BLEND);
            gl.disable(gl.BLEND);
            gl.colorMask(true, true, true, true);
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            gl.depthMask(true);
            const sky = f.wet?.sky ?? [0.5, 0.5, 0.5];
            gl.viewport(0, 0, w, h * 2);
            gl.clearBufferfv(gl.COLOR, 0, [sky[0], sky[1], sky[2], 1]);
            gl.clearBufferfv(gl.DEPTH, 0, [1]);
            gl.useProgram(mirrorProg.p);
            const g = f.grade ?? { inn: [1, 1, 1], hor: [1, 1, 1], zen: [1, 1, 1] };
            gl.uniformMatrix4fv(uni(mirrorProg, 'uVP'), false, f.vp);
            gl.uniform3fv(uni(mirrorProg, 'uOff'), f.offset);
            gl.uniform1i(uni(mirrorProg, 'uTex'), PANO);
            gl.uniform1f(uni(mirrorProg, 'uWall'), f.box.wall);
            gl.uniform1f(uni(mirrorProg, 'uDoorIn'), f.doorIn);
            gl.uniform1f(uni(mirrorProg, 'uDoorOut'), f.doorOut);
            gl.uniform2f(uni(mirrorProg, 'uOut'), f.box.o[0], f.box.o[1]);
            gl.uniform3fv(uni(mirrorProg, 'uCam'), f.cam);
            gl.uniform3fv(uni(mirrorProg, 'uIn'), g.inn);
            gl.uniform3fv(uni(mirrorProg, 'uHor'), g.hor);
            gl.uniform3fv(uni(mirrorProg, 'uZen'), g.zen);
            gl.activeTexture(gl.TEXTURE0 + PANO);
            gl.bindSampler(PANO, null);
            const pieces = (a: KaspLobbyAsset): void => {
                for (const p of piecesOf(a)) {
                    if (p.mode === 2) continue;
                    gl.uniform1i(uni(mirrorProg, 'uMode'), p.mode);
                    gl.bindTexture(gl.TEXTURE_2D, p.tex);
                    gl.bindVertexArray(p.vao);
                    gl.drawArrays(gl.TRIANGLES, 0, p.count);
                }
            };
            // the street's copy (bottom half): the town and the sky flipped under the street
            gl.viewport(0, 0, w, h);
            gl.uniform1f(uni(mirrorProg, 'uPlane'), M.streetZ + f.offset[2]);
            pieces(M.town);
            if (M.sky !== null) pieces(M.sky);
            // the floor's copy (top half): the room, the town and the sky flipped under the hangar floor
            gl.viewport(0, h, w, h);
            gl.uniform1f(uni(mirrorProg, 'uPlane'), f.box.floorZ);
            pieces(M.room);
            pieces(M.town);
            if (M.sky !== null) pieces(M.sky);
            gl.bindVertexArray(vao);
            gl.activeTexture(gl.TEXTURE0 + UNIT);
            gl.disable(gl.DEPTH_TEST);
            gl.depthMask(false);
            gl.colorMask(true, true, true, false);
            if (blendWas) gl.enable(gl.BLEND);
            return true;
        }

        // The waiting room's own numbers and its draw (26d step 10), its program in use and the depth copy bound: shared by the normal
        // hangar's draw and the 2027 square's.
        function roomStage(pr: Program, Rm: KaspLobbyRoom): void {
            gl.uniform3fv(uni(pr, 'uBase'), Rm.base);
            gl.uniform3fv(uni(pr, 'uBeamCol'), Rm.beamCol);
            gl.uniform2fv(uni(pr, 'uBeamDir'), Rm.beamDir);
            gl.uniform2fv(uni(pr, 'uFace'), Rm.face);
            gl.uniform1f(uni(pr, 'uW'), Rm.width);
            gl.uniform1f(uni(pr, 'uRise'), Rm.rise);
            gl.uniform1f(uni(pr, 'uR'), Rm.radius);
            gl.uniform1f(uni(pr, 'uFloor'), Rm.floor);
            gl.uniform1f(uni(pr, 'uRow'), Rm.row);
            gl.uniform1f(uni(pr, 'uDeck'), Rm.deck);
            gl.uniform4fv(uni(pr, 'uDrone'), Rm.drone);
            gl.uniform1f(uni(pr, 'uTop'), Rm.top);
            gl.uniform1f(uni(pr, 'uSoft'), Rm.soft);
            gl.uniform1f(uni(pr, 'uAmt'), Rm.amount);
            gl.uniform1f(uni(pr, 'uExact'), Rm.exact ? 1 : 0);
            if (Rm.logo !== null && Rm.logo !== logoPic) {
                logoTex = uploadPicture(Rm.logo);
                logoPic = Rm.logo;
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            }
            gl.activeTexture(gl.TEXTURE0 + PANO);
            gl.bindTexture(gl.TEXTURE_2D, logoTex);
            gl.bindSampler(PANO, null);
            gl.uniform1i(uni(pr, 'uLogo'), PANO);
            gl.uniform1f(uni(pr, 'uHasLogo'), logoTex !== null ? 1 : 0);
            gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        function draw(f: KaspLobbyPassFrame): void {
            if (gl.isContextLost()) return;
            if (!invert4(f.vp, inv)) return;
            const st = save();
            try {
                const W = gl.drawingBufferWidth;
                const H = gl.drawingBufferHeight;
                for (const [c] of st.caps) gl.disable(c);
                gl.viewport(0, 0, W, H);
                const A = f.atmos;
                // 0a. the seasonal outside (26k: sky, town, road), drawn into the game's picture and depth before the depth is copied, so
                // the time colours, fog, snow and rain fall on it like on the game's own town
                if (f.outside && st.draw === null) {
                    if (!depthBroken && copyDepth(W, H)) {
                        gl.bindVertexArray(vao);
                        gl.useProgram(clearProg.p);
                        depthUniforms(clearProg, f, W, H);
                        gl.activeTexture(gl.TEXTURE0 + UNIT);
                        gl.bindTexture(gl.TEXTURE_2D, depthTex);
                        gl.bindSampler(UNIT, null);
                        gl.enable(gl.DEPTH_TEST);
                        gl.depthFunc(gl.ALWAYS);
                        gl.depthMask(true);
                        gl.colorMask(false, false, false, false);
                        gl.disable(gl.BLEND);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(true);
                    gl.colorMask(true, true, true, false);
                    gl.disable(gl.BLEND);
                    drawPieces(f, f.outside.asset, 'solid', f.outside.bright, 0, 1);
                    // the sky's mirrored copies past its ends (a mirror turns the faces round, so no face is skipped)
                    const copies = f.outside.asset.skyCopies ?? [];
                    if (copies.length > 0) {
                        const wasCull = gl.isEnabled(gl.CULL_FACE);
                        gl.disable(gl.CULL_FACE);
                        for (const c of copies) drawPieces(f, c, 'solid', f.outside.bright, 0, 1);
                        if (wasCull) gl.enable(gl.CULL_FACE);
                    }
                    gl.enable(gl.BLEND);
                    gl.blendEquation(gl.FUNC_ADD);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.depthMask(false);
                    drawPieces(f, f.outside.asset, 'clear', f.outside.bright, 0, 1);
                    gl.disable(gl.DEPTH_TEST);
                }
                // 0a2. the Halloween hangar's pumpkins on the floor (26k), drawn into the game's picture and depth
                if (f.hw && f.hw.pumpkins && st.draw === null) {
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(true);
                    gl.colorMask(true, true, true, false);
                    gl.disable(gl.BLEND);
                    drawPieces(f, f.hw.pumpkins.asset, 'solid', 1, 0, 1);
                    gl.enable(gl.BLEND);
                    gl.blendEquation(gl.FUNC_ADD);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.depthMask(false);
                    gl.disable(gl.DEPTH_TEST);
                }
                // 0a3. the Christmas tree and the gifts under the tree (26l), drawn into the game's picture and depth
                if (f.xm && (f.xm.tree || f.xm.gifts) && st.draw === null) {
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(true);
                    gl.colorMask(true, true, true, false);
                    gl.disable(gl.BLEND);
                    const wasCull = gl.isEnabled(gl.CULL_FACE);
                    gl.disable(gl.CULL_FACE);
                    if (f.xm.tree) drawPieces(f, f.xm.tree.asset, 'solid', 1, 0, 1);
                    if (f.xm.gifts) {
                        const G = f.xm.gifts;
                        gl.useProgram(giftProg.p);
                        gl.uniformMatrix4fv(uni(giftProg, 'uVP'), false, f.vp);
                        gl.uniform4fv(uni(giftProg, 'uG'), G.g);
                        gl.uniform4fv(uni(giftProg, 'uGs'), G.s);
                        gl.uniform3fv(uni(giftProg, 'uLight'), [1, 1, 1]);
                        gl.bindVertexArray(vao);
                        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, G.n);
                    }
                    if (wasCull) gl.enable(gl.CULL_FACE);
                    gl.enable(gl.BLEND);
                    gl.blendEquation(gl.FUNC_ADD);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.depthMask(false);
                    if (f.xm.tree) drawPieces(f, f.xm.tree.asset, 'clear', 1, 0, 1);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.disable(gl.DEPTH_TEST);
                    gl.bindVertexArray(vao);
                }
                // 0a4. the Christmas hangar's fireplace, its log pile and its rug (26l, the probe's v1.88), drawn into the game's picture
                // and depth as the tree
                if (f.fp && st.draw === null) {
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(true);
                    gl.colorMask(true, true, true, false);
                    gl.disable(gl.BLEND);
                    const wasCull = gl.isEnabled(gl.CULL_FACE);
                    gl.disable(gl.CULL_FACE);
                    for (const A of f.fp.pieces) drawPieces(f, A, 'solid', 1, 0, 1);
                    if (wasCull) gl.enable(gl.CULL_FACE);
                    gl.enable(gl.BLEND);
                    gl.blendEquation(gl.FUNC_ADD);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.depthMask(false);
                    for (const A of f.fp.pieces) drawPieces(f, A, 'clear', 1, 0, 1);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.disable(gl.DEPTH_TEST);
                    gl.bindVertexArray(vao);
                }
                const R = f.rain;
                const needDepth = !!(
                    f.xm ||
                    f.fp ||
                    (f.hw && f.hw.pumpkins) ||
                    f.sunx ||
                    f.ndx ||
                    f.ncx ||
                    (f.swx && f.swx.drift) ||
                    (R && R.splash > 0) ||
                    f.grade ||
                    A ||
                    f.lamps ||
                    (f.siren && sirenProg) ||
                    (f.room && roomProg) ||
                    (f.equip && equipProg) ||
                    f.wet ||
                    f.fogx
                );
                const depthOk = needDepth && st.draw === null && !depthBroken && copyDepth(W, H);
                gl.colorMask(true, true, true, false);
                gl.depthMask(false);
                gl.enable(gl.BLEND);
                gl.blendEquation(gl.FUNC_ADD);
                gl.bindVertexArray(vao);
                if (depthOk) {
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                    gl.bindTexture(gl.TEXTURE_2D, depthTex);
                    gl.bindSampler(UNIT, null);
                }
                gl.disable(gl.DEPTH_TEST);
                // 0b. at night: the sunlight painted in the hangar's own pictures is dimmed (multiplies the game's walls and floor, drawn
                // again on top of themselves with the game's depth, so the tank and the drone in front are untouched)
                if (f.desun && st.draw === null) {
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    gl.enable(gl.POLYGON_OFFSET_FILL);
                    gl.polygonOffset(-1, -2);
                    gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.ONE);
                    drawPieces(f, f.desun.asset, 'sun', 1, f.desun.amount, 1);
                    gl.disable(gl.POLYGON_OFFSET_FILL);
                    gl.disable(gl.DEPTH_TEST);
                }
                // 0b2. the four ring lamp lenses made dark (the wall picture's lens spot multiplied down; 26g1, the overcast)
                if (f.lensOff && st.draw === null) {
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    gl.enable(gl.POLYGON_OFFSET_FILL);
                    gl.polygonOffset(-1, -3);
                    gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.ONE);
                    drawPieces(f, f.lensOff.asset, 'lens', 1, f.lensOff.amount, 1);
                    gl.disable(gl.POLYGON_OFFSET_FILL);
                    gl.disable(gl.DEPTH_TEST);
                }
                // 0c. the grey cloudy sky (26g1): the game's own sky mesh drawn again with the greyed picture over the blue one; the town in
                // front keeps winning by the game's depth, and nothing is written to it
                if (f.sky && st.draw === null) {
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    gl.colorMask(true, true, true, false);
                    gl.enable(gl.POLYGON_OFFSET_FILL);
                    gl.polygonOffset(-1, -4);
                    gl.disable(gl.BLEND);
                    drawPieces(f, f.sky.asset, 'solid', 1, 0, 1);
                    gl.disable(gl.POLYGON_OFFSET_FILL);
                    gl.disable(gl.DEPTH_TEST);
                    gl.enable(gl.BLEND);
                }
                // 1. the time of day / heat colour: multiply the game's picture
                if (depthOk && f.grade) {
                    gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.ONE);
                    gl.useProgram(grade.p);
                    depthUniforms(grade, f, W, H);
                    gl.uniform3fv(uni(grade, 'uIn'), f.grade.inn);
                    gl.uniform3fv(uni(grade, 'uHor'), f.grade.hor);
                    gl.uniform3fv(uni(grade, 'uZen'), f.grade.zen);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                }
                // 1a. the floor blend near the door: the outside's ground fading into the hangar floor
                if (f.floorMix && st.draw === null) {
                    const M = f.floorMix;
                    const gm = groundMapOf(f, M.ground);
                    // the floor's pieces loaded first: loading them uploads pictures through the slot the ground picture is bound to
                    // below (the probe loaded them after, so its first frame read the wrong picture)
                    const floorPieces = piecesOf(M.std);
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    gl.enable(gl.POLYGON_OFFSET_FILL);
                    gl.polygonOffset(-1, -4);
                    gl.enable(gl.BLEND);
                    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.useProgram(mixProg.p);
                    gl.uniformMatrix4fv(uni(mixProg, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(mixProg, 'uOff'), f.offset);
                    gl.uniform1i(uni(mixProg, 'uMap'), PANO);
                    gl.uniform2f(uni(mixProg, 'uOut'), f.box.o[0], f.box.o[1]);
                    gl.uniform2f(uni(mixProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform1f(uni(mixProg, 'uWall'), M.wall);
                    gl.uniform3fv(uni(mixProg, 'uLim'), M.lim);
                    gl.uniform1f(uni(mixProg, 'uOutR'), M.outR);
                    gl.uniform1f(uni(mixProg, 'uFade'), M.fade > 0.5 ? M.fade : -1);
                    gl.uniform1f(uni(mixProg, 'uInside'), M.inside);
                    gl.uniform1f(uni(mixProg, 'uDepth'), M.depth);
                    gl.uniform1f(uni(mixProg, 'uAmt'), M.amount);
                    gl.uniform4f(uni(mixProg, 'uBox'), gm.box[0], gm.box[1], gm.box[2], gm.box[3]);
                    const tint = f.grade ? f.grade.hor : [1, 1, 1];
                    gl.uniform3f(uni(mixProg, 'uTint'), tint[0] * M.bright, tint[1] * M.bright, tint[2] * M.bright);
                    const tin = f.grade ? f.grade.inn : [1, 1, 1];
                    gl.uniform3f(uni(mixProg, 'uTintIn'), tin[0] * M.bright, tin[1] * M.bright, tin[2] * M.bright);
                    gl.uniform1f(uni(mixProg, 'uTone'), M.tone);
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, gm.tex);
                    gl.bindSampler(PANO, null);
                    for (const p of floorPieces) {
                        if (p.name !== 'floor0') continue;
                        gl.bindVertexArray(p.vao);
                        gl.drawArrays(gl.TRIANGLES, 0, p.count);
                    }
                    // the road beyond the floor's end (the floor ends 258 past the wall): a flat sheet just over the street, showing the
                    // same ground picture as it is; hidden where the floor itself is
                    if (M.fade > 0.5) {
                        gl.bindVertexArray(roadSheet(f));
                        gl.drawArrays(gl.TRIANGLES, 0, 6);
                    }
                    gl.bindVertexArray(vao);
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                    gl.disable(gl.POLYGON_OFFSET_FILL);
                    gl.disable(gl.DEPTH_TEST);
                }
                // 1b. the Halloween hangar's lamp heads (night-lit lenses) over the standard ones, then their light cones, added like the
                // game's own; after the night colour, so they keep the Halloween hangar's own brightness
                if (f.fixtures && st.draw === null) {
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    gl.enable(gl.POLYGON_OFFSET_FILL);
                    gl.polygonOffset(-1, -4);
                    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    drawPieces(f, f.fixtures.asset, 'solid', 1, 0, f.fixtures.alpha);
                    gl.disable(gl.POLYGON_OFFSET_FILL);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                    drawPieces(f, f.fixtures.asset, 'clear', 1, 0, f.fixtures.cones);
                    gl.disable(gl.DEPTH_TEST);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                }
                // 1b2. the Halloween night (26k): the candle light round the pumpkins (multiplies), their glowing faces and candles, the
                // string lights, the spider webs; all hidden by the game's depth
                if (f.hw && st.draw === null) {
                    const HW = f.hw;
                    if (depthOk && HW.pumpkins && HW.pumpkins.pool > 0.001) {
                        const Pk = HW.pumpkins;
                        gl.bindVertexArray(vao);
                        gl.useProgram(hwxProg.p);
                        depthUniforms(hwxProg, f, W, H);
                        gl.activeTexture(gl.TEXTURE0 + UNIT);
                        gl.bindTexture(gl.TEXTURE_2D, depthTex);
                        gl.uniform4fv(uni(hwxProg, 'uC'), Pk.candles);
                        gl.uniform1i(uni(hwxProg, 'uN'), Pk.n);
                        gl.uniform1f(uni(hwxProg, 'uR'), 160);
                        gl.uniform1f(uni(hwxProg, 'uAmt'), Pk.pool);
                        gl.uniform1f(uni(hwxProg, 'uDim'), Pk.dim);
                        gl.uniform3fv(uni(hwxProg, 'uCol'), [1, 0.55, 0.18]);
                        gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    if (HW.pumpkins && HW.pumpkins.glow > 0.001) {
                        const Pk = HW.pumpkins;
                        gl.enable(gl.POLYGON_OFFSET_FILL);
                        gl.polygonOffset(-1, -4);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                        drawPieces(f, Pk.asset, 'glow', 1, Pk.glow * Pk.faces, 1);
                        gl.disable(gl.POLYGON_OFFSET_FILL);
                        gl.useProgram(glowProg.p);
                        gl.uniformMatrix4fv(uni(glowProg, 'uVP'), false, f.vp);
                        gl.uniform3fv(uni(glowProg, 'uCam'), f.cam);
                        gl.uniform4fv(uni(glowProg, 'uP'), Pk.glowPts);
                        gl.uniform1f(uni(glowProg, 'uSize'), 75);
                        gl.uniform1f(uni(glowProg, 'uPull'), 80);
                        gl.uniform3fv(uni(glowProg, 'uC0'), [1, 0.6, 0.2]);
                        gl.uniform3fv(uni(glowProg, 'uC1'), [1, 0.6, 0.2]);
                        gl.uniform1f(uni(glowProg, 'uBright'), Pk.glow);
                        gl.uniform1f(uni(glowProg, 'uTime'), f.time);
                        gl.uniform1f(uni(glowProg, 'uBlink'), 0);
                        gl.uniform1i(uni(glowProg, 'uMode'), 0);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Pk.n);
                    }
                    if (HW.lights && HW.lights.n > 0) {
                        const Lt = HW.lights;
                        gl.useProgram(glowProg.p);
                        gl.uniformMatrix4fv(uni(glowProg, 'uVP'), false, f.vp);
                        gl.uniform3fv(uni(glowProg, 'uCam'), f.cam);
                        gl.uniform4fv(uni(glowProg, 'uP'), Lt.pts);
                        gl.uniform1f(uni(glowProg, 'uSize'), 22);
                        gl.uniform1f(uni(glowProg, 'uPull'), 25);
                        gl.uniform3fv(uni(glowProg, 'uC0'), [1, 0.5, 0.1]);
                        gl.uniform3fv(uni(glowProg, 'uC1'), [0.65, 0.25, 1]);
                        gl.uniform1f(uni(glowProg, 'uBright'), Lt.bright);
                        gl.uniform1f(uni(glowProg, 'uTime'), f.time);
                        gl.uniform1f(uni(glowProg, 'uBlink'), Lt.blink);
                        gl.uniform1i(uni(glowProg, 'uMode'), 1);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Lt.n);
                    }
                    if (HW.webs) {
                        const Wb = HW.webs;
                        gl.useProgram(webProg.p);
                        gl.uniformMatrix4fv(uni(webProg, 'uVP'), false, f.vp);
                        gl.uniform4fv(uni(webProg, 'uW'), Wb.w);
                        gl.uniform2f(uni(webProg, 'uLat'), f.box.l[0], f.box.l[1]);
                        gl.uniform1f(uni(webProg, 'uSize'), Wb.size);
                        gl.uniform3fv(uni(webProg, 'uCol'), Wb.col);
                        gl.uniform1f(uni(webProg, 'uAmt'), Wb.amount);
                        gl.uniform1f(uni(webProg, 'uTime'), f.time);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                        const wasCull = gl.isEnabled(gl.CULL_FACE);
                        gl.disable(gl.CULL_FACE);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Wb.n);
                        if (wasCull) gl.enable(gl.CULL_FACE);
                    }
                    gl.disable(gl.DEPTH_TEST);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.bindVertexArray(vao);
                }
                // 1b3. the Christmas night (26l): the warm glow round the tree (multiplies), the tree's bulbs and star, the Christmas lights
                if (f.xm && st.draw === null) {
                    const XM = f.xm;
                    if (depthOk && XM.pool) {
                        gl.bindVertexArray(vao);
                        gl.useProgram(hwxProg.p);
                        depthUniforms(hwxProg, f, W, H);
                        gl.activeTexture(gl.TEXTURE0 + UNIT);
                        gl.bindTexture(gl.TEXTURE_2D, depthTex);
                        gl.uniform4fv(uni(hwxProg, 'uC'), XM.pool.pts);
                        gl.uniform1i(uni(hwxProg, 'uN'), 1);
                        gl.uniform1f(uni(hwxProg, 'uR'), XM.pool.r);
                        gl.uniform1f(uni(hwxProg, 'uAmt'), XM.pool.amount);
                        gl.uniform1f(uni(hwxProg, 'uDim'), XM.pool.dim);
                        gl.uniform3fv(uni(hwxProg, 'uCol'), [1, 0.7, 0.35]);
                        gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    gl.useProgram(glowProg.p);
                    gl.uniformMatrix4fv(uni(glowProg, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(glowProg, 'uCam'), f.cam);
                    gl.uniform1f(uni(glowProg, 'uTime'), f.time);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                    const bulbs = (B: KaspLobbyBulbs, size: number, pull: number, mode: number): void => {
                        gl.uniform4fv(uni(glowProg, 'uP'), B.pts);
                        gl.uniform1f(uni(glowProg, 'uSize'), size);
                        gl.uniform1f(uni(glowProg, 'uPull'), pull);
                        gl.uniform3fv(uni(glowProg, 'uC0'), [1, 0.85, 0.4]);
                        gl.uniform3fv(uni(glowProg, 'uC1'), [1, 0.85, 0.4]);
                        gl.uniform1f(uni(glowProg, 'uBright'), B.bright);
                        gl.uniform1f(uni(glowProg, 'uBlink'), B.blink);
                        gl.uniform1i(uni(glowProg, 'uMode'), mode);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.n);
                    };
                    if (XM.treeBulbs && XM.treeBulbs.n > 0) bulbs(XM.treeBulbs, 14, 20, 2);
                    if (XM.star) bulbs(XM.star, 45, 30, 3);
                    if (XM.lights && XM.lights.n > 0) bulbs(XM.lights, 22, 25, 2);
                    gl.disable(gl.DEPTH_TEST);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.bindVertexArray(vao);
                }
                // 1b4. the fireplace (26l, the probe's v1.88): its warm flickering light on the room and the tank (multiplies), then the
                // flames, the embers and the sparks (added, so they glow); all hidden by the game's depth
                if (f.fp && st.draw === null) {
                    const FP = f.fp;
                    if (depthOk && FP.pools.length) {
                        gl.bindVertexArray(vao);
                        gl.useProgram(hwxProg.p);
                        depthUniforms(hwxProg, f, W, H);
                        gl.activeTexture(gl.TEXTURE0 + UNIT);
                        gl.bindTexture(gl.TEXTURE_2D, depthTex);
                        gl.uniform3fv(uni(hwxProg, 'uCol'), [1, 0.52, 0.2]);
                        gl.uniform1i(uni(hwxProg, 'uN'), 1);
                        gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                        for (const Lp of FP.pools) {
                            if (Lp.amount <= 0.001) continue;
                            gl.uniform4fv(uni(hwxProg, 'uC'), Lp.pts);
                            gl.uniform1f(uni(hwxProg, 'uR'), Lp.r);
                            gl.uniform1f(uni(hwxProg, 'uAmt'), Lp.amount);
                            gl.uniform1f(uni(hwxProg, 'uDim'), Lp.dim);
                            gl.drawArrays(gl.TRIANGLES, 0, 3);
                        }
                    }
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                    if (FP.fire.n > 0) {
                        gl.useProgram(fireProg.p);
                        gl.uniformMatrix4fv(uni(fireProg, 'uVP'), false, f.vp);
                        gl.uniform3fv(uni(fireProg, 'uCam'), f.cam);
                        gl.uniform1f(uni(fireProg, 'uTime'), f.time);
                        gl.uniform1f(uni(fireProg, 'uPull'), FP.pull);
                        gl.uniform1f(uni(fireProg, 'uBright'), FP.bright);
                        gl.uniform4fv(uni(fireProg, 'uP'), FP.fire.P);
                        gl.uniform4fv(uni(fireProg, 'uQ'), FP.fire.Q);
                        const wasCull = gl.isEnabled(gl.CULL_FACE);
                        gl.disable(gl.CULL_FACE);
                        gl.bindVertexArray(vao);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, FP.fire.n);
                        if (wasCull) gl.enable(gl.CULL_FACE);
                    }
                    gl.disable(gl.DEPTH_TEST);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.bindVertexArray(vao);
                }
                // 1c. the lamps at night: their light on the tank, the platform and the floor (after the night colour, like real light),
                // then (if wanted) a glow on their lenses
                if (depthOk && f.lamps) {
                    const L = f.lamps;
                    const n = Math.min(8, L.list.length);
                    lampArray.fill(0);
                    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) lampArray[i * 3 + a] = L.list[i][a] + f.offset[a];
                    gl.useProgram(lampProg.p);
                    depthUniforms(lampProg, f, W, H);
                    gl.uniform3fv(uni(lampProg, 'uLamp'), lampArray);
                    gl.uniform1i(uni(lampProg, 'uN'), n);
                    gl.uniform1f(uni(lampProg, 'uPower'), L.power);
                    gl.uniform1f(uni(lampProg, 'uReach'), L.reach);
                    gl.uniform1f(uni(lampProg, 'uGlow'), L.glow);
                    gl.uniform3fv(uni(lampProg, 'uCol'), L.color);
                    gl.uniformMatrix4fv(uni(lampProg, 'uVP'), false, f.vp);
                    gl.uniform1i(uni(lampProg, 'uMode'), 0);
                    gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                    if (L.glow > 0.001) {
                        gl.uniform1i(uni(lampProg, 'uMode'), 1);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                }
                // 1c2. the warning beacon while the game searches (26d step 9): its light on everything (multiplies)
                if (depthOk && f.siren && sirenProg) {
                    const Sr = f.siren;
                    const pr = sirenProg;
                    sirenDrawn++;
                    const n = Math.min(8, Sr.lamps.length);
                    sirenLamps.fill(0);
                    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) sirenLamps[i * 3 + a] = Sr.lamps[i][a] + f.offset[a];
                    gl.useProgram(pr.p);
                    depthUniforms(pr, f, W, H);
                    gl.uniform3fv(uni(pr, 'uLamp'), sirenLamps);
                    gl.uniform3fv(uni(pr, 'uRot'), Sr.rot);
                    gl.uniform3fv(uni(pr, 'uStb'), Sr.stb);
                    gl.uniform2fv(uni(pr, 'uDir'), Sr.dir);
                    gl.uniform1i(uni(pr, 'uN'), n);
                    gl.uniform1f(uni(pr, 'uReach'), Sr.reach);
                    gl.uniform1f(uni(pr, 'uBeamReach'), Sr.beamReach);
                    gl.uniform1f(uni(pr, 'uBeam'), Sr.beam);
                    gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                }
                // 1d. the wet floor by the door (26g5): darker, puddles mirroring the flipped copy (the street) and the picture drawn so far (the floor inside), bright in a flash
                if (depthOk && f.wet) {
                    const Wt = f.wet;
                    const hasMir = Wt.mirror !== null && drawMirror(f, Wt.mirror, W, H);
                    const hasCol = st.draw === null && copyColour(W, H);
                    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, st.draw);
                    gl.viewport(0, 0, W, H);
                    gl.useProgram(wetProg.p);
                    depthUniforms(wetProg, f, W, H);
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, hasCol ? colTex : null);
                    gl.bindSampler(PANO, null);
                    gl.uniform1i(uni(wetProg, 'uCol'), PANO);
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                    gl.bindTexture(gl.TEXTURE_2D, depthTex);
                    gl.uniformMatrix4fv(uni(wetProg, 'uVP'), false, f.vp);
                    gl.uniform2f(uni(wetProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform3fv(uni(wetProg, 'uLim'), Wt.lim);
                    gl.uniform3fv(uni(wetProg, 'uSky'), Wt.sky);
                    gl.uniform3fv(uni(wetProg, 'uFlashCol'), [0.78, 0.84, 1]);
                    gl.uniform1f(uni(wetProg, 'uAmt'), Wt.amount);
                    gl.uniform1f(uni(wetProg, 'uDepthW'), Wt.depth);
                    gl.uniform1f(uni(wetProg, 'uPud'), Wt.puddles);
                    gl.uniform1f(uni(wetProg, 'uShine'), Wt.shine);
                    gl.uniform1f(uni(wetProg, 'uFloorZ'), Wt.floorZ);
                    gl.uniform1f(uni(wetProg, 'uFlash'), Wt.flash);
                    gl.uniform1f(uni(wetProg, 'uTime'), f.time);
                    gl.uniform1f(uni(wetProg, 'uHasCol'), hasCol ? 1 : 0);
                    gl.uniform1f(uni(wetProg, 'uRings'), Wt.rings);
                    // The real mirror: the hidden picture on its own unit, the game's binding there put back after
                    gl.activeTexture(gl.TEXTURE0 + MIR);
                    const mirWasTex = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
                    const mirWasSampler = gl.getParameter(gl.SAMPLER_BINDING) as WebGLSampler | null;
                    gl.bindTexture(gl.TEXTURE_2D, hasMir ? mirTex : null);
                    gl.bindSampler(MIR, null);
                    gl.uniform1i(uni(wetProg, 'uMir'), MIR);
                    gl.uniform1f(uni(wetProg, 'uHasMir'), hasMir ? 1 : 0);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.bindVertexArray(vao);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                    gl.bindTexture(gl.TEXTURE_2D, mirWasTex);
                    gl.bindSampler(MIR, mirWasSampler);
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                }
                // 1e. the blown-in snow drift on the floor just inside the door (26j)
                if (depthOk && f.swx && f.swx.drift && st.draw === null) {
                    const D = f.swx.drift;
                    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, st.draw);
                    gl.viewport(0, 0, W, H);
                    gl.useProgram(driftProg.p);
                    depthUniforms(driftProg, f, W, H);
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                    gl.bindTexture(gl.TEXTURE_2D, depthTex);
                    gl.uniform2f(uni(driftProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform3fv(uni(driftProg, 'uLim'), D.lim);
                    gl.uniform3fv(uni(driftProg, 'uCol'), D.color);
                    gl.uniform1f(uni(driftProg, 'uAmt'), D.amount);
                    gl.uniform1f(uni(driftProg, 'uDepthW'), D.depth);
                    gl.uniform1f(uni(driftProg, 'uGust'), D.gust);
                    gl.uniform1f(uni(driftProg, 'uFloorZ'), D.floorZ);
                    gl.uniform1f(uni(driftProg, 'uTime'), f.time);
                    gl.uniform1f(uni(driftProg, 'uSpark'), D.spark);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.bindVertexArray(vao);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                }
                gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                // 2. snow lying on the ground, fog, sun glow, stars (laid over)
                if (depthOk && A) {
                    gl.useProgram(atmos.p);
                    depthUniforms(atmos, f, W, H);
                    gl.uniform1f(uni(atmos, 'uTime'), f.time);
                    gl.uniform1f(uni(atmos, 'uStars'), A.stars);
                    gl.uniform1f(uni(atmos, 'uSpark'), A.spark);
                    gl.uniform1f(uni(atmos, 'uFog'), A.fog);
                    gl.uniform1f(uni(atmos, 'uFogStart'), A.fogStart);
                    gl.uniform1f(uni(atmos, 'uFogHeight'), A.fogHeight);
                    gl.uniform1f(uni(atmos, 'uFogMove'), A.fogMove);
                    gl.uniform1f(uni(atmos, 'uCover'), A.cover);
                    gl.uniform1f(uni(atmos, 'uGlow'), A.glow);
                    gl.uniform1f(uni(atmos, 'uGroundZ'), A.groundZ);
                    gl.uniform1f(uni(atmos, 'uSkyZ'), A.skyZ);
                    gl.uniform1f(uni(atmos, 'uSkyNear'), f.box.skyNear);
                    gl.uniform1f(uni(atmos, 'uSkyLow'), f.box.skyLow);
                    gl.uniform1f(uni(atmos, 'uZones'), 0);
                    gl.uniform1f(uni(atmos, 'uFlash'), A.flash);
                    gl.uniform1f(uni(atmos, 'uBolt'), A.bolt);
                    gl.uniform3fv(uni(atmos, 'uFlashCol'), A.flashCol);
                    gl.uniform2f(uni(atmos, 'uLatD'), f.box.l[0], f.box.l[1]);
                    gl.uniform1i(uni(atmos, 'uBoltTex'), PANO);
                    gl.uniform1f(uni(atmos, 'uCloud'), A.cloud);
                    gl.uniform1f(uni(atmos, 'uCloudK'), A.cloudK);
                    gl.uniform1f(uni(atmos, 'uCloudSpeed'), A.cloudSpeed);
                    gl.uniform3fv(uni(atmos, 'uCloudCol'), A.cloudCol);
                    gl.uniform3fv(uni(atmos, 'uFogCol'), A.fogCol);
                    gl.uniform3fv(uni(atmos, 'uSunDir'), A.sunDir);
                    gl.uniform3fv(uni(atmos, 'uSunCol'), A.sunCol);
                    gl.uniform3fv(uni(atmos, 'uCoverCol'), A.coverCol);
                    gl.uniform1f(uni(atmos, 'uCoverThick'), A.coverThick);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                }
                // 2a. the foggy looks' extras (26h): the beam's lit patch (multiplies, like light), then the floor fog, the fog banks, the
                // light shaft, the searchlight and the lamps' cones (laid over)
                if (depthOk && f.fogx) {
                    const X = f.fogx;
                    gl.useProgram(fogxProg.p);
                    depthUniforms(fogxProg, f, W, H);
                    gl.uniformMatrix4fv(uni(fogxProg, 'uVP'), false, f.vp);
                    gl.uniform2f(uni(fogxProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform3fv(uni(fogxProg, 'uRoomMax'), f.box.roomMax);
                    gl.uniform1f(uni(fogxProg, 'uTime'), f.time);
                    gl.uniform1f(uni(fogxProg, 'uFloorZ'), f.box.floorZ);
                    gl.uniform1f(uni(fogxProg, 'uGroundZ'), f.box.groundZ);
                    gl.uniform1f(uni(fogxProg, 'uFar'), X.far);
                    gl.uniform1f(uni(fogxProg, 'uFlAmt'), X.floor);
                    gl.uniform1f(uni(fogxProg, 'uFlH'), X.floorH);
                    gl.uniform1f(uni(fogxProg, 'uFlDepth'), X.floorDepth);
                    gl.uniform1f(uni(fogxProg, 'uFlSpeed'), X.floorSpeed);
                    gl.uniform1f(uni(fogxProg, 'uFlLump'), X.floorLumps);
                    gl.uniform1f(uni(fogxProg, 'uFlOutR'), X.floorOut);
                    gl.uniform3fv(uni(fogxProg, 'uFlIn'), X.floorIn);
                    gl.uniform3fv(uni(fogxProg, 'uFlOutC'), X.floorOutCol);
                    gl.uniform1f(uni(fogxProg, 'uBkAmt'), X.banks);
                    gl.uniform1f(uni(fogxProg, 'uBkSize'), X.bankSize);
                    gl.uniform1f(uni(fogxProg, 'uBkSpeed'), X.bankSpeed);
                    gl.uniform1f(uni(fogxProg, 'uBkGap'), X.bankGaps);
                    gl.uniform1f(uni(fogxProg, 'uBkHigh'), X.bankHigh);
                    gl.uniform1f(uni(fogxProg, 'uBkStart'), X.bankStart);
                    gl.uniform3fv(uni(fogxProg, 'uBkCol'), X.bankCol);
                    gl.uniform1f(uni(fogxProg, 'uBmAmt'), X.beam);
                    gl.uniform1f(uni(fogxProg, 'uBmPool'), X.pool);
                    gl.uniform1f(uni(fogxProg, 'uBmDust'), X.dust);
                    gl.uniform1f(uni(fogxProg, 'uBmSoft'), X.soft);
                    gl.uniform3fv(uni(fogxProg, 'uBmCol'), X.beamCol);
                    gl.uniform3fv(uni(fogxProg, 'uBmDir'), X.beamDir);
                    gl.uniform3fv(uni(fogxProg, 'uDoor'), X.door);
                    gl.uniform1f(uni(fogxProg, 'uSkyZ'), f.box.skyZ);
                    gl.uniform1f(uni(fogxProg, 'uSkyNear'), f.box.skyNear);
                    gl.uniform1f(uni(fogxProg, 'uSkyLow'), f.box.skyLow);
                    const NX = f.nightx;
                    const Sl = NX !== null ? NX.search : null;
                    const Cn = NX !== null ? NX.cones : null;
                    gl.uniform1f(uni(fogxProg, 'uSlAmt'), Sl !== null ? Sl.amount : 0);
                    if (Sl !== null) {
                        gl.uniform1f(uni(fogxProg, 'uSlW'), Sl.width);
                        gl.uniform3fv(uni(fogxProg, 'uSlO'), Sl.origin);
                        gl.uniform3fv(uni(fogxProg, 'uSlD'), Sl.dir);
                        gl.uniform3fv(uni(fogxProg, 'uSlCol'), Sl.color);
                    }
                    gl.uniform1f(uni(fogxProg, 'uCnAmt'), Cn !== null ? Cn.amount : 0);
                    if (Cn !== null) {
                        const n = Math.min(8, Cn.lamps.length);
                        lampArray.fill(0);
                        for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) lampArray[i * 3 + a] = Cn.lamps[i][a] + f.offset[a];
                        gl.uniform3fv(uni(fogxProg, 'uCnLamp'), lampArray);
                        gl.uniform1i(uni(fogxProg, 'uCnN'), n);
                        gl.uniform1f(uni(fogxProg, 'uCnTan'), Math.tan((Cn.angle * Math.PI) / 180));
                        gl.uniform1f(uni(fogxProg, 'uCnReach'), Cn.reach);
                        gl.uniform1f(uni(fogxProg, 'uCnDust'), Cn.dust);
                        gl.uniform3fv(uni(fogxProg, 'uCnCol'), Cn.color);
                    } else gl.uniform1i(uni(fogxProg, 'uCnN'), 0);
                    if (X.pool > 0.001) {
                        gl.uniform1i(uni(fogxProg, 'uMode'), 0);
                        gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                    if (X.floor > 0 || X.banks > 0 || X.beam > 0 || Sl !== null || Cn !== null) {
                        gl.uniform1i(uni(fogxProg, 'uMode'), 1);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                }
                // 2a2. the night's street lamps and red warning light: posts, then the glows (added), hidden behind buildings
                if (f.nightx && (f.nightx.lamps || f.nightx.red) && st.draw === null) {
                    const NX = f.nightx;
                    gl.useProgram(nightxProg.p);
                    gl.uniformMatrix4fv(uni(nightxProg, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(nightxProg, 'uCam'), f.cam);
                    gl.uniform2f(uni(nightxProg, 'uOut'), f.box.o[0], f.box.o[1]);
                    gl.uniform2f(uni(nightxProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform1f(uni(nightxProg, 'uGround'), f.box.groundZ);
                    gl.uniform3fv(uni(nightxProg, 'uFogCol'), NX.fogCol);
                    gl.uniform1f(uni(nightxProg, 'uFog'), NX.fog);
                    gl.uniform1f(uni(nightxProg, 'uFogStart'), NX.fogStart);
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    if (NX.lamps) {
                        const Lm = NX.lamps;
                        gl.uniform1f(uni(nightxProg, 'uStart'), Lm.start);
                        gl.uniform1f(uni(nightxProg, 'uGap'), Lm.gap);
                        gl.uniform1f(uni(nightxProg, 'uH'), Lm.height);
                        gl.uniform2f(uni(nightxProg, 'uSides'), Lm.left, Lm.right);
                        gl.uniform1f(uni(nightxProg, 'uSize'), Lm.size);
                        gl.uniform3fv(uni(nightxProg, 'uPostCol'), Lm.postCol);
                        gl.uniform1i(uni(nightxProg, 'uMode'), 0);
                        gl.blendFuncSeparate(gl.ONE, gl.ZERO, gl.ZERO, gl.ONE);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Lm.count * 2);
                        gl.uniform1i(uni(nightxProg, 'uMode'), 1);
                        gl.uniform3fv(uni(nightxProg, 'uCol'), Lm.color);
                        gl.uniform1f(uni(nightxProg, 'uBright'), Lm.bright);
                        gl.uniform1f(uni(nightxProg, 'uHalo'), Lm.halo);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Lm.count * 2);
                    }
                    if (NX.red && NX.red.bright > 0.002) {
                        gl.uniform1i(uni(nightxProg, 'uMode'), 2);
                        gl.uniform3fv(uni(nightxProg, 'uRed'), NX.red.pos);
                        gl.uniform1f(uni(nightxProg, 'uRedSize'), NX.red.size);
                        gl.uniform3fv(uni(nightxProg, 'uCol'), [1, 0.12, 0.08]);
                        gl.uniform1f(uni(nightxProg, 'uBright'), NX.red.bright);
                        gl.uniform1f(uni(nightxProg, 'uHalo'), NX.red.halo);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
                    }
                    gl.disable(gl.DEPTH_TEST);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.bindVertexArray(vao);
                }
                // 2a2b. the clear night's extras: the street lamps' light on the street (multiplies), the town's lit windows and the
                // shooting star (added)
                if (depthOk && f.ncx) {
                    const NC = f.ncx;
                    if (NC.pools || NC.windows || NC.meteor || NC.stars > 0) {
                        const hasPic = !!(NC.windows || NC.meteor || NC.stars > 0) && st.draw === null && copyColour(W, H);
                        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, st.draw);
                        gl.viewport(0, 0, W, H);
                        gl.bindVertexArray(vao);
                        gl.useProgram(ncxProg.p);
                        depthUniforms(ncxProg, f, W, H);
                        gl.activeTexture(gl.TEXTURE0 + PANO);
                        gl.bindTexture(gl.TEXTURE_2D, hasPic ? colTex : null);
                        gl.bindSampler(PANO, null);
                        gl.uniform1i(uni(ncxProg, 'uPic'), PANO);
                        gl.uniform1f(uni(ncxProg, 'uHasPic'), hasPic ? 1 : 0);
                        gl.activeTexture(gl.TEXTURE0 + UNIT);
                        gl.bindTexture(gl.TEXTURE_2D, depthTex);
                        gl.uniform1f(uni(ncxProg, 'uTime'), f.time);
                        gl.uniform1f(uni(ncxProg, 'uGroundZ'), f.box.groundZ);
                        gl.uniform1f(uni(ncxProg, 'uSkyZ'), f.box.skyZ);
                        gl.uniform1f(uni(ncxProg, 'uSkyNear'), f.box.skyNear);
                        gl.uniform1f(uni(ncxProg, 'uSkyLow'), f.box.skyLow);
                        gl.uniform2f(uni(ncxProg, 'uLat'), f.box.l[0], f.box.l[1]);
                        gl.uniform3fv(uni(ncxProg, 'uHor'), NC.hor);
                        gl.uniform3fv(uni(ncxProg, 'uZen'), NC.zen);
                        const Wn = NC.windows;
                        gl.uniform1f(uni(ncxProg, 'uWnAmt'), Wn ? Wn.amount : 0);
                        if (Wn) {
                            gl.uniform1f(uni(ncxProg, 'uWnDense'), Wn.dense);
                            gl.uniform1f(uni(ncxProg, 'uWnSize'), Math.max(0.1, Wn.size));
                            gl.uniform1f(uni(ncxProg, 'uWnNear'), Wn.near);
                            gl.uniform1f(uni(ncxProg, 'uWnFar'), Wn.far);
                            gl.uniform1f(uni(ncxProg, 'uWnChange'), Wn.change);
                        }
                        const Mt = NC.meteor;
                        gl.uniform1f(uni(ncxProg, 'uMetB'), Mt ? Mt.bright : 0);
                        if (Mt) {
                            gl.uniform4f(uni(ncxProg, 'uMet'), Mt.a[0], Mt.a[1], Mt.b[0], Mt.b[1]);
                            gl.uniform1f(uni(ncxProg, 'uMetT'), Mt.t);
                            gl.uniform1f(uni(ncxProg, 'uMetLen'), Mt.length);
                            gl.uniform1f(uni(ncxProg, 'uMetW'), Mt.width);
                        }
                        gl.uniform1f(uni(ncxProg, 'uStars'), NC.stars);
                        if (NC.pools) {
                            const Pl = NC.pools;
                            gl.uniform1f(uni(ncxProg, 'uPlAmt'), Pl.amount);
                            gl.uniform1f(uni(ncxProg, 'uPlR'), Pl.r);
                            gl.uniform1f(uni(ncxProg, 'uPlStart'), Pl.start);
                            gl.uniform1f(uni(ncxProg, 'uPlGap'), Pl.gap);
                            gl.uniform1f(uni(ncxProg, 'uPlH'), Pl.h);
                            gl.uniform2f(uni(ncxProg, 'uPlSides'), Pl.sides[0], Pl.sides[1]);
                            gl.uniform1i(uni(ncxProg, 'uPlN'), Pl.n);
                            gl.uniform3fv(uni(ncxProg, 'uPlCol'), Pl.color);
                            gl.uniform1i(uni(ncxProg, 'uMode'), 0);
                            gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                            gl.drawArrays(gl.TRIANGLES, 0, 3);
                        }
                        if (NC.windows || NC.meteor || NC.stars > 0) {
                            gl.uniform1i(uni(ncxProg, 'uMode'), 1);
                            gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                            gl.drawArrays(gl.TRIANGLES, 0, 3);
                        }
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    }
                    // then the fireflies (added glow) and the moths at the ring lamps, hidden by the game's depth
                    if ((NC.flies || NC.moths) && st.draw === null) {
                        gl.enable(gl.DEPTH_TEST);
                        gl.depthFunc(gl.LEQUAL);
                        gl.depthMask(false);
                        gl.useProgram(ncbProg.p);
                        gl.uniformMatrix4fv(uni(ncbProg, 'uVP'), false, f.vp);
                        gl.uniform3fv(uni(ncbProg, 'uCam'), f.cam);
                        gl.uniform2f(uni(ncbProg, 'uOut'), f.box.o[0], f.box.o[1]);
                        gl.uniform2f(uni(ncbProg, 'uLat'), f.box.l[0], f.box.l[1]);
                        gl.uniform1f(uni(ncbProg, 'uTime'), f.time);
                        gl.uniform1f(uni(ncbProg, 'uGround'), f.box.groundZ);
                        gl.uniform1f(uni(ncbProg, 'uSlow'), 0);
                        if (NC.flies) {
                            const Fl = NC.flies;
                            gl.uniform1i(uni(ncbProg, 'uMode'), 0);
                            gl.uniform2f(uni(ncbProg, 'uSpan'), Fl.span[0], Fl.span[1]);
                            gl.uniform2f(uni(ncbProg, 'uDist'), Fl.near, Fl.far);
                            gl.uniform1f(uni(ncbProg, 'uH'), Fl.height);
                            gl.uniform1f(uni(ncbProg, 'uSize'), Fl.size);
                            gl.uniform1f(uni(ncbProg, 'uSpeed'), Fl.speed);
                            gl.uniform3fv(uni(ncbProg, 'uCol'), Fl.color);
                            gl.uniform1f(uni(ncbProg, 'uBright'), Fl.bright);
                            gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Fl.n);
                        }
                        if (NC.moths) {
                            const Mo = NC.moths;
                            const n = Math.min(8, Mo.lamps.length);
                            lampArray.fill(0);
                            for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) lampArray[i * 3 + k] = Mo.lamps[i][k] + f.offset[k];
                            gl.uniform3fv(uni(ncbProg, 'uLamp'), lampArray);
                            gl.uniform1i(uni(ncbProg, 'uLampN'), n);
                            gl.uniform1i(uni(ncbProg, 'uMode'), 1);
                            gl.uniform1f(uni(ncbProg, 'uSize'), Mo.size);
                            gl.uniform1f(uni(ncbProg, 'uSpeed'), Mo.speed);
                            gl.uniform3fv(uni(ncbProg, 'uCol'), Mo.color);
                            gl.uniform1f(uni(ncbProg, 'uBright'), Mo.alpha);
                            gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Mo.perLamp * n);
                        }
                        gl.disable(gl.DEPTH_TEST);
                        gl.bindVertexArray(vao);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    }
                }
                // 2a2c. the Halloween night's will-o'-wisps among the trees and the bats, one of them now and then into the hangar (26k)
                if (depthOk && f.hw && (f.hw.wisps || f.hw.bats) && st.draw === null) {
                    const HW = f.hw;
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    if (HW.wisps) {
                        const Wp = HW.wisps;
                        gl.useProgram(ncbProg.p);
                        gl.uniformMatrix4fv(uni(ncbProg, 'uVP'), false, f.vp);
                        gl.uniform3fv(uni(ncbProg, 'uCam'), f.cam);
                        gl.uniform2f(uni(ncbProg, 'uOut'), f.box.o[0], f.box.o[1]);
                        gl.uniform2f(uni(ncbProg, 'uLat'), f.box.l[0], f.box.l[1]);
                        gl.uniform1f(uni(ncbProg, 'uTime'), f.time);
                        gl.uniform1f(uni(ncbProg, 'uGround'), f.box.groundZ);
                        gl.uniform1f(uni(ncbProg, 'uSlow'), 1);
                        gl.uniform1i(uni(ncbProg, 'uMode'), 0);
                        gl.uniform2f(uni(ncbProg, 'uSpan'), Wp.span[0], Wp.span[1]);
                        gl.uniform2f(uni(ncbProg, 'uDist'), Wp.near, Wp.far);
                        gl.uniform1f(uni(ncbProg, 'uH'), Wp.height);
                        gl.uniform1f(uni(ncbProg, 'uSize'), Wp.size);
                        gl.uniform1f(uni(ncbProg, 'uSpeed'), Wp.speed);
                        gl.uniform3fv(uni(ncbProg, 'uCol'), Wp.color);
                        gl.uniform1f(uni(ncbProg, 'uBright'), Wp.bright);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Wp.n);
                    }
                    if (HW.bats) {
                        const B = HW.bats;
                        gl.useProgram(birdProg.p);
                        gl.uniformMatrix4fv(uni(birdProg, 'uVP'), false, f.vp);
                        gl.uniform3fv(uni(birdProg, 'uCam'), f.cam);
                        gl.uniform2f(uni(birdProg, 'uOut'), f.box.o[0], f.box.o[1]);
                        gl.uniform2f(uni(birdProg, 'uLat'), f.box.l[0], f.box.l[1]);
                        gl.uniform2f(uni(birdProg, 'uDist'), B.near, B.far);
                        gl.uniform2f(uni(birdProg, 'uZ'), B.low, B.high);
                        gl.uniform2f(uni(birdProg, 'uSpan'), f.box.u[0], f.box.u[1]);
                        gl.uniform1f(uni(birdProg, 'uTime'), f.time);
                        gl.uniform1f(uni(birdProg, 'uSize'), B.size);
                        gl.uniform1f(uni(birdProg, 'uSpeed'), B.speed);
                        gl.uniform3fv(uni(birdProg, 'uHaze'), B.haze);
                        gl.uniform1f(uni(birdProg, 'uBat'), 1);
                        const one = B.one;
                        if (one !== null) gl.uniform4f(uni(birdProg, 'uOne'), one[0], one[1], one[2], 1);
                        else gl.uniform4f(uni(birdProg, 'uOne'), 0, 0, 0, 0);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                        const wasCull = gl.isEnabled(gl.CULL_FACE);
                        gl.disable(gl.CULL_FACE);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.n + (one !== null ? 1 : 0));
                        if (wasCull) gl.enable(gl.CULL_FACE);
                    }
                    gl.disable(gl.DEPTH_TEST);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.bindVertexArray(vao);
                }
                // 2a3a. the normal day's extras: the white clouds (laid over the sky), then the leaves (hidden by the game's depth)
                if (depthOk && f.ndx) {
                    const NX = f.ndx;
                    if (NX.clouds) {
                        const C = NX.clouds;
                        const hasPic = st.draw === null && copyColour(W, H);
                        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, st.draw);
                        gl.viewport(0, 0, W, H);
                        gl.bindVertexArray(vao);
                        gl.useProgram(cloudxProg.p);
                        depthUniforms(cloudxProg, f, W, H);
                        gl.activeTexture(gl.TEXTURE0 + PANO);
                        gl.bindTexture(gl.TEXTURE_2D, hasPic ? colTex : null);
                        gl.bindSampler(PANO, null);
                        gl.uniform1i(uni(cloudxProg, 'uPic'), PANO);
                        gl.uniform1f(uni(cloudxProg, 'uHasPic'), hasPic ? 1 : 0);
                        gl.activeTexture(gl.TEXTURE0 + UNIT);
                        gl.bindTexture(gl.TEXTURE_2D, depthTex);
                        gl.uniform1f(uni(cloudxProg, 'uTime'), f.time);
                        gl.uniform1f(uni(cloudxProg, 'uAmt'), C.amount);
                        gl.uniform1f(uni(cloudxProg, 'uCover'), C.cover);
                        gl.uniform1f(uni(cloudxProg, 'uSize'), C.size);
                        gl.uniform1f(uni(cloudxProg, 'uSpeed'), C.speed);
                        gl.uniform1f(uni(cloudxProg, 'uSkyZ'), f.box.skyZ);
                        gl.uniform1f(uni(cloudxProg, 'uSkyNear'), f.box.skyNear);
                        gl.uniform1f(uni(cloudxProg, 'uSkyLow'), f.box.skyLow);
                        gl.uniform3fv(uni(cloudxProg, 'uCol'), C.color);
                        gl.uniform3fv(uni(cloudxProg, 'uShade'), C.shade);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                    if (NX.leaves && st.draw === null && NX.leaves.n > 0) {
                        const L = NX.leaves;
                        gl.enable(gl.DEPTH_TEST);
                        gl.depthFunc(gl.LEQUAL);
                        gl.depthMask(false);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                        gl.useProgram(leafProg.p);
                        gl.uniformMatrix4fv(uni(leafProg, 'uVP'), false, f.vp);
                        gl.uniform3fv(uni(leafProg, 'uCam'), f.cam);
                        gl.uniform4fv(uni(leafProg, 'uP'), L.P);
                        gl.uniform4fv(uni(leafProg, 'uA'), L.A);
                        gl.uniform4fv(uni(leafProg, 'uB'), L.B);
                        gl.uniform1f(uni(leafProg, 'uSize'), L.size);
                        gl.uniform1f(uni(leafProg, 'uGround'), L.ground);
                        gl.uniform1f(uni(leafProg, 'uFloor'), L.floor);
                        gl.uniform1f(uni(leafProg, 'uWall'), f.box.wall);
                        gl.uniform2f(uni(leafProg, 'uOut'), f.box.o[0], f.box.o[1]);
                        gl.uniform3fv(uni(leafProg, 'uLight'), L.light);
                        gl.uniform3fv(uni(leafProg, 'uSun'), L.sun);
                        // the shadows on the street first, then the leaves
                        gl.uniform1i(uni(leafProg, 'uMode'), 1);
                        gl.enable(gl.POLYGON_OFFSET_FILL);
                        gl.polygonOffset(-1, -4);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, L.n);
                        gl.disable(gl.POLYGON_OFFSET_FILL);
                        gl.uniform1i(uni(leafProg, 'uMode'), 0);
                        gl.enable(gl.POLYGON_OFFSET_FILL);
                        gl.polygonOffset(-1, -8);
                        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, L.n);
                        gl.disable(gl.POLYGON_OFFSET_FILL);
                        gl.disable(gl.DEPTH_TEST);
                        gl.bindVertexArray(vao);
                    }
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                }
                // 2a3. the very sunny day's extras (26i): the birds (hidden by the game's depth), then the heat shimmer last (it reads a
                // copy of everything drawn so far)
                if (depthOk && f.sunx) {
                    const SX = f.sunx;
                    if (SX.birds && st.draw === null) {
                        gl.enable(gl.DEPTH_TEST);
                        gl.depthFunc(gl.LEQUAL);
                        gl.depthMask(false);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                        if (SX.birds) {
                            const B = SX.birds;
                            gl.useProgram(birdProg.p);
                            gl.uniformMatrix4fv(uni(birdProg, 'uVP'), false, f.vp);
                            gl.uniform3fv(uni(birdProg, 'uCam'), f.cam);
                            gl.uniform2f(uni(birdProg, 'uOut'), f.box.o[0], f.box.o[1]);
                            gl.uniform2f(uni(birdProg, 'uLat'), f.box.l[0], f.box.l[1]);
                            gl.uniform2f(uni(birdProg, 'uDist'), B.near, B.far);
                            gl.uniform2f(uni(birdProg, 'uZ'), B.low, B.high);
                            gl.uniform2f(uni(birdProg, 'uSpan'), f.box.u[0], f.box.u[1]);
                            gl.uniform1f(uni(birdProg, 'uTime'), f.time);
                            gl.uniform1f(uni(birdProg, 'uSize'), B.size);
                            gl.uniform1f(uni(birdProg, 'uSpeed'), B.speed);
                            gl.uniform3fv(uni(birdProg, 'uHaze'), B.haze);
                            gl.uniform1f(uni(birdProg, 'uBat'), 0);
                            gl.uniform4f(uni(birdProg, 'uOne'), 0, 0, 0, 0);
                            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.n);
                        }
                        gl.disable(gl.DEPTH_TEST);
                        gl.bindVertexArray(vao);
                    }
                    if (SX.shimmer && st.draw === null && copyColour(W, H)) {
                        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, st.draw);
                        gl.viewport(0, 0, W, H);
                        gl.useProgram(sunxProg.p);
                        depthUniforms(sunxProg, f, W, H);
                        gl.activeTexture(gl.TEXTURE0 + PANO);
                        gl.bindTexture(gl.TEXTURE_2D, colTex);
                        gl.bindSampler(PANO, null);
                        gl.uniform1i(uni(sunxProg, 'uCol'), PANO);
                        gl.activeTexture(gl.TEXTURE0 + UNIT);
                        gl.bindTexture(gl.TEXTURE_2D, depthTex);
                        gl.uniform1f(uni(sunxProg, 'uTime'), f.time);
                        gl.uniform1f(uni(sunxProg, 'uGroundZ'), f.box.groundZ);
                        gl.uniform1f(uni(sunxProg, 'uSkyZ'), f.box.skyZ);
                        gl.uniform1f(uni(sunxProg, 'uSkyNear'), f.box.skyNear);
                        gl.uniform1f(uni(sunxProg, 'uSkyLow'), f.box.skyLow);
                        gl.uniform1f(uni(sunxProg, 'uShAmt'), SX.shimmer.amount);
                        gl.uniform1f(uni(sunxProg, 'uShH'), SX.shimmer.height);
                        gl.uniform1f(uni(sunxProg, 'uShSpeed'), SX.shimmer.speed);
                        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                        gl.bindVertexArray(vao);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                }
                // 2b. the lightning bolt (26g4a): the grey sky mesh drawn again with the bolt added; the roof and the town in front hide
                // it by the game's depth
                if (A && A.flash > 0.003 && A.bolt > 0 && f.boltSky && st.draw === null) {
                    const B = f.boltSky;
                    if (B.pic !== boltPic) {
                        if (boltTex !== null) gl.deleteTexture(boltTex);
                        if (boltPic !== null) picTex.delete(boltPic);
                        boltTex = uploadPicture(B.pic);
                        boltPic = B.pic;
                    }
                    gl.useProgram(boltProg.p);
                    gl.uniformMatrix4fv(uni(boltProg, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(boltProg, 'uOff'), f.offset);
                    gl.uniform3fv(uni(boltProg, 'uCam'), f.cam);
                    gl.uniform2f(uni(boltProg, 'uOut'), f.box.o[0], f.box.o[1]);
                    gl.uniform2f(uni(boltProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform1f(uni(boltProg, 'uBolt'), A.bolt);
                    gl.uniform1f(uni(boltProg, 'uFlash'), A.flash);
                    gl.uniform1f(uni(boltProg, 'uTop'), B.top);
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, boltTex);
                    gl.bindSampler(PANO, null);
                    gl.uniform1i(uni(boltProg, 'uBoltTex'), PANO);
                    gl.enable(gl.DEPTH_TEST);
                    gl.depthFunc(gl.LEQUAL);
                    gl.depthMask(false);
                    gl.enable(gl.POLYGON_OFFSET_FILL);
                    gl.polygonOffset(-1, -4);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                    for (const p of piecesOf(B.asset)) {
                        if (p.mode === 2) continue;
                        gl.bindVertexArray(p.vao);
                        gl.drawArrays(gl.TRIANGLES, 0, p.count);
                    }
                    gl.disable(gl.POLYGON_OFFSET_FILL);
                    gl.disable(gl.DEPTH_TEST);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.bindVertexArray(vao);
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                }
                // 3. rain splashes on the street (26g2)
                if (depthOk && R && R.splash > 0) {
                    gl.useProgram(splashProg.p);
                    gl.uniform1i(uni(splashProg, 'uDepth'), UNIT);
                    gl.uniformMatrix4fv(uni(splashProg, 'uInv'), false, inv);
                    gl.uniform3fv(uni(splashProg, 'uCam'), f.cam);
                    gl.uniform2f(uni(splashProg, 'uViewport'), W, H);
                    gl.uniform1f(uni(splashProg, 'uTime'), f.time);
                    gl.uniform1f(uni(splashProg, 'uRate'), R.splash);
                    gl.uniform1f(uni(splashProg, 'uBright'), R.bright);
                    gl.uniform1f(uni(splashProg, 'uWall'), f.box.wall);
                    gl.uniform2f(uni(splashProg, 'uOut'), f.box.o[0], f.box.o[1]);
                    gl.uniform3fv(uni(splashProg, 'uColor'), R.color);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                }
                // 4. falling things, hidden by the game's depth: the rain's streaks (26g2), then the door drips (26g5)
                gl.enable(gl.DEPTH_TEST);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
                gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                gl.bindVertexArray(vao);
                if (R && R.drops > 0) {
                    gl.useProgram(streakProg.p);
                    gl.uniformMatrix4fv(uni(streakProg, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(streakProg, 'uCam'), f.cam);
                    gl.uniform2f(uni(streakProg, 'uViewport'), W, H);
                    gl.uniform1f(uni(streakProg, 'uTime'), f.time);
                    gl.uniform1f(uni(streakProg, 'uSpeed'), 5500 * R.speed);
                    gl.uniform1f(uni(streakProg, 'uLen'), R.length);
                    gl.uniform1f(uni(streakProg, 'uWind'), R.wind);
                    gl.uniform1f(uni(streakProg, 'uWidth'), 1.2 * R.width);
                    gl.uniform1f(uni(streakProg, 'uBright'), R.bright);
                    gl.uniform2f(uni(streakProg, 'uOut'), f.box.o[0], f.box.o[1]);
                    gl.uniform2f(uni(streakProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform4f(uni(streakProg, 'uRange'), f.box.wall, R.reachEnd, f.box.u[0], f.box.u[1]);
                    gl.uniform2f(uni(streakProg, 'uZ'), f.box.z[0], f.box.z[1]);
                    gl.uniform3fv(uni(streakProg, 'uColor'), R.color);
                    gl.uniform1f(uni(streakProg, 'uDrift'), R.drift);
                    gl.uniform1f(uni(streakProg, 'uDens'), R.dens);
                    gl.uniform1f(uni(streakProg, 'uCount'), R.drops);
                    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, R.drops);
                }
                if (f.drips && f.drips.n > 0) {
                    const Dp = f.drips;
                    gl.useProgram(dripProg.p);
                    gl.uniformMatrix4fv(uni(dripProg, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(dripProg, 'uCam'), f.cam);
                    gl.uniform2f(uni(dripProg, 'uViewport'), W, H);
                    gl.uniform1f(uni(dripProg, 'uTime'), f.time);
                    gl.uniform1f(uni(dripProg, 'uG'), Dp.g);
                    gl.uniform1f(uni(dripProg, 'uTop'), Dp.top);
                    gl.uniform1f(uni(dripProg, 'uGround'), Dp.ground);
                    gl.uniform1f(uni(dripProg, 'uAt'), Dp.at);
                    gl.uniform1f(uni(dripProg, 'uWidth'), Dp.width);
                    gl.uniform1f(uni(dripProg, 'uBright'), Dp.bright);
                    gl.uniform1f(uni(dripProg, 'uWind'), Dp.wind);
                    gl.uniform1f(uni(dripProg, 'uSplash'), Dp.splash);
                    gl.uniform2f(uni(dripProg, 'uOut'), f.box.o[0], f.box.o[1]);
                    gl.uniform2f(uni(dripProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform2f(uni(dripProg, 'uSpan'), Dp.span[0], Dp.span[1]);
                    gl.uniform3fv(uni(dripProg, 'uColor'), Dp.color);
                    gl.enable(gl.POLYGON_OFFSET_FILL);
                    gl.polygonOffset(-1, -4);
                    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Dp.n);
                    gl.disable(gl.POLYGON_OFFSET_FILL);
                }
                // the door's icicles (26j)
                if (f.swx && f.swx.ice) {
                    const I = f.swx.ice;
                    gl.useProgram(iceProg.p);
                    gl.uniformMatrix4fv(uni(iceProg, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(iceProg, 'uCam'), f.cam);
                    gl.uniform2f(uni(iceProg, 'uOut'), f.box.o[0], f.box.o[1]);
                    gl.uniform2f(uni(iceProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform2f(uni(iceProg, 'uSpan'), I.span[0], I.span[1]);
                    gl.uniform1f(uni(iceProg, 'uTop'), I.top);
                    gl.uniform1f(uni(iceProg, 'uAt'), I.at);
                    gl.uniform1f(uni(iceProg, 'uLen'), I.len);
                    gl.uniform1f(uni(iceProg, 'uWidth'), I.width);
                    gl.uniform1f(uni(iceProg, 'uN'), I.n);
                    gl.uniform3fv(uni(iceProg, 'uColor'), I.color);
                    gl.uniform1f(uni(iceProg, 'uTime'), f.time);
                    gl.uniform1f(uni(iceProg, 'uGlint'), I.glint);
                    const wasCull = gl.isEnabled(gl.CULL_FACE);
                    gl.disable(gl.CULL_FACE);
                    gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, I.n);
                    if (wasCull) gl.enable(gl.CULL_FACE);
                }
                // falling and floating specks, the probe's flakes(): mode 0 = the snow outside, 2 = the snow blown inside, 1 = the dust
                // in the hangar's light (26h); the snow's drift and gust move every mode, the street lamps light only the snow outside
                const reachEnd = (reach: number): number => Math.min(f.box.far, f.box.wall + reach);
                const flakes = (
                    mode: number,
                    n: number,
                    sp: number,
                    size: number,
                    wind: number,
                    sway: number,
                    bright: number,
                    color: readonly number[],
                    alphaMul: number,
                    reach: number,
                ): void => {
                    gl.useProgram(flakeProg.p);
                    gl.uniformMatrix4fv(uni(flakeProg, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(flakeProg, 'uCam'), f.cam);
                    gl.uniform2f(uni(flakeProg, 'uViewport'), W, H);
                    gl.uniform1f(uni(flakeProg, 'uTime'), f.time);
                    gl.uniform1f(uni(flakeProg, 'uSpeed'), sp);
                    gl.uniform1f(uni(flakeProg, 'uSize'), size);
                    gl.uniform1f(uni(flakeProg, 'uWind'), wind);
                    gl.uniform1f(uni(flakeProg, 'uDrift'), f.snow ? f.snow.drift : 0);
                    gl.uniform1f(uni(flakeProg, 'uGust'), f.snow ? f.snow.gust : 0);
                    const LG = mode === 0 && f.snow ? f.snow.glow : null;
                    gl.uniform1i(uni(flakeProg, 'uLampN'), LG ? LG.n : 0);
                    gl.uniform3fv(uni(flakeProg, 'uLampCol'), LG ? LG.color : [0, 0, 0]);
                    if (LG) {
                        gl.uniform1f(uni(flakeProg, 'uLampStart'), LG.start);
                        gl.uniform1f(uni(flakeProg, 'uLampGap'), LG.gap);
                        gl.uniform1f(uni(flakeProg, 'uLampZ'), LG.z);
                        gl.uniform1f(uni(flakeProg, 'uLampR'), LG.r);
                        gl.uniform1f(uni(flakeProg, 'uLampGlow'), LG.amount);
                        gl.uniform2f(uni(flakeProg, 'uLampSides'), LG.sides[0], LG.sides[1]);
                    }
                    gl.uniform1f(uni(flakeProg, 'uSway'), sway);
                    gl.uniform1f(uni(flakeProg, 'uBright'), bright);
                    gl.uniform1i(uni(flakeProg, 'uMode'), mode);
                    gl.uniform2f(uni(flakeProg, 'uOut'), f.box.o[0], f.box.o[1]);
                    gl.uniform2f(uni(flakeProg, 'uLat'), f.box.l[0], f.box.l[1]);
                    gl.uniform4f(uni(flakeProg, 'uRange'), f.box.wall, reachEnd(reach || 5000), f.box.u[0], f.box.u[1]);
                    gl.uniform2f(uni(flakeProg, 'uZ'), f.box.z[0], f.box.z[1]);
                    gl.uniform3fv(uni(flakeProg, 'uRoomMin'), f.box.roomMin);
                    gl.uniform3fv(uni(flakeProg, 'uRoomMax'), f.box.roomMax);
                    gl.uniform3fv(uni(flakeProg, 'uColor'), color);
                    gl.uniform1f(uni(flakeProg, 'uAlphaMul'), alphaMul);
                    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
                };
                if (f.snow && f.snow.flakes > 0)
                    flakes(0, f.snow.flakes, 160 * f.snow.speed, f.snow.size, f.snow.wind, f.snow.sway, f.snow.bright, f.snow.color, 1, f.snow.reach);
                if (f.snowIn)
                    flakes(2, f.snowIn.n, 160 * f.snowIn.speed, f.snowIn.size, f.snowIn.wind, f.snowIn.sway, f.snowIn.bright, f.snowIn.color, 0.8, 0);
                if (f.motes && f.motes.n > 0) flakes(1, f.motes.n, 0, 1, 0, 0, f.motes.bright, f.motes.color, 0.25, 0);
                gl.disable(gl.DEPTH_TEST);
                // 5. the waiting room, the launch lift, while the game searches (26d step 10), last, over everything but the tank and its
                // platform
                if (depthOk && f.room && roomProg) {
                    const Rm = f.room;
                    const pr = roomProg;
                    gl.bindVertexArray(vao);
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                    gl.bindTexture(gl.TEXTURE_2D, depthTex);
                    gl.bindSampler(UNIT, null);
                    gl.useProgram(pr.p);
                    depthUniforms(pr, f, W, H);
                    roomStage(pr, Rm);
                }
                // 6. the lobby equip show (31c2), last: its light on the hangar (multiplied), then the picture copied (the tank's own light
                // and shade for its light form) and the tank's light, the beam and the rest over it
                if (depthOk && f.equip && equipProg) {
                    const E = f.equip;
                    const pr = equipProg;
                    const off = f.offset;
                    const R = E.rings;
                    const setUp = (): void => {
                        gl.bindVertexArray(vao);
                        gl.activeTexture(gl.TEXTURE0 + UNIT);
                        gl.bindTexture(gl.TEXTURE_2D, depthTex);
                        gl.bindSampler(UNIT, null);
                        gl.useProgram(pr.p);
                        depthUniforms(pr, f, W, H);
                        gl.uniform3f(uni(pr, 'uC'), R.centre[0] + off[0], R.centre[1] + off[1], R.centre[2] + off[2]);
                        gl.uniform2f(uni(pr, 'uRims'), R.plate, R.band);
                        gl.uniform4f(uni(pr, 'uLR'), R.lamp[0] + off[0], R.lamp[1] + off[1], R.lamp[2] + off[2], R.lamp[3]);
                        gl.uniform4f(uni(pr, 'uB'), E.b[0] + off[2], E.b[1], E.b[2], E.b[3]);
                        gl.uniform4fv(uni(pr, 'uE'), E.e);
                        gl.uniform4fv(uni(pr, 'uL'), E.l);
                        gl.uniform4fv(uni(pr, 'uK'), E.k);
                        gl.uniform4f(uni(pr, 'uO'), E.o[0], E.o[1] + off[2], E.o[2], E.o[3]);
                        gl.uniform4fv(uni(pr, 'uDrone'), E.drone);
                        gl.uniform1i(uni(pr, 'uCol'), PANO);
                    };
                    setUp();
                    gl.uniform1i(uni(pr, 'uMode'), 0);
                    gl.uniform1f(uni(pr, 'uHasCol'), 0);
                    gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                    const hasCol = st.draw === null && copyColour(W, H);
                    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, st.draw);
                    gl.viewport(0, 0, W, H);
                    setUp();
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, hasCol ? colTex : null);
                    gl.bindSampler(PANO, null);
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                    gl.uniform1i(uni(pr, 'uMode'), 1);
                    gl.uniform1f(uni(pr, 'uHasCol'), hasCol ? 1 : 0);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                }
            } finally {
                restore(st);
            }
        }

        // The New Year 2027 square's own stages (46a step 2b on), over the game's picture: the day's light and sky (2i), the dark
        // windows' glass (2g), the snow on the
        // ground (2c), read from copies of the game's depth and picture made first (only when the game draws straight to the canvas, as
        // draw's depth stages), the street lamps' light on what is round them (2e), the lit windows' light (2g), the festive lights
        // (2f), the glow round the lit windows (2g), the night sky (2h), the fog (2d) and the lamps' halos over it, all from the same depth copy, then
        // the falling snow, hidden behind the houses by the game's depth still in place, and last the battle search's lift. The game's GL state is saved and put back as in
        // draw.
        function drawSquare(f: KaspLobbySquareFrame): void {
            if (gl.isContextLost()) return;
            if (!invert4(f.vp, inv)) return;
            const st = save();
            try {
                const W = gl.drawingBufferWidth;
                const H = gl.drawingBufferHeight;
                for (const [c] of st.caps) gl.disable(c);
                gl.viewport(0, 0, W, H);
                const G = f.ground;
                const F = f.fog;
                const M = f.lamps;
                const T = f.festive;
                const TP = sqTwinkleProg;
                const Wn = f.windows;
                const Sk = f.sky;
                const Dy = f.day;
                const depth =
                    (G !== null ||
                        F !== null ||
                        M !== null ||
                        (T.length > 0 && TP !== null) ||
                        (Wn !== null && Wn.n > 0) ||
                        (Sk !== null && sqSkyProg !== null) ||
                        (Dy !== null && sqDayProg !== null) ||
                        (f.room !== null && roomProg !== null)) &&
                    st.draw === null &&
                    !depthBroken &&
                    copyDepth(W, H);
                // the picture's colour copy, made once a frame by the first stage that reads it
                let copied: boolean | null = null;
                const colour = (): boolean => (copied ??= copyColour(W, H));
                // a full-picture stage reading the depth copy: drawn to the canvas, over what is there, the depth helper's uniforms set
                // with no door on the square (everything counts as outside)
                const overPicture = (pr: Program): void => {
                    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
                    gl.viewport(0, 0, W, H);
                    gl.bindVertexArray(vao);
                    gl.useProgram(pr.p);
                    gl.activeTexture(gl.TEXTURE0 + UNIT);
                    gl.bindTexture(gl.TEXTURE_2D, depthTex);
                    gl.bindSampler(UNIT, null);
                    gl.uniform1i(uni(pr, 'uDepth'), UNIT);
                    gl.uniformMatrix4fv(uni(pr, 'uInv'), false, inv);
                    gl.uniform3fv(uni(pr, 'uCam'), f.cam);
                    gl.uniform2f(uni(pr, 'uViewport'), W, H);
                    gl.uniform1f(uni(pr, 'uWall'), -1e6);
                    gl.uniform2f(uni(pr, 'uOut'), 1, 0);
                    gl.uniform1f(uni(pr, 'uDoorIn'), 1);
                    gl.uniform1f(uni(pr, 'uDoorOut'), 1);
                    gl.disable(gl.DEPTH_TEST);
                    gl.depthMask(false);
                    gl.colorMask(true, true, true, false);
                    gl.enable(gl.BLEND);
                    gl.blendEquation(gl.FUNC_ADD);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                };
                // the lamps' stage: 0 = their light on what is round them (the picture times it, added), 1 = their halos (added)
                const lamps = (mode: number): void => {
                    if (M === null || !depth) return;
                    const pr = sqLampProg;
                    overPicture(pr);
                    const K = M.look;
                    const n = Math.min(4, Math.floor(M.at.length / 3));
                    const at = new Float32Array(12);
                    at.set(M.at.slice(0, n * 3));
                    gl.uniform3fv(uni(pr, 'uLamp'), at);
                    gl.uniform1i(uni(pr, 'uLampN'), n);
                    gl.uniform1i(uni(pr, 'uMode'), mode);
                    gl.uniform3fv(uni(pr, 'uCol'), K.color);
                    gl.uniform1f(uni(pr, 'uPool'), K.pool);
                    gl.uniform1f(uni(pr, 'uPoolR'), K.poolReach);
                    gl.uniform1f(uni(pr, 'uFace'), K.face);
                    gl.uniform1f(uni(pr, 'uHalo'), K.halo);
                    gl.uniform1f(uni(pr, 'uHaloR'), K.haloSize);
                    gl.uniform1f(uni(pr, 'uTail'), K.tail);
                    gl.uniform1f(uni(pr, 'uTailR'), K.tailReach);
                    gl.uniform1f(uni(pr, 'uFogGlow'), 1 + K.fogGlow * M.fog);
                    gl.uniform1f(uni(pr, 'uMargin'), K.margin);
                    const T = M.tank;
                    gl.uniform4f(uni(pr, 'uTank'), T[0] ?? 0, T[1] ?? 0, T[2] ?? 0, T.length >= 3 ? 1 : 0);
                    gl.uniform4f(uni(pr, 'uTankK'), K.tank, K.tankZone, K.tankEdge, K.tankFrom);
                    gl.uniform1f(uni(pr, 'uTankRise'), K.tankRise);
                    if (mode === 0) gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                };
                // the lit windows (2g): 0 = the dark ones' glass, 1 = the glow round the lit ones (quads over each window), 2 = their
                // light on what is in front of them (full picture); 16 windows a draw
                const windows = (mode: number): void => {
                    if (Wn === null || Wn.n === 0 || !depth) return;
                    const K = Wn.look;
                    const D = Wn.data;
                    if (mode === 0 && ![...Array(Wn.n).keys()].some((i) => (D[i * 16 + 3] ?? 1) < 0.998)) return;
                    if ((mode === 1 && K.glow <= 0) || (mode === 2 && K.spill <= 0)) return;
                    const pr = mode === 2 ? sqSpillProg : sqWindowProg;
                    if (pr === null) return;
                    const hasCol = mode === 0 ? colour() : false;
                    overPicture(pr);
                    const one = (name: string, v: number): void => gl.uniform1f(uni(pr, name), v);
                    gl.uniform3fv(uni(pr, 'uCol'), K.color);
                    if (mode === 2) {
                        one('uSpill', K.spill);
                        one('uAhead', K.ahead);
                        one('uDown', K.down);
                        one('uReach', K.reach);
                        one('uSpread', K.spread);
                        one('uSoft', K.soft);
                        one('uFace', K.face);
                        gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                    } else {
                        gl.activeTexture(gl.TEXTURE0 + PANO);
                        gl.bindTexture(gl.TEXTURE_2D, hasCol ? colTex : null);
                        gl.bindSampler(PANO, null);
                        gl.uniform1i(uni(pr, 'uColTex'), PANO);
                        one('uHasCol', hasCol ? 1 : 0);
                        gl.uniformMatrix4fv(uni(pr, 'uVP'), false, f.vp);
                        gl.uniform1i(uni(pr, 'uMode'), mode);
                        one('uGrow', mode === 1 ? K.glowSize * 3 : 0);
                        one('uEdge', K.edge);
                        one('uMaskFrom', K.maskFrom);
                        one('uMaskSoft', K.maskSoft);
                        one('uWarmth', K.warmth);
                        gl.uniform3fv(uni(pr, 'uOff'), K.offColor.map((c) => c * K.dim));
                        one('uGlow', K.glow);
                        one('uGlowR', K.glowSize);
                        one('uGlass', mode === 0 ? K.glass : 0);
                        one('uSheen', K.sheen);
                        one('uSheenW', K.sheenWidth);
                        one('uSheenAt', K.sheenAt);
                        one('uInside', K.inside);
                        gl.uniform3fv(uni(pr, 'uGTop'), K.glassTop);
                        gl.uniform3fv(uni(pr, 'uGLow'), K.glassLow);
                        // the dark glass: by day replaced by the daylight glass (mixed over), at night the picture times its dark tint
                        if (mode === 0 && K.glass > 0) gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                        else if (mode === 0) gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.ONE);
                        else gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                    }
                    for (let b = 0; b < Wn.n; b += 16) {
                        const count = Math.min(16, Wn.n - b);
                        gl.uniform4fv(uni(pr, 'uWin'), D.subarray(b * 16, (b + count) * 16));
                        if (mode === 2) {
                            gl.uniform1i(uni(pr, 'uWinN'), count);
                            gl.drawArrays(gl.TRIANGLES, 0, 3);
                        } else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
                    }
                };
                // the night sky (2h): 0 = the painted stars' twinkle (the picture times it, added), 1 = our stars, the moon's glow and
                // the shooting star (added)
                const skyStage = (mode: number): void => {
                    const pr = sqSkyProg;
                    if (Sk === null || pr === null || !depth) return;
                    const St = Sk.stars;
                    const Mo = Sk.moon;
                    const Me = Sk.meteor;
                    if (mode === 0 && (St === null || St.painted <= 0)) return;
                    if (mode === 1 && (St === null || St.stars <= 0) && (Mo === null || Sk.moons.length < 4) && Me === null) return;
                    const hasCol = colour();
                    overPicture(pr);
                    const one = (name: string, v: number): void => gl.uniform1f(uni(pr, name), v);
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, hasCol ? colTex : null);
                    gl.bindSampler(PANO, null);
                    gl.uniform1i(uni(pr, 'uColTex'), PANO);
                    one('uHasCol', hasCol ? 1 : 0);
                    one('uTime', f.time);
                    one('uSkyAt', Sk.skyAt);
                    gl.uniform1i(uni(pr, 'uMode'), mode);
                    one('uStars', St !== null ? St.stars : 0);
                    if (St !== null) {
                        one('uCells', St.cells);
                        one('uShare', St.share);
                        one('uSharp', St.sharp);
                        one('uHaloS', St.halo);
                        one('uTw', St.twinkle);
                        one('uTwSpeed', St.speed);
                        one('uDarkBelow', St.darkBelow);
                        one('uDarkSoft', St.darkSoft);
                        one('uLow', St.low);
                        gl.uniform3fv(uni(pr, 'uStarCol'), St.color);
                        one('uPainted', St.painted);
                        one('uPaintFrom', St.paintedFrom);
                        one('uPaintRing', St.paintedRing);
                        one('uPaintSpeed', St.paintedSpeed);
                    }
                    const n = Mo !== null ? Math.min(3, Math.floor(Sk.moons.length / 4)) : 0;
                    gl.uniform1i(uni(pr, 'uMoonN'), n);
                    if (Mo !== null && n > 0) {
                        gl.uniform4fv(uni(pr, 'uMoon'), Sk.moons.subarray(0, n * 4));
                        one('uMoonGlow', Mo.glow);
                        one('uMoonSize', Mo.size);
                        one('uMoonHalo', Mo.halo);
                        one('uMoonHaloSize', Mo.haloSize);
                        one('uMoonOver', Mo.over);
                        gl.uniform3fv(uni(pr, 'uMoonCol'), Mo.color);
                    }
                    one('uMetB', Me !== null ? Me.bright : 0);
                    if (Me !== null) {
                        gl.uniform4f(uni(pr, 'uMet'), Me.a[0] ?? 0, Me.a[1] ?? 0, Me.b[0] ?? 0, Me.b[1] ?? 0);
                        one('uMetT', Me.t);
                        one('uMetLen', Me.length);
                        one('uMetW', Me.width);
                        gl.uniform3fv(uni(pr, 'uMetCol'), Me.color);
                    }
                    if (mode === 0) gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE, gl.ZERO, gl.ONE);
                    else gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                };
                // the day (2i): first of all, from the colour copy of the game's own picture: 1 = the day light on everything but the
                // sky, 0 = the day sky (its picture made a texture once) and its clouds
                const DP = sqDayProg;
                if (Dy !== null && DP !== null && depth) {
                    const K = Dy.look;
                    const one = (name: string, v: number): void => gl.uniform1f(uni(DP, name), v);
                    const hasCol = colour();
                    if (hasCol) {
                        overPicture(DP);
                        gl.activeTexture(gl.TEXTURE0 + PANO);
                        gl.bindTexture(gl.TEXTURE_2D, colTex);
                        gl.bindSampler(PANO, null);
                        gl.uniform1i(uni(DP, 'uTex'), PANO);
                        gl.uniform1i(uni(DP, 'uMode'), 1);
                        one('uSkyAt', Dy.skyAt);
                        one('uBright', K.bright);
                        one('uContrast', K.contrast);
                        one('uSat', K.sat);
                        one('uLift', K.lift);
                        gl.uniform3fv(uni(DP, 'uTint'), K.tint);
                        gl.blendFuncSeparate(gl.ONE, gl.ZERO, gl.ZERO, gl.ONE);
                        gl.drawArrays(gl.TRIANGLES, 0, 3);
                    }
                    const n = Math.min(6, Math.floor(Dy.tris.length / 20));
                    const tex = Dy.pic !== null && n > 0 ? uploadPicture(Dy.pic) : null;
                    overPicture(DP);
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, tex);
                    gl.bindSampler(PANO, null);
                    gl.uniform1i(uni(DP, 'uTex'), PANO);
                    gl.uniform1i(uni(DP, 'uMode'), 0);
                    one('uHasTex', tex !== null ? 1 : 0);
                    gl.uniform1i(uni(DP, 'uTriN'), n);
                    if (n > 0) gl.uniform4fv(uni(DP, 'uTri'), Dy.tris.subarray(0, n * 20));
                    one('uSkyAt', Dy.skyAt);
                    one('uSky', K.sky);
                    one('uSkyBright', K.skyBright);
                    one('uTime', f.time);
                    one('uClouds', K.clouds);
                    one('uCover', K.cover);
                    one('uCloudSize', K.cloudSize);
                    one('uCloudSpeed', K.cloudSpeed);
                    one('uCloudLow', K.cloudLow);
                    one('uCloudHigh', K.cloudHigh);
                    gl.uniform3fv(uni(DP, 'uCloudCol'), K.cloudColor);
                    gl.uniform3fv(uni(DP, 'uCloudShade'), K.cloudShade);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                }
                // first, so its colour copy is the game's own picture
                windows(0);
                // the lamps' glass globes drawn unlit (by day), over the day light, their white read from the same copy
                const GP = sqGlobeProg;
                if (M !== null && GP !== null && depth && M.globes.length >= 4 && M.look.globe > 0) {
                    const K = M.look;
                    const hasCol = colour();
                    overPicture(GP);
                    const one = (name: string, v: number): void => gl.uniform1f(uni(GP, name), v);
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, hasCol ? colTex : null);
                    gl.bindSampler(PANO, null);
                    gl.uniform1i(uni(GP, 'uColTex'), PANO);
                    one('uHasCol', hasCol ? 1 : 0);
                    gl.uniformMatrix4fv(uni(GP, 'uVP'), false, f.vp);
                    one('uAmt', K.globe);
                    one('uEdge', K.globeEdge);
                    one('uMask', K.globeMask);
                    one('uSoft', K.globeSoft);
                    one('uRim', K.globeRim);
                    one('uShine', K.globeShine);
                    one('uSharp', K.globeSharp);
                    gl.uniform3fv(uni(GP, 'uLit'), K.globeLit);
                    gl.uniform3fv(uni(GP, 'uShade'), K.globeShade);
                    gl.uniform3fv(uni(GP, 'uRimCol'), K.globeRimColor);
                    const count = Math.min(4, Math.floor(M.globes.length / 4));
                    gl.uniform4fv(uni(GP, 'uGlobe'), M.globes.slice(0, count * 4));
                    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
                }
                if (G !== null && depth) {
                    const hasCol = colour();
                    const pr = sqGroundProg;
                    overPicture(pr);
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, hasCol ? colTex : null);
                    gl.bindSampler(PANO, null);
                    gl.uniform1i(uni(pr, 'uCol'), PANO);
                    gl.uniform1f(uni(pr, 'uHasCol'), hasCol ? 1 : 0);
                    gl.uniform1f(uni(pr, 'uTime'), f.time);
                    const K = G.look;
                    const one = (name: string, v: number): void => gl.uniform1f(uni(pr, name), v);
                    one('uSpark', K.sparkle);
                    one('uSize', K.size);
                    one('uLevel', K.level);
                    one('uUp', K.up);
                    one('uSnowSat', K.snowSat);
                    one('uWarm', K.warm);
                    one('uCell', K.cell);
                    one('uChance', K.chance);
                    one('uSharp', K.sharp);
                    one('uHalo', K.halo);
                    one('uRate', K.rate);
                    one('uTurn', K.turn);
                    gl.uniform3fv(uni(pr, 'uSparkCol'), K.sparkCol);
                    one('uIce', K.ice);
                    one('uIceSize', K.iceSize);
                    one('uIceRate', K.iceRate);
                    one('uIceSat', K.iceSat);
                    one('uBlue', K.blue);
                    gl.uniform3fv(uni(pr, 'uIceCol'), K.iceCol);
                    gl.uniform2f(uni(pr, 'uFade'), K.fadeFrom, K.fadeTo);
                    one('uLoose', G.loose);
                    one('uHeight', K.height);
                    one('uFall', K.fall);
                    one('uStreak', K.streak);
                    one('uWisp', K.wisp);
                    one('uGap', K.gap);
                    one('uChurn', K.churn);
                    gl.uniform3fv(uni(pr, 'uSnowCol'), K.snowCol);
                    one('uDrift', G.drift);
                    one('uFloor', G.floor);
                    one('uPix', (2 * G.tanV) / Math.max(1, H));
                    gl.uniform2f(uni(pr, 'uLat'), G.l[0], G.l[1]);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                }
                lamps(0);
                windows(2);
                if (T.length > 0 && TP !== null && depth) {
                    const hasCol = colour();
                    const pr = TP;
                    overPicture(pr);
                    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
                    gl.activeTexture(gl.TEXTURE0 + PANO);
                    gl.bindTexture(gl.TEXTURE_2D, hasCol ? colTex : null);
                    gl.bindSampler(PANO, null);
                    gl.uniform1i(uni(pr, 'uColTex'), PANO);
                    gl.uniform1f(uni(pr, 'uHasCol'), hasCol ? 1 : 0);
                    gl.uniformMatrix4fv(uni(pr, 'uVP'), false, f.vp);
                    gl.uniform1f(uni(pr, 'uTime'), f.time);
                    T.forEach(({ look: K, pts }, kind) => {
                        const one = (name: string, v: number): void => gl.uniform1f(uni(pr, name), v);
                        one('uGlow', K.glow);
                        one('uSize', K.size);
                        one('uMinPx', K.minPx);
                        one('uCore', K.core);
                        one('uHalo', K.halo);
                        one('uHaloSoft', K.haloSoft);
                        one('uSpeed', K.speed);
                        one('uSpread', K.spread);
                        one('uSharp', K.sharp);
                        one('uSteady', K.steady);
                        one('uOwn', K.own);
                        one('uSat', K.sat);
                        one('uMargin', K.margin);
                        gl.uniform3fv(uni(pr, 'uColor'), K.color);
                        const n = Math.floor(pts.length / 4);
                        for (let b = 0; b < n; b += 128) {
                            const count = Math.min(128, n - b);
                            gl.uniform4fv(uni(pr, 'uPts'), pts.subarray(b * 4, (b + count) * 4));
                            gl.uniform1i(uni(pr, 'uBase'), kind * 65536 + b);
                            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
                        }
                    });
                }
                windows(1);
                skyStage(0);
                skyStage(1);
                if (F !== null && depth) {
                    const pr = sqFogProg;
                    overPicture(pr);
                    const K = F.look;
                    const one = (name: string, v: number): void => gl.uniform1f(uni(pr, name), v);
                    one('uTime', f.time);
                    one('uFloor', F.floor);
                    one('uEnd', K.reach);
                    one('uSkyAt', K.skyAt);
                    one('uSky', K.sky);
                    one('uLumps', K.lumps);
                    one('uLumpSize', K.lumpSize);
                    one('uDrift', K.drift);
                    one('uChurn', K.churn);
                    gl.uniform3f(uni(pr, 'uLow'), K.amount, K.from, K.height);
                    gl.uniform3f(uni(pr, 'uHaze'), K.haze, K.hazeFrom, K.hazeHeight);
                    gl.uniform3fv(uni(pr, 'uLowCol'), K.color);
                    gl.uniform3fv(uni(pr, 'uHazeCol'), K.hazeColor);
                    gl.uniform2f(uni(pr, 'uLat'), F.l[0], F.l[1]);
                    gl.drawArrays(gl.TRIANGLES, 0, 3);
                }
                lamps(1);
                gl.enable(gl.DEPTH_TEST);
                gl.depthFunc(gl.LEQUAL);
                gl.depthMask(false);
                gl.colorMask(true, true, true, false);
                gl.enable(gl.BLEND);
                gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
                gl.bindVertexArray(vao);
                const S = f.snow;
                if (S !== null && S.n > 0) {
                    const pr = sqFlakeProg;
                    gl.useProgram(pr.p);
                    gl.uniformMatrix4fv(uni(pr, 'uVP'), false, f.vp);
                    gl.uniform3fv(uni(pr, 'uCam'), f.cam);
                    gl.uniform3fv(uni(pr, 'uEye'), S.eye);
                    gl.uniform2f(uni(pr, 'uViewport'), W, H);
                    gl.uniform2f(uni(pr, 'uOut'), S.o[0], S.o[1]);
                    gl.uniform2f(uni(pr, 'uLat'), S.l[0], S.l[1]);
                    gl.uniform2f(uni(pr, 'uTan'), S.tan[0], S.tan[1]);
                    gl.uniform2f(uni(pr, 'uZ'), S.ground, S.top);
                    gl.uniform1f(uni(pr, 'uTime'), f.time);
                    gl.uniform1f(uni(pr, 'uSpeed'), S.speed);
                    gl.uniform1f(uni(pr, 'uSize'), S.size);
                    gl.uniform1f(uni(pr, 'uSway'), S.sway);
                    gl.uniform1f(uni(pr, 'uBright'), S.bright);
                    gl.uniform1f(uni(pr, 'uDrift'), S.drift);
                    gl.uniform1f(uni(pr, 'uGust'), S.gust);
                    gl.uniform1f(uni(pr, 'uReach'), S.reach);
                    const K = S.shape;
                    gl.uniform1f(uni(pr, 'uStart'), K.start);
                    gl.uniform1f(uni(pr, 'uSpread'), K.spread);
                    gl.uniform1f(uni(pr, 'uSpill'), K.spill);
                    gl.uniform2f(uni(pr, 'uNear'), K.nearFrom, K.nearTo);
                    gl.uniform3f(uni(pr, 'uClose'), K.close, K.closeGrow, K.closeDim);
                    gl.uniform1f(uni(pr, 'uFar'), K.far);
                    gl.uniform2f(uni(pr, 'uSizes'), K.small, K.big);
                    gl.uniform1f(uni(pr, 'uSwirl'), K.swirl);
                    gl.uniform1f(uni(pr, 'uFlicker'), K.flicker);
                    gl.uniform3fv(uni(pr, 'uColor'), K.color);
                    const lampN = M !== null ? Math.min(4, Math.floor(M.at.length / 3)) : 0;
                    const lampAt = new Float32Array(12);
                    if (M !== null) lampAt.set(M.at.slice(0, lampN * 3));
                    gl.uniform3fv(uni(pr, 'uLamp'), lampAt);
                    gl.uniform1i(uni(pr, 'uLampN'), lampN);
                    gl.uniform1f(uni(pr, 'uLampR'), M !== null ? M.look.flakeReach : 0);
                    gl.uniform1f(uni(pr, 'uLampGlow'), M !== null ? M.look.flakes : 0);
                    if (M !== null) gl.uniform3fv(uni(pr, 'uLampCol'), M.look.color);
                    else gl.uniform3f(uni(pr, 'uLampCol'), 0, 0, 0);
                    gl.uniform1f(uni(pr, 'uAlphaMul'), 1);
                    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.n);
                }
                // the battle search's lift (as on the normal hangar), last, over everything but the tank and the drone
                const RP = roomProg;
                if (f.room !== null && RP !== null && depth) {
                    overPicture(RP);
                    roomStage(RP, f.room);
                }
            } finally {
                restore(st);
            }
        }

        function dispose(): void {
            unwrap();
            if (gl.isContextLost()) return;
            for (const p of programs) gl.deleteProgram(p);
            // put away before ready() checked them (an early one on a context the lobby does not draw on): their shaders too
            for (const x of pending) {
                gl.deleteShader(x.vs);
                gl.deleteShader(x.fs);
            }
            pending.length = 0;
            gl.deleteVertexArray(vao);
            if (depthTex !== null) gl.deleteTexture(depthTex);
            if (depthFbo !== null) gl.deleteFramebuffer(depthFbo);
            if (colTex !== null) gl.deleteTexture(colTex);
            if (colFbo !== null) gl.deleteFramebuffer(colFbo);
            if (mirTex !== null) gl.deleteTexture(mirTex);
            if (mirFbo !== null) gl.deleteFramebuffer(mirFbo);
            if (mirRb !== null) gl.deleteRenderbuffer(mirRb);
            for (const list of pieceCache.values()) for (const p of list) gl.deleteVertexArray(p.vao);
            if (sheet !== null) gl.deleteVertexArray(sheet);
            for (const b of pieceBufs) gl.deleteBuffer(b);
            // (the bolt's texture is in picTex too)
            for (const t of picTex.values()) gl.deleteTexture(t);
            for (const m of groundMaps.values()) gl.deleteTexture(m.tex);
        }

        return { ready, draw, drawSquare, dispose, siren: () => ({ program: sirenState, drawn: sirenDrawn }) };
    }

    // The Halloween hangar's lamp heads (its room0 faces round the four ring lamp spots) and their light cones (transp1), as the probe's
    // ensureLampFixtures (v1.20): the owner's "Halloween lamps", lit over the standard ring lamps at night.
    async function loadFixtures(base: string, lamps: ReadonlyArray<readonly number[]>): Promise<KaspLobbyAsset> {
        const spots = lamps.length > 0 ? lamps : [[100, 207, 403], [-104, 207, 403], [100, -205, 403], [-104, -205, 403]];
        const keep: Keep = (name, c) => name !== 'room0' || spots.some((l) => Math.hypot(c[0] - l[0], c[1] - l[1]) < 75 && Math.abs(c[2] - l[2] - 7) < 40);
        const model = await sharedModel(base + 'halloween2024-object.3ds');
        const batches = batchesOf(model, ['room0', 'transp1'], (pic) => base + 'halloween2024-' + encodeURIComponent(pic), keep);
        return { key: 'halloween-lamps', batches, pics: await pictures(batches) };
    }

    // A seasonal outside (26k, the probe's ensureSeason): the season hangar's sky, town and its mist pieces; its ground just outside the
    // door for the floor blend (the town's flat, upward faces near the ground: no trees, no roofs); and, as its sky picture is one flat
    // sheet that ends where the game's own camera stops looking, a mirrored copy at each end that carries the sheet on seamlessly.
    async function loadSeason(base: string, season: string): Promise<KaspLobbySeason> {
        const fileOf = (pic: string): string => base + season + '-' + encodeURIComponent(pic);
        const model = await sharedModel(base + season + '-object.3ds');
        const batches = batchesOf(model, ['Sky0', 'bg0', 'transp2', 'transp3'], fileOf);
        const pics = await pictures(batches);
        const ground: KaspLobbyAsset = {
            key: season + ':ground',
            batches: batchesOf(model, ['bg0'], fileOf, (_name, _c, n, zTop) => zTop < 160 && Math.abs(n[2]) > 0.6).filter((b) => b.mode !== 2),
            pics,
        };
        const skyCopies: KaspLobbyAsset[] = [];
        const skyB = batches.filter((b) => b.name === 'Sky0');
        if (skyB.length > 0) {
            const xy: Array<[number, number]> = [];
            for (const b of skyB) for (let i = 0; i < b.pos.length; i += 3) xy.push([b.pos[i], b.pos[i + 1]]);
            let A = xy[0];
            let B = xy[0];
            let far = -1;
            for (const Pt of xy)
                for (const Q of xy) {
                    const d = Math.hypot(Pt[0] - Q[0], Pt[1] - Q[1]);
                    if (d > far) {
                        far = d;
                        A = Pt;
                        B = Q;
                    }
                }
            for (const [E, O] of [
                [A, B],
                [B, A],
            ]) {
                const len = Math.hypot(E[0] - O[0], E[1] - O[1]) || 1;
                const nx = (E[0] - O[0]) / len;
                const ny = (E[1] - O[1]) / len;
                const k = 2 * (E[0] * nx + E[1] * ny);
                skyCopies.push({
                    key: season + ':sky-mirror-' + skyCopies.length,
                    batches: skyB,
                    pics,
                    xr: [1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny],
                    xs: 1,
                    xt: [k * nx, k * ny, 0],
                });
            }
        }
        return { asset: { key: season, batches, pics, skyCopies }, ground };
    }
    // The Halloween hangar's pumpkins (26k, the probe's ensureHwPumpkins: its "pumpkins" piece, at its own places round the floor) and a
    // candle in each (the middle of each pumpkin, grouped from its faces; small leftover bits are skipped).
    async function loadPumpkins(base: string): Promise<KaspLobbyPumpkins> {
        const model = await sharedModel(base + 'halloween2024-object.3ds');
        const batches = batchesOf(model, ['pumpkins'], (pic) => base + 'halloween2024-' + encodeURIComponent(pic));
        const asset: KaspLobbyAsset = { key: 'halloween-pumpkins', batches, pics: await pictures(batches) };
        const groups: Array<{ s: number[]; n: number; lo: number; hi: number }> = [];
        for (const b of batches) {
            const Ps = b.pos;
            for (let t = 0; t < Ps.length / 9; t++) {
                const c = [0, 1, 2].map((k) => (Ps[t * 9 + k] + Ps[t * 9 + 3 + k] + Ps[t * 9 + 6 + k]) / 3);
                let g = groups.find((q) => Math.hypot(q.s[0] / q.n - c[0], q.s[1] / q.n - c[1]) < 90);
                if (g === undefined) {
                    g = { s: [0, 0, 0], n: 0, lo: 1e9, hi: -1e9 };
                    groups.push(g);
                }
                for (let k = 0; k < 3; k++) g.s[k] += c[k];
                g.n++;
                g.lo = Math.min(g.lo, c[2]);
                g.hi = Math.max(g.hi, c[2]);
            }
        }
        const candles = groups.filter((g) => g.n >= 20 && g.hi - g.lo > 40).map((g) => [g.s[0] / g.n, g.s[1] / g.n, g.lo + (g.hi - g.lo) * 0.45]);
        return { asset, candles };
    }

    // The Christmas hangar's two trees (26l, the probe's ensureXmTree: its Pine and Pine_Big, made round the middle of its room, so the
    // look moves the one it uses to the tree's spot) and how far each reaches.
    async function loadTrees(base: string): Promise<KaspLobbyTrees> {
        const model = await sharedModel(base + 'newyear2025-object.3ds');
        const fileOf = (pic: string): string => base + 'newyear2025-' + encodeURIComponent(pic);
        const piece = async (key: string, name: string): Promise<KaspLobbyAsset> => {
            const batches = batchesOf(model, [name], fileOf);
            return { key, batches, pics: await pictures(batches) };
        };
        const boundsOf = (a: KaspLobbyAsset): KaspLobbyBounds => {
            const lo = [1e9, 1e9, 1e9];
            const hi = [-1e9, -1e9, -1e9];
            for (const b of a.batches)
                for (let i = 0; i < b.pos.length; i += 3)
                    for (let k = 0; k < 3; k++) {
                        lo[k] = Math.min(lo[k], b.pos[i + k]);
                        hi[k] = Math.max(hi[k], b.pos[i + k]);
                    }
            return { lo, hi };
        };
        const [pine, pineBig] = await Promise.all([piece('xmas-pine', 'Pine'), piece('xmas-pine-big', 'Pine_Big')]);
        return { pine, pineBig, bounds: { pine: boundsOf(pine), pineBig: boundsOf(pineBig) } };
    }

    // The Christmas hangar's own fireplace (26l, the probe's v1.88 ensureXmFire): the pieces of its room (vertices welded at the same
    // place, faces sharing one joined) lying wholly inside one of these boxes (the New Year room's own places): the fireplace with its
    // grate, logs, stockings and mantel things, and its chimney; the log pile beside it; the rug in front. FIREPLACE_PIVOT = the
    // fireplace's back middle on the floor.
    const FIREPLACE_BOXES: Readonly<Record<'fire' | 'logs' | 'rug', ReadonlyArray<readonly [readonly number[], readonly number[]]>>> = {
        fire: [
            [[-1500, -1030, -15], [-1290, -570, 360]],
            [[-1500, -885, 280], [-1360, -710, 1075]],
        ],
        logs: [[[-1510, -1245, -5], [-1295, -980, 165]]],
        rug: [[[-1470, -1100, -12], [-930, -555, 10]]],
    };
    const FIREPLACE_PIVOT = [-1484, -798];
    // skip = boxes whose pieces are left out (a log of the pile also fits the fireplace's box; it belongs to the pile)
    function roomPieceFaces(
        room: ModelObject,
        boxes: ReadonlyArray<readonly [readonly number[], readonly number[]]>,
        skip: ReadonlyArray<readonly [readonly number[], readonly number[]]> = [],
    ): Set<number> {
        const V = room.v;
        const Fc = room.f;
        const set = new Set<number>();
        if (V === null || Fc === null) return set;
        const nF = Fc.length / 3;
        const place = new Map<string, number>();
        const weld = new Int32Array(V.length / 3);
        for (let i = 0; i < weld.length; i++) {
            const k = `${Math.round(V[i * 3] * 10)},${Math.round(V[i * 3 + 1] * 10)},${Math.round(V[i * 3 + 2] * 10)}`;
            let at = place.get(k);
            if (at === undefined) {
                at = place.size;
                place.set(k, at);
            }
            weld[i] = at;
        }
        const par = Array.from({ length: place.size }, (_, i) => i);
        const root = (x: number): number => {
            while (par[x] !== x) {
                par[x] = par[par[x]];
                x = par[x];
            }
            return x;
        };
        for (let f = 0; f < nF; f++) {
            const a = root(weld[Fc[f * 3]]);
            par[root(weld[Fc[f * 3 + 1]])] = a;
            par[root(weld[Fc[f * 3 + 2]])] = a;
        }
        const info = new Map<number, { faces: number[]; lo: number[]; hi: number[] }>();
        for (let f = 0; f < nF; f++) {
            const r = root(weld[Fc[f * 3]]);
            let p = info.get(r);
            if (p === undefined) {
                p = { faces: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
                info.set(r, p);
            }
            p.faces.push(f);
            for (let k = 0; k < 3; k++)
                for (let a = 0; a < 3; a++) {
                    const v = V[Fc[f * 3 + k] * 3 + a];
                    p.lo[a] = Math.min(p.lo[a], v);
                    p.hi[a] = Math.max(p.hi[a], v);
                }
        }
        const within = (p: { lo: number[]; hi: number[] }, list: ReadonlyArray<readonly [readonly number[], readonly number[]]>): boolean =>
            list.some(([a, b]) => p.lo.every((v, i) => v >= a[i]) && p.hi.every((v, i) => v <= b[i]));
        for (const p of info.values()) if (within(p, boxes) && !within(p, skip)) for (const f of p.faces) set.add(f);
        return set;
    }
    async function loadFireplace(base: string): Promise<KaspLobbyFireplace> {
        const model = await sharedModel(base + 'newyear2025-object.3ds');
        const fileOf = (pic: string): string => base + 'newyear2025-' + encodeURIComponent(pic);
        const room = model.objects.find((o) => o.name === 'room0');
        if (room === undefined) throw new Error('no room in the New Year model');
        const asset = async (
            key: string,
            boxes: ReadonlyArray<readonly [readonly number[], readonly number[]]>,
            skip: ReadonlyArray<readonly [readonly number[], readonly number[]]> = [],
        ): Promise<KaspLobbyAsset> => {
            const set = roomPieceFaces(room, boxes, skip);
            const only: Model = { objects: [{ ...room, groups: room.groups.map((g) => ({ ...g, faces: g.faces.filter((f) => set.has(f)) })) }], materials: model.materials };
            const batches = batchesOf(only, ['room0'], fileOf);
            return { key, batches, pics: await pictures(batches) };
        };
        const [fire, logs, rug] = await Promise.all([
            asset('xmas-fireplace', FIREPLACE_BOXES.fire, FIREPLACE_BOXES.logs),
            asset('xmas-fireplace-logs', FIREPLACE_BOXES.logs),
            asset('xmas-fireplace-rug', FIREPLACE_BOXES.rug),
        ]);
        return { fire, logs, rug, pivot: FIREPLACE_PIVOT };
    }

    return { make, loadStandard, nightPictures, loadFixtures, lensPictures, loadSky, loadSeason, loadPumpkins, loadTrees, loadFireplace };
})();
