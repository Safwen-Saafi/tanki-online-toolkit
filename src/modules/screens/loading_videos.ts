// Isolated-world content script: plays the player's own loading videos (owner 2026-12-16), saved by the settings tab in the site's
// IndexedDB (loading_videos_store.ts), on three screens: the big loading screen (battle row: joining a battle and the game's first
// load), the small loading screen (plain row: lobby screen changes; never the page's own first screen, #preloader, which keeps the
// plain picture: owner 2026-12-16) and "Press any button to start" (start row; never the login and sign-up screens, which share its
// frame).
// A screen plays its video only when the video comes first (kaspLoadingScreens.videoFirst, read once at the start, like the
// pictures; then loading_screens.ts writes no picture for it). Each such video is made ready when the page starts: read, loaded and
// its first frame decoded while nothing shows it, so a screen has its video from its first frame. Once a video is ready, the game's
// own picture of its screen is not drawn either (the covers style), so nothing is ever under it and nothing flashes before it.
// The game's battle loading screen, its small loading screen and its start screen say when they open ('kasp:loading-screen', from
// the injector's patchLoadingScreens); nothing watches the page. On open the video is put, silent and looping, in the screen's
// picture layer, under the logo, the tips, the loading ring and the dark fade, and plays. The game takes it out with the screen;
// the browser then pauses it, and it goes back to its start unless the screen opened again right away (the game closes and opens
// its big loading screen once during some first loads: the video goes on there).
// The screen is never empty while its video is ready (owner 2026-12-25: the game's colour, which is behind it, flashed through): the
// open event is handled inside the game's own drawing work, before the browser shows the screen, and a still picture of the video
// lies under it for the moments the video itself draws nothing (just put in, or starting again after its end).
// The big loading screen's video and the start screen's are let go while a battle runs (owner 2026-12-26: two ready videos held 60 to
// 70 MB of video memory through every battle) and loaded again when the battle ends. The small screen's stays: the garage opens it in
// a battle too.
import { GAME_CLASS, dot } from '../../game_classes';
import { kaspBattle } from '../core/battle';
import { startBox } from '../core/box';
import { kaspLoadingScreens } from './loading_screens';
import { getLoadingVideo } from './loading_videos_store';
import type { KaspLoadingVideoKey } from './loading_videos_store';

// For the settings tab: a screen's saved video was changed or removed, so its ready video is made again from what is saved now.
interface KaspLoadingVideos {
    readonly changed: (key: KaspLoadingVideoKey) => void;
}

let changedNow: (key: KaspLoadingVideoKey) => void = () => undefined;
export const kaspLoadingVideos: KaspLoadingVideos = { changed: (key) => changedNow(key) };

startBox('loading-videos', (box) => {
    'use strict';

    const LOG = '[KI-test][loading-videos]';
    // The start screen's frame: the frame the login and sign-up screens use too, holding the start screen's own content.
    const START_FRAME = `.-entranceBackground:has(${dot(GAME_CLASS.startScreen)})`;
    // Each screen: the layer its picture is drawn on (also where the video goes), every element whose own picture is not drawn
    // while the video is ready, and where the video goes in its layer's stacking. The battle screen's picture layer is its own
    // element, with the logo and the tips in a later sibling, so the video is simply its child. The small loading screen and the
    // start frame hold their text inside them and make their own stacking (they have a z-index): -1 puts the video over the layer's
    // own background and under everything in it.
    const SCREENS: Record<KaspLoadingVideoKey, { readonly layer: string; readonly covers: string; readonly zIndex: string }> = {
        battle: { layer: `${dot(GAME_CLASS.appLoader)}.-background`, covers: `${dot(GAME_CLASS.appLoader)}.-background`, zIndex: 'auto' },
        plain: { layer: dot(GAME_CLASS.lobbyLoader), covers: dot(GAME_CLASS.lobbyLoader), zIndex: '-1' },
        start: { layer: START_FRAME, covers: START_FRAME, zIndex: '-1' },
    };
    const KEYS: readonly KaspLoadingVideoKey[] = ['battle', 'plain', 'start'];
    // the video and its still lie the same way over the whole layer
    const FILL = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none';

    // Read once, like the pictures: which screens show their video.
    const first = new Set(KEYS.filter((key) => kaspLoadingScreens.videoFirst(key)));
    // The screens that never show in a battle, and how long after one closes its video is let go there (our number: the game may
    // open its big loading screen once more right away).
    const NOT_IN_BATTLE: readonly KaspLoadingVideoKey[] = ['battle', 'start'];
    const LET_GO_MS = 3000;

    // A video with its first frame ready, the address of its file, the still picture that lies under it, the video's time the still
    // was drawn at, and whether the video is let go now (its file taken off it; the still stays).
    interface ReadyVideo {
        readonly video: HTMLVideoElement;
        readonly address: string;
        readonly still: HTMLCanvasElement;
        stillAt: number;
        gone: boolean;
    }
    // The ready videos, and the screens open now.
    const ready = new Map<KaspLoadingVideoKey, ReadyVideo>();
    const open = new Set<KaspLoadingVideoKey>();
    // counts each making of a screen's video, so an older one that ends late is thrown away
    const makings = new Map<KaspLoadingVideoKey, number>();

    const covers = document.createElement('style');
    covers.id = 'kasp-loading-videos';
    function writeCovers(): void {
        covers.textContent = [...ready.keys()].map((key) => `${SCREENS[key].covers} { background: none !important; }`).join('\n');
        if (!covers.isConnected) document.documentElement.appendChild(covers);
    }

    function warn(text: string, error?: unknown): void {
        if (error === undefined) console.warn(LOG, text);
        else console.warn(LOG, text, error instanceof Error ? error.message : error);
    }

    // The still becomes the picture the video is at now; while the video has none (it is going to another place), the still stays.
    function drawStill(one: ReadyVideo): void {
        if (one.stillAt === one.video.currentTime || one.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
        one.still.getContext('2d')?.drawImage(one.video, 0, 0, one.still.width, one.still.height);
        one.stillAt = one.video.currentTime;
    }

    function put(key: KaspLoadingVideoKey, one: ReadyVideo, layer: HTMLElement): void {
        const { video, still } = one;
        if (video.parentElement !== layer) {
            drawStill(one);
            still.style.zIndex = video.style.zIndex = SCREENS[key].zIndex;
            layer.prepend(still, video);
        }
        video.play().catch((error: unknown) => warn(`the ${key} video did not play:`, error));
    }

    function show(key: KaspLoadingVideoKey): void {
        const one = ready.get(key);
        if (one === undefined) return;
        // let go in a battle: it loads now, over its still
        loadAgain(one);
        const layer = document.querySelector(SCREENS[key].layer);
        if (layer instanceof HTMLElement) put(key, one, layer);
        else warn(`the ${key} screen's picture layer was not found, its video does not play`);
    }

    function loadAgain(one: ReadyVideo): void {
        if (!one.gone) return;
        one.gone = false;
        one.video.src = one.address;
        one.video.load();
    }

    // A video without its file keeps no decoded picture, so its memory is free. Its rule stays written: the still is still there.
    let letGoSoon: number | undefined;
    function letGoLater(): void {
        if (letGoSoon !== undefined) box.clear(letGoSoon);
        letGoSoon = !kaspBattle.isOn() ? undefined : box.timeout(() => {
            letGoSoon = undefined;
            for (const key of NOT_IN_BATTLE) {
                const one = ready.get(key);
                if (one === undefined || one.gone || one.video.isConnected || open.has(key)) continue;
                one.gone = true;
                one.video.removeAttribute('src');
                one.video.load();
            }
        }, LET_GO_MS);
    }
    kaspBattle.onChange(box.guard((on: boolean) => {
        letGoLater();
        if (!on) for (const one of ready.values()) loadAgain(one);
    }));

    function drop(key: KaspLoadingVideoKey): void {
        const one = ready.get(key);
        if (one === undefined) return;
        ready.delete(key);
        const { video, still, address } = one;
        video.pause();
        video.remove();
        still.remove();
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(address);
        writeCovers();
    }

    async function make(key: KaspLoadingVideoKey): Promise<void> {
        const making = (makings.get(key) ?? 0) + 1;
        makings.set(key, making);
        const saved = await getLoadingVideo(key);
        if (makings.get(key) !== making) return;
        drop(key);
        if (saved === null) return;
        const video = document.createElement('video');
        video.className = 'kasp-loading-video';
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.setAttribute('aria-hidden', 'true');
        video.style.cssText = FILL;
        const address = URL.createObjectURL(saved.blob);
        box.onElement(video, 'loadeddata', () => {
            if (makings.get(key) !== making || ready.has(key)) return;
            const still = document.createElement('canvas');
            still.className = 'kasp-loading-still';
            still.setAttribute('aria-hidden', 'true');
            still.style.cssText = FILL;
            still.width = video.videoWidth;
            still.height = video.videoHeight;
            // kept in the page's own memory, not the graphics card's: it stays through every battle
            if (NOT_IN_BATTLE.includes(key)) still.getContext('2d', { willReadFrequently: true });
            const one: ReadyVideo = { video, address, still, stillAt: -1, gone: false };
            drawStill(one);
            ready.set(key, one);
            writeCovers();
            if (open.has(key)) show(key);
            if (NOT_IN_BATTLE.includes(key)) letGoLater();
        }, { once: true });
        box.onElement(video, 'error', () => {
            if (makings.get(key) !== making) return;
            warn(`the ${key} video could not be loaded, the screen keeps the game's own picture`);
            // one that was ready before (it failed when loaded again) gives its screen back to the game's picture
            if (ready.has(key)) drop(key);
            else URL.revokeObjectURL(address);
        }, { once: true });
        // taken out with its screen (the browser pauses a video that leaves the page); one already put back on a screen goes on
        box.onElement(video, 'pause', () => {
            if (!video.isConnected) video.currentTime = 0;
        });
        // back at its start: the still for the next time is drawn now, not while a screen opens
        box.onElement(video, 'seeked', () => {
            const one = ready.get(key);
            if (one?.video === video && !video.isConnected) drawStill(one);
        });
        video.src = address;
        video.load();
    }

    // "<screen> open" or "<screen> closed", from the injector
    box.listen(window, 'kasp:loading-screen', (event: CustomEvent<unknown>) => {
        const [name, state] = String(event.detail).split(' ');
        const screen = KEYS.find((key) => key === name);
        if (screen === undefined) return;
        if (state !== 'open') {
            // the game takes the video out with its screen (the small one only after its fade)
            open.delete(screen);
            if (NOT_IN_BATTLE.includes(screen)) letGoLater();
            return;
        }
        open.add(screen);
        if (first.has(screen)) show(screen);
    });

    changedNow = box.guard((key: KaspLoadingVideoKey) => {
        if (!first.has(key)) return;
        make(key).catch((error: unknown) => warn(`the ${key} video could not be read:`, error));
    });

    for (const key of first) make(key).catch((error: unknown) => warn(`the ${key} video could not be read:`, error));
});
