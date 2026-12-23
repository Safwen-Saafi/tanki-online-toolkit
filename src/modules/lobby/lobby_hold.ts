// MAIN-world content script (owner 2026-12-23: "i need the lobby to be fully loaded before seeing it, so include it in the loading
// screen"): the game's own loading screen kept over the lobby until the lobby is whole.
// The game opens the lobby as soon as the player's data is there, whether or not its hangar is loaded, and draws plain black until it
// is; our look's pictures can take longer still. The injector's edit (patchLobbyHold) sits where the game's root component draws
// either the loading screen or the lobby: each time it draws, it asks __kaspLobbyHold, and while the answer is yes it draws both, the
// lobby with the same loading screen on top. So the lobby's 3D runs and loads under it, the loading screen is the very one that was
// already showing (its tip, the player's own picture or video go on), and nothing of the game's is made twice.
// It is asked for once each time the lobby's 3D is made: at the game's start and on coming back from a battle, never on coming back
// from the garage or the shop. lobby.ts tells picture by picture whether the lobby is whole; after WHOLE_PICTURES whole ones in a row
// (the first ones are the heavy ones: the graphics card gets its pictures then) the loading screen goes.
// It can never keep the player out: a piece that fails to load counts as done, the lobby going off lets go at once, and LONGEST_S
// seconds on the screen are the most it stays, whatever is missing.
import { GAME_CLASS } from '../../game_classes';
import { startBox } from '../core/box';

// What lobby.ts gives: whether our lobby is running (with it off or broken there is nothing to wait for), and what to do the moment the
// lobby is shown.
interface LobbyLink {
    readonly running: () => boolean;
    readonly shown: () => void;
}
interface KaspLobbyHold {
    readonly link: (lobby: LobbyLink) => void;
    // the loading screen is being kept over the lobby
    readonly on: () => boolean;
    // the lobby has not been whole yet since its 3D was made: its pictures are still wanted
    readonly waiting: () => boolean;
    // one lobby picture drawn: null when it was whole, else what is still missing
    readonly picture: (missing: string | null) => void;
    readonly letGo: (why: string) => void;
    // the last time the loading screen was kept: how long, and why it went
    readonly last: () => { readonly ms: number; readonly why: string } | null;
}
// The game's root component, a React one: drawn again when the loading screen may go.
interface Root {
    readonly forceUpdate: (done?: () => void) => void;
}

export const kaspLobbyHold: KaspLobbyHold = (function () {
    const LOG = '[KI-test][lobby-hold]';
    // on <html> while the loading screen is kept; lobby.css puts it above the lobby's own layers
    const MARK = 'data-kasp-lobby-hold';
    const WHOLE_PICTURES = 3;
    const LONGEST_S = 30;
    // back from a battle the loading screen comes up anew: shown for a few pictures only it would be a flash
    const SHORTEST_MS = 500;
    const feature = startBox('lobby-hold', () => {});
    const page = document.documentElement;
    const loaders = document.getElementsByClassName(GAME_CLASS.appLoader);

    let lobby: LobbyLink | null = null;
    // since the lobby's 3D was made: the main lobby was drawn, the lobby was whole, and the whole pictures in a row
    let opened = false;
    let whole = false;
    let inRow = 0;
    let missing = 'the first picture';
    let held: { readonly root: Root; readonly since: number; readonly least: number; readonly clock: number } | null = null;
    let last: { readonly ms: number; readonly why: string } | null = null;

    function ended(why: string): Root | null {
        if (held === null) return null;
        const { root, since, clock } = held;
        feature.clear(clock);
        held = null;
        last = { ms: Math.round(performance.now() - since), why };
        return root;
    }
    // Outside a draw of the root: it is drawn again, without the loading screen. The mark goes once that is on the page.
    function letGo(why: string): void {
        const root = ended(why);
        if (root === null) return;
        try {
            lobby?.shown();
        } finally {
            root.forceUpdate(() => page.removeAttribute(MARK));
        }
    }

    function hold(root: Root): void {
        // seconds with the game on the screen: a hidden tab draws no lobby, so it cannot become whole there
        let seconds = 0;
        const clock = feature.interval(() => {
            if (document.hidden || ++seconds < LONGEST_S) return;
            console.warn(`${LOG} the lobby was not whole after ${LONGEST_S} seconds, shown as it is; still missing: ${missing}`);
            letGo(`${LONGEST_S} seconds, still missing: ${missing}`);
        }, 1000);
        held = { root, since: performance.now(), least: loaders.length > 0 ? 0 : SHORTEST_MS, clock };
        page.setAttribute(MARK, '');
    }

    // Called by the game's root component in every draw of its own: main = it draws the main lobby, scene = it draws the 3D the lobby
    // and the garage share (not in a battle). The answer: draw the loading screen on top.
    function ask(root: Root, main: boolean, scene: boolean): boolean {
        if (!scene) {
            opened = false;
            whole = false;
            inRow = 0;
            missing = 'the first picture';
        } else if (main && !opened) {
            opened = true;
            if (!whole && lobby?.running() === true) hold(root);
        }
        if (held === null) return false;
        if (main && scene) return true;
        // the player is somewhere else already (a battle, the garage)
        ended('another screen');
        page.removeAttribute(MARK);
        return false;
    }

    function picture(stillMissing: string | null): void {
        if (whole) return;
        inRow = stillMissing === null ? inRow + 1 : 0;
        if (stillMissing !== null) missing = stillMissing;
        if (inRow < WHOLE_PICTURES) return;
        whole = true;
        if (held === null) return;
        const left = held.least - (performance.now() - held.since);
        if (left > 0) feature.timeout(() => letGo('whole'), left);
        else letGo('whole');
    }

    feature.onOff(() => letGo('switched off'));
    window.__kaspLobbyHold = feature.hook(ask, () => false);

    return {
        link: (given) => {
            lobby = given;
        },
        on: () => held !== null,
        waiting: () => !whole,
        picture: feature.guard(picture),
        letGo: feature.guard(letGo),
        last: () => last,
    };
})();
