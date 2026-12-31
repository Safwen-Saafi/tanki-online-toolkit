// How each part of the battle screen looks on the editor's page (build-plan 52b, hud_editor.ts): plain boxes and the game's own
// pictures, sized and coloured by styles/hud_editor.css in the part's own pixels (--kasp-hud-px: one of the game's interface pixels, with
// the size the player gave the part in it). hud_editor.ts gives each part its place; the parts' measures are in hud_editor_sums.ts. The
// tanks on the radar, the numbers, the keys, the health, how far a ring or a bar has gone, the time, the mode's sign, the points, the lines
// of the kill log and of the chat and the devices' pictures are samples: the page shows no battle. The fund's two small signs and the
// points' letters are drawings of ours.
// Behind the parts is what else shows a side in battle (drawScene, the owner's wish, 2026-12-29): the signs that float over the map, and a
// name with its health bar over a tank. It is there to see the team colours on, and is no part: nothing on it is picked.
// The rank block shows the player's own rank, name and XP: the lobby's top bar has the same block, read when the page opens. The keys on the
// three buttons in the top right corner and the numbers of FPS and ping are samples.
import { element } from '../../dom';
import { GAME_CLASS, dot } from '../../game_classes';
import { HUD_COLOUR_THEMES } from '../../hud_colour_themes';
import { HUD_PARTS } from '../../hud_choices';
import type { HudChoice, HudColourName, HudPartName, HudSide, HudThemeName } from '../../hud_choices';
import { CHAT_BUTTONS_MARK, HUD_PAGE_COLOURS } from '../../hud_page';
import { HUD_THEMES } from '../../hud_theme_choices';
import { texts } from './hud_editor_texts';

const GROUND = '#1a1a1a80';
const SIGN = { key: '#ffffff', letter: '#000000' };
const NUMBERS = { count: '#ffffff', wait: '#bfd5ff' };
const supplyColours = (icon: string) => ({ ...SIGN, ...NUMBERS, icon, ground: GROUND });

// The game's own colours of the parts (read in its code, src/hud_parts.ts, and in its sheet of icons), drawn when the player has picked
// none.
export const GAME_COLOURS: { readonly [P in HudPartName]: Readonly<Record<(typeof HUD_PARTS)[P]['colours'][number], string>> } = {
    radar: {},
    health: { fill: '#33bbff', rest: '#303030' },
    repair: supplyColours('#bfe500'),
    armour: supplyColours('#eadc99'),
    damage: supplyColours('#ff3333'),
    speed: supplyColours('#ffff00'),
    mine: supplyColours('#36b24a'),
    gold: supplyColours('#ffbd00'),
    nuclear: { ...NUMBERS, ring: '#fad12d', icon: '#ffcc00', ground: GROUND },
    grenade: supplyColours('#ffffff'),
    turret: { icon: '#ffffff', ground: GROUND },
    hull: { icon: '#ffffff', ground: GROUND },
    emoji: { ...SIGN, wait: NUMBERS.wait, icon: '#ffffff', ground: GROUND },
    overdrive: { ...SIGN, ring: '#ffee00', rest: '#80770080', percent: '#ffffff', ground: '#1a1a1a40' },
    scoreBlue: { ground: GROUND },
    barBlue: { ground: GROUND },
    clock: { text: '#ffffff' },
    barRed: { ground: GROUND },
    scoreRed: { ground: GROUND },
    log: { mark: '#ffffff' },
    reload: { fill: '#ffff00', rest: '#303030' },
    effects: { ring: '#ffffff', harm: '#ff3350', ground: '#1a1a1a' },
    chat: { text: '#ffffff', system: '#ffbc09' },
    fund: { text: '#00d4ff', ground: '#1a1a1abf' },
    magnum: { angle: '#a2ff6a', power: '#ffdd2c', rest: '#00000080', text: '#ffffff' },
    lock: { target: '#ff3131', ring: '#ffbc09', rest: '#00000080' },
    alert: { icon: '#ffffff', ground: '#ff3233' },
    destroy: { stripes: '#fe4546', glow: '#62000066' },
    ...HUD_PAGE_COLOURS,
};

// The part's colours, the player's or else the game's, for its rules in hud_editor.css.
export function tint(made: HTMLElement, name: HudPartName, colours: Readonly<Record<string, string>> | undefined): void {
    const game: Readonly<Record<string, string>> = GAME_COLOURS[name];
    for (const colour of HUD_PARTS[name].colours) made.style.setProperty(`--kasp-hud-${colour}`, colours?.[colour] ?? game[colour] ?? '');
}

// The game has three more blues and reds for the sides: the words of the battle messages and of the box one types in, that box's frame, and
// the rings round the points beside the score. With a team colour of the player's all of them are his.
export const GAME_SIDES = {
    words: { allies: '#50b6ff', enemies: '#ff7c7c' },
    frame: { allies: '#00d4ff', enemies: '#fe6666' },
    taken: { allies: '#00d7ff', enemies: '#ff7c7c' },
} as const satisfies Readonly<Record<string, Readonly<Record<HudSide, string>>>>;

const POSITIONS = ['--kasp-hud-x', '--kasp-hud-y'] as const;

// a tank on the radar, from the radar's top left corner
function tank(x: number, y: number, enemy = false): HTMLElement {
    const made = element('i', enemy ? 'kasp-hud-tank kasp-hud-enemy' : 'kasp-hud-tank');
    [x, y].forEach((n, i) => made.style.setProperty(POSITIONS[i] ?? '', String(n)));
    return made;
}

// the sign with its key over a button, the number left under it
const sign = (key: string): HTMLElement => element('i', 'kasp-hud-key', key);
const count = (left: string): HTMLElement => element('span', 'kasp-hud-count', left);
// the seconds counted down on a button, there only while the player picks their colour (hud_editor.css)
const wait = (): HTMLElement => element('span', 'kasp-hud-wait', '12');

// what stands on a part, in a box of this look
function holding(look: string, ...on: readonly HTMLElement[]): HTMLElement {
    const made = element('div', look);
    made.append(...on);
    return made;
}
// a button: its icon on its ground, with what hangs on it
const button = (...on: readonly HTMLElement[]): HTMLElement => holding('kasp-hud-button', element('i', 'kasp-hud-icon'), ...on);
// one whose icon is at this place of the sheet of icons
function supply(place: number, key: string, left: string): HTMLElement {
    const made = button(sign(key), count(left), wait());
    made.classList.add('kasp-hud-supply');
    made.style.setProperty('--kasp-hud-cell', String(place));
    return made;
}

// The points of Control Points, which go along with the score: those a side holds stand beside it, the free ones under the clock. Each
// has a letter, and a ring that says how much of it is taken, in percent.
function points(...held: readonly (readonly [letter: string, taken: number])[]): HTMLElement {
    const letters = held.map(([letter, taken]) => {
        const made = element('b', '', letter);
        made.style.setProperty('--kasp-hud-left', `${taken}%`);
        return made;
    });
    return holding('kasp-hud-points', ...letters);
}
// a side's score: the mode's sign and the number, in its team's colour (hud_editor.css), and its bar, which fills away from the clock
const score = (side: string, number: string, held: HTMLElement): HTMLElement => holding(`kasp-hud-score ${side}`, element('i', ''), element('span', '', number), held);
const bar = (side: string): HTMLElement => holding(`kasp-hud-bar ${side}`, element('i', ''));
const [BLUE, RED] = ['kasp-hud-blue', 'kasp-hud-red'];

// a line of the kill log: who, with what (an icon of the page's own small sheet), whom
function kill(team: string, weapon: number, other: string): HTMLElement {
    const made = element('div', 'kasp-hud-kill');
    const player = (side: string): HTMLElement => element('b', side, texts().killers[side === BLUE ? 'allies' : 'enemies']);
    const icon = element('div', 'kasp-hud-weapon');
    icon.style.setProperty('--kasp-hud-cell', String(weapon));
    made.append(player(team), icon, player(other));
    return made;
}
// as many as the game shows at most; in a low window the last ones do not fit there either
const KILLS = [[BLUE, 0, RED], [RED, 1, BLUE], [BLUE, 2, RED], [BLUE, 1, RED], [RED, 2, BLUE], [RED, 0, BLUE], [BLUE, 2, RED]] as const;

// a sign of the target warning: the turret's, at this place of the page's own small sheet, on the triangle, which is its first
function alertSign(place: number): HTMLElement {
    const made = element('i', '');
    made.style.setProperty('--kasp-hud-cell', String(place));
    return made;
}

// an active effect: its sign, at this place of the page's own three, and the ring that shows how long it still runs
function effect(place: number, left: number, harms = false): HTMLElement {
    const made = holding(harms ? 'kasp-hud-effect kasp-hud-harm' : 'kasp-hud-effect', element('i', 'kasp-hud-ring'));
    made.style.setProperty('--kasp-hud-cell', String(place));
    made.style.setProperty('--kasp-hud-left', `${left}%`);
    return made;
}

// The rank's picture, or a plain star when the lobby does not show it.
function rank(): HTMLElement {
    const theirs = document.querySelector(dot(GAME_CLASS.rankIcon));
    if (!(theirs instanceof HTMLImageElement)) return holding('', element('i', ''));
    const made = document.createElement('img');
    made.src = theirs.src;
    made.alt = '';
    // (the browser's own drag of a picture would take the mouse from the page)
    made.draggable = false;
    return holding('', made);
}
// A text in one piece, as wide as it is: hud_editor.ts measures it.
const name = (): HTMLElement => holding('', element('span', '', document.querySelector(dot(GAME_CLASS.progress))?.firstElementChild?.textContent?.trim() || texts().parts.name));
// the numbers with their sign: what the player has, and after the slash what the next rank needs
function numbers(): HTMLElement {
    const theirs = document.querySelector(`${dot(GAME_CLASS.xpText)} ${dot(GAME_CLASS.xpValue)}`)?.textContent ?? '';
    const [, has, next] = /^([^/]*\d)(\s*\/.*)$/s.exec(theirs) ?? ['', '180 500', ' / 200 000'];
    const line = element('span', '');
    line.append(element('i', ''), element('b', '', has), element('b', 'kasp-hud-next', next));
    return holding('', line);
}

// a button of the top right corner: its key, then its picture
const screen = (key: string): HTMLElement => holding('kasp-hud-screen', element('b', '', `[${key}]`), element('i', ''));
// FPS or ping: its words, then the number
const rate = (words: string, number: string): HTMLElement => holding('kasp-hud-rate', element('b', '', `${words}: `), element('b', 'kasp-hud-value', number));

// the box one types in, as it is when he types to his team: the round button that changes to whom, to whom, his words
function typing(): HTMLElement {
    const made = holding(`kasp-hud-typing ${BLUE}`, element('i', ''), element('b', '', texts().typing.to), element('b', '', texts().typing.words));
    // ... and beside it the game's red "!"
    const sign = element('i', '');
    // ... and the translation buttons, while they are switched on: they show only with a theme, whose frame has them in it
    const page = document.documentElement;
    const codes = page.hasAttribute(CHAT_BUTTONS_MARK) ? (page.getAttribute(CHAT_BUTTONS_MARK) ?? '').split(' ') : [];
    if (codes.length === 0) return holding('', made, sign);
    const flags = (page.getAttribute('data-kasp-hud-base') ?? '').replace(/hud_editor\/$/, 'flags/');
    const buttons = codes.map((code, i) => {
        const flag = element('i', '');
        flag.style.setProperty('background-image', `url("${flags}${code}.webp")`);
        return holding('', flag, element('b', '', `Alt+${i + 1}`));
    });
    return holding('kasp-hud-translated', made, sign, holding('kasp-hud-translate', ...buttons));
}
// the battle messages: one of each side, in one piece that is as wide as they are (hud_editor.ts measures it)
function news(): HTMLElement {
    const lines = element('span', '');
    lines.append(element('b', BLUE, texts().news.allies), element('b', RED, texts().news.enemies));
    return holding('', lines);
}

// A line of the chat: the name in its side's colour, with what is said to the team, then what is said to all.
const line = (side: string, toTeam: string, ...toAll: readonly HTMLElement[]): HTMLElement =>
    holding(side, element('b', '', `${texts().samples[side === BLUE ? 'allies' : 'enemies']}: ${toTeam}`), ...toAll);
const said = (side: string, words: string): HTMLElement => line(side, '', element('span', '', words));
// as many as the game shows at most, one of each kind among them: a line of the game's own, one to the team, and an emoji
function chat(): HTMLElement {
    const { shot, thanks, game, close, flag, team, emoji, end } = texts().chat;
    return holding(
        '',
        said(RED, shot),
        said(BLUE, thanks),
        element('div', 'kasp-hud-system', game),
        said(RED, close),
        said(BLUE, flag),
        line(BLUE, team),
        line(BLUE, '', element('i', '', emoji)),
        said(RED, end),
    );
}

const DRAWINGS: Readonly<Record<HudPartName, () => HTMLElement>> = {
    radar: () => holding('', tank(85, 23, true), tank(121, 29), tank(73, 49), tank(68, 89)),
    health: () => holding('', element('i', '')),
    repair: () => supply(0, '1', '63k'),
    armour: () => supply(1, '2', '28k'),
    damage: () => supply(2, '3', '27k'),
    speed: () => supply(3, '4', '101k'),
    mine: () => supply(4, '5', '140k'),
    gold: () => supply(5, '6', '3'),
    nuclear: () => button(element('i', 'kasp-hud-ring'), count('103'), wait()),
    grenade: () => supply(6, 'F', '63'),
    turret: () => button(),
    hull: () => button(),
    emoji: () => button(sign('E'), wait()),
    overdrive: () => holding('', element('i', 'kasp-hud-ring'), element('span', 'kasp-hud-percent', '70%'), sign('L Shift')),
    scoreBlue: () => score(BLUE, '12', points(['A', 100], ['B', 60])),
    barBlue: () => bar(BLUE),
    clock: () => holding('', element('span', '', '12:04'), points(['D', 0])),
    barRed: () => bar(RED),
    scoreRed: () => score(RED, '9', points(['C', 100])),
    log: () => holding('', ...KILLS.map(([team, weapon, other]) => kill(team, weapon, other))),
    reload: () => holding('', element('i', '')),
    effects: () => holding('', effect(0, 70), effect(1, 45), effect(2, 60, true)),
    rank,
    name,
    xpBar: () => holding('', element('i', '')),
    xpText: numbers,
    fullscreen: () => screen('F11'),
    pause: () => screen('P'),
    table: () => screen('TAB'),
    fps: () => rate('FPS', '120'),
    ping: () => rate('Ping', '45'),
    chatBox: typing,
    news,
    chat,
    // its sign, a crystal and the number
    fund: () => holding('', element('i', ''), element('b', '', ':'), element('i', 'kasp-hud-crystal'), element('b', 'kasp-hud-sum', '25 000')),
    // (what is on these two goes by their design: hud_editor_designs.ts)
    magnum: () => holding(''),
    lock: () => holding(''),
    // one of each turret: Striker, Gauss, Juggernaut and Scorpion
    alert: () => holding('', ...[1, 2, 3, 4].map(alertSign)),
    // the row along the top of the window, and the one along its bottom
    destroy: () => holding('', element('i', ''), element('i', '')),
};

export function drawPart(name: HudPartName): HTMLElement {
    const made = DRAWINGS[name]();
    made.classList.add('kasp-hud-part', `kasp-hud-${name}`);
    return made;
}

// A theme's pictures are put on the parts by styles/hud_editor_themes.css, for all that is in an element with this mark; none for the game's own.
export function wearTheme(made: HTMLElement, theme: HudThemeName | null): void {
    if (theme === null) delete made.dataset['hudTheme'];
    else made.dataset['hudTheme'] = theme;
}
// A theme's small sample: three real parts, by their left upper corner in a box of 218 by 123 of the game's pixels.
type Sampled = readonly (readonly [HudPartName, number, number])[];
const SAMPLED: Sampled = [['overdrive', 10, 33], ['repair', 112, 42], ['mine', 162, 42]];
// ... and a colour theme's with the two bars under the buttons: they have its two colours
const SAMPLED_COLOURS: Sampled = [['overdrive', 10, 33], ['repair', 112, 31], ['mine', 162, 31], ['health', 112, 104], ['reload', 112, 113]];
function sample(parts: Sampled, looks: Readonly<Partial<Record<HudPartName, Pick<HudChoice, 'colours'>>>>): HTMLElement {
    const made = element('div', 'kasp-hud-worn');
    for (const [name, x, y] of parts) {
        const part = drawPart(name);
        tint(part, name, looks[name]?.colours);
        [x, y].forEach((n, i) => part.style.setProperty(POSITIONS[i] ?? '', String(n)));
        made.append(part);
    }
    return made;
}
export function themeSample(theme: HudThemeName | null): HTMLElement {
    const made = sample(SAMPLED, theme === null ? {} : HUD_THEMES[theme].looks);
    wearTheme(made, theme);
    return made;
}
export const colourSample = (theme: HudColourName): HTMLElement => sample(SAMPLED_COLOURS, HUD_COLOUR_THEMES[theme]);

// ---- what is behind the parts ----

const LOOKS = { allies: BLUE, enemies: RED } as const satisfies Readonly<Record<HudSide, string>>;
// the signs with a white drawing, by their places on the page's small sheet of them; a point's is a dark letter in a round
const [BASE, FLAG, BALL] = [0, 1, 2];
// where each hangs, as a percent of the window: the allies' on the left and the enemies' on the right, beside the open box of the team
// colours and clear of the bar and of the parts' own places
const SIGNS: readonly (readonly [side: HudSide, sign: number | string, x: number, y: number])[] = [
    ['allies', BASE, 25, 37],
    ['allies', FLAG, 34, 34],
    ['allies', BALL, 20.5, 44],
    ['allies', 'A', 32, 46],
    ['enemies', BASE, 75, 47],
    ['enemies', FLAG, 66, 34],
    ['enemies', BALL, 79.5, 53],
    ['enemies', 'B', 68, 46],
];
const NAMES = [['allies', 30, 57], ['enemies', 71, 57]] as const satisfies readonly (readonly [HudSide, number, number])[];

function hung(made: HTMLElement, x: number, y: number): HTMLElement {
    made.style.setProperty('left', `${x}%`);
    made.style.setProperty('top', `${y}%`);
    return made;
}

function mapSign(side: HudSide, sign: number | string): HTMLElement {
    if (typeof sign === 'string') return element('i', `kasp-hud-sign kasp-hud-point ${LOOKS[side]}`, sign);
    const made = element('i', `kasp-hud-sign ${LOOKS[side]}`);
    made.style.setProperty('--kasp-hud-cell', String(sign));
    return made;
}

export function drawScene(): HTMLElement {
    const made = holding(
        'kasp-hud-scene',
        ...SIGNS.map(([side, sign, x, y]) => hung(mapSign(side, sign), x, y)),
        ...NAMES.map(([side, x, y]) => hung(holding(`kasp-hud-who ${LOOKS[side]}`, element('b', '', texts().samples[side]), element('i', '')), x, y)),
    );
    // (samples, with nothing to press)
    made.setAttribute('aria-hidden', 'true');
    return made;
}
