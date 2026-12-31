// MAIN-world content script for the showroom garage (build-plan 25, see blueprint/context/garage-restyle-research.md): the garage's
// 3D looks and moves like the official skins preview page. The injector (src/injector.ts) edits the 3D tank code at start, only
// while the switch kasp_showroom is on, so that every frame a 3D tank asks window.__kaspShowroom.camera for its camera and the tank
// model asks window.__kaspShowroom.drone where to move the drone. This file defines both; they answer only while the garage is open
// (the main lobby's tank runs the same code and keeps the game's camera). It also draws the website's floor on a canvas of its own,
// put at the very back of the page (#root) when the page has loaded, and everything the screens draw stays on top: a closed studio
// room (25d1) whose floor and back wall are the website's floor exactly, its camera worked out from each garage frame's camera
// answer, so every camera move (the tab swings, the mouse drift) moves the tank and the floor together. The garage's own box lets
// it show through, live; every other screen's box paints a calm, still copy of it in the main pose with softer light, made once
// when the floor picture has loaded (styles/showroom.css). The floor is hidden in a battle. With the switch off none of the game's
// calls arrive, and this file does nothing.
// On the Turrets and Hulls tabs (25g) the camera swings round to the tank's other side, so the tank stands on the right facing left,
// and on Hulls it then closes in on the hull from the front and low down; each move eases in and out, and the screens opened from
// those tabs (Augments, Skins, Shot colour) keep the pose.
// On the Grenades screen (25f1) the game keeps the tank shown (an injector edit) and the camera turns round the turret to the
// grenade, read from the tank model the game passes in, so it finds a grenade on the right or the left side of any turret.
// On the Protection tab (25f3) the camera goes round the tank's right side to its back, easing in and out like the other moves.
// On the Supplies screen (25f4) the game keeps the tank shown (the same injector edit) and the camera faces the tank's front.
// On the Paints tab (25d1) the tank moves further left, and a drag turns the whole view round it, all the way round, and up over it
// to straight above or down to near the floor, and the mouse wheel moves it nearer or further, never through the room's walls (the
// floor's camera follows); a 360 icon under the tank and a round button that turns the view back show there (styles/showroom_paints.css).
// Nothing watches the page: no observer, no interval. Work happens only inside the frames the game draws for a 3D tank; Paints'
// pointer listeners take themselves away on the first mouse move after the garage stopped drawing, and come back with the garage.
// One small listener keeps the mouse's place on every screen (in a battle only its clicks), so the garage opens with the camera
// already at the mouse's side.
// It runs in a feature box (core/box.ts, build-plan 34f4): the game's calls go through it, camera and drone as hooks that answer null
// (the game's own camera and drone) when ours throws or the box is off, and so do its listeners. Switched off, the floor goes, the
// calm copy and the garage's mark come off and Paints ends, so the game's own background, camera and drone show.
import { GAME_CLASS, having } from '../../game_classes';
import { startBox } from '../core/box';
import { onScreen } from '../core/page_marks';
import { kaspComboAnim } from './combo_anim';

startBox('showroom', (feature) => {
    'use strict';

    const SWITCH_KEY = 'kasp_showroom';
    const LOG = '[KI-test][showroom]';
    // The game empties the page's console functions when it runs; this file runs before it.
    const warn = console.warn.bind(console);

    // The website's camera in the game's units, with the owner's final numbers (2026-11-13).
    const FOV = (22 * Math.PI) / 180;
    const DISTANCE = 1307;
    const CAMERA_UP = 416;
    const LOOK_UP = 97;
    const SIDE = 171;
    const TURN = (53.4 * Math.PI) / 180;
    // The website moves its camera 4 of its units per half screen of mouse, and draws the model at scale 0.007079.
    const MOUSE_RANGE = 4 / 0.007079;
    // 5% of the way to the mouse every frame, like the website: the game draws the garage once per screen frame.
    const EASE = 0.05;
    const IDLE_MS = 500;
    // How long after the garage's last frame the camera still answers with its pose: covers the one frame the game draws after the
    // garage closed, and is far shorter than any other screen takes to draw a 3D tank.
    const LEAVE_HOLD_MS = 100;

    // The game puts the drone at the hull plus this offset; the owner's place is right of the tank, up and towards the camera.
    const GAME_DRONE = { x: 250, y: -160, z: 70 };
    const DRONE_RIGHT = 296;
    const DRONE_UP = 70;
    const DRONE_FRONT = 20;
    // The drone's flight in and out (Drones tab, Combos screen, owner's design, build-plan 33): as the screen opens it comes straight
    // down from above the screen, slowing into its place; leaving, it goes straight up at once, speeding up. Both start while the
    // camera still turns (owner 2026-12-15: they used to wait for it to stop). Between Drones and Combos it glides to its other place
    // during the camera's turn. How long a flight takes (500 ms, then 250 ms: players asked for speed, owner 2026-12-07), and how high above its
    // place it starts.
    const DRONE_FLY_MS = 250;
    const DRONE_FLY_UP = 900;
    // The landing (owner, 2026-12-04: the stop felt hard and dry): the drone still moves at this share of a straight flight's speed
    // when it reaches its place, dips under it and bobs back, a wobble that fades. How fast it wobbles (radians per ms), how fast the
    // wobble fades, and after how long it is over. With the flight twice as fast (2026-12-07) the wobble is twice as fast too, so its
    // dip stays the same size (the dip is the arriving speed over the rate).
    const DRONE_LAND_SPEED = 0.22;
    const DRONE_BOB_RATE = 18 / 1000;
    const DRONE_BOB_FADE_MS = 125;
    const DRONE_BOB_MS = 600;
    // How high above its place the drone is, as a share of DRONE_FLY_UP, for how far its flight has gone (0 away, 1 in place):
    // coming, it slows down but still moves when it arrives (the landing's wobble carries that speed on); going, it starts still
    // and speeds up.
    const comeHeight = (p: number): number => (1 - DRONE_LAND_SPEED) * (1 - p) ** 3 + DRONE_LAND_SPEED * (1 - p);
    const goHeight = (p: number): number => (1 - p) ** 3;
    // The garage's category bar has seven items: Turrets, Hulls, Grenades, Drones and so on; read by place, so any game language
    // works. Only the garage's own bar decides: the screens opened from Turrets or Hulls have a shorter bar of their own. The lit tab
    // is page_marks.ts's mark on <html> (the one place that reads the bar, audit 2026-11-30, F-76): "main" on the main screen, the
    // lit tab's place in the bar (-1: none lit), no mark without that bar.
    const GARAGE_TAB_MARK = 'data-kasp-garage-tab';
    const TURRETS_PLACE = 0;
    const HULLS_PLACE = 1;
    const GRENADES_PLACE = 2;
    const DRONES_PLACE = 3;
    const PROTECTION_PLACE = 4;
    const SUPPLIES_PLACE = 5;
    const PAINTS_PLACE = 6;
    // the lit tab's value with the bar on the page and no tab lit
    const NO_TAB = '-1';
    // the screens page_marks.ts marks on <html> from the screen itself, and the place of each one's tab
    const SCREEN_MARKS: ReadonlyArray<readonly [string, number]> = [
        ['data-kasp-at-paints', PAINTS_PLACE],
        ['data-kasp-at-grenades', GRENADES_PLACE],
        ['data-kasp-at-drones', DRONES_PLACE],
        ['data-kasp-at-protection', PROTECTION_PLACE],
        ['data-kasp-at-supplies', SUPPLIES_PLACE],
    ];
    const TAB_READ_MS = 100;

    // The owner's numbers from the live probe (2026-11-14). On Turrets and Hulls: the camera turned to the tank's other side, pushed
    // the other way and a little further, so the tank stands on the right facing left. On Hulls, on top of that: turned more to the
    // front, closer, the camera at 0.3 of its height above the tank and looking at a lower point. Each move takes SWING_MS.
    const TURRET_POSE = { turn: (126.6 * Math.PI) / 180, side: -125, far: 1.12 };
    const HULL_POSE = { turn: (112 * Math.PI) / 180, side: -110, far: 0.9, lift: 0.3, look: 70 };
    const SWING_MS = 700;
    // The most time one frame may move a swing, so a long gap between two frames never makes it jump.
    const MAX_FRAME_MS = 50;
    // On Protection (25f3, owner 2026-11-15): the camera from behind the tank, going round the tank's right side, at the main
    // pose's distance and height, so the tank keeps its place on the left of the screen. Straight behind is -90 degrees (the
    // tank's front is +y); first the main pose mirrored (-53.4), then turned more to the rear (owner: it showed too much side).
    const REAR_POSE = { turn: (-83 * Math.PI) / 180 };
    // On Supplies (25f4, owner 2026-11-15): the camera straight in front of the tank (the tank's front is +y, so a quarter turn),
    // at the main pose's distance, height and sideways push, so the tank stays left of the column on the right.
    const FRONT_POSE = { turn: Math.PI / 2 };
    // On Paints (25d1, owner 2026-11-16; side 140 to 165 on 2026-12-17, the wider paints column covered the tank's right edge): the
    // tank further left (side) and in the middle of the screen's height (look), a sixth eased
    // move; dragging turns the whole view round the tank, as far as the player likes, PAINTS_DRAG radians a pixel, eased over
    // PAINTS_EASE_MS (the floor's camera follows the answer, so the tank, the floor and its light turn together).
    const PAINTS_POSE = { side: 165, look: 163 };
    const PAINTS_DRAG = 0.01;
    const PAINTS_EASE_MS = 70;
    // A drag up or down (owner 2026-12-02) moves the camera over the tank on a half sphere round the point it looks at, by the same
    // PAINTS_DRAG a pixel (dragging down lifts the camera, like grabbing the view): up to 88 degrees, as good as straight above (at
    // 90 the game's camera and the floor's both lose which way is up), down to PAINTS_FLOOR_GAP above the floor.
    const PAINTS_TOP = (88 * Math.PI) / 180;
    const PAINTS_FLOOR_GAP = 40;
    // The mouse wheel (owner 2026-12-02) moves the camera nearer or further along its line to the tank: its distance times the zoom,
    // from PAINTS_ZOOM_IN (nearer) to PAINTS_ZOOM_OUT (further), PAINTS_ZOOM_STEP a wheel pixel, eased over PAINTS_ZOOM_EASE_MS. The
    // sideways push grows and shrinks with it, so the tank keeps its place on the screen. Further out, the camera stops
    // PAINTS_ROOM_MARGIN (the room's units) inside the floor's room, so the walls' outside never shows.
    const PAINTS_ZOOM_IN = 0.45;
    const PAINTS_ZOOM_OUT = 1.6;
    const PAINTS_ZOOM_STEP = 0.0012;
    const PAINTS_ZOOM_EASE_MS = 120;
    const PAINTS_ROOM_MARGIN = 0.6;
    // a wheel in lines (deltaMode 1) instead of pixels
    const WHEEL_LINE_PX = 33;
    // Where a drag may start: in the garage, under the header (6.04em, the game's) and left of the paints column (9em from the
    // right edge, 34em wide since 2026-12-17 for 4 paints a row; showroom_paints.css holds the same numbers), never on one of these
    // (cards, buttons, links, fields, the paints screen's blocks and list, the tabs column, our round button).
    const HEADER_EM = 6.04;
    const PAINTS_COLUMN_RIGHT_EM = 9;
    const PAINTS_COLUMN_WIDTH_EM = 34;
    const NO_DRAG = [
        '.garage-item', 'button', 'a', 'input',
        ...[GAME_CLASS.paintHeadline, GAME_CLASS.paintFullDescription, GAME_CLASS.paintCollection, GAME_CLASS.paintCaption,
            GAME_CLASS.paintInfoBlock, GAME_CLASS.paintFavourite].map(having),
        '[class*="ListItemsComponentStyle-"]', having(GAME_CLASS.itemUpgrades), '[class*="MenuComponentStyle-"]',
        '[class*="BreadcrumbsComponentStyle-"]',
    ].join(', ');
    // On <html> while Paints is lit; styles/showroom_paints.css shows the 360 icon and the round button only then.
    const PAINTS_MARK = 'data-kasp-showroom-paints';
    const TURN_ICON_ID = 'kasp-showroom-turn';
    const TURN_BACK_ID = 'kasp-showroom-turn-back';
    const DRAGGING_ATTRIBUTE = 'data-dragging';
    const ICON_VARIABLE = '--kasp-showroom-turn-icon';

    // The Grenades screen (25f1, the owner's numbers from the live probe, 2026-11-15): the camera stands straight out from the
    // turret's middle through the grenade, GRENADE_FAR from it and GRENADE_UP above it, and the grenade sits in the middle of the
    // free space between the left column and the tabs column. The columns' fixed places, in the game's em, from the stylesheets:
    // the left column ends at 6 + 22.5, the tabs column starts 1 + 4.6 from the right, both run from 7.3 under the top to 13 above
    // the bottom. Measured boxes are never used: the item cards slide up as the screen opens, and aiming at them shook the camera.
    const GRENADE_FAR = 800;
    const GRENADE_UP = 250;
    // How far above the turret's own point for it the game puts a grenade.
    const GRENADE_LIFT = 15;
    const FREE_LEFT_EM = 28.5;
    const FREE_RIGHT_EM = 5.6;
    const FREE_TOP_EM = 7.3;
    const FREE_BOTTOM_EM = 13;
    const TAU = 2 * Math.PI;
    // Only the Grenades screen has these (its still picture, which the game draws for the grenades category only, and its count
    // box); live lists, so reading their length every frame costs next to nothing. Not the lit tab: the tab, the screen and the
    // tank change at slightly different moments.
    const grenadePictures = document.getElementsByClassName(GAME_CLASS.grenadeView);
    const grenadeCounts = document.getElementsByClassName(GAME_CLASS.itemAmount);
    // On <html> once the injector's grenade part is known to work: styles/showroom_grenades.css waits for it; the same for its
    // supplies part and styles/showroom_supplies.css.
    const GRENADES_MARK = 'data-kasp-showroom-grenades';
    const SUPPLIES_MARK = 'data-kasp-showroom-supplies';

    // A live list, so the check reads the page again only after the page changed.
    const garageBoxes = document.getElementsByClassName(GAME_CLASS.garage);

    // The floor picture's address (src/modules/garage/showroom_floor.ts), and the mark the injector puts on <html> once its garage edits
    // went in (the stylesheets wait for it too): without it there is no floor, so a game build the edits miss keeps the game's garage.
    const PICTURE_ATTRIBUTE = 'data-kasp-showroom-picture';
    const SHOWROOM_ON_ATTRIBUTE = 'data-kasp-showroom-floor';
    const FLOOR_ADDRESS = /^chrome-extension:\/\/[a-p]{32}\/showroom\/floor\.png$/;
    const FLOOR_ID = 'kasp-showroom-floor';
    const PAGE_ROOT_ID = 'root';
    // The calm floor, a still picture made once, as a CSS variable that styles/showroom.css paints on every screen's own box; the
    // garage's box gets this mark (it goes away with the garage), so it stays see-through and shows the live floor.
    const CALM_VARIABLE = '--kasp-showroom-calm';
    const GARAGE_MARK = 'data-kasp-showroom-garage';
    const MAX_PIXEL_RATIO = 2;

    // ---- the studio room (25d1) ----

    // A floor camera in the room's own units: where the eye is and the point it looks at.
    interface RoomView {
        readonly eye: readonly [number, number, number];
        readonly look: readonly [number, number, number];
    }
    // The showroom's main pose in the game's units, the one that is the website's floor camera exactly.
    interface RoomPose {
        readonly turn: number;
        readonly side: number;
        readonly distance: number;
        readonly look: number;
        // The camera's height above the look point.
        readonly rise: number;
    }
    // How strong each of the room's lights is, 0 to 1 (a missing one is off): a pool of light on the floor under the tank, turntable
    // rings round it, a light strip along the walls' foot, floor tiles, darker screen edges, a light sweeping round the walls (it
    // moves), a glow rising up the walls.
    interface RoomLights {
        readonly pool?: number;
        readonly rings?: number;
        readonly strip?: number;
        readonly tiles?: number;
        readonly edges?: number;
        readonly sweep?: number;
        readonly glow?: number;
        // 1: the floor picture's own lights taken out (its two white beams, the pale patch and the bright lamp spots), so only the
        // room's lights light the room (owner 2026-11-16: no light on the ground except in the Website look).
        readonly bare?: number;
    }
    interface RoomDrawer {
        // Throws when the browser refuses the picture.
        picture: (image: HTMLImageElement) => void;
        // seconds: the sweeping light's clock; strength: how much of the lights and the tank's shadow shows, 0 to 1 (the tank's fade).
        draw: (view: RoomView, hue: number | null, calm: boolean, width: number, height: number, aspect: number, lights: RoomLights, seconds: number, strength: number) => void;
    }

    // ROOM-START: the room the floor canvas draws. The offline check runs the compiled code between the two markers on its own, so
    // nothing in it reads the rest of this file.
    const ROOM = (() => {
        // The website's floor (floor-3.glb) in its own units: a floor at height 0 from z 13.35 (front) to z -6.50, then a wall curving
        // up to 13.6 at z -13.35, 26.7 wide, nothing at the sides or in front. The picture's u follows x (u = U0 + KU x), v follows z
        // on the floor and the height on the wall. The tank stands at (TANK_X, TANK_Z). The website puts its tank group TANK_Y above
        // that floor (about 73 game units), but the game mirrors the tank round the tank's base, so the room's floor is the game's
        // ground: the floor camera stands TANK_Y lower than the website's (fromGame), and the reflection starts on the floor.
        // The room keeps that floor and that back wall exactly (the same picture places), and adds the same curved wall on the left,
        // the right and in front, with rounded corners: a closed studio the camera can go all the way round. The picture on every
        // wall carries on from the floor's own place at the wall's foot, so there is no seam anywhere; from the back corners on, the
        // walls (and the floor's last 2.5 before them) fade to the picture's plain dark edge, so the light beams stay on the back
        // wall and the floor only.
        const U0 = 0.361935;
        const KU = 0.026051;
        const U_MIN = 0.02;
        const U_MAX = 0.69;
        const TANK_X = -1.21133;
        const TANK_Y = 0.514267;
        const TANK_Z = 0.027776;
        const Z_FRONT = 13.35163;
        const Z_BACK = -6.49611;
        const V_FRONT = 0.98879;
        const V_BACK = 0.47193;
        // The tank's shadow on the floor (owner 2026-12-07): a soft rounded box along the hull, about a usual hull's size (the hull's
        // real shape is not reachable, research 25e), half its length and width and its corner in the room's units. The hull's front
        // in the room (x, z) is (cos, sin) of the main camera turn: the game's tank front is +y, and the main camera's direction
        // (cos turn, sin turn) is the room's +z, its sideways push the room's +x.
        const SHADOW_HALF_LENGTH = 2;
        const SHADOW_HALF_WIDTH = 1.3;
        const SHADOW_CORNER = 0.7;
        const HULL_TURN = (53.4 * Math.PI) / 180;
        const floorV = (z: number): number => V_BACK + ((z - Z_BACK) * (V_FRONT - V_BACK)) / (Z_FRONT - Z_BACK);
        // The wall's cross-section from the back of floor-3: [distance past the foot, height, v].
        const WALL: readonly (readonly [number, number, number])[] = [[0, 0, 0.47193], [0.93396, 0.09128, 0.44735], [1.86302, 0.27709, 0.42253],
            [2.75949, 0.54929, 0.39796], [3.41472, 0.81986, 0.3791], [4.48559, 1.5354, 0.34546], [5.32012, 2.36993, 0.3142], [5.62003, 2.81979, 0.30012],
            [6.03077, 3.58912, 0.27697], [6.37958, 4.42854, 0.25287], [6.63222, 5.26307, 0.22996], [6.73653, 6.07967, 0.20825],
            [6.79684, 6.70719, 0.19179], [6.85552, 7.88401, 0.161], [6.85552, 13.61975, 0.01162]];
        // The walls' feet round the tank: the back one where floor-3 has it, the sides and the front 11 away, corners of radius 3 (the
        // straight back runs 8 each side of the tank, wider than the screen shows of it in the main pose).
        const BACK = TANK_Z - Z_BACK;
        const SIDES = 11;
        const FRONT = 11;
        const CORNER = 3;
        const STEP = 0.25;
        // Round the tank from straight behind: where the walls start to go plain, and where they are all plain.
        const FADE_FROM = (50 * Math.PI) / 180;
        const FADE_TO = (90 * Math.PI) / 180;
        // How far before a plain wall's foot the floor starts to go plain too.
        const FLOOR_FADE = 2.5;
        const smooth = (x: number): number => {
            const c = Math.min(1, Math.max(0, x));
            return c * c * (3 - 2 * c);
        };
        const plainness = (x: number, z: number): number => smooth((Math.abs(Math.atan2(x, -z)) - FADE_FROM) / (FADE_TO - FADE_FROM));

        // The feet walked once round (from the tank): [x, z, outward x, outward z], about every STEP, the first one again at the end.
        function feet(): (readonly [number, number, number, number])[] {
            const out: (readonly [number, number, number, number])[] = [];
            const line = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number): void => {
                const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / STEP));
                for (let i = 0; i < n; i++) out.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, nx, nz]);
            };
            const arc = (cx: number, cz: number, from: number, to: number): void => {
                const n = Math.ceil((CORNER * Math.abs(to - from)) / STEP);
                for (let i = 0; i < n; i++) {
                    const t = from + ((to - from) * i) / n;
                    out.push([cx + CORNER * Math.cos(t), cz + CORNER * Math.sin(t), Math.cos(t), Math.sin(t)]);
                }
            };
            const left = -SIDES;
            const right = SIDES;
            const back = -BACK;
            const c = CORNER;
            line(left + c, back, right - c, back, 0, -1);
            arc(right - c, back + c, -Math.PI / 2, 0);
            line(right, back + c, right, FRONT - c, 1, 0);
            arc(right - c, FRONT - c, 0, Math.PI / 2);
            line(right - c, FRONT, left + c, FRONT, 0, 1);
            arc(left + c, FRONT - c, Math.PI / 2, Math.PI);
            line(left, FRONT - c, left, back + c, -1, 0);
            arc(left + c, back + c, Math.PI, 1.5 * Math.PI);
            out.push(out[0]);
            return out;
        }

        // Each point: p its place, a its place in the picture, w = (how plain it is, the plain edge's v there), q its distance from the
        // walls' foot (minus on the floor, plus up the wall; the lights along the foot and up the walls read it).
        function mesh(): { p: number[]; a: number[]; w: number[]; q: number[]; index: number[] } {
            const ring = feet();
            const cols = ring.length;
            const p: number[] = [];
            const a: number[] = [];
            const w: number[] = [];
            const q: number[] = [];
            const index: number[] = [];
            const floorSteps = [0, 0.3, 0.55, 0.72, 0.84, 0.92, 1];
            for (const f of floorSteps) {
                for (const [fx, fz] of ring) {
                    const x = TANK_X + fx * f;
                    const z = TANK_Z + fz * f;
                    p.push(x, 0, z);
                    a.push(U0 + KU * x, floorV(z));
                    const before = (1 - f) * Math.hypot(fx, fz);
                    w.push(plainness(fx, fz) * smooth(1 - before / FLOOR_FADE), V_BACK);
                    q.push(-before);
                }
            }
            for (const [d, y, v] of WALL.slice(1)) {
                for (const [fx, fz, nx, nz] of ring) {
                    p.push(TANK_X + fx + nx * d, y, TANK_Z + fz + nz * d);
                    // The picture carries on from the foot: the foot's own floor place, raised by the wall's own v.
                    a.push(U0 + KU * (TANK_X + fx), floorV(TANK_Z + fz) - (V_BACK - v));
                    w.push(plainness(fx, fz), v);
                    q.push(d);
                }
            }
            const rows = floorSteps.length + WALL.length - 1;
            for (let i = 0; i + 1 < rows; i++) {
                for (let j = 0; j + 1 < cols; j++) {
                    const k = i * cols + j;
                    index.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1);
                }
            }
            return { p, a, w, q, index };
        }

        const VERTEX = 'attribute vec3 p; attribute vec2 a; attribute vec2 w; attribute float q; uniform mat4 m; varying vec2 va; varying vec2 vw;'
            + ' varying vec3 vp; varying float vq; void main(){ va = a; vw = w; vp = p; vq = q; gl_Position = m * vec4(p, 1.); }';
        // The plain walls take the mean of the picture's two edge columns at their own v. Then the lights (owner 2026-11-16), all in
        // the floor picture's own blue (so the game colour turns them too) and fixed in the room (so they move with the camera like the
        // rest): fx = (pool, rings, strip, tiles), fx2 = (edges, sweep, glow, the clock in seconds). Then the hue swap on every pixel:
        // the picture's white light streaks are nearly grey, and leaving those out made a blue-grey blob. The calm look (every screen
        // but the garage, owner 2026-11-13) has no lights, and rolls the light off softly above the dark floor (always rising, so no
        // ring round the brightest spot) and gives the pale glows the colour; it always sets one hue, since the near-white pixels
        // carry random tints that the added colour would show as speckles. The floor picture's own blue is 208.
        const BLUE_HUE = 208;
        const FRAGMENT = [
            'precision mediump float; varying vec2 va; varying vec2 vw; varying vec3 vp; varying float vq; uniform sampler2D t;',
            'uniform float hue; uniform float swap; uniform float calm; uniform float bare; uniform float shade; uniform vec4 fx; uniform vec4 fx2; uniform vec2 res;',
            'vec3 rgb2hsl(vec3 c){ float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)); float l=(mx+mn)*.5; if(mx==mn) return vec3(0.,0.,l);',
            '  float d=mx-mn; float s=l>.5?d/(2.-mx-mn):d/(mx+mn); float h=mx==c.r?(c.g-c.b)/d+(c.g<c.b?6.:0.):mx==c.g?(c.b-c.r)/d+2.:(c.r-c.g)/d+4.; return vec3(h/6.,s,l); }',
            'float h2r(float p,float q,float t){ t=fract(t); if(t<1./6.) return p+(q-p)*6.*t; if(t<.5) return q; if(t<2./3.) return p+(q-p)*(2./3.-t)*6.; return p; }',
            'vec3 hsl2rgb(vec3 c){ if(c.y==0.) return vec3(c.z); float q=c.z<.5?c.z*(1.+c.y):c.z+c.y-c.z*c.y; float p=2.*c.z-q; return vec3(h2r(p,q,c.x+1./3.),h2r(p,q,c.x),h2r(p,q,c.x-1./3.)); }',
            'void main(){ vec4 c = texture2D(t, va);',
            '  float ev = clamp(vw.y, .02, .99);',
            `  vec4 ed = (texture2D(t, vec2(${U_MIN}, ev)) + texture2D(t, vec2(${U_MAX}, ev))) * .5;`,
            '  c = mix(c, ed, vw.x);',
            // Bare: the picture's background never has more than about 0.09 in its weakest channel, its beams and pale patch do (white
            // light added on the blue), so that excess is taken away and a little of the floor's blue put in its place (without it the
            // beams left a darker, greyer shadow); then anything brighter than the broad blue glow (the lamp spots) is rolled off
            // softly, always rising, so no ring shows.
            '  if (bare > 0.) { float white = max(0., min(c.r, min(c.g, c.b)) - .09); vec3 b = c.rgb + vec3(0., .25, .42) * white - white;',
            '    float top = max(b.r, max(b.g, b.b));',
            '    if (top > .3) b *= (.3 + (top - .3) / (1. + (top - .3) * 6.)) / top;',
            '    c.rgb = mix(c.rgb, b, bare); }',
            '  vec3 L = vec3(.33, .62, 1.);',
            `  vec2 rel = vp.xz - vec2(${TANK_X}, ${TANK_Z}); float r = length(rel); float floorPart = step(vp.y, .02);`,
            '  c.rgb += L * fx.x * .5 * exp(-r * r / 6.) * floorPart;',
            '  c.rgb += L * fx.y * .45 * (smoothstep(.07, 0., abs(r - 3.1)) + .55 * smoothstep(.05, 0., abs(r - 3.45))) * floorPart;',
            '  c.rgb += L * fx.z * (.75 * exp(-vq * vq / .05) + .25 * exp(-vq * vq / .8));',
            '  vec2 g = abs(fract(vp.xz / 1.6 - .5) - .5) * 1.6; c.rgb += vec3(.55, .72, 1.) * fx.w * .09 * smoothstep(.03, 0., min(g.x, g.y)) * floorPart * exp(-r / 8.);',
            '  float up = clamp(vq / 1.5, 0., 1.); c.rgb += L * fx2.z * .22 * up * exp(-vp.y / 3.5);',
            '  float ang = atan(rel.x, -rel.y) - fx2.w * .3; ang = mod(ang + 3.14159, 6.28318) - 3.14159;',
            '  c.rgb += L * fx2.y * .4 * exp(-ang * ang / .015) * up * smoothstep(12., 1., vp.y);',
            // The shadow: dark under the hull, soft at its edge, and a faint wider darkening round it (shade: 0 off, 1 on).
            `  vec2 hf = vec2(${Math.cos(HULL_TURN).toFixed(5)}, ${Math.sin(HULL_TURN).toFixed(5)}); vec2 hq = abs(vec2(dot(rel, hf), dot(rel, vec2(-hf.y, hf.x))))`,
            `    - vec2(${(SHADOW_HALF_LENGTH - SHADOW_CORNER).toFixed(3)}, ${(SHADOW_HALF_WIDTH - SHADOW_CORNER).toFixed(3)});`,
            `  float hd = length(max(hq, 0.)) + min(max(hq.x, hq.y), 0.) - ${SHADOW_CORNER.toFixed(3)}; float ho = max(hd, 0.);`,
            '  c.rgb *= 1. - shade * (.45 * (1. - smoothstep(-.5, .7, hd)) + .2 * exp(-ho * ho / 2.5)) * floorPart;',
            '  vec2 sc = gl_FragCoord.xy / res - .5; c.rgb *= 1. - fx2.x * .9 * dot(sc, sc);',
            '  if (swap > .5 || calm > .5) { vec3 h = rgb2hsl(c.rgb); h.x = hue;',
            '    if (calm > .5) { float k = smoothstep(.12, .45, h.z); h.y = min(1., h.y + k * (.5 - h.y * .5)); if (h.z > .15) h.z = .15 + (h.z - .15) / (1. + (h.z - .15) * 6.); }',
            '    c.rgb = hsl2rgb(h); }',
            '  gl_FragColor = c; }',
        ].join('\n');

        // Projection times view (column-major, as WebGL takes it); fov is the whole lens angle up and down.
        function matrix(view: RoomView, aspect: number, fov: number): Float32Array {
            const { eye, look } = view;
            const f = 1 / Math.tan(fov / 2);
            const near = 0.1;
            const far = 1000;
            const P = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
            const back = [eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]];
            const backLength = Math.hypot(back[0], back[1], back[2]);
            const z = [back[0] / backLength, back[1] / backLength, back[2] / backLength];
            const xLength = Math.hypot(z[2], z[0]);
            const x = [z[2] / xLength, 0, -z[0] / xLength];
            const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
            const dot = (v: readonly number[]): number => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2];
            const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x), -dot(y), -dot(z), 1];
            const M = new Float32Array(16);
            for (let col = 0; col < 4; col++) {
                for (let row = 0; row < 4; row++) {
                    let sum = 0;
                    for (let k = 0; k < 4; k++) sum += P[k * 4 + row] * V[col * 4 + k];
                    M[col * 4 + row] = sum;
                }
            }
            return M;
        }

        function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
            const made = gl.createShader(type);
            if (made === null) throw new Error('no shader');
            gl.shaderSource(made, source);
            gl.compileShader(made);
            if (!gl.getShaderParameter(made, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(made) ?? 'shader');
            return made;
        }

        // The room on a WebGL canvas; throws when the browser cannot build it.
        function drawer(gl: WebGLRenderingContext, fov: number): RoomDrawer {
            const program = gl.createProgram();
            if (program === null) throw new Error('no program');
            gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
            gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
            gl.linkProgram(program);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'program');
            gl.useProgram(program);
            const room = mesh();
            const attribute = (name: string, data: readonly number[], size: number): void => {
                gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
                gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
                const at = gl.getAttribLocation(program, name);
                gl.enableVertexAttribArray(at);
                gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
            };
            attribute('p', room.p, 3);
            attribute('a', room.a, 2);
            attribute('w', room.w, 2);
            attribute('q', room.q, 1);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(room.index), gl.STATIC_DRAW);
            gl.disable(gl.DEPTH_TEST);
            const matrixAt = gl.getUniformLocation(program, 'm');
            const hueAt = gl.getUniformLocation(program, 'hue');
            const swapAt = gl.getUniformLocation(program, 'swap');
            const calmAt = gl.getUniformLocation(program, 'calm');
            const bareAt = gl.getUniformLocation(program, 'bare');
            const shadeAt = gl.getUniformLocation(program, 'shade');
            const fxAt = gl.getUniformLocation(program, 'fx');
            const fx2At = gl.getUniformLocation(program, 'fx2');
            const resAt = gl.getUniformLocation(program, 'res');
            const texture = gl.createTexture();
            return {
                picture(image: HTMLImageElement): void {
                    gl.bindTexture(gl.TEXTURE_2D, texture);
                    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
                    gl.generateMipmap(gl.TEXTURE_2D);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
                },
                draw(view: RoomView, hue: number | null, calm: boolean, width: number, height: number, aspect: number, lights: RoomLights, seconds: number, strength: number): void {
                    gl.viewport(0, 0, width, height);
                    gl.clearColor(0, 0, 0, 0);
                    gl.clear(gl.COLOR_BUFFER_BIT);
                    gl.uniformMatrix4fv(matrixAt, false, matrix(view, aspect, fov));
                    gl.uniform1f(hueAt, (hue ?? BLUE_HUE) / 360);
                    gl.uniform1f(swapAt, hue === null ? 0 : 1);
                    gl.uniform1f(calmAt, calm ? 1 : 0);
                    const k = strength;
                    gl.uniform1f(bareAt, (lights.bare ?? 0) * k);
                    // the tank's shadow in every look, fading in with the tank; none in the calm copy (no tank there)
                    gl.uniform1f(shadeAt, calm ? 0 : k);
                    gl.uniform4f(fxAt, (lights.pool ?? 0) * k, (lights.rings ?? 0) * k, (lights.strip ?? 0) * k, (lights.tiles ?? 0) * k);
                    gl.uniform4f(fx2At, (lights.edges ?? 0) * k, (lights.sweep ?? 0) * k, (lights.glow ?? 0) * k, seconds);
                    gl.uniform2f(resAt, width, height);
                    gl.drawElements(gl.TRIANGLES, room.index.length, gl.UNSIGNED_SHORT, 0);
                },
            };
        }

        // The floor camera from the game's camera answer (owner 2026-11-16: one room for the whole garage, so the floor moves with
        // every camera move). The main pose is the website's floor camera exactly (eye (0, 3.4605, 9) looking at (0, 1.2, 0)); any
        // other answer is that camera changed the same way: turned round the tank by the answer's turn minus the main turn (both
        // worlds have the floor flat and the up axis the same way round, so the same way), the look point's sideways reach and height
        // scaled by side and look against the main pose's, the eye's distance from the look point and its height above it by
        // distance and (camera height - ground - look) against the main pose's. The mouse drift is in the answer, so it reaches the
        // floor from there.
        const WEB_EYE = [0, 3.4605, 9];
        const WEB_LOOK = [0, 1.2, 0];
        function fromGame(answer: KaspShowroomCamera, ground: number, main: RoomPose): RoomView {
            const turn = answer.angle - main.turn;
            const cos = Math.cos(turn);
            const sin = Math.sin(turn);
            const k = answer.side / main.side;
            const lookX = (WEB_LOOK[0] - TANK_X) * k;
            const lookZ = (WEB_LOOK[2] - TANK_Z) * k;
            const lookY = (WEB_LOOK[1] - TANK_Y) * (answer.look / main.look);
            const f = answer.distance / main.distance;
            const eyeX = (WEB_EYE[0] - WEB_LOOK[0]) * f;
            const eyeZ = (WEB_EYE[2] - WEB_LOOK[2]) * f;
            const look: [number, number, number] = [TANK_X + lookX * cos + lookZ * sin, lookY, TANK_Z - lookX * sin + lookZ * cos];
            const eyeY = lookY + (WEB_EYE[1] - WEB_LOOK[1]) * ((answer.height - ground - answer.look) / main.rise);
            return { eye: [look[0] + eyeX * cos + eyeZ * sin, eyeY, look[2] - eyeX * sin + eyeZ * cos], look };
        }

        // How far a point is inside the room's walls, in its units (minus: outside), at the point's own height: the walls' feet (a
        // rounded box round the tank) grown by how far the wall has leaned out at that height (over the walls' top, as at the top).
        // Under the floor is out; the floor itself does not count (the camera's tilt keeps it off the floor, and near it is allowed).
        const TOP = WALL[WALL.length - 1][1];
        const MID_Z = (FRONT - BACK) / 2;
        const HALF_Z = (FRONT + BACK) / 2;
        function wallOut(y: number): number {
            for (let i = 1; i < WALL.length; i++) {
                const [d0, y0] = WALL[i - 1];
                const [d1, y1] = WALL[i];
                if (y <= y1) return d0 + ((d1 - d0) * (y - y0)) / (y1 - y0);
            }
            return WALL[WALL.length - 1][0];
        }
        function inside(point: readonly [number, number, number]): number {
            const y = point[1];
            if (y <= 0) return y;
            const qx = Math.abs(point[0] - TANK_X) - (SIDES - CORNER);
            const qz = Math.abs(point[2] - TANK_Z - MID_Z) - (HALF_Z - CORNER);
            const box = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - CORNER;
            return wallOut(Math.min(y, TOP)) - box;
        }

        // How far a floor camera is from showing the room's outside (minus: it shows): its eye inside the walls, and with the eye over
        // the walls' top (the room is open above), each corner of the picture (aspect: its width over its height, fov: the whole lens
        // angle up and down) must look down and come down past the top inside the walls; from there it can only meet the floor or a
        // wall. Under the top, the walls round the eye fill every side, so the eye inside is enough.
        function clear(view: RoomView, aspect: number, fov: number): number {
            const { eye, look } = view;
            let room = inside(eye);
            if (eye[1] < TOP) return room;
            // the floor drawer's own axes (matrix): back from the look point, right, up
            const backLength = Math.hypot(eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]);
            const z = [(eye[0] - look[0]) / backLength, (eye[1] - look[1]) / backLength, (eye[2] - look[2]) / backLength];
            const xLength = Math.hypot(z[2], z[0]);
            const x = [z[2] / xLength, 0, -z[0] / xLength];
            const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
            const up = Math.tan(fov / 2);
            const across = up * aspect;
            for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
                const ray = [0, 1, 2].map((i) => -z[i] + x[i] * across * sx + y[i] * up * sy);
                if (ray[1] >= 0) return -1;
                const reach = (eye[1] - TOP) / -ray[1];
                room = Math.min(room, inside([eye[0] + ray[0] * reach, TOP, eye[2] + ray[2] * reach]));
            }
            return room;
        }

        // The looks the player picks from (owner's numbers, probe v5): Website is the floor alone, as before; Stage's light sweeps.
        const LOOKS: { readonly [name: string]: RoomLights } = {
            website: {},
            studio: { pool: 1, strip: 1, glow: 0.7, edges: 0.6, bare: 1 },
            showroom: { pool: 0.9, rings: 1, strip: 0.7, tiles: 1, glow: 0.4, edges: 0.7, bare: 1 },
            stage: { pool: 0.8, rings: 0.6, strip: 1, glow: 0.9, edges: 0.8, sweep: 1, bare: 1 },
        };

        return { drawer, fromGame, clear, LOOKS };
    })();
    // ROOM-END

    if (!(window.__kaspPage?.isOn(SWITCH_KEY) ?? true)) return;

    const mouse = { x: 0, y: 0 };
    const eased = { x: 0, y: 0 };
    let listening = false;
    let lastFrame = -Infinity;

    function onMove(event: MouseEvent): void {
        if (listening && performance.now() - lastFrame > IDLE_MS) stopListening();
        mouse.x = event.clientX / innerWidth - 0.5;
        mouse.y = -(event.clientY / innerHeight - 0.5);
    }

    // The mouse's place is known before the garage opens (owner 2026-12-31): heard only from the garage's first frame on, it counted as
    // the middle of the screen until the first move, and that move sent the camera running to the mouse's side and back. In a battle
    // only the clicks are heard (the one that opens the garage from there is enough), not the aiming.
    let stopMouse = (): void => {};
    function hearMouse(type: 'mousemove' | 'pointerdown'): void {
        stopMouse();
        stopMouse = feature.listen<MouseEvent>(window, type, onMove, { capture: true, passive: true });
    }
    hearMouse('mousemove');

    // Paints' pointer listeners (25d1) come with the garage's frames and go on the first mouse move after they stopped (or as a battle
    // hides the floor); Paints ends with them. Each is the box's, kept here by its remover.
    let removers: Array<() => void> = [];
    function startListening(): void {
        removers = [
            feature.listen<PointerEvent>(document, 'pointerdown', onPointerDown, true),
            feature.listen<PointerEvent>(window, 'pointermove', onPointerMove, true),
            feature.listen(window, 'pointerup', endDrag, true),
            feature.listen(window, 'pointercancel', endDrag, true),
            feature.listen<MouseEvent>(document, 'dblclick', onDoubleClick, true),
            feature.listen<WheelEvent>(window, 'wheel', onWheel, { capture: true, passive: true }),
        ];
        listening = true;
    }

    function stopListening(): void {
        for (const remove of removers) remove();
        removers = [];
        listening = false;
        setPaints(false);
    }

    // ---- the floor ----

    interface Floor {
        readonly canvas: HTMLCanvasElement;
        // live: called from a garage frame, where a moving light is drawn every time.
        draw: (force: boolean, live: boolean) => void;
        hue: number | null;
    }

    let floor: Floor | null = null;
    let floorFailed = false;
    // Hidden by a battle (page_marks.ts tells it). A hidden canvas keeps all its video memory, about 80 MB at 1920x1080 with its depth
    // buffer (worked out from Chrome's code, 2026-12-26), so a battle leaves it one pixel. Its program and its picture stay on the
    // card, so it is drawn again in the very frame it comes back.
    let floorAway = false;
    onScreen(
        'floor-hidden',
        feature.guard((away: boolean) => {
            floorAway = away;
            if (away && listening) stopListening();
            hearMouse(away ? 'pointerdown' : 'mousemove');
            floor?.draw(true, false);
        }),
    );

    function floorFails(why: string): void {
        if (floorFailed) return;
        floorFailed = true;
        warn(`${LOG} no showroom floor: ${why}`);
        floor?.canvas.remove();
        floor = null;
    }

    // The game colour's hue, or null for the game's own blue, from the two variables the injector writes once at start.
    function themeHue(): number | null {
        const style = document.documentElement.style;
        const hue = Number.parseFloat(style.getPropertyValue('--kasp-theme-hue'));
        return style.getPropertyValue('--kasp-theme-strength').trim() === '1' && Number.isFinite(hue) ? hue : null;
    }

    // The main pose, and the floor camera it gives (the website's own). The live floor follows the last garage frame's camera; until
    // the first one it shows the main pose.
    const MAIN_POSE: RoomPose = { turn: TURN, side: SIDE, distance: DISTANCE, look: LOOK_UP, rise: CAMERA_UP - LOOK_UP };
    const MAIN_VIEW = ROOM.fromGame({ fov: FOV, distance: DISTANCE, height: CAMERA_UP, look: LOOK_UP, angle: TURN, side: SIDE }, 0, MAIN_POSE);
    let floorView = MAIN_VIEW;

    const sameView = (a: RoomView, b: RoomView): boolean => {
        for (let i = 0; i < 3; i++) if (Math.abs(a.eye[i] - b.eye[i]) > 1e-5 || Math.abs(a.look[i] - b.look[i]) > 1e-5) return false;
        return true;
    };

    // The room's look, chosen in the extension's settings tab (Garage background): read at load and each time the garage starts
    // drawing again after a pause, so a choice shows when the player is back in the garage. No key, any other value or a storage
    // that cannot be read means Studio.
    const LOOK_KEY = 'kasp_showroom_look';
    const NO_LIGHTS: RoomLights = {};
    function readLook(): RoomLights {
        const name = window.__kaspPage?.choice(LOOK_KEY) ?? null;
        return name === 'website' || name === 'showroom' || name === 'stage' ? ROOM.LOOKS[name] : ROOM.LOOKS.studio;
    }
    let roomLights = readLook();
    // How far the game has faded its garage tank in, 0 to 1 (owner 2026-11-16: the room's line showed before the tank). Opening the
    // garage, the game fades its 3D canvas from opacity 0 to 1 over about 200 ms (probe 2026-11-16); the room's lights follow the
    // same fade, so the room starts as the plain floor (the Website look, as before 25d1) and lights up with the tank.
    let reveal = 1;
    let revealFrom = 0;
    const TANK_CANVAS_ID = 'tankPreviewCanvas';
    // The longest the lights wait for the fade, in case the canvas stays part-faded for some other reason.
    const REVEAL_MAX_MS = 1000;

    function readReveal(now: number): void {
        if (reveal >= 1) return;
        const tank = document.getElementById(TANK_CANVAS_ID);
        if (tank === null || now - revealFrom > REVEAL_MAX_MS) {
            reveal = 1;
            return;
        }
        const style = getComputedStyle(tank);
        const opacity = Number.parseFloat(style.opacity);
        reveal = style.visibility !== 'visible' ? 0 : Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : 1;
    }

    function makeFloor(): Floor | null {
        const address = document.documentElement.getAttribute(PICTURE_ATTRIBUTE);
        if (address === null || !FLOOR_ADDRESS.test(address)) {
            floorFails('the picture address is missing or not the extension\'s');
            return null;
        }
        const canvas = document.createElement('canvas');
        canvas.id = FLOOR_ID;
        // Hidden until the garage's first frame: only the garage shows the live floor (every other screen covers it with the calm
        // picture), and while the game is still loading nothing would cover it.
        canvas.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;display:none';
        // Kept between draws: the floor is drawn rarely and must still be there after a battle hid it.
        // No depth buffer: the room is drawn without one (drawer() switches the depth test off).
        const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, preserveDrawingBuffer: true });
        if (gl === null) {
            floorFails('no WebGL');
            return null;
        }
        const room = ROOM.drawer(gl, FOV);

        let ready = false;
        let drawn = { view: null as RoomView | null, width: 0, height: 0, hue: null as number | null, lights: NO_LIGHTS, reveal: 1 };
        const paint = (view: RoomView, calm: boolean, width: number, height: number, lights: RoomLights): void => {
            if (canvas.width !== width || canvas.height !== height) {
                canvas.width = width;
                canvas.height = height;
            }
            room.draw(view, made.hue, calm, width, height, innerWidth / innerHeight, lights, performance.now() / 1000, reveal);
        };
        const pixelSize = (): [number, number] => {
            const ratio = Math.min(MAX_PIXEL_RATIO, devicePixelRatio || 1);
            return [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)];
        };
        const made: Floor = {
            canvas,
            hue: themeHue(),
            draw(force: boolean, live: boolean): void {
                if (!ready) return;
                if (floorAway) {
                    if (canvas.width !== 1) canvas.width = canvas.height = 1;
                    drawn.view = null;
                    return;
                }
                const [width, height] = pixelSize();
                const still = drawn.view !== null && sameView(floorView, drawn.view) && !(live && roomLights.sweep);
                const same = width === drawn.width && height === drawn.height && made.hue === drawn.hue && roomLights === drawn.lights && reveal === drawn.reveal;
                if (!force && still && same) return;
                drawn = { view: floorView, width, height, hue: made.hue, lights: roomLights, reveal };
                paint(floorView, false, width, height, roomLights);
            },
        };
        // The calm floor in the main pose with no added lights, painted once at the window's own size (it is soft, more pixels add
        // nothing) and kept as a picture; then the live floor. A data: address: the game page's security rules allow data: pictures
        // but not blob: ones.
        const makeCalm = (): void => {
            paint(MAIN_VIEW, true, innerWidth, innerHeight, NO_LIGHTS);
            document.documentElement.style.setProperty(CALM_VARIABLE, `url("${canvas.toDataURL('image/webp', 0.92)}")`);
            made.draw(true, false);
        };
        const picture = new Image();
        picture.crossOrigin = 'anonymous';
        picture.onload = () => {
            try {
                room.picture(picture);
                ready = true;
                makeCalm();
            } catch (e: unknown) {
                floorFails('the picture was refused (' + (e instanceof Error ? e.message : String(e)) + ')');
            }
        };
        picture.onerror = () => floorFails('the picture did not load');
        picture.src = address;
        return made;
    }

    // The first child of #root, the box that holds the whole game: drawn right after #root's own background and before every screen,
    // so nothing a screen draws can end up under it. Put back by the next 3D frame if the page ever removes it.
    function placeFloor(current: Floor): void {
        const root = document.getElementById(PAGE_ROOT_ID);
        if (root === null) return;
        root.insertBefore(current.canvas, root.firstChild);
        current.hue = themeHue();
        current.draw(true, false);
    }

    // live: called from a garage frame.
    function keepFloor(live: boolean): void {
        if (floorFailed || !document.documentElement.hasAttribute(SHOWROOM_ON_ATTRIBUTE)) return;
        try {
            if (floor === null) floor = makeFloor();
            if (floor === null) return;
            if (floor.canvas.isConnected) floor.draw(false, live);
            else placeFloor(floor);
        } catch (e: unknown) {
            floorFails(e instanceof Error ? e.message : String(e));
        }
    }

    // ---- what the garage's code calls ----

    const cameraAnswer: KaspShowroomCamera = { fov: FOV, distance: DISTANCE, height: CAMERA_UP, look: LOOK_UP, angle: TURN, side: SIDE };
    let framed = false;

    // How far each swing has gone (0 = the garage's usual pose, 1 = the whole move) and where it is going; set from the tabs
    // (turret, hull, rear, front) and from the Grenades screen being in the page (grenade).
    const swing = { turret: 0, hull: 0, rear: 0, front: 0, grenade: 0, paints: 0 };
    const goal = { turret: 0, hull: 0, rear: 0, front: 0, grenade: 0, paints: 0 };
    // Whether the last frame's camera was the whole grenade pose (none of the pose under it showing).
    let grenadeWhole = false;
    let droneShown = false;
    // how far the drone's flight in has gone: 0 = away (hidden), 1 = in its place; goes back down when it flies out
    let droneIn = 0;
    // whether the drone's flight is coming in (or going out); when it landed (null: no wobble); how high above its place it is now
    let droneComing = true;
    let droneLandedAt: number | null = null;
    let droneLift = 0;
    // the place the drone is at (or flying to or from), apart from the place the screen wants (droneShown with dronePose)
    let droneSits: 'still' | 'combos' | null = null;
    // where the drone stands: the still pose's place, or on the Combos screen the same place for the Turrets pose's turn
    let dronePose: 'still' | 'combos' = 'still';
    let poseNow = TURN;
    // the tank's floor height in the last garage frame (the combo animation's camera sums)
    let groundNow = 0;
    let tabReadAt = -Infinity;

    // ---- the Grenades screen's camera (25f1) ----

    interface Point {
        readonly x: number;
        readonly y: number;
        readonly z: number;
    }

    const field = (owner: unknown, name: string): unknown =>
        typeof owner === 'object' && owner !== null ? (owner as Record<string, unknown>)[name] : undefined;

    function point(value: unknown, parts: KaspShowroomParts): Point | null {
        const x = field(value, parts.x);
        const y = field(value, parts.y);
        const z = field(value, parts.z);
        return typeof x === 'number' && typeof y === 'number' && typeof z === 'number' ? { x, y, z } : null;
    }

    let grenadesMarked = false;
    // The grenade's last place on each turret, for a frame where the game has taken the grenade off for a moment.
    const lastGrenade = new WeakMap<object, Point>();

    // Where the grenade is (game units, the tank's floor axes) and which way it sticks out from the turret's middle: the tank's
    // place + the turret's place on the hull + the grenade's place on the turret (the game puts it at the turret model's "fmnt"
    // point, 15 up), turned with the turret. With 0 grenades left the game puts none on the tank: the point itself is read then.
    function grenadePlace(model: unknown, parts: KaspShowroomParts): { readonly at: Point; readonly outX: number; readonly outY: number } | null {
        const turret = field(model, parts.turret);
        if (typeof turret !== 'object' || turret === null) return null;
        const mount = point(field(turret, parts.place), parts);
        if (mount === null) return null;
        let local = point(field(field(model, parts.grenade), parts.place), parts);
        if (local !== null) lastGrenade.set(turret, local);
        else {
            const spot = parts.spot === null ? null : point(field(model, parts.spot), parts);
            local = spot === null ? (lastGrenade.get(turret) ?? null) : { x: spot.x, y: spot.y, z: spot.z + GRENADE_LIFT };
        }
        if (local === null) return null;
        const tank = point(field(model, parts.place), parts) ?? { x: 0, y: 0, z: 0 };
        const turn = field(field(turret, parts.turn), parts.z);
        const yaw = typeof turn === 'number' && Number.isFinite(turn) ? turn : 0;
        const outX = local.x * Math.cos(yaw) - local.y * Math.sin(yaw);
        const outY = local.x * Math.sin(yaw) + local.y * Math.cos(yaw);
        return { at: { x: tank.x + mount.x + outX, y: tank.y + mount.y + outY, z: tank.z + mount.z + local.z }, outX, outY };
    }

    // The middle of the free space in pixels, read again only when the window size changes (the game's em follows it).
    const free = { width: -1, height: -1, x: 0, y: 0 };
    function freeMiddle(garageBox: Element): void {
        if (free.width === innerWidth && free.height === innerHeight) return;
        const em = Number.parseFloat(getComputedStyle(garageBox).fontSize) || 14;
        free.width = innerWidth;
        free.height = innerHeight;
        free.x = (FREE_LEFT_EM * em + innerWidth - FREE_RIGHT_EM * em) / 2;
        free.y = (FREE_TOP_EM * em + innerHeight - FREE_BOTTOM_EM * em) / 2;
    }

    // The grenade pose, with the mouse drift. The game's camera stands at (cos a, sin a) x distance + side x (-sin a, cos a), at the
    // answer's height, and looks at side x (-sin a, cos a) at the tank's height + look: the look point can only move sideways, so
    // the camera is pushed back by the grenade's distance along the view and the look tilted so the line of sight passes through it.
    const grenadeAnswer = { angle: 0, distance: 0, height: 0, side: 0, look: 0 };
    function aimAtGrenade(at: Point, outX: number, outY: number, tankHeight: number): void {
        const angle = Math.atan2(outY, outX) + Math.atan2(eased.x * MOUSE_RANGE, DISTANCE);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const along = at.x * cos + at.y * sin;
        const across = -at.x * sin + at.y * cos;
        const up = GRENADE_UP + eased.y * MOUSE_RANGE * (GRENADE_FAR / DISTANCE);
        const depth = Math.hypot(GRENADE_FAR, up);
        const focal = innerHeight / 2 / Math.tan(FOV / 2);
        const distance = Math.max(50, along + GRENADE_FAR);
        const height = at.z + up;
        const lookAtGrenade = at.z + ((free.y - innerHeight / 2) / focal) * depth;
        grenadeAnswer.angle = angle;
        grenadeAnswer.distance = distance;
        grenadeAnswer.height = height;
        grenadeAnswer.side = across - ((free.x - innerWidth / 2) / focal) * depth;
        grenadeAnswer.look = height + ((lookAtGrenade - height) * distance) / GRENADE_FAR - tankHeight;
    }

    // The grenade pose's turn as one continuous number: the way round is picked once, when the move starts (the shorter one from
    // where the camera is then), and then only follows the small changes. Picking the shorter way anew every frame flipped sides
    // in the middle of a half-turn move and shook the camera (probe v1.2, 2026-11-15).
    let grenadeTurn: number | null = null;

    // ---- Paints: the drag that turns the view (25d1) ----

    let onPaints = false;
    // The view's turn in radians: the goal from the drag, and the shown one, eased towards it every frame.
    const viewTurn = { goal: 0, shown: 0 };
    // The camera's tilt over the tank in radians, added to the pose's own (up is more), the same way.
    const viewTilt = { goal: 0, shown: 0 };
    // The wheel's zoom (1: the pose's own distance), the same way.
    const viewZoom = { goal: 1, shown: 1 };
    let dragX: number | null = null;
    let dragY = 0;
    // Remembered weakly: they stand in the game's Paints screen, and a plain reference kept that whole screen alive after it was gone,
    // through the next battle too (battle lag, 2026-12-26).
    let turnIcon: WeakRef<HTMLElement> | null = null;
    let turnBackButton: WeakRef<HTMLButtonElement> | null = null;

    // Back to the nearest whole turn (the same view, so nothing shows), then eased to the start.
    function unturn(): void {
        viewTurn.shown -= TAU * Math.round(viewTurn.shown / TAU);
        viewTurn.goal = 0;
        viewTilt.goal = 0;
        viewZoom.goal = 1;
    }

    // The lowest tilt for a camera this far from the point it looks at, that point this high over the floor.
    const lowestTilt = (reach: number, look: number): number => Math.asin(Math.max(-1, Math.min(1, (PAINTS_FLOOR_GAP - look) / reach)));
    // The Paints pose's own tilt and reach, without the mouse drift: the drag's goal is kept so the camera stays between the floor
    // and the top.
    const PAINTS_RISE = CAMERA_UP - PAINTS_POSE.look;
    const PAINTS_REACH = Math.hypot(DISTANCE, PAINTS_RISE);
    const PAINTS_TILT = Math.atan2(PAINTS_RISE, DISTANCE);
    const TILT_LOW = lowestTilt(PAINTS_REACH, PAINTS_POSE.look) - PAINTS_TILT;
    const TILT_HIGH = PAINTS_TOP - PAINTS_TILT;

    // The answer's camera moved over the tank by the shown tilt, on its circle round the look point (the same reach), kept between
    // the floor and the top.
    function tiltCamera(answer: KaspShowroomCamera, ground: number): void {
        const rise = answer.height - ground - answer.look;
        const reach = Math.hypot(answer.distance, rise);
        const tilt = Math.min(PAINTS_TOP, Math.max(lowestTilt(reach, answer.look), Math.atan2(rise, answer.distance) + viewTilt.shown));
        answer.distance = reach * Math.cos(tilt);
        answer.height = ground + answer.look + reach * Math.sin(tilt);
    }

    // The answer's camera zoomed (its distance, its height over the look point and the sideways push, all times the zoom), then
    // tilted, so the tilt's floor limit holds for the new distance. When that puts the camera outside the floor's room, the largest
    // zoom that keeps it inside is found and kept, and the wheel's goal comes down to it, so a wheel back in works at once.
    function fitCamera(answer: KaspShowroomCamera, ground: number): void {
        const distance = answer.distance;
        const rise = answer.height - ground - answer.look;
        const side = answer.side;
        const put = (zoom: number): number => {
            answer.distance = distance * zoom;
            answer.height = ground + answer.look + rise * zoom;
            answer.side = side * zoom;
            tiltCamera(answer, ground);
            return ROOM.clear(ROOM.fromGame(answer, ground, MAIN_POSE), innerWidth / innerHeight, FOV);
        };
        if (put(viewZoom.shown) >= PAINTS_ROOM_MARGIN) return;
        let low = Math.min(PAINTS_ZOOM_IN, viewZoom.shown);
        let high = viewZoom.shown;
        for (let i = 0; i < 12; i++) {
            const middle = (low + high) / 2;
            if (put(middle) >= PAINTS_ROOM_MARGIN) low = middle;
            else high = middle;
        }
        put(low);
        viewZoom.shown = low;
        viewZoom.goal = Math.min(viewZoom.goal, low);
    }

    function endDrag(): void {
        dragX = null;
        turnIcon?.deref()?.removeAttribute(DRAGGING_ATTRIBUTE);
    }

    function setPaints(on: boolean): void {
        goal.paints = on ? 1 : 0;
        if (on === onPaints) return;
        onPaints = on;
        if (on) {
            document.documentElement.setAttribute(PAINTS_MARK, '');
        } else {
            document.documentElement.removeAttribute(PAINTS_MARK);
            endDrag();
            unturn();
        }
    }

    function dragAllowed(event: MouseEvent): boolean {
        if (!onPaints || garageBoxes.length === 0) return false;
        const em = Number.parseFloat(getComputedStyle(garageBoxes[0]).fontSize) || 14;
        if (event.clientY < HEADER_EM * em || event.clientX > innerWidth - (PAINTS_COLUMN_RIGHT_EM + PAINTS_COLUMN_WIDTH_EM) * em) return false;
        return event.target instanceof Element && event.target.closest(NO_DRAG) === null;
    }

    function onPointerDown(event: PointerEvent): void {
        if (event.button !== 0 || !dragAllowed(event)) return;
        dragX = event.clientX;
        dragY = event.clientY;
        turnIcon?.deref()?.setAttribute(DRAGGING_ATTRIBUTE, '');
        event.preventDefault();
    }

    function onPointerMove(event: PointerEvent): void {
        if (dragX === null) return;
        viewTurn.goal += (event.clientX - dragX) * PAINTS_DRAG;
        viewTilt.goal = Math.min(TILT_HIGH, Math.max(TILT_LOW, viewTilt.goal + (event.clientY - dragY) * PAINTS_DRAG));
        dragX = event.clientX;
        dragY = event.clientY;
    }

    function onWheel(event: WheelEvent): void {
        if (!dragAllowed(event)) return;
        const pixels = event.deltaMode === 1 ? event.deltaY * WHEEL_LINE_PX : event.deltaY;
        viewZoom.goal = Math.min(PAINTS_ZOOM_OUT, Math.max(PAINTS_ZOOM_IN, viewZoom.goal * Math.exp(pixels * PAINTS_ZOOM_STEP)));
    }

    function onDoubleClick(event: MouseEvent): void {
        if (dragAllowed(event)) unturn();
    }

    function onTurnBack(event: MouseEvent): void {
        event.stopPropagation();
        unturn();
    }

    // The 360 icon (the extension's showroom/turn-360.svg, beside the floor picture) and the round arrow button, made once and kept in
    // the garage's own box, so they go with the garage; styles/showroom_paints.css places them and shows them only on Paints.
    function keepPaintsParts(box: Element): void {
        let back = turnBackButton?.deref();
        if (back?.parentElement === box) return;
        let icon = turnIcon?.deref();
        if (icon === undefined) {
            const floorAddress = document.documentElement.getAttribute(PICTURE_ATTRIBUTE);
            if (floorAddress !== null && FLOOR_ADDRESS.test(floorAddress)) {
                icon = document.createElement('div');
                icon.id = TURN_ICON_ID;
                icon.style.setProperty(ICON_VARIABLE, `url("${floorAddress.replace(/floor\.png$/, 'turn-360.svg')}")`);
                turnIcon = new WeakRef(icon);
            }
        }
        if (back === undefined) {
            back = document.createElement('button');
            back.type = 'button';
            back.id = TURN_BACK_ID;
            back.setAttribute('aria-label', 'Turn the view back');
            feature.onElement(back, 'click', onTurnBack);
            turnBackButton = new WeakRef(back);
        }
        if (icon !== undefined) box.append(icon);
        box.append(back);
    }

    // The main screen: no swing. The 7-tab bar: the turret pose on Turrets and Hulls, the hull close-up on Hulls, the rear on
    // Protection, the front on Supplies, the drone on Drones. On Grenades the pose under the grenade move stays the one of the screen before, so the camera
    // goes straight from there to the grenade (a pose moving at the same time pulled it aside and back). No 7-tab bar (a screen
    // opened from Turrets or Hulls): every swing stays where it is.
    function readTabs(): void {
        droneShown = false;
        // the Combos screen (build-plan 31b, combos_screen.ts) shows the tank in the Turrets pose, whatever tab it was opened from
        const combos = document.documentElement.hasAttribute('data-kasp-combos');
        const tab = combos ? String(TURRETS_PLACE) : document.documentElement.getAttribute(GARAGE_TAB_MARK);
        if (tab === 'main') {
            goal.turret = 0;
            goal.hull = 0;
            goal.rear = 0;
            goal.front = 0;
            setPaints(false);
            return;
        }
        // The lit tab decides while one is lit: it lights in the click, a frame before the screen, which the poses' timing relies on
        // (the grenade hand-off below). With no tab lit, the screen's own mark (page_marks.ts) decides, so a screen reached without
        // its tab lit still gets its pose (audit F-75: the Paints screen with the main camera and no 360).
        let lit: number;
        if (tab !== null && tab !== NO_TAB) lit = Number(tab);
        else {
            const screen = SCREEN_MARKS.find(([mark]) => document.documentElement.hasAttribute(mark));
            if (screen !== undefined) lit = screen[1];
            else if (tab === null) return;
            else lit = Number(tab);
        }
        setPaints(lit === PAINTS_PLACE);
        if (lit === GRENADES_PLACE) return;
        goal.turret = lit === TURRETS_PLACE || lit === HULLS_PLACE ? 1 : 0;
        goal.hull = lit === HULLS_PLACE ? 1 : 0;
        goal.rear = lit === PROTECTION_PLACE ? 1 : 0;
        goal.front = lit === SUPPLIES_PLACE ? 1 : 0;
        // the drone shows on Drones and on the Combos screen (owner, 2026-12-01: a combo has its drone)
        droneShown = lit === DRONES_PLACE || combos;
        dronePose = combos ? 'combos' : 'still';
    }

    const towards = (value: number, target: number, step: number): number =>
        target > value ? Math.min(target, value + step) : Math.max(target, value - step);
    // Ease in and out.
    const smooth = (x: number): number => x * x * (3 - 2 * x);
    // The camera's turn for how far the turret, hull, rear and front moves have gone, without the mouse.
    const poseTurn = (turret: number, hull: number, rear: number, front: number): number =>
        TURN + (TURRET_POSE.turn - TURN) * turret + (HULL_POSE.turn - TURRET_POSE.turn) * hull + (REAR_POSE.turn - TURN) * rear + (FRONT_POSE.turn - TURN) * front;

    // The flight's share p on curve `to` at the height curve `from` gives at `at` (both curves fall from 1 to 0).
    function sameHeight(from: (p: number) => number, to: (p: number) => number, at: number): number {
        const height = from(at);
        let low = 0;
        let high = 1;
        for (let i = 0; i < 24; i++) {
            const mid = (low + high) / 2;
            if (to(mid) > height) low = mid;
            else high = mid;
        }
        return (low + high) / 2;
    }

    // The landing's wobble, in game units above the place: it starts at the speed the drone arrived with (so no jolt), goes under
    // the place, back over it, and fades.
    function droneBob(now: number): number {
        if (droneLandedAt === null) return 0;
        const t = now - droneLandedAt;
        if (t >= DRONE_BOB_MS) {
            droneLandedAt = null;
            return 0;
        }
        const speed = (DRONE_LAND_SPEED * DRONE_FLY_UP) / DRONE_FLY_MS;
        return -(speed / DRONE_BOB_RATE) * Math.exp(-t / DRONE_BOB_FADE_MS) * Math.sin(DRONE_BOB_RATE * t);
    }

    function camera(tankHeight: number, photo: boolean, model?: unknown, parts?: KaspShowroomParts): KaspShowroomCamera | null {
        if (parts !== undefined && !grenadesMarked) {
            grenadesMarked = true;
            document.documentElement.setAttribute(GRENADES_MARK, '');
            if (parts.supplies) document.documentElement.setAttribute(SUPPLIES_MARK, '');
        }
        if (garageBoxes.length === 0) {
            // The frame the garage closes: the game draws its tank once more, still shown, before hiding it (probe 2026-11-16).
            // Answered with the garage's last camera (and drone), so the game's own garage view never blinks in.
            if (performance.now() - lastFrame < LEAVE_HOLD_MS) {
                framed = true;
                return cameraAnswer;
            }
            keepFloor(false);
            return null;
        }
        const garageScreen = garageBoxes[0].parentElement;
        if (garageScreen !== null && !garageScreen.hasAttribute(GARAGE_MARK)) garageScreen.setAttribute(GARAGE_MARK, '');
        const now = performance.now();
        // Back in the garage after a pause (or the first frame): the tank takes the pose of the screen at once, with no swing.
        const away = now - lastFrame > IDLE_MS;
        if (away || now - tabReadAt >= TAB_READ_MS) {
            tabReadAt = now;
            readTabs();
        }
        goal.grenade = parts !== undefined && (grenadePictures.length > 0 || grenadeCounts.length > 0) ? 1 : 0;        // Leaving the Grenades screen while the camera is all grenade pose: the pose under it does not show in this frame, so it takes
        // the next screen's pose at once (the tab lights before the screen changes, so it is read now), and the grenade turn is put
        // the shorter way round from it (a whole turn more or less: the same view). The camera then goes straight from the grenade
        // to the next pose, never round the long way and never aside and back.
        if (!away && grenadeWhole && goal.grenade === 0 && grenadeTurn !== null) {
            tabReadAt = now;
            readTabs();
            swing.turret = goal.turret;
            swing.hull = goal.hull;
            swing.rear = goal.rear;
            swing.front = goal.front;
            const next = poseTurn(goal.turret, goal.hull, goal.rear, goal.front);
            grenadeTurn += TAU * Math.round((next - grenadeTurn) / TAU);
        }
        const frameMs = away ? 0 : Math.min(now - lastFrame, MAX_FRAME_MS);
        if (away) {
            roomLights = readLook();
            reveal = 0;
            revealFrom = now;
            swing.turret = goal.turret;
            swing.hull = goal.hull;
            swing.rear = goal.rear;
            swing.front = goal.front;
            swing.grenade = goal.grenade;
            swing.paints = goal.paints;
            viewTurn.goal = 0;
            viewTurn.shown = 0;
            viewTilt.goal = 0;
            viewTilt.shown = 0;
            viewZoom.goal = 1;
            viewZoom.shown = 1;
            // at the mouse's side at once, as the lobby's camera does (lobby.ts, writeLook)
            eased.x = mouse.x;
            eased.y = mouse.y;
            droneSits = droneShown ? dronePose : null;
            droneIn = droneShown ? 1 : 0;
            droneComing = droneShown;
            droneLandedAt = null;
        } else {
            const step = frameMs / SWING_MS;
            swing.turret = towards(swing.turret, goal.turret, step);
            swing.hull = towards(swing.hull, goal.hull, step);
            swing.rear = towards(swing.rear, goal.rear, step);
            swing.front = towards(swing.front, goal.front, step);
            swing.grenade = towards(swing.grenade, goal.grenade, step);
            swing.paints = towards(swing.paints, goal.paints, step);
            // The drone: from one of its two places to the other, a glide with the camera's turn; hidden, it takes the wanted place.
            // It flies in or out at once, while the camera turns (owner 2026-12-15: no wait for the camera to stop).
            const wants = droneShown ? dronePose : null;
            if ((droneSits !== null && wants !== null) || droneIn === 0) droneSits = wants;
            const coming = droneSits !== null && droneSits === wants;
            // turned round in the air: carry on from the same height on the other way's curve
            if (coming !== droneComing && droneIn > 0 && droneIn < 1) droneIn = sameHeight(droneComing ? comeHeight : goHeight, coming ? comeHeight : goHeight, droneIn);
            droneComing = coming;
            const before = droneIn;
            droneIn = towards(droneIn, coming ? 1 : 0, frameMs / DRONE_FLY_MS);
            if (coming && before < 1 && droneIn === 1) droneLandedAt = now;
        }
        lastFrame = now;
        droneLift = DRONE_FLY_UP * (droneComing ? comeHeight : goHeight)(droneIn) + droneBob(now);
        if (!listening) startListening();
        eased.x += (mouse.x - eased.x) * EASE;
        eased.y += (mouse.y - eased.y) * EASE;
        const turret = smooth(swing.turret);
        const hull = smooth(swing.hull);
        const rear = smooth(swing.rear);
        const front = smooth(swing.front);
        poseNow = poseTurn(turret, hull, rear, front);
        groundNow = Number.isFinite(tankHeight) ? tankHeight : 0;
        const far = 1 + (TURRET_POSE.far - 1) * turret + (HULL_POSE.far - TURRET_POSE.far) * hull;
        const lift = 1 + (HULL_POSE.lift - 1) * hull;
        const sideways = eased.x * MOUSE_RANGE;
        cameraAnswer.distance = Math.hypot(DISTANCE, sideways) * far;
        cameraAnswer.angle = poseTurn(turret, hull, rear, front) + Math.atan2(sideways, DISTANCE);
        cameraAnswer.height = (Number.isFinite(tankHeight) ? tankHeight : 0) + (CAMERA_UP + eased.y * MOUSE_RANGE) * far * lift;
        cameraAnswer.side = SIDE + (TURRET_POSE.side - SIDE) * turret + (HULL_POSE.side - TURRET_POSE.side) * hull;
        cameraAnswer.look = LOOK_UP + (HULL_POSE.look - LOOK_UP) * hull;
        const place = swing.grenade > 0 && parts !== undefined ? grenadePlace(model, parts) : null;
        if (place !== null) {
            freeMiddle(garageBoxes[0]);
            aimAtGrenade(place.at, place.outX, place.outY, Number.isFinite(tankHeight) ? tankHeight : 0);
            grenadeTurn = grenadeAnswer.angle + TAU * Math.round(((grenadeTurn ?? cameraAnswer.angle) - grenadeAnswer.angle) / TAU);
            const k = smooth(swing.grenade);
            cameraAnswer.angle += (grenadeTurn - cameraAnswer.angle) * k;
            cameraAnswer.distance += (grenadeAnswer.distance - cameraAnswer.distance) * k;
            cameraAnswer.height += (grenadeAnswer.height - cameraAnswer.height) * k;
            cameraAnswer.side += (grenadeAnswer.side - cameraAnswer.side) * k;
            cameraAnswer.look += (grenadeAnswer.look - cameraAnswer.look) * k;
        } else if (swing.grenade === 0) {
            grenadeTurn = null;
        }
        grenadeWhole = place !== null && swing.grenade === 1;
        // Paints: the tank's place, the drag's turn round the tank and tilt over it, and the wheel's zoom.
        const paints = smooth(swing.paints);
        cameraAnswer.side += (PAINTS_POSE.side - cameraAnswer.side) * paints;
        cameraAnswer.look += (PAINTS_POSE.look - cameraAnswer.look) * paints;
        viewTurn.shown += (viewTurn.goal - viewTurn.shown) * (1 - Math.exp(-frameMs / PAINTS_EASE_MS));
        if (!onPaints && Math.abs(viewTurn.shown) < 1e-4) viewTurn.shown = 0;
        cameraAnswer.angle -= viewTurn.shown;
        viewTilt.shown += (viewTilt.goal - viewTilt.shown) * (1 - Math.exp(-frameMs / PAINTS_EASE_MS));
        if (!onPaints && Math.abs(viewTilt.shown) < 1e-4) viewTilt.shown = 0;
        viewZoom.shown += (viewZoom.goal - viewZoom.shown) * (1 - Math.exp(-frameMs / PAINTS_ZOOM_EASE_MS));
        if (!onPaints && Math.abs(viewZoom.shown - 1) < 1e-4) viewZoom.shown = 1;
        if (viewTilt.shown !== 0 || viewZoom.shown !== 1) fitCamera(cameraAnswer, groundNow);
        if (onPaints) keepPaintsParts(garageBoxes[0]);
        // the combo equip show's rumble and jolt (the floor shakes with them, it is drawn from this answer)
        if (dronePose === 'combos') kaspComboAnim.camera(cameraAnswer);
        // Photo mode: no sideways push, so the tank stands in the middle of the screen as in the game's own photo mode.
        if (photo) cameraAnswer.side = 0;
        framed = true;
        // The floor's camera from this very answer, so the tank, the floor and its light move together in every move.
        floorView = ROOM.fromGame(cameraAnswer, Number.isFinite(tankHeight) ? tankHeight : 0, MAIN_POSE);
        readReveal(now);
        keepFloor(true);
        if (floor !== null && floor.canvas.style.display === 'none') floor.canvas.style.display = '';
        return cameraAnswer;
    }

    // The drone's move, in the game's floor axes, for a pose's turn: right of the tank on screen and towards the camera.
    const droneAt = (turn: number): { x: number; y: number; z: number } => ({
        x: -DRONE_RIGHT * Math.sin(turn) + DRONE_FRONT * Math.cos(turn) - GAME_DRONE.x,
        y: DRONE_RIGHT * Math.cos(turn) + DRONE_FRONT * Math.sin(turn) - GAME_DRONE.y,
        z: DRONE_UP - GAME_DRONE.z,
    });
    const stillDrone = droneAt(TURN);
    const combosDrone = droneAt(TURRET_POSE.turn);
    const droneAnswer: { x: number; y: number; z: number; shown: boolean } = { ...stillDrone, shown: false };

    // The Drones tab is read with the other tabs in camera(), which runs just before this in the same frame. Where the screen wants
    // the drone, it stands right of the tank for the pose's turn of this frame (so the Drones/Combos glide follows the camera's turn);
    // where the screen no longer wants it, it waits still at its own place until it has flown out. On the Combos screen the equip
    // animation's move adds on top.
    function drone(): KaspShowroomDrone | null {
        if (!framed) return null;
        framed = false;
        const wanted = droneShown && droneSits === dronePose;
        const at = wanted ? droneAt(poseNow) : droneSits === 'combos' ? combosDrone : stillDrone;
        const flight = droneSits === 'combos' ? kaspComboAnim.drone(cameraAnswer.angle) : null;
        // the flight in and out, straight down and up, with the landing's wobble (droneLift, worked out in camera())
        droneAnswer.x = at.x + (flight?.x ?? 0);
        droneAnswer.y = at.y + (flight?.y ?? 0);
        droneAnswer.z = at.z + (flight?.z ?? 0) + droneLift;
        droneAnswer.shown = droneIn > 0;
        return droneAnswer;
    }

    // The tank's parts each frame: only the Combos screen's equip animation moves them (it touches only the garage tank it started on).
    function parts(model: unknown, names: KaspShowroomModel): void {
        kaspComboAnim.frame(model, names, cameraAnswer, groundNow);
    }

    // Switched off: no floor from then on (its canvas and its calm copy go), the garage's box loses its mark and Paints ends, so the
    // screens paint the game's own background again. The box has taken its listeners off.
    feature.onOff(() => {
        floorFailed = true;
        floor?.canvas.remove();
        floor = null;
        document.documentElement.style.removeProperty(CALM_VARIABLE);
        for (const marked of document.querySelectorAll(`[${GARAGE_MARK}]`)) marked.removeAttribute(GARAGE_MARK);
        setPaints(false);
    });

    // The floor is the background from the first screen on, before any 3D tank is drawn: made when the injector's edits went in
    // (start), and put in the page when it has loaded (or by the first 3D frame). camera and drone answer null, the game's own,
    // when they throw or the box is off.
    window.__kaspShowroom = {
        start: feature.guard(() => keepFloor(false)),
        camera: feature.hook(camera, () => null),
        drone: feature.hook(drone, () => null),
        parts: feature.guard(parts),
    };
    if (document.readyState === 'loading') feature.listen(document, 'DOMContentLoaded', () => keepFloor(false), { once: true });
    else keepFloor(false);
});
