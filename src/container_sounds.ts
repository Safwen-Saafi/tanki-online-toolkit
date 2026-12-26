// The opening's sounds (owner 2026-12-22): the game's own, bundled in sounds/ (the game loads them only for its own show, which the 3D
// skips). Read in main.3c2ed6ee.js, its show plays two of them:
// - the kind's opening sound, 6 to 7 s, the soundtrack of its opening video (key out, key in, the lock, the lid), started with it;
// - the reward sound, 2 s, from its start each time a reward comes, after the rarity's wait.
// Skip plays everything 4 times faster, and the loudness is the game's UI volume times its master volume, silent when its sound is
// muted (__kaspContainerVolume, injector.ts); without that reader nothing sounds.
// The 3D key does not move as the video does (the player brings it, the lid opens at once), so the opening sound is cut at its hits and
// each piece is played at the matching moment of the 3D key, its hit on that moment. The hits are the files' own (a sharp rise of
// loudness, in 50 ms steps), matched to what the video shows then; Legendary's key in and lid, and Common's key in, have no sharp hit
// and stand on the loudest part of the stretch. The game's lid has two sounds a second apart (it comes loose, then swings); ours swings
// at once, so the second follows the first by SWING_AFTER_S.
// The game never shuts a lid, so it has no closing sound; ours is cut from the same file (owner's pick "Knock and lock", 2026-12-22):
// the lid's knock (where it comes loose; Legendary's lock, one sound with its lid there), then the lock LOCK_AFTER_S later.
import type { ContainerKind, KeyMoment } from './container_kinds';

// a piece of a file (s): from where it starts, its hit, where it ends
interface Cut {
    readonly from: number;
    readonly hit: number;
    readonly to: number;
}
type Piece = 'back' | 'in' | 'click' | 'loose' | 'swing' | 'knock' | 'lock';

const CUTS: Readonly<Record<ContainerKind, Readonly<Partial<Record<Piece, Cut>>>>> = {
    common: {
        back: { from: 0.2, hit: 0.4, to: 1.1 },
        in: { from: 1.15, hit: 1.45, to: 2.3 },
        click: { from: 2.4, hit: 2.45, to: 3.1 },
        loose: { from: 3.95, hit: 4.0, to: 4.9 },
        swing: { from: 5.3, hit: 5.35, to: 7.05 },
        knock: { from: 3.98, hit: 4.0, to: 4.73 },
        lock: { from: 2.43, hit: 2.45, to: 2.8 },
    },
    rare: {
        back: { from: 0.2, hit: 0.4, to: 1.4 },
        in: { from: 1.55, hit: 1.75, to: 2.3 },
        click: { from: 2.35, hit: 2.4, to: 2.7 },
        loose: { from: 2.7, hit: 2.75, to: 3.6 },
        swing: { from: 4.45, hit: 4.55, to: 6.06 },
        knock: { from: 2.73, hit: 2.75, to: 3.48 },
        lock: { from: 2.38, hit: 2.4, to: 2.7 },
    },
    epic: {
        back: { from: 0.15, hit: 0.25, to: 1.1 },
        in: { from: 2.1, hit: 2.4, to: 2.55 },
        click: { from: 2.55, hit: 2.6, to: 3.2 },
        loose: { from: 3.2, hit: 3.25, to: 4.1 },
        swing: { from: 4.3, hit: 4.4, to: 6.06 },
        knock: { from: 3.23, hit: 3.25, to: 3.98 },
        lock: { from: 2.58, hit: 2.6, to: 2.95 },
    },
    // its lock and its lid coming loose are one sound in the game
    legendary: {
        back: { from: 0.1, hit: 0.2, to: 1.4 },
        in: { from: 1.55, hit: 1.95, to: 2.6 },
        click: { from: 2.8, hit: 2.85, to: 3.8 },
        swing: { from: 4.3, hit: 4.6, to: 6.77 },
        knock: { from: 2.83, hit: 2.85, to: 3.58 },
        lock: { from: 2.83, hit: 2.85, to: 3.2 },
    },
};
const SWING_AFTER_S = 0.15;
const LOCK_AFTER_S = 0.16;
// While the shut container waits for the server it knocks softly from inside (owner 2026-12-26): the lid's knock, this loud. My number.
const KNOCK_LEVEL = 0.4;
const FADE_IN_S = 0.015;
const FADE_OUT_S = 0.12;

// The Legendary and Exotic rewards have their own sound in place of the game's (owner 2026-12-22): Legendary a sound he downloaded, cut
// from its hit (1.00 s) to 4.00 s with the last 0.9 s fading; Exotic made by code ("Dark surge": a heavy hit and a low growl rising).
// Both at -27 LUFS, louder than the game's quiet reward sound (-44 LUFS), so they stand out.
const FILES: Readonly<Record<ContainerKind | 'reward' | 'rewardLegendary' | 'rewardExotic', string>> = {
    common: 'container-common.mp3',
    rare: 'container-rare.mp3',
    epic: 'container-epic.mp3',
    legendary: 'container-legendary.mp3',
    reward: 'container-reward.mp3',
    rewardLegendary: 'container-reward-legendary.ogg',
    rewardExotic: 'container-reward-exotic.ogg',
};

// When a piece starts (s from now) and from where in its file, so its hit sounds hitIn seconds from now; a hit due sooner than the
// piece's lead starts the piece further in.
export function pieceStart(cut: Cut, hitIn: number): { readonly wait: number; readonly offset: number } {
    const wait = hitIn - (cut.hit - cut.from);
    return wait >= 0 ? { wait, offset: cut.from } : { wait: 0, offset: Math.min(cut.from - wait, cut.to) };
}

// The pieces a moment of the key plays, with when their hit is due (s from the moment).
export function piecesOf(kind: ContainerKind, moment: KeyMoment, inS: number): { readonly cut: Cut; readonly hitIn: number }[] {
    const cuts = CUTS[kind];
    const at = (piece: Piece, hitIn: number): { readonly cut: Cut; readonly hitIn: number }[] => {
        const cut = cuts[piece];
        return cut === undefined ? [] : [{ cut, hitIn }];
    };
    if (moment === 'shut') return [...at('knock', inS), ...at('lock', inS + LOCK_AFTER_S)];
    if (moment === 'lid') return [...at('loose', inS), ...at('swing', inS + (cuts.loose === undefined ? 0 : SWING_AFTER_S))];
    return at(moment === 'seat' ? 'click' : moment, inS);
}

export interface ContainerSounds {
    // loads the files once, and wakes the sound up (the screen opened)
    readonly load: (base: string) => Promise<void>;
    readonly key: (kind: ContainerKind, moment: KeyMoment, inS: number) => void;
    // a reward of this rarity comes: its sound from the start, the one before stopped
    readonly reward: (rank: string) => void;
    // Skip: everything playing and to come this many times faster; 1 again at the next show
    readonly speed: (rate: number) => void;
    // everything stops and the sound is let go, its decoded files too (the screen was left; owner 2026-12-22: about 13 MB not kept)
    readonly free: () => void;
}

export function containerSounds(): ContainerSounds {
    let audio: AudioContext | null = null;
    const buffers = new Map<string, AudioBuffer>();
    const playing = new Set<AudioBufferSourceNode>();
    let lastReward: AudioBufferSourceNode | null = null;
    let rate = 1;

    const loudness = (): number => {
        const volume = window.__kaspContainerVolume?.() ?? -1;
        return volume > 0 ? Math.min(1, volume) : 0;
    };

    function play(file: string, offset: number, wait: number, to: number | null, level = 1): AudioBufferSourceNode | null {
        const buffer = buffers.get(file);
        const volume = loudness() * level;
        if (audio === null || buffer === undefined || volume <= 0) return null;
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        const gain = audio.createGain();
        const start = audio.currentTime + wait;
        const long = ((to ?? buffer.duration) - offset) / rate;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(volume, start + FADE_IN_S);
        if (to !== null) {
            gain.gain.setValueAtTime(volume, Math.max(start + FADE_IN_S, start + long - FADE_OUT_S));
            gain.gain.linearRampToValueAtTime(0, start + long);
        }
        source.connect(gain).connect(audio.destination);
        source.start(start, offset, to === null ? undefined : to - offset);
        playing.add(source);
        source.onended = () => playing.delete(source);
        return source;
    }

    return {
        async load(base) {
            audio ??= new AudioContext();
            if (audio.state === 'suspended') audio.resume().catch(() => {});
            const context = audio;
            await Promise.all(
                Object.values(FILES).map(async (file) => {
                    if (buffers.has(file)) return;
                    const buffer = await context.decodeAudioData(await (await fetch(base + file)).arrayBuffer());
                    buffers.set(file, buffer);
                }),
            );
        },
        key(kind, moment, inS) {
            // the key only moves out of the rewards' show, so its sounds are never sped up by its Skip (the key coming back on Open more
            // was played 4 times faster)
            rate = 1;
            for (const { cut, hitIn } of piecesOf(kind, moment, inS)) {
                const { wait, offset } = pieceStart(cut, hitIn);
                play(FILES[kind], offset, wait, cut.to, moment === 'knock' ? KNOCK_LEVEL : 1);
            }
        },
        reward(rank) {
            lastReward?.stop();
            lastReward = play(rank === 'LEGENDARY' ? FILES.rewardLegendary : rank === 'EXOTIC' ? FILES.rewardExotic : FILES.reward, 0, 0, null);
        },
        speed(faster) {
            rate = faster;
            for (const source of playing) source.playbackRate.value = faster;
        },
        free() {
            for (const source of playing) source.stop();
            playing.clear();
            lastReward = null;
            buffers.clear();
            audio?.close().catch(() => {});
            audio = null;
        },
    };
}
