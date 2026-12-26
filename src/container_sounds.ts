// The opening's sounds (owner 2026-12-22): the game's own, bundled in sounds/ (the game loads them only for its own show, which the 3D
// skips). Read in main.3c2ed6ee.js, its show plays two of them:
// - the kind's opening sound, 6 to 7 s, the soundtrack of its opening video (key out, key in, the lock, the lid), started with it;
// - the reward sound, 2 s, from its start each time a reward comes, after the rarity's wait.
// Skip plays everything 4 times faster, and the loudness is the game's UI volume times its master volume, silent when its sound is
// muted (__kaspContainerVolume, injector.ts); without that reader nothing sounds.
// The 3D key does not move as the video does (the player brings it, or it glides by itself for Open more), so the opening sound is cut into
// its parts, and each is played with the matching move of the 3D key and lid. The lid moves as the video's does (LID_MOVES), so its
// jump and its swing are heard whole, each on its own move (owner 2026-12-26: it was open before its sound came). The times are measured in
// the game's videos and sound files, which start together.
// The game never shuts a lid, so it has no closing sound; ours is cut from the same file (owner's pick "Knock and lock", 2026-12-22):
// the lid's knock (where it comes loose; Legendary's lock, one sound with its lid there), then the lock LOCK_AFTER_S later.
import { LID_MOVES } from './container_kinds';
import type { ContainerKind, KeyMoment } from './container_kinds';

// a piece of a file (s): from where it starts, the point in it that falls on the move, where it ends
interface Cut {
    readonly from: number;
    readonly hit: number;
    readonly to: number;
}
type Piece = 'back' | 'glide' | 'press' | 'in' | 'click' | 'loose' | 'swing' | 'knock' | 'lock';

// back: the key comes out of the container. glide: it flies to the lock (hit: it arrives). press: it is pressed in, up to the lock's click.
// in: from the hand, its way in (hit: its end). click: the lock. loose: the lid jumps loose. swing: it swings open (hit: it starts; Rare's sound
// starts a little after its lid). knock, lock: the lid shuts.
const CUTS: Readonly<Record<ContainerKind, Readonly<Record<Piece, Cut>>>> = {
    common: {
        back: { from: 0.2, hit: 0.4, to: 1.1 },
        glide: { from: 1.15, hit: 1.73, to: 2.3 },
        press: { from: 2.4, hit: 2.575, to: 2.575 },
        in: { from: 1.15, hit: 1.73, to: 2.3 },
        click: { from: 2.575, hit: 2.575, to: 3.1 },
        loose: { from: 3.95, hit: 4.305, to: 5.3 },
        swing: { from: 5.3, hit: 5.33, to: 7.05 },
        knock: { from: 3.98, hit: 4.0, to: 4.73 },
        lock: { from: 2.43, hit: 2.45, to: 2.8 },
    },
    rare: {
        back: { from: 0.2, hit: 0.4, to: 1.4 },
        glide: { from: 1.4, hit: 1.85, to: 2.35 },
        press: { from: 2.35, hit: 2.58, to: 2.58 },
        in: { from: 1.4, hit: 1.85, to: 2.35 },
        click: { from: 2.58, hit: 2.58, to: 2.7 },
        loose: { from: 2.7, hit: 2.95, to: 4.45 },
        swing: { from: 4.45, hit: 4.4, to: 6.06 },
        knock: { from: 2.73, hit: 2.75, to: 3.48 },
        lock: { from: 2.38, hit: 2.4, to: 2.7 },
    },
    epic: {
        back: { from: 0.15, hit: 0.25, to: 1.1 },
        glide: { from: 1.2, hit: 1.8, to: 2.3 },
        press: { from: 2.3, hit: 2.575, to: 2.575 },
        in: { from: 2.3, hit: 2.5, to: 2.575 },
        click: { from: 2.575, hit: 2.575, to: 3.2 },
        loose: { from: 3.2, hit: 3.43, to: 4.3 },
        swing: { from: 4.38, hit: 4.4, to: 6.06 },
        knock: { from: 3.23, hit: 3.25, to: 3.98 },
        lock: { from: 2.58, hit: 2.6, to: 2.95 },
    },
    legendary: {
        back: { from: 0.1, hit: 0.2, to: 1.4 },
        glide: { from: 1.55, hit: 2, to: 2.75 },
        press: { from: 2.8, hit: 3.03, to: 3.03 },
        in: { from: 1.6, hit: 2.25, to: 2.7 },
        click: { from: 3.03, hit: 3.03, to: 3.48 },
        loose: { from: 3.48, hit: 3.57, to: 4.3 },
        swing: { from: 4.3, hit: 4.3, to: 6.77 },
        knock: { from: 2.83, hit: 2.85, to: 3.58 },
        lock: { from: 2.83, hit: 2.85, to: 3.2 },
    },
};
const LOOSE_AFTER_S = 0.04; // the loud hit comes this long after the lid begins to jump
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
    if (moment === 'shut') return [{ cut: cuts.knock, hitIn: inS }, { cut: cuts.lock, hitIn: inS + LOCK_AFTER_S }];
    if (moment === 'lid') {
        const { pop, hang } = LID_MOVES[kind];
        return [{ cut: cuts.loose, hitIn: inS + pop + LOOSE_AFTER_S }, { cut: cuts.swing, hitIn: inS + pop + hang }];
    }
    return [{ cut: cuts[moment === 'seat' ? 'click' : moment], hitIn: inS }];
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
    // what plays or is still to come; again: plays it from its start, this long from now
    const playing = new Map<AudioBufferSourceNode, { readonly start: number; readonly again: (wait: number) => void }>();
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
        playing.set(source, { start, again: (later) => void play(file, offset, later, to, level) });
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
            const before = rate;
            rate = faster;
            const now = audio?.currentTime ?? 0;
            for (const [source, { start, again }] of [...playing]) {
                if (start <= now) source.playbackRate.value = faster;
                else {
                    // still to come (the lid's swing): it comes sooner too, with its move
                    source.stop();
                    playing.delete(source);
                    again(((start - now) * before) / faster);
                }
            }
        },
        free() {
            for (const source of playing.keys()) source.stop();
            playing.clear();
            lastReward = null;
            buffers.clear();
            audio?.close().catch(() => {});
            audio = null;
        },
    };
}
