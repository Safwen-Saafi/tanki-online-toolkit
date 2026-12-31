// The colour themes of the battle screen (build-plan 52h, the owner's wish, 2026-12-31): the game's own drawings in other colours. One of them
// or one of the full themes (src/hud_theme_choices.ts) is on, never two: they are saved in one place (themeOf and colourThemeOf in
// src/hud_choices.ts). Pure, as that file is: colouredChoices there puts one over what the player chose.
// - Each goes on every part that has colours, in the game's own places. The supplies' pictures keep theirs: they tell one from another in a
//   fight. What warns the player does too: a harmful effect, the target warning, the self-destruct.
// - A new one: its name in HUD_COLOUR_NAMES, its colours here, its name in hud_editor_texts.ts (hud-editor.test.mjs says if it can be read).
import type { HudChoice, HudColourName, HudPartName } from './hud_choices';

interface Palette {
    // the health bar, the rings, the keys; then the reload bar
    readonly main: string;
    readonly second: string;
    // what is written and drawn; fainter, what matters less: the seconds, the ring of a helpful effect
    readonly pale: string;
    readonly soft: string;
    // behind all of it: dark enough for the light signs also over snow
    readonly night: string;
    // the letter on a key, and the chat's words
    readonly letter: string;
    readonly chat: string;
}

export type HudColourLooks = { readonly [P in HudPartName]?: Pick<HudChoice, 'colours'> };

function looksOf({ main, second, pale, soft, night, letter, chat }: Palette): HudColourLooks {
    const ground = `${night}b3`;
    // (what is still empty of a ring)
    const rest = `${night}d9`;
    const key = { key: main, letter };
    const supply = { colours: { ...key, count: pale, wait: soft, ground } };
    const device = { colours: { icon: pale, ground } };
    const button = { colours: { text: pale, icon: pale, ground } };
    const box = { colours: { ground } };
    return {
        repair: supply,
        armour: supply,
        damage: supply,
        speed: supply,
        mine: supply,
        gold: supply,
        grenade: { colours: { ...supply.colours, icon: pale } },
        nuclear: { colours: { count: pale, wait: soft, ring: main, icon: pale, ground } },
        turret: device,
        hull: device,
        emoji: { colours: { ...key, wait: soft, icon: pale, ground } },
        overdrive: { colours: { ...key, ring: main, rest, percent: pale, ground } },
        scoreBlue: box,
        barBlue: box,
        barRed: box,
        scoreRed: box,
        chatBox: box,
        news: box,
        clock: { colours: { text: pale } },
        health: { colours: { fill: main, rest: night } },
        reload: { colours: { fill: second, rest: night } },
        effects: { colours: { ring: soft, ground: night } },
        log: { colours: { mark: pale } },
        name: { colours: { text: pale } },
        xpBar: { colours: { fill: main, rest: `${second}80` } },
        xpText: { colours: { text: pale, next: soft, icon: pale } },
        fullscreen: button,
        pause: button,
        table: button,
        chat: { colours: { text: chat, system: main } },
        fund: { colours: { text: pale, ground } },
        magnum: { colours: { angle: main, power: soft, rest, text: pale } },
        lock: { colours: { target: main, ring: soft, rest } },
    };
}

export const HUD_COLOUR_THEMES: Readonly<Record<HudColourName, HudColourLooks>> = {
    // pink and violet
    neon: looksOf({ main: '#ff4fd8', second: '#8a5cff', pale: '#ffb8f1', soft: '#cbb8ff', night: '#2b1052', letter: '#1a0b33', chat: '#ffe3fa' }),
    // cyan and hot pink
    cyber: looksOf({ main: '#14e6ff', second: '#ff2e88', pale: '#b8f6ff', soft: '#ffb3d4', night: '#0a1430', letter: '#04222b', chat: '#e2fbff' }),
    // lime and purple
    acid: looksOf({ main: '#b8ff1f', second: '#a566ff', pale: '#e4ffa3', soft: '#d9c2ff', night: '#16240a', letter: '#142200', chat: '#f3ffd9' }),
    // green and mint
    emerald: looksOf({ main: '#16d67a', second: '#c4ffd9', pale: '#c2ffdf', soft: '#8ff0bd', night: '#05291a', letter: '#012614', chat: '#e4fff0' }),
    // deep blue and aqua
    ocean: looksOf({ main: '#3d8bff', second: '#5ff0e0', pale: '#c4f4ff', soft: '#a4dcff', night: '#04142f', letter: '#010c20', chat: '#e3f7ff' }),
    // violet and sky blue
    amethyst: looksOf({ main: '#b678ff', second: '#9fc0ff', pale: '#e8d3ff', soft: '#c9d2ff', night: '#200f45', letter: '#170433', chat: '#f3e9ff' }),
    // soft pink and cream
    rose: looksOf({ main: '#ff94ae', second: '#ffe2cf', pale: '#ffdfe7', soft: '#ffc7d3', night: '#3d1626', letter: '#38091a', chat: '#fff0f3' }),
    // red and salmon
    ruby: looksOf({ main: '#ff3650', second: '#ffb199', pale: '#ffd2cf', soft: '#ffb9b0', night: '#2e060f', letter: '#1f0006', chat: '#ffe9e6' }),
    // orange and pink
    sunset: looksOf({ main: '#ff8c2e', second: '#ff4585', pale: '#ffdcb0', soft: '#ffbfb3', night: '#3a0f30', letter: '#2e0d00', chat: '#fff0df' }),
    // gold and cream
    gold: looksOf({ main: '#ffc22e', second: '#fff1c7', pale: '#ffe9ad', soft: '#ffd98c', night: '#261a04', letter: '#261800', chat: '#fff8e3' }),
    // white and grey
    silver: looksOf({ main: '#eef2f6', second: '#8e9aaa', pale: '#ffffff', soft: '#cdd5de', night: '#14181e', letter: '#0c0f13', chat: '#ffffff' }),
};
