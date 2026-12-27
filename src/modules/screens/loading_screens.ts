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
// The Random loading screens switch (build-plan 30, 44) puts one of the player's saved pictures (loading_pictures_store.ts) on the
// battle and plain screens, a new one each time; while it is on, the battle and plain rows are not used: see startArt.
// Its start work runs in a feature box (core/box.ts); switched off, the stylesheets stay: the picture showing keeps showing, and
// the next screens show the last pictures put in.
import { GAME_CLASS, dot } from '../../game_classes';
import type { KaspBox } from '../core/box';
import { startBox } from '../core/box';
import { kaspSwitches } from '../core/switches';
import { loadingPicture, loadingPictureKeys } from './loading_pictures_store';

// Published by src/modules/screens/loading_screens.ts (build-plan 23). fromFile makes the saved picture of a loading screen from the
// player's file: "notImage" when the browser cannot open it, "tooBig" when it is over 25 MB or still too long as text at the lowest
// quality. isPicture says whether a saved value is an image address the module would draw.
type KaspLoadingPicture =
    | { readonly ok: true; readonly value: string }
    | { readonly ok: false; readonly reason: 'notImage' | 'tooBig' };

// fromFileWithThumb: the same picture and a small copy of it for the settings strip of the random pictures (build-plan 44).
type KaspLoadingPictureWithThumb =
    | { readonly ok: true; readonly value: string; readonly thumb: string }
    | { readonly ok: false; readonly reason: 'notImage' | 'tooBig' };

// The three screens a picture or a video can go on.
export type KaspLoadingScreenKey = 'battle' | 'plain' | 'start';

// videoCanPlay: the screen can play a video now (the random pictures take the battle and plain screens; a skipped start screen is
// never shown). videoFirst: the screen's video, if one is saved, is the one it shows. putVideoFirst saves which of the two comes first.
interface KaspLoadingScreens {
    readonly fromFile: (file: Blob) => Promise<KaspLoadingPicture>;
    readonly fromFileWithThumb: (file: Blob) => Promise<KaspLoadingPictureWithThumb>;
    readonly isPicture: (value: string | null) => boolean;
    readonly pictureKey: (screen: KaspLoadingScreenKey) => string;
    readonly videoKey: (screen: KaspLoadingScreenKey) => string;
    readonly videoCanPlay: (screen: KaspLoadingScreenKey) => boolean;
    readonly videoFirst: (screen: KaspLoadingScreenKey) => boolean;
    readonly putVideoFirst: (screen: KaspLoadingScreenKey, first: boolean) => boolean;
    // the settings changed the random pictures' list (build-plan 44): with removed, only that picture went, and only what showed it
    // is picked again; without, the screens pick from the whole list again
    readonly picturesChanged: (removed?: number) => void;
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
    // The Random Tanki loading screens switch (build-plan 30; settings_lists.ts has the same key).
    const ART_KEY = 'kasp_loadingart';
    // The Skip the start screen switch (injector.ts and settings_lists.ts have the same key).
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
    // the small copy in the settings strip of the random pictures (build-plan 44)
    const THUMB_SIDE = 320;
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

    const WEBP_PREFIX = 'data:image/webp;base64,';

    function asText(blob: Blob): Promise<string> {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
        });
    }

    // The bitmap as a WebP address with its long side at most maxSide (never enlarged), made again at a lower quality while it is
    // over MAX_TEXT_LENGTH; null when it is still too long at the lowest quality. Throws when the browser cannot make WebP (it gives
    // a PNG, which is not what this is for). Every heavy part is the browser's own waiting work, not the page's: the resize in
    // createImageBitmap, the WebP in convertToBlob, the text in FileReader. Before 44 it was canvas.toDataURL, which makes the WebP
    // while the page stands still: one picture was not felt, a pick of many froze the
    // settings' scrolling the whole time (owner 2026-12-16).
    async function encode(bitmap: ImageBitmap, maxSide: number): Promise<string | null> {
        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));
        const sized = await createImageBitmap(bitmap, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
        try {
            const canvas = new OffscreenCanvas(width, height);
            const context = canvas.getContext('2d');
            if (context === null) throw new Error('no 2d context');
            context.drawImage(sized, 0, 0);
            for (const quality of QUALITIES) {
                const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
                if (blob.type !== 'image/webp') throw new Error('no WebP');
                // the text's length known from the size, so a picture too long is never made into text
                if (WEBP_PREFIX.length + Math.ceil(blob.size / 3) * 4 > MAX_TEXT_LENGTH) continue;
                return await asText(blob);
            }
            return null;
        } finally {
            sized.close();
        }
    }

    // The player's file, opened once and made into the saved picture (MAX_SIDE) and, when asked, its small copy (THUMB_SIDE).
    // "notImage": the browser cannot open the file. "tooBig": the file is over MAX_FILE_BYTES, or the picture is still too long as
    // text at the lowest quality.
    async function make(file: Blob, withThumb: boolean): Promise<KaspLoadingPictureWithThumb> {
        if (file.size > MAX_FILE_BYTES) return { ok: false, reason: 'tooBig' };
        let bitmap: ImageBitmap;
        try {
            bitmap = await createImageBitmap(file);
        } catch {
            return { ok: false, reason: 'notImage' };
        }
        try {
            const value = await encode(bitmap, MAX_SIDE);
            if (value === null) return { ok: false, reason: 'tooBig' };
            const thumb = withThumb ? await encode(bitmap, THUMB_SIDE) : '';
            if (thumb === null) return { ok: false, reason: 'tooBig' };
            return { ok: true, value, thumb };
        } catch (error: unknown) {
            console.warn(`${LOG} could not make the picture:`, error instanceof Error ? error.message : error);
            return { ok: false, reason: 'notImage' };
        } finally {
            bitmap.close();
        }
    }

    async function fromFile(file: Blob): Promise<KaspLoadingPicture> {
        const made = await make(file, false);
        return made.ok ? { ok: true, value: made.value } : made;
    }

    const fromFileWithThumb = (file: Blob): Promise<KaspLoadingPictureWithThumb> => make(file, true);

    // The random loading screens (build-plan 30; the player's own pictures since 44, saved by the settings in
    // loading_pictures_store.ts). Each screen's background is a CSS variable whose value, the picture for the next time that screen
    // shows, sits on :root in a style element of the screen's own and is loaded ahead, so the screen has it from its first frame (no fade, no
    // blank frame). A do-nothing animation on a zero-size ::after of the screen (our own layer, so an animation of the game's own on
    // the screen is never replaced) makes the browser fire animationstart the moment the game draws it: the screen then keeps the
    // picture it shows (the value copied onto that element) and the next one is picked and loaded. The one listener does nothing for
    // any other animation, and nothing runs between screens.
    // Only the list's keys are held; a picture is read from the store when it is picked, so 10 or 150 saved cost the game the same.
    // A screen's rules are written only once it has a picture waiting: with none saved, the game's own screens show.
    const ART_STYLE_ID = 'kasp-loading-art';
    // mark: the screen's animation name and the name of its CSS variable.
    const ART_SCREENS: ReadonlyArray<{ mark: string; selectors: readonly string[] }> = [
        { mark: 'kasp-art-battle', selectors: [`${dot(GAME_CLASS.appLoader)}.-background`] },
        { mark: 'kasp-art-plain', selectors: [dot(GAME_CLASS.lobbyLoader)] },
    ];
    // The page's own first screen, #preloader, shows while the game's code is being prepared, which keeps the page busy for about a
    // second: a picture read from the store (each read waits its turn on the page) is ready only after it is gone. So one picture,
    // picked ahead for the next start, is kept in localStorage, which is read at once, as the rows' pictures are (owner 2026-12-16):
    // the picture (about a megabyte of text) and its key in the store, so the first plain screen after it is another picture.
    // When localStorage has no room for it, the key is removed and #preloader keeps the game's own look.
    const FIRST_PICTURE_KEY = 'kasp_loadingart_first';
    const FIRST_NUMBER_KEY = 'kasp_loadingart_first_key';
    const FIRST_STYLE_ID = 'kasp-loading-art-first';

    function dropFirst(): void {
        kaspSwitches.setChoice(FIRST_PICTURE_KEY, null);
        kaspSwitches.setChoice(FIRST_NUMBER_KEY, null);
    }

    // Picks the picture for the next start's #preloader among the saved ones (another than avoid when there are two or more) and
    // keeps it in localStorage; with none saved, or the switch off, removes it, so the space is not held for nothing.
    async function pickFirst(avoid: number | null): Promise<void> {
        if (!kaspSwitches.isOn(ART_KEY)) {
            dropFirst();
            return;
        }
        const keys = await loadingPictureKeys();
        const others = keys.filter((key) => key !== avoid);
        const from = others.length > 0 ? others : keys;
        const key = from.length === 0 ? null : from[Math.floor(Math.random() * from.length)];
        const picture = key === null ? null : await loadingPicture(key);
        // the switch turned off while the picture was read
        if (key === null || !isPicture(picture) || !kaspSwitches.isOn(ART_KEY)) {
            dropFirst();
            return;
        }
        if (kaspSwitches.setChoice(FIRST_PICTURE_KEY, picture) && kaspSwitches.setChoice(FIRST_NUMBER_KEY, String(key))) return;
        console.warn(`${LOG} no room in localStorage for the first screen's picture, the game's own stays there`);
        dropFirst();
    }
    // The switch flipped in the settings: on, a first picture is saved at once, so the next start already shows one; off, it is removed.
    kaspSwitches.onChange(ART_KEY, (on) => {
        if (on) pickFirst(null).catch(() => undefined);
        else dropFirst();
    });
    // How many saved pictures one pick may skip (removed since the keys were read, or not a picture) before the screen keeps what it has.
    const ART_TRIES = 5;

    // Set by startArt while the switch is on: the settings tell it the list changed (a pick ended, a picture removed, all removed).
    let artChanged: (removed?: number) => void = () => undefined;
    // The next start's first picture is picked again too: for a removed picture only when it was that one, so a × costs nothing more
    // than the removal itself unless the picture was in use.
    const picturesChanged = (removed?: number): void => {
        artChanged(removed);
        if (removed === undefined || kaspSwitches.getChoice(FIRST_NUMBER_KEY) === String(removed)) pickFirst(removed ?? null).catch(() => undefined);
    };

    async function startArt(box: KaspBox): Promise<void> {
        if (!kaspSwitches.isOn(ART_KEY)) return;
        const screens = ART_SCREENS;
        // #preloader's picture, written before anything waits, so it is there from the screen's first frame
        const firstPicture = kaspSwitches.getChoice(FIRST_PICTURE_KEY);
        const firstNumber = Number(kaspSwitches.getChoice(FIRST_NUMBER_KEY));
        const shownFirst = isPicture(firstPicture) && Number.isInteger(firstNumber) && firstNumber > 0 ? firstNumber : null;
        if (shownFirst !== null && isPicture(firstPicture)) {
            const style = document.createElement('style');
            style.id = FIRST_STYLE_ID;
            style.textContent = rule('#preloader', firstPicture);
            document.documentElement.appendChild(style);
        }
        let keys = await loadingPictureKeys().catch(() => [] as number[]);
        // the keys just read start the first round, so they are not read twice
        let keysFresh = true;

        // A shuffled order of the keys, no picture again before all have shown (and none twice in a row across rounds). An emptied
        // round reads the keys again, so pictures added since join in.
        let order: number[] = [];
        let last: number | null = shownFirst;
        async function nextKey(): Promise<number | null> {
            if (order.length === 0) {
                if (!keysFresh) keys = await loadingPictureKeys().catch(() => keys);
                keysFresh = false;
                order = [...keys];
                for (let k = order.length - 1; k > 0; k--) {
                    const j = Math.floor(Math.random() * (k + 1));
                    [order[k], order[j]] = [order[j], order[k]];
                }
                if (order.length > 1 && order[order.length - 1] === last) order.unshift(order.pop() as number);
            }
            last = order.pop() ?? null;
            return last;
        }

        // The picture waiting for each screen, kept loaded (the element is held so the browser keeps it), and the screen's own style
        // element: a picture is about a megabyte of text, so a screen shown rewrites only its own. A screen with none waiting has no
        // style element, so the game draws it.
        const waiting = new Map<string, { key: number; value: string; image: HTMLImageElement }>();
        const styles = new Map<string, HTMLStyleElement>();
        function write(mark: string, rules: string | null): void {
            let style = styles.get(mark);
            if (rules === null) {
                style?.remove();
                styles.delete(mark);
                return;
            }
            if (style === undefined) {
                style = document.createElement('style');
                style.id = `${ART_STYLE_ID}-${mark}`;
                styles.set(mark, style);
                document.documentElement.appendChild(style);
            }
            style.textContent = rules;
        }
        // counts each screen's picks, so an older read that ends late changes nothing
        const picks = new Map<string, number>();
        async function prepare(screen: (typeof screens)[number]): Promise<void> {
            const pick = (picks.get(screen.mark) ?? 0) + 1;
            picks.set(screen.mark, pick);
            let picture: string | null = null;
            let pictureKey = 0;
            for (let tries = 0; tries < ART_TRIES && picture === null; tries++) {
                const key = await nextKey();
                if (key === null) break;
                const read = await loadingPicture(key).catch(() => null);
                if (isPicture(read)) {
                    picture = read;
                    pictureKey = key;
                }
            }
            if (picks.get(screen.mark) !== pick) return;
            if (picture === null) {
                waiting.delete(screen.mark);
                write(screen.mark, null);
                return;
            }
            const image = new Image();
            image.src = picture;
            image.decode().catch(() => undefined);
            const value = `url("${picture}")`;
            const rules = [
                `:root { --${screen.mark}: ${value}; }`,
                `${screen.selectors.join(', ')} { background: var(--${screen.mark}) center / cover no-repeat !important; }`,
                `${screen.selectors.map((one) => `${one}::after`).join(', ')} { content: ''; position: absolute; width: 0; height: 0; animation: ${screen.mark} 1ms; }`,
                `@keyframes ${screen.mark} { from { opacity: 1; } to { opacity: 1; } }`,
            ].join('\n');
            waiting.set(screen.mark, { key: pictureKey, value, image });
            write(screen.mark, rules);
        }

        box.listen(document, 'animationstart', (event: AnimationEvent) => {
            const screen = screens.find((one) => one.mark === event.animationName);
            const shown = screen === undefined ? undefined : waiting.get(screen.mark);
            if (screen === undefined || shown === undefined || !(event.target instanceof HTMLElement)) return;
            event.target.style.setProperty(`--${screen.mark}`, shown.value);
            box.guard(prepare)(screen);
        }, true);
        // A picture removed leaves the round and the list; only a screen it was waiting for picks again. Any other change starts a
        // new round from the whole list, read again.
        artChanged = (removed) => {
            if (removed !== undefined) {
                keys = keys.filter((key) => key !== removed);
                order = order.filter((key) => key !== removed);
                for (const screen of screens) if (waiting.get(screen.mark)?.key === removed) box.guard(prepare)(screen);
                return;
            }
            order = [];
            keysFresh = false;
            for (const screen of screens) box.guard(prepare)(screen);
        };
        if (keys.length === 0) {
            pickFirst(null).catch(() => undefined);
            return;
        }
        for (const screen of screens) box.guard(prepare)(screen);
        // the next start's #preloader gets another picture than this one's
        pickFirst(shownFirst).catch(() => undefined);
    }

    startBox('loading-screens', (box) => {
        start();
        box.guard(startArt)(box);
    });
    return { fromFile, fromFileWithThumb, isPicture, pictureKey, videoKey, videoCanPlay, videoFirst, putVideoFirst, picturesChanged };
})();
