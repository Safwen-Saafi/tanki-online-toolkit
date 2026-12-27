// MAIN-world content script (26d step 9, owner 2026-11-24): the battle search moment. While the game searches, the one sound the
// player picked plays in a loop from the search's start to its end, then fades out (Battle search > Search sound: a sonar or one
// of two alarms; never two together); the files are in extension/sounds/ (credits in SEARCH-SOUNDS-CREDITS.txt; the first try's
// sounds made by code were not liked). lobby.ts reads kaspSearch in its own lobby frames for the rest: the camera's ready
// shot, the drone escort, the hangar on alert (the emergency lights) and the hangar sounds turned down.
// Nothing watches the page: the stylesheet (end of lobby_ui.css) plays a 1 ms animation on <body> each time the game's search box
// comes or goes; this file only answers those animation events. The
// switches and the Sound dropdown (Battle search, in the settings tab) are read at each search start, so a change applies at the
// next search.
// It runs in a feature box (core/box.ts, build-plan 34f5), made at load and kept: its timer and listeners go through the box, and so
// does the owner's console tool. Switched off, the search's sound stops and the search counts as over for lobby.ts.
import { startBox } from '../core/box';
import { fadeOut, soundEngine } from '../core/sound';

// The battle search moment (26d step 9, src/modules/lobby/lobby_search.ts), read by lobby.ts in its lobby frames: on while the game
// searches; the other four are the switches as they were at the search's start .
interface KaspSearch {
    on: boolean;
    camera: boolean;
    drone: boolean;
    alert: boolean;
    room: boolean;
}

export const kaspSearch: KaspSearch = (function () {
    'use strict';

    const feature = startBox('lobby-search', () => {});

    const KEYS = {
        camera: 'kasp_searchcamera',
        sound: 'kasp_searchsound',
        pick: 'kasp_searchsoundpick',
        drone: 'kasp_searchdrone',
        alert: 'kasp_searchsiren',
        room: 'kasp_searchroom',
        volume: 'kasp_search_volume',
    } as const;
    // The sounds the player can pick (the settings tab's Sound dropdown; the first is its fallback there too), each looped for as
    // long as the search lasts (owner 2026-11-24) and faded out when it ends. level = its loudness.
    const SOUNDS = {
        sonar: { file: 'search-sonar.ogg', level: 0.45 },
        alarm: { file: 'search-alarm.ogg', level: 0.5 },
        redalert: { file: 'search-redalert.ogg', level: 0.5 },
    } as const;
    type Pick = keyof typeof SOUNDS;
    // the fade when the search ends (seconds), as the hangar sounds come back up
    const END_FADE = 1;
    // The search box can go and come back at once (a screen change may draw it again): that is the same search, with no new sound.
    const SAME_SEARCH_MS = 1500;

    // The switches, the Search sound volume slider (owner 2026-11-29: its own, apart from the Lobby sounds one) and the pick, read at
    // each search start by the page's settings reader (window.__kaspPage, injector.ts), as lobby.ts reads its own slider.
    const isOn = (key: string): boolean => window.__kaspPage?.isOn(key) ?? true;
    const volume = (): number => window.__kaspPage?.volume(KEYS.volume) ?? 1;
    function readPick(): Pick {
        const saved = window.__kaspPage?.choice(KEYS.pick) ?? null;
        return saved !== null && saved in SOUNDS ? (saved as Pick) : 'sonar';
    }

    const search: KaspSearch = { on: false, camera: false, drone: false, alert: false, room: false };
    // the sound of this search (null = none)
    let pick: Pick | null = null;
    let offAt = -Infinity;

    // ---- the sound ----
    // The picked sound is read once the page has loaded (warm, below); a file picked later at its first search, then kept. A missing or
    // broken file stays silent.
    const sounds = soundEngine(feature);
    // the loop playing now, so the search's end can fade it
    let playing: { readonly source: AudioBufferSourceNode; readonly gain: GainNode } | null = null;

    function stop(seconds: number): void {
        if (playing !== null) fadeOut([playing.source], playing.gain, seconds);
        playing = null;
    }

    function play(key: Pick): void {
        const voice = sounds.voice(SOUNDS[key].file);
        if (voice === null) return;
        stop(0.1);
        const { source, norm } = voice;
        const gain = source.context.createGain();
        source.loop = true;
        gain.gain.value = norm * SOUNDS[key].level * volume();
        source.connect(gain).connect(source.context.destination);
        source.start();
        playing = { source, gain };
    }

    // ---- the search's start and end ----
    function begin(): void {
        if (search.on) return;
        search.on = true;
        // the same search drawn again: everything stays as it was, the loop (faded by the box going) started again
        if (performance.now() - offAt < SAME_SEARCH_MS) {
            if (pick !== null) play(pick);
            return;
        }
        search.camera = isOn(KEYS.camera);
        search.drone = isOn(KEYS.drone);
        search.alert = isOn(KEYS.alert);
        search.room = isOn(KEYS.room);
        pick = isOn(KEYS.sound) && volume() > 0 ? readPick() : null;
        if (pick === null) return;
        const key = pick;
        sounds.load(SOUNDS[key].file).then(
            feature.guard(() => {
                if (search.on && pick === key) play(key);
            }),
            () => {},
        );
    }

    function end(): void {
        if (!search.on) return;
        search.on = false;
        offAt = performance.now();
        stop(END_FADE);
    }

    function onAnimation(event: AnimationEvent): void {
        if (event.animationName === 'kasp-search-on') begin();
        else if (event.animationName === 'kasp-search-off') end();
    }

    feature.listen<AnimationEvent>(document, 'animationstart', onAnimation);

    // Made ahead (2026-11-26, the owner's trace of a first search: making the audio and reading the sound at the click took about 50 ms,
    // right as the lift started): once the page has loaded (the game's loading screen, nobody playing yet), the picked
    // sound is read and measured, so the search itself only starts it.
    function warm(): void {
        if (!isOn(KEYS.sound) || volume() === 0) return;
        sounds.load(SOUNDS[readPick()].file).catch(() => {});
    }
    if (document.readyState === 'complete') warm();
    else feature.listen(window, 'load', () => feature.timeout(warm, 0), { once: true });

    // Switched off: the sound stops at once and the search counts as over (lobby.ts reads it each lobby frame).
    feature.onOff(() => {
        search.on = false;
        stop(0);
    });

    // For the owner's console checks (probe 15): stop the search's sound, or start it again.
    window.__kaspSearchSound = {
        stop: feature.guard(() => stop(0.1)),
        play: feature.guard(() => {
            if (search.on && pick !== null) play(pick);
        }),
    };
    return search;
})();
