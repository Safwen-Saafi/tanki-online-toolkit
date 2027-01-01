// Isolated-world content script. Plays a music file once in the last 50 seconds of a battle and fades it away when the battle
// ends or the player leaves it. The game sends the time left only once, when the player joins (src/injector.ts posts it as
// 'kasp:battle-time'), so this script works out when the battle ends from that moment and counts down by itself. The one flag it keeps, that
// the music already started in this battle, is in sessionStorage so a page reload in the last 50 seconds does not start
// it again. The music is one loop of 8 bars that ends where it begins (extension/sounds/battle-end.ogg, lossless so it has
// no padding), decoded once and played from memory with loop = true, which repeats it sample for sample; an audio element
// leaves a small gap at every restart, so it is only the fallback when the sound cannot be decoded. Its switch, set in the
// extension's settings tab, applies at once: turned off, the music fades away, and turned on again before the end, it starts.
// It runs in a feature box (core/box.ts): switched off, the music stops and nothing starts it again until a reload.
import { kaspBattle } from '../core/battle';
import { startBox } from '../core/box';
import { kaspMessages } from '../core/messages';
import { kaspSwitches } from '../core/switches';
import { FADE_MS, fadeAway } from './fade_away';

startBox('battle-music', (box) => {
    'use strict';

    const LOG = '[KI-test][battle_music]';
    const STATE_KEY = 'kasp_battle_music';
    const SWITCH_KEY = 'kasp_battlemusic';
    const MUSIC_FILE = 'sounds/battle-end.ogg';
    const END_MUSIC_SECONDS = 50;
    const MUSIC_VOLUME = 0.7;
    // If the game's end message never comes, the music is stopped this long after the calculated end of the battle.
    const END_GRACE_MS = 10000;

    function isBattleTime(detail: unknown): detail is KaspBattleTimeMessage['detail'] {
        if (!detail || typeof detail !== 'object') return false;
        const value = detail as Partial<Record<keyof KaspBattleTimeMessage['detail'], unknown>>;
        return typeof value.remaining === 'number' && typeof value.roundStarted === 'boolean' && typeof value.battleLoaded === 'boolean';
    }

    function readStarted(): boolean {
        try {
            const parsed: unknown = JSON.parse(sessionStorage.getItem(STATE_KEY) ?? 'null');
            return !!parsed && typeof parsed === 'object' && (parsed as { started?: unknown }).started === true;
        } catch {
            return false;
        }
    }

    function writeStarted(started: boolean): void {
        try {
            if (started) sessionStorage.setItem(STATE_KEY, JSON.stringify({ started: true }));
            else sessionStorage.removeItem(STATE_KEY);
        } catch {
            // blocked storage only costs the music not being kept from starting again after a reload
        }
    }

    // The user's switch, set in the extension's settings tab: read once at start and kept here, and the switch service
    // (src/modules/core/switches.ts) calls back with every change (at the end of this script), which applies it at once. Without the
    // service the switch counts as on.
    let switchedOn = kaspSwitches.isOn(SWITCH_KEY);

    // When the battle ends (epoch ms), worked out from the time left when it arrived, or null when no battle is running.
    let endAt: number | null = null;
    // The time left of the last message that set endAt. The game's later copies of its battle data carry the same
    // number, which is not a new count down, so only a different number sets endAt again.
    let lastRemaining: number | null = null;
    let started = readStarted();
    let playing = false;
    // The one timer of the count down: it wakes check() when there is something to do, and nothing runs in between.
    let timer: number | undefined;
    // The music decoded in memory, and what plays it. The fallback audio element is made only when the decoding fails.
    let context: AudioContext | null = null;
    let buffer: AudioBuffer | null = null;
    let loading: Promise<void> | null = null;
    let source: AudioBufferSourceNode | null = null;
    let gain: GainNode | null = null;
    let fallback: HTMLAudioElement | null = null;
    let warnedPlay = false;

    function warnPlay(error: unknown): void {
        if (warnedPlay) return;
        warnedPlay = true;
        console.warn(LOG, `could not play ${MUSIC_FILE}:`, error instanceof Error ? `${error.name}: ${error.message}` : error);
    }

    // Fetches and decodes the file once, as soon as a battle is known, so the music starts at once when it is time. A failure
    // is remembered (buffer stays null) and the audio element is used instead.
    function loadMusic(): Promise<void> {
        if (loading === null) {
            loading = (async () => {
                try {
                    const response = await fetch(chrome.runtime.getURL(MUSIC_FILE));
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    const data = await response.arrayBuffer();
                    context = new AudioContext();
                    buffer = await context.decodeAudioData(data);
                    if (!playing) pauseEngine();
                } catch (error: unknown) {
                    buffer = null;
                    warnPlay(error);
                }
            })();
        }
        return loading;
    }

    // A running sound engine keeps the browser's audio thread busy even when it is silent, so it is paused whenever no music
    // plays; playMusic starts it again.
    function pauseEngine(): void {
        context?.suspend().catch(() => {
            // a closed engine has nothing to pause
        });
    }

    function fallbackElement(): HTMLAudioElement {
        if (fallback === null) {
            fallback = new Audio(chrome.runtime.getURL(MUSIC_FILE));
            fallback.preload = 'auto';
            fallback.volume = MUSIC_VOLUME;
            fallback.loop = true;
        }
        return fallback;
    }

    async function playMusic(): Promise<void> {
        await loadMusic();
        if (!playing) return;                           // stopped while the file was loading
        if (buffer !== null && context !== null) {
            // The page was clicked to join the battle, so the context may run; if it is suspended it starts when it can.
            context.resume().catch(warnPlay);
            const node = context.createBufferSource();
            node.buffer = buffer;
            node.loop = true;
            const volume = context.createGain();
            volume.gain.value = MUSIC_VOLUME;
            node.connect(volume);
            volume.connect(context.destination);
            box.onElement(node, 'ended', () => {
                volume.disconnect();
                if (!playing) pauseEngine();
            });
            node.start();
            source = node;
            gain = volume;
            return;
        }
        const audio = fallbackElement();
        audio.currentTime = 0;
        await audio.play();
    }

    function startMusic(): void {
        started = true;
        writeStarted(true);
        playing = true;
        playMusic().catch((error: unknown) => {
            playing = false;
            warnPlay(error);
        });
    }

    function stopMusic(): void {
        playing = false;
        if (source !== null && gain !== null && context !== null) {
            if (box.on() && context.state === 'running') {
                // The engine is paused once the fade is over (the node's 'ended'), not here: that would cut it.
                const end = context.currentTime + FADE_MS / 1000;
                gain.gain.setValueAtTime(MUSIC_VOLUME, context.currentTime);
                gain.gain.linearRampToValueAtTime(0, end);
                source.stop(end);
            } else {
                source.stop();
                pauseEngine();
            }
        }
        source = null;
        gain = null;
        if (fallback !== null) void fadeAway(box, fallback);
        fallback = null;
    }

    // The battle is over (it ended, or the player left): no music, and the next battle starts from nothing.
    function endBattle(): void {
        stopMusic();
        endAt = null;
        lastRemaining = null;
        started = false;
        writeStarted(false);
        schedule();
    }

    function onBattleTime(detail: KaspBattleTimeMessage['detail']): void {
        if (!detail.battleLoaded || !detail.roundStarted) {
            // Only a battle that was running can end; the first copies of a joining or reloading page say "not started".
            if (endAt !== null) endBattle();
            return;
        }
        if (detail.remaining >= 0 && detail.remaining !== lastRemaining) {
            lastRemaining = detail.remaining;
            endAt = Date.now() + detail.remaining * 1000;
            // Switched off, the 5 MB of decoded music is not made; turned on later, playMusic loads it first.
            if (switchedOn) void loadMusic();
            check();
        }
    }

    kaspMessages.on('kasp:battle-time', box.guard(({ detail }) => {
        if (isBattleTime(detail)) onBattleTime(detail);
    }));

    function check(): void {
        if (endAt !== null) {
            const left = (endAt - Date.now()) / 1000;
            if (!switchedOn) {
                // Turned off while playing: it stops, and it is no longer "started", so turning it on before the end starts it.
                if (playing) {
                    stopMusic();
                    started = false;
                    writeStarted(false);
                }
            } else if (!started && left > 0 && left <= END_MUSIC_SECONDS) {
                startMusic();
            } else if (playing && left * 1000 <= -END_GRACE_MS) {
                stopMusic();
            }
        }
        schedule();
    }

    // The next moment check() has something to do: the start of the last 50 seconds, or, while the music plays, the end of the
    // grace time after the calculated end. Nothing, when the battle is too far gone for the music or the switch is off.
    function schedule(): void {
        if (timer !== undefined) box.clear(timer);
        timer = undefined;
        if (endAt === null || !switchedOn) return;
        let at: number | null = null;
        if (!started && endAt > Date.now()) at = endAt - END_MUSIC_SECONDS * 1000;
        else if (playing) at = endAt + END_GRACE_MS;
        if (at !== null) timer = box.timeout(check, Math.max(0, at - Date.now()));
    }

    // Leaving the battle (the battle service, src/modules/core/battle.ts, sees its canvas go away) ends it here too.
    kaspBattle.onChange(box.guard((on: boolean) => {
        if (!on) endBattle();
    }));
    // A flip in the settings tab: checked at once, so the music stops, or starts inside the last 50 seconds.
    kaspSwitches.onChange(SWITCH_KEY, box.guard((on: boolean) => {
        switchedOn = on;
        check();
    }));
    box.onOff(stopMusic);
});
