// What a full theme of the battle screen (build-plan 52h, src/hud_theme.ts) sets without a picture: the colours of what the game draws itself
// and Magnum's gauge. Pure: the injector and the file with the page's style sheet (src/modules/battle/hud_page_sheet.ts) both import it.
import type { HudChoice, HudChoices, HudSavedName } from './hud_choices';

// Where the files are: the extension's world writes it on the page (hangar_files_base.ts). Null: no theme.
export function hudThemeFolder(page: Element): string | null {
    const folder = page.getAttribute('data-kasp-hud-theme');
    return folder !== null && /^chrome-extension:\/\/[a-p]{32}\/hud_editor\/demonic\/$/.test(folder) ? folder : null;
}

const BONE = '#f3e4c6';
const EMBER = '#ffb45e';
const NONE = '#00000000';
const FIGURES = { letter: '#1d0f07', count: BONE, wait: '#ffe9c4' } as const;
// (turret, hull: the icons of the player's own devices stay the game's, in bone. FPS and ping keep the game's colours.)
const BUTTON = { text: BONE, icon: BONE, ground: NONE } as const;
type Look = Pick<HudChoice, 'colours' | 'designs'>;
const LOOKS: Readonly<Partial<Record<HudSavedName, Look>>> = {
    overdrive: { colours: { ring: '#ff7a18', rest: '#7a1606', percent: BONE, key: '#d9c7a1', letter: '#1d0f07' } },
    health: { colours: { fill: '#ff3b12', rest: '#1a0b08' } },
    reload: { colours: { fill: '#ffbf4a', rest: '#1a0b08' } },
    clock: { colours: { text: '#ffe9c4' } },
    repair: { colours: FIGURES },
    armour: { colours: FIGURES },
    damage: { colours: FIGURES },
    speed: { colours: FIGURES },
    mine: { colours: FIGURES },
    gold: { colours: FIGURES },
    grenade: { colours: FIGURES },
    nuclear: { colours: { count: FIGURES.count, wait: FIGURES.wait } },
    turret: { colours: { icon: '#efe0bd' } },
    hull: { colours: { icon: '#efe0bd' } },
    emoji: { colours: { letter: FIGURES.letter, wait: FIGURES.wait } },
    log: { colours: { mark: '#ffd69e' } },
    chat: { colours: { text: BONE, system: EMBER } },
    lock: { colours: { ring: '#ffbf4a' } },
    magnum: { colours: { angle: '#ffbf4a', power: '#ff3b12', rest: '#0b070699', text: BONE }, designs: { gauges: 'facets' } },
    // (the page's: what is behind them is in the theme's pictures, src/hud_page.ts)
    name: { colours: { text: BONE } },
    xpBar: { colours: { fill: '#ff5a12', rest: '#120304' } },
    xpText: { colours: { text: EMBER, next: '#b98a5c', icon: EMBER } },
    fullscreen: { colours: BUTTON },
    pause: { colours: BUTTON },
    table: { colours: BUTTON },
    chatBox: { colours: { ground: NONE } },
    news: { colours: { ground: NONE } },
};

// The player's own colours and designs are set aside while a theme is on; his places, sizes, what is off and the colours of the teams stay.
export function themedChoices(choices: HudChoices): HudChoices {
    const themed = new Map<HudSavedName, HudChoice>();
    for (const [name, choice] of choices) {
        const { colours, designs, ...rest } = choice;
        if (name === 'teams') themed.set(name, choice);
        else if (Object.keys(rest).length > 0) themed.set(name, rest);
    }
    for (const [name, look] of Object.entries(LOOKS) as [HudSavedName, Look][]) themed.set(name, { ...themed.get(name), ...look });
    return themed;
}
