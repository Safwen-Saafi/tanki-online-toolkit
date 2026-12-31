// The full themes of the battle screen (build-plan 52h, src/hud_theme.ts): which one the player picked, where its pictures are, and what it
// sets without a picture: the colours of what the game draws itself, Magnum's gauge, the colours of what is painted out of the game's own
// pictures (src/hud_theme_paint.ts) and how wide its letters are (src/hud_runes.ts). Pure: the injector, the file with the page's style sheet
// (src/modules/battle/hud_page_sheet.ts) and the editor's page all import it.
// A new theme: its name in HUD_THEME_NAMES (src/hud_choices.ts), its colours here, its pictures in extension/hud_editor/<name> with the names
// and the sizes of the others', its line in the manifest, and its pictures' addresses in styles/hud_editor_themes.css.
import { HUD_COLOUR_THEMES } from './hud_colour_themes';
import { THEME_DESIGN, colourThemeOf, themeOf, type HudChoice, type HudChoices, type HudSavedName, type HudThemeName } from './hud_choices';

const NONE = '#00000000';

// What a theme says of itself; the rest is alike in all of them (looksOf).
interface Palette {
    // all that is written, and what the game writes in a colour of its own: its lines in the chat, the XP
    readonly text: string;
    readonly accent: string;
    // the letter on a key's sign, and the overdrive's sign itself
    readonly letter: string;
    readonly key: string;
    readonly wait: string;
    readonly clock: string;
    readonly percent: string;
    // the overdrive's ring, and what of it is still empty
    readonly ring: string;
    readonly rest: string;
    // the two bars, which Magnum's two and the lock mark's ring go by, and what is empty of them
    readonly health: string;
    readonly reload: string;
    readonly empty: string;
    readonly gauge: string;
    readonly lock: string;
    readonly angle: string;
    // the icons of the player's own two devices, and the kill log's weapon signs: the game's drawings
    readonly device: string;
    readonly mark: string;
    readonly xp: string;
    readonly xpEmpty: string;
    readonly next: string;
    // the fund's number; none: the game's cyan
    readonly fund?: string;
}

type Look = Pick<HudChoice, 'colours' | 'designs'>;
type Looks = Readonly<Partial<Record<HudSavedName, Look>>>;
// (FPS and ping keep the game's colours)
function looksOf(of: Palette): Looks {
    const figures = { colours: { letter: of.letter, count: of.text, wait: of.wait } };
    const button = { colours: { text: of.text, icon: of.text, ground: NONE } };
    const device = { colours: { icon: of.device } };
    return {
        overdrive: { colours: { ring: of.ring, rest: of.rest, percent: of.percent, key: of.key, letter: of.letter } },
        health: { colours: { fill: of.health, rest: of.empty } },
        reload: { colours: { fill: of.reload, rest: of.empty } },
        // (one that harms keeps the game's red)
        effects: { colours: { ring: of.text } },
        clock: { colours: { text: of.clock } },
        repair: figures,
        armour: figures,
        damage: figures,
        speed: figures,
        mine: figures,
        gold: figures,
        grenade: figures,
        nuclear: { colours: { count: of.text, wait: of.wait } },
        turret: device,
        hull: device,
        emoji: { colours: { letter: of.letter, wait: of.wait } },
        log: { colours: { mark: of.mark } },
        chat: { colours: { text: of.text, system: of.accent } },
        ...(of.fund === undefined ? {} : { fund: { colours: { text: of.fund } } }),
        lock: { colours: { ring: of.lock } },
        magnum: { colours: { angle: of.angle, power: of.health, rest: of.gauge, text: of.text }, designs: { gauges: THEME_DESIGN } },
        // (the page's: what is behind them is in the theme's pictures, src/hud_page.ts)
        name: { colours: { text: of.text } },
        xpBar: { colours: { fill: of.xp, rest: of.xpEmpty } },
        xpText: { colours: { text: of.accent, next: of.next, icon: of.accent } },
        fullscreen: button,
        pause: button,
        table: button,
        chatBox: { colours: { ground: NONE } },
        news: { colours: { ground: NONE } },
    };
}

export interface HudThemeStyle {
    readonly looks: Looks;
    // the rim round a sign over the map, from the outside in: how far each colour goes, in pixels of the game's smallest sign
    readonly rims: readonly (readonly [far: number, colour: string])[];
    // a point no side holds
    readonly neutral: string;
    // the middle of the red on alert.png, from its top, in pixels of its 144: a turret's sign stands there (styles/hud_editor_themes.css has it too)
    readonly warning: number;
    // how far a letter of runes.png goes on, in 64ths of its height: all of them, but for these
    readonly next: { readonly all: number; readonly but: Readonly<Record<string, number>> };
}

export const HUD_THEMES: Readonly<Record<HudThemeName, HudThemeStyle>> = {
    // iron, bone and fire
    demonic: {
        looks: looksOf({
            text: '#f3e4c6', accent: '#ffb45e', letter: '#1d0f07', key: '#d9c7a1', wait: '#ffe9c4', clock: '#ffe9c4', percent: '#f3e4c6',
            ring: '#ff7a18', rest: '#7a1606', health: '#ff3b12', reload: '#ffbf4a', empty: '#1a0b08', gauge: '#0b070699', lock: '#ffbf4a', angle: '#ffbf4a',
            device: '#efe0bd', mark: '#ffd69e', xp: '#ff5a12', xpEmpty: '#120304', next: '#b98a5c',
        }),
        rims: [[2.6, '#0b0a0f'], [2, '#5d5c6e'], [1.1, '#23222b']],
        neutral: '#e6d3ae',
        warning: 67.5,
        next: { all: 38, but: { 1: 29, ':': 16, '.': 16, ',': 16, '-': 32, I: 17, M: 39, W: 39 } },
    },
    // steel, snow and ice. (An ally is blue: the theme's own light is a green blue, and nothing blue stands behind a side's colour.)
    ice: {
        looks: looksOf({
            text: '#eaf3ff', accent: '#9deaff', letter: '#0b2d47', key: '#c9dcf0', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#2fe3ff', rest: '#0e4058cc', health: '#2fe3ff', reload: '#eef4ff', empty: '#0a1a26', gauge: '#06121c99', lock: '#2fe3ff', angle: '#eef4ff',
            device: '#eaf3ff', mark: '#85e0ff', xp: '#2fe3ff', xpEmpty: '#0b0e12', next: '#8fb2cf', fund: '#8ff0ff',
        }),
        rims: [[2.6, '#07202f'], [2, '#e6effd'], [1.1, '#0d2534']],
        neutral: '#dfe9f7',
        warning: 66.5,
        next: { all: 39, but: { 1: 26, ':': 17, '.': 17, ',': 17, '-': 33, I: 17, M: 40, W: 40 } },
    },
    // red car paint, chrome and jet engines. (An enemy is red: no red paint stands behind a side's colour. The two bars keep the game's own
    // meaning, blue and yellow.)
    retrofuture: {
        looks: looksOf({
            text: '#fff4dc', accent: '#ffc04a', letter: '#2a0c10', key: '#efe3c8', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#ffb020', rest: '#4a2a08e6', health: '#22b8ff', reload: '#ffb428', empty: '#120c0e', gauge: '#0c050799', lock: '#ffb428', angle: '#ffb428',
            device: '#fff4dc', mark: '#ffd175', xp: '#ffab1f', xpEmpty: '#120c0e', next: '#c9a97a', fund: '#ffc04a',
        }),
        rims: [[2.6, '#14080a'], [2, '#dfe5ee'], [1.1, '#2a0c10']],
        neutral: '#f2e6c9',
        warning: 67,
        next: { all: 39, but: { 1: 26, ':': 17, '.': 17, ',': 17, '-': 33, I: 17, M: 40, W: 40 } },
    },
    // olive green armour, gold and steel. (A side's colour, blue or red, stands on dark or neutral ground only. The two bars keep the game's own
    // meaning, blue and yellow.)
    xt: {
        looks: looksOf({
            text: '#f6f1dd', accent: '#ffc747', letter: '#241603', key: '#e2aa45', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#ffb82e', rest: '#33310fe6', health: '#22b8ff', reload: '#ffb82e', empty: '#0c0f0a', gauge: '#080a0599', lock: '#ffb82e', angle: '#ffb82e',
            device: '#f6f1dd', mark: '#ffd670', xp: '#f5b03a', xpEmpty: '#0c0f0a', next: '#b9b08c', fund: '#ffc747',
        }),
        rims: [[2.6, '#0a0c06'], [2, '#e2aa45'], [1.1, '#1c2210']],
        neutral: '#ece6cc',
        warning: 68,
        next: { all: 39, but: { 1: 26, ':': 17, '.': 17, ',': 17, '-': 33, I: 17, M: 40, W: 40 } },
    },
    // black steel, silver and red lamps, in the shapes of the one before. (Its keys are black, so the letter on them is white. The two bars keep
    // the game's own meaning, blue and yellow.)
    dark: {
        looks: looksOf({
            text: '#eef1f3', accent: '#c3cf86', letter: '#f1f4f6', key: '#26282c', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#ff3b26', rest: '#3a0d0ae6', health: '#22b8ff', reload: '#ffb82e', empty: '#0b0c0d', gauge: '#07080a99', lock: '#ff5a3c', angle: '#ffb82e',
            device: '#eef1f3', mark: '#dee3eb', xp: '#9fb14a', xpEmpty: '#0b0c0d', next: '#9a9f93', fund: '#eef1f3',
        }),
        rims: [[2.6, '#07080a'], [2, '#b3b9c0'], [1.1, '#17190f']],
        neutral: '#dfe4e8',
        warning: 68,
        next: { all: 39, but: { 1: 26, ':': 17, '.': 17, ',': 17, '-': 33, I: 17, M: 40, W: 40 } },
    },
    // brass, copper, olive leather and a furnace's fire: cog wheels, pipes and gauges. (Its keys are those of a typewriter, black with a cream
    // letter. The two bars keep the game's own meaning, blue and yellow.)
    steampunk: {
        looks: looksOf({
            text: '#f3ead2', accent: '#d9b463', letter: '#f6ecd2', key: '#1a120c', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#ff8a1c', rest: '#3a1c08e6', health: '#22b8ff', reload: '#ffb82e', empty: '#100c08', gauge: '#0d090699', lock: '#ffa52e', angle: '#ffb82e',
            device: '#f0e6cf', mark: '#ece2ca', xp: '#c98434', xpEmpty: '#100c08', next: '#a3957a', fund: '#f3ead2',
        }),
        rims: [[2.6, '#0d0906'], [2, '#cfae55'], [1.1, '#24160d']],
        neutral: '#ece2ca',
        warning: 74,
        next: { all: 39, but: { 1: 33, ':': 17, '.': 17, ',': 17, '-': 33, I: 24, M: 40, W: 40 } },
    },
    // a race car: lime paint with white stripes, fat tyres on orange rims, chrome exhausts. (Its keys are a dashboard's black switches, so the letter
    // on them is white. The two bars keep the game's own meaning, blue and yellow.)
    gt: {
        looks: looksOf({
            text: '#f4f7f2', accent: '#9be22d', letter: '#ffffff', key: '#0e110e', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#93e51f', rest: '#16240ae6', health: '#22b8ff', reload: '#ffb82e', empty: '#0b0d0b', gauge: '#080a0899', lock: '#ff9a2e', angle: '#ffb82e',
            device: '#e6ebe4', mark: '#e6ebe4', xp: '#8fd422', xpEmpty: '#0b0d0b', next: '#98a08f', fund: '#f4f7f2',
        }),
        rims: [[2.6, '#080a08'], [2, '#c9ced3'], [1.1, '#1a1d1a']],
        neutral: '#e6ebe4',
        warning: 74,
        next: { all: 39, but: { 1: 26, ':': 17, '.': 17, ',': 17, '-': 33, I: 18, M: 40, W: 40 } },
    },
    // a veteran's tank: olive paint chipped to the steel, tracks, canvas on leather straps, stencilled numbers. (Its keys are a soldier's steel tags, dark
    // with a white letter. The two bars keep the game's own meaning, blue and yellow.)
    vt: {
        looks: looksOf({
            text: '#eeeadb', accent: '#b9c877', letter: '#f2efe2', key: '#12130e', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#f0b43a', rest: '#2a2413e6', health: '#22b8ff', reload: '#ffb82e', empty: '#0c0d09', gauge: '#0a0b0799', lock: '#ff9a2e', angle: '#ffb82e',
            device: '#e8e5d8', mark: '#e8e5d8', xp: '#93a24a', xpEmpty: '#0c0d09', next: '#9a9a88', fund: '#eeeadb',
        }),
        rims: [[2.6, '#0a0b07'], [2, '#b9b6aa'], [1.1, '#20221a']],
        neutral: '#e8e5d8',
        warning: 74,
        next: { all: 39, but: { 1: 26, ':': 17, '.': 17, ',': 17, '-': 33, I: 18, M: 40, W: 40 } },
    },
    // the old Tanki and its Legacy skins: moss green turrets with rivets, silver lids and guns, wooden drop boxes, a gold box as the overdrive. (Its keys
    // are dark with a white letter. The two bars keep the game's own meaning, blue and yellow.)
    legacy: {
        looks: looksOf({
            text: '#eff3e2', accent: '#93dd4e', letter: '#f5f8ee', key: '#11130d', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#ffc21f', rest: '#2b2608e6', health: '#22b8ff', reload: '#ffb82e', empty: '#0c0e09', gauge: '#0a0c0799', lock: '#ff9a2e', angle: '#ffb82e',
            device: '#e9ecdd', mark: '#e9ecdd', xp: '#5fae2c', xpEmpty: '#0c0e09', next: '#98a288', fund: '#eff3e2',
        }),
        rims: [[2.6, '#0a0c07'], [2, '#b7bcc2'], [1.1, '#232a12']],
        neutral: '#e9ecdd',
        warning: 73.5,
        next: { all: 39, but: { 1: 26, ':': 17, '.': 17, ',': 17, '-': 33, I: 18, M: 40, W: 40 } },
    },
    // our own kitten Mochi, flat and simple: one dark line round plain colours, a caramel ear, paws, golden bells, soft pink. (Its keys are white with
    // a dark letter. The two bars keep the game's own meaning, blue and yellow, and the scores have white frames.)
    kitty: {
        looks: looksOf({
            text: '#fff3f8', accent: '#ffa9cb', letter: '#7a1742', key: '#fffaf3', wait: '#ffffff', clock: '#ffffff', percent: '#ffffff',
            ring: '#ff6fa6', rest: '#2b0f1de6', health: '#22b8ff', reload: '#ffb82e', empty: '#3a1528', gauge: '#2b0f1d99', lock: '#ff9a2e', angle: '#ffb82e',
            device: '#ffffff', mark: '#ffe6f0', xp: '#ff6fa6', xpEmpty: '#3a1528', next: '#e3a8c0', fund: '#fff3f8',
        }),
        rims: [[2.6, '#2b0f1d'], [2, '#fffaf3'], [0.6, '#2b0f1d']],
        neutral: '#ffffff',
        warning: 73.2,
        next: { all: 39, but: { 1: 26, ':': 17, '.': 17, ',': 17, '-': 33, I: 17, M: 40, W: 40 } },
    },
};

export interface HudThemeOn extends HudThemeStyle {
    readonly name: HudThemeName;
    readonly folder: string;
}

// The theme the player picked, or null. Its files' address needs the extension's own, which its other world writes on the page
// (hangar_files_base.ts): without it, or with one that is not ours, there is no theme.
export function hudThemeOn(page: Element, choices: HudChoices): HudThemeOn | null {
    const name = themeOf(choices);
    const base = page.getAttribute('data-kasp-hud-base');
    if (name === null || base === null || !/^chrome-extension:\/\/[a-p]{32}\/hud_editor\/$/.test(base)) return null;
    return { name, folder: `${base}${name}/`, ...HUD_THEMES[name] };
}

// The player's own colours and designs are set aside while a theme is on; his places, sizes, what is off and the colours of the teams stay.
function under(choices: HudChoices, looks: Looks, keepsDesigns: boolean): HudChoices {
    const themed = new Map<HudSavedName, HudChoice>();
    for (const [name, choice] of choices) {
        const { colours, designs, ...others } = choice;
        const rest: HudChoice = keepsDesigns && designs !== undefined ? { ...others, designs } : others;
        if (name === 'teams' || name === 'theme') themed.set(name, choice);
        else if (Object.keys(rest).length > 0) themed.set(name, rest);
    }
    for (const [name, look] of Object.entries(looks) as [HudSavedName, Look][]) themed.set(name, { ...themed.get(name), ...look });
    return themed;
}
export const themedChoices = (choices: HudChoices, { looks }: HudThemeStyle): HudChoices => under(choices, looks, false);

// With no full theme on. A colour theme draws nothing, so his designs stay, in its colours; with none of these either, all is as he chose it.
export function colouredChoices(choices: HudChoices): HudChoices {
    const name = colourThemeOf(choices);
    return name === null ? choices : under(choices, HUD_COLOUR_THEMES[name], true);
}
