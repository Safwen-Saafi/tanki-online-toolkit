// Isolated-world content script for the player's own screen pictures (build-plan 23). The game has three backgrounds the player can
// change, each reached by the game's own named style class, never by a number or the seasonal address:
//   - the picture-and-tips screen shown when a battle loads: its picture layer is .ApplicationLoaderComponentStyle-container.-background
//     (the logo, ring, tip, "Next hint" and bottom fade sit in another layer above it and stay the game's);
//   - the plain gradient screen shown during lobby screen changes: .LobbyLoaderComponentStyle-container, and the play page's own
//     first loading screen, #preloader, which looks the same;
//   - the start screen's frame, .-entranceBackground (a class of a style object with no name): the picture behind "Press any button
//     to start". The login and sign-up screens use the same frame and are never touched (owner 2026-12-16): the rule is for the
//     frame holding the start screen's own content only. Its dark top fade, a layer inside it, stays; while the start screen is
//     skipped it shows for one frame at most, so its picture is not used then.
// At document_start this script reads the three saved pictures once and writes one style element of its own with the rules for the
// pictures that are set. Nothing watches the page and nothing is rewritten while playing: a new or removed picture applies at the
// next start (the settings tab reloads the game when settings close). It also exports kaspLoadingScreens for the settings
// tab, which makes the picture from the player's file with fromFile and checks a saved value with isPicture.
// A row of the settings tab may also hold a video (loading_videos.ts, owner 2026-12-16): a screen shows one of the two, never both.
// While its video comes first (videoFirst), the screen's picture stays saved but its rule is not written, so nothing is under the video.
// The Random Tanki loading screens switch (build-plan 30) puts a picture of the bundled pack (extension/loading_art/, listed in
// data/loading_art.json) on the battle and plain screens, a new one each time; while it is on, the player's own pictures for
// those two screens are not used: see startArt.
// Its start work runs in a feature box (core/box.ts); switched off, the stylesheets stay: the picture showing keeps showing, and
// the next screens show the last pictures put in.
import { GAME_CLASS, dot } from '../../game_classes';
import type { KaspBox } from '../core/box';
import { startBox } from '../core/box';
import { kaspSwitches } from '../core/switches';

// Published by src/modules/screens/loading_screens.ts (build-plan 23). fromFile makes the saved picture of a loading screen from the
// player's file: "notImage" when the browser cannot open it, "tooBig" when it is over 25 MB or still too long as text at the lowest
// quality. isPicture says whether a saved value is an image address the module would draw.
type KaspLoadingPicture =
    | { readonly ok: true; readonly value: string }
    | { readonly ok: false; readonly reason: 'notImage' | 'tooBig' };

// The three screens a picture or a video can go on.
export type KaspLoadingScreenKey = 'battle' | 'plain' | 'start';

// videoCanPlay: the screen can play a video now (the random pictures take the battle and plain screens; a skipped start screen is
// never shown). videoFirst: the screen's video, if one is saved, is the one it shows. putVideoFirst saves which of the two comes first.
interface KaspLoadingScreens {
    readonly fromFile: (file: Blob) => Promise<KaspLoadingPicture>;
    readonly isPicture: (value: string | null) => boolean;
    readonly pictureKey: (screen: KaspLoadingScreenKey) => string;
    readonly videoKey: (screen: KaspLoadingScreenKey) => string;
    readonly videoCanPlay: (screen: KaspLoadingScreenKey) => boolean;
    readonly videoFirst: (screen: KaspLoadingScreenKey) => boolean;
    readonly putVideoFirst: (screen: KaspLoadingScreenKey, first: boolean) => boolean;
}

export const kaspLoadingScreens: KaspLoadingScreens = (function () {
    'use strict';

    const LOG = '[KI-test][loading-screens]';
    // The saved pictures (src/modules/screens/settings_tab.ts has the same two keys; change both together). Each is an image data: address,
    // no key meaning the game's own screen. The page's security policy allows data: pictures but not blob: ones.
    const BATTLE_KEY = 'kasp_loadpic_battle';
    const PLAIN_KEY = 'kasp_loadpic_plain';
    const START_KEY = 'kasp_loadpic_start';
    const STYLE_ID = 'kasp-loading-screens';
    // The Random Tanki loading screens switch (build-plan 30; settings_tab.ts has the same key).
    const ART_KEY = 'kasp_loadingart';
    // The Skip the start screen switch (injector.ts and settings_tab.ts have the same key).
    const SKIP_START_KEY = 'kasp_skipstart';
    // Each screen's saved picture, its note that the video comes first when both are saved (VIDEO_FIRST, no key when the picture
    // does), and the switch that stops its video.
    const SCREENS: Record<KaspLoadingScreenKey, { readonly picture: string; readonly video: string; readonly videoStop: string }> = {
        battle: { picture: BATTLE_KEY, video: 'kasp_loadvid_battle', videoStop: ART_KEY },
        plain: { picture: PLAIN_KEY, video: 'kasp_loadvid_plain', videoStop: ART_KEY },
        start: { picture: START_KEY, video: 'kasp_loadvid_start', videoStop: SKIP_START_KEY },
    };
    const VIDEO_FIRST = '1';

    // A picture is at most this long as text (about 900 KB of image); the file picked may be up to MAX_FILE_BYTES.
    const MAX_TEXT_LENGTH = 1_200_000;
    // A saved value from elsewhere (an older version, a hand edit) may be a little longer; past this it is not read at all.
    const MAX_READ_LENGTH = 2_000_000;
    const MAX_FILE_BYTES = 25 * 1024 * 1024;
    const MAX_SIDE = 1920;
    const QUALITIES: readonly number[] = [0.85, 0.7, 0.5];
    // Only characters that cannot end a url("...") early or add a rule: the data: address of an image in base64.
    const PICTURE_ADDRESS = /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

    function isPicture(value: string | null): value is string {
        return value !== null && value.length <= MAX_READ_LENGTH && PICTURE_ADDRESS.test(value);
    }

    const pictureKey = (screen: KaspLoadingScreenKey): string => SCREENS[screen].picture;
    const videoKey = (screen: KaspLoadingScreenKey): string => SCREENS[screen].video;
    const videoCanPlay = (screen: KaspLoadingScreenKey): boolean => !kaspSwitches.isOn(SCREENS[screen].videoStop);

    // The video comes first when it can play and the player picked it last, or when there is no picture to show.
    function videoFirst(screen: KaspLoadingScreenKey): boolean {
        if (!videoCanPlay(screen)) return false;
        return kaspSwitches.getChoice(SCREENS[screen].video) === VIDEO_FIRST || !isPicture(kaspSwitches.getChoice(SCREENS[screen].picture));
    }

    function putVideoFirst(screen: KaspLoadingScreenKey, first: boolean): boolean {
        return kaspSwitches.setChoice(SCREENS[screen].video, first ? VIDEO_FIRST : null);
    }

    // The picture fills the screen, its edges cropped. !important, because the game's own rules also set a background.
    function rule(selector: string, picture: string): string {
        return `${selector} { background: url("${picture}") center / cover no-repeat !important; }`;
    }

    function start(): void {
        const battle = kaspSwitches.getChoice(BATTLE_KEY);
        const plain = kaspSwitches.getChoice(PLAIN_KEY);
        const entrance = kaspSwitches.getChoice(START_KEY);
        const rules: string[] = [];
        // While the random pictures are on, the player's own battle and plain pictures are not used (owner 2026-11-29: one of the two).
        const art = kaspSwitches.isOn(ART_KEY);
        const skipStart = kaspSwitches.isOn(SKIP_START_KEY);
        // A screen whose video comes first gets no picture, and neither does the page's own first screen, #preloader, while the
        // plain video comes first: it never plays a video (owner 2026-12-16: it shows while the game's code is being prepared, too
        // busy a time for a video to start), so it keeps the game's own look then.
        if (!art && isPicture(battle) && !videoFirst('battle')) rules.push(rule(`${dot(GAME_CLASS.appLoader)}.-background`, battle));
        if (!art && isPicture(plain) && !videoFirst('plain')) rules.push(rule(`${dot(GAME_CLASS.lobbyLoader)}, #preloader`, plain));
        if (!skipStart && isPicture(entrance) && !videoFirst('start')) {
            rules.push(rule(`.-entranceBackground:has(${dot(GAME_CLASS.startScreen)})`, entrance));
        }
        if (rules.length === 0) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = rules.join('\n');
        document.documentElement.appendChild(style);
    }

    // The player's file as a saved picture: shrunk so its long side is at most MAX_SIDE (never enlarged), made into a WebP address,
    // and made again at a lower quality while it is over MAX_TEXT_LENGTH. "notImage": the browser cannot open the file. "tooBig":
    // the file is over MAX_FILE_BYTES, or the picture is still too long as text at the lowest quality.
    async function fromFile(file: Blob): Promise<KaspLoadingPicture> {
        if (file.size > MAX_FILE_BYTES) return { ok: false, reason: 'tooBig' };
        let bitmap: ImageBitmap;
        try {
            bitmap = await createImageBitmap(file);
        } catch {
            return { ok: false, reason: 'notImage' };
        }
        try {
            const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            const context = canvas.getContext('2d');
            if (context === null) return { ok: false, reason: 'notImage' };
            context.imageSmoothingQuality = 'high';
            context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            for (const quality of QUALITIES) {
                const value = canvas.toDataURL('image/webp', quality);
                // A browser that cannot make WebP gives a PNG, which is not what this is for.
                if (!value.startsWith('data:image/webp;base64,')) return { ok: false, reason: 'notImage' };
                if (value.length <= MAX_TEXT_LENGTH) return { ok: true, value };
            }
            return { ok: false, reason: 'tooBig' };
        } catch (error: unknown) {
            console.warn(`${LOG} could not make the picture:`, error instanceof Error ? error.message : error);
            return { ok: false, reason: 'notImage' };
        } finally {
            bitmap.close();
        }
    }

    // The Random Tanki loading screens (build-plan 30). Each screen's background is a CSS variable whose value, the picture for the
    // next time that screen shows, sits on :root in our own style element and is loaded ahead, so the screen has it from its first
    // frame (no fade, no blank frame). A do-nothing animation on a zero-size ::after of the screen (our own layer, so an animation
    // of the game's own on the screen is never replaced) makes the browser fire animationstart the moment the game draws it: the
    // screen then keeps the picture it shows (the value copied onto that element) and the next one is picked and loaded. The one
    // listener does nothing for any other animation, and nothing runs between screens.
    const ART_LIST = 'data/loading_art.json';
    const ART_FOLDER = 'loading_art/';
    const ART_STYLE_ID = 'kasp-loading-art';
    // It goes into a CSS url(), so only plain names are taken.
    const ART_NAME = /^[a-z0-9._-]+\.webp$/;
    // mark: the screen's animation name and the name of its CSS variable.
    const ART_SCREENS: ReadonlyArray<{ mark: string; selectors: readonly string[] }> = [
        { mark: 'kasp-art-battle', selectors: [`${dot(GAME_CLASS.appLoader)}.-background`] },
        { mark: 'kasp-art-plain', selectors: [dot(GAME_CLASS.lobbyLoader), '#preloader'] },
    ];

    async function readArt(): Promise<string[]> {
        try {
            const response = await fetch(chrome.runtime.getURL(ART_LIST));
            const list: unknown = await response.json();
            if (!Array.isArray(list)) throw new Error('not a list');
            const files = list
                .map((entry: unknown) => (typeof entry === 'object' && entry !== null ? (entry as { file?: unknown }).file : undefined))
                .filter((file): file is string => typeof file === 'string' && ART_NAME.test(file));
            if (files.length === 0) throw new Error('no pictures');
            return files.map((file) => chrome.runtime.getURL(ART_FOLDER + file));
        } catch (error: unknown) {
            console.warn(`${LOG} the picture pack could not be read, the game's own screens stay:`, error instanceof Error ? error.message : error);
            return [];
        }
    }

    async function startArt(box: KaspBox): Promise<void> {
        if (!kaspSwitches.isOn(ART_KEY)) return;
        const screens = ART_SCREENS;
        const pictures = await readArt();
        if (pictures.length === 0) return;

        // A shuffled order, new at each start, no picture again before all have shown (and none twice in a row across rounds).
        let order: string[] = [];
        let last = '';
        function nextPicture(): string {
            if (order.length === 0) {
                order = [...pictures];
                for (let k = order.length - 1; k > 0; k--) {
                    const j = Math.floor(Math.random() * (k + 1));
                    [order[k], order[j]] = [order[j], order[k]];
                }
                if (order.length > 1 && order[order.length - 1] === last) order.unshift(order.pop() as string);
            }
            last = order.pop() as string;
            return last;
        }

        // The picture waiting for each screen, kept loaded (the element is held so the browser keeps it).
        const waiting = new Map<string, { value: string; image: HTMLImageElement }>();
        function prepare(mark: string): void {
            const address = nextPicture();
            const image = new Image();
            image.src = address;
            image.decode().catch(() => undefined);
            waiting.set(mark, { value: `url("${address}")`, image });
        }

        const fixedRules = screens.flatMap((screen) => [
            `${screen.selectors.join(', ')} { background: var(--${screen.mark}) center / cover no-repeat !important; }`,
            `${screen.selectors.map((one) => `${one}::after`).join(', ')} { content: ''; position: absolute; width: 0; height: 0; animation: ${screen.mark} 1ms; }`,
            `@keyframes ${screen.mark} { from { opacity: 1; } to { opacity: 1; } }`,
        ]);
        const style = document.createElement('style');
        style.id = ART_STYLE_ID;
        function write(): void {
            const values = screens.map((screen) => `--${screen.mark}: ${waiting.get(screen.mark)?.value ?? 'none'};`).join(' ');
            style.textContent = [`:root { ${values} }`, ...fixedRules].join('\n');
        }
        for (const screen of screens) prepare(screen.mark);
        write();
        document.documentElement.appendChild(style);

        box.listen(document, 'animationstart', (event: AnimationEvent) => {
            const screen = screens.find((one) => one.mark === event.animationName);
            const shown = screen === undefined ? undefined : waiting.get(screen.mark);
            if (screen === undefined || shown === undefined || !(event.target instanceof HTMLElement)) return;
            event.target.style.setProperty(`--${screen.mark}`, shown.value);
            prepare(screen.mark);
            write();
        }, true);
    }

    startBox('loading-screens', (box) => {
        start();
        box.guard(startArt)(box);
    });
    return { fromFile, isPicture, pictureKey, videoKey, videoCanPlay, videoFirst, putVideoFirst };
})();
