// The page world's short sounds (audit F-110 and F-113, 2026-12-27): a feature reads its files of extension/sounds/ once, each brought
// to the same loudest point, and plays them through one sound engine of its own. A running engine keeps the browser's sound thread
// busy even when it is silent, battles included, so the engine sleeps by itself whenever none of its sounds plays: no caller has to
// remember it. The lobby looks' loops (lobby.ts) and the containers' opening sounds (container_sounds.ts) have engines of their own.
import type { KaspBox } from './box';

const PEAK = 0.9;

export interface Voice {
    readonly source: AudioBufferSourceNode;
    // times this, the file's loudest point is at PEAK
    readonly norm: number;
}

export interface SoundEngine {
    // done once the file can be played; it is read once, a failed one again at the next call
    readonly load: (file: string) => Promise<void>;
    // the file on the woken engine, for the caller to connect and start at once; null while it is not read
    readonly voice: (file: string) => Voice | null;
    // kept awake while nothing plays, on a screen whose sounds must start on the moment (waking takes a few hundredths of a second)
    readonly awake: (on: boolean) => void;
    // every sound cut; the files stay read, and the next voice makes a new engine
    readonly close: () => void;
}

export async function readSound(audio: AudioContext, address: string): Promise<AudioBuffer> {
    const response = await fetch(address);
    if (!response.ok) throw new Error(`${address.slice(address.lastIndexOf('/') + 1)} ${response.status}`);
    return audio.decodeAudioData(await response.arrayBuffer());
}

function loudest(buffer: AudioBuffer): number {
    let peak = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const values = buffer.getChannelData(channel);
        for (let i = 0; i < values.length; i++) peak = Math.max(peak, Math.abs(values[i]));
    }
    return peak;
}

// Down to silence over `seconds`, `at` seconds from now, and then stopped.
export function fadeOut(sources: readonly AudioBufferSourceNode[], gain: GainNode, seconds: number, at = 0): void {
    const when = gain.context.currentTime + at;
    gain.gain.cancelScheduledValues(when);
    gain.gain.setValueAtTime(gain.gain.value, when);
    gain.gain.linearRampToValueAtTime(0, when + seconds);
    for (const source of sources) source.stop(when + seconds + 0.05);
}

export function soundEngine(feature: KaspBox): SoundEngine {
    let audio: AudioContext | null = null;
    let kept = false;
    const files = new Map<string, { readonly buffer: AudioBuffer; readonly norm: number }>();
    const asked = new Map<string, Promise<void>>();
    const playing = new Set<AudioBufferSourceNode>();

    function rest(): void {
        if (!kept && playing.size === 0) audio?.suspend().catch(() => {});
    }
    function engine(): AudioContext {
        if (audio === null) {
            audio = new AudioContext();
            rest();
        }
        return audio;
    }
    async function read(file: string): Promise<void> {
        const base = document.documentElement.getAttribute('data-kasp-sounds-base');
        if (base === null) throw new Error('no sounds folder');
        const buffer = await readSound(engine(), base + file);
        files.set(file, { buffer, norm: PEAK / (loudest(buffer) || 1) });
    }
    feature.onOff(() => audio?.suspend().catch(() => {}));

    return {
        async load(file) {
            engine();
            let one = asked.get(file);
            if (one === undefined) {
                one = read(file);
                asked.set(file, one);
                one.catch(() => asked.delete(file));
            }
            await one;
        },
        voice(file) {
            const one = files.get(file);
            if (one === undefined || !feature.on()) return null;
            const made = engine();
            // also when it still counts as running: it may have been put to sleep in this very moment
            made.resume().catch(() => {});
            const source = made.createBufferSource();
            source.buffer = one.buffer;
            playing.add(source);
            feature.onElement(source, 'ended', () => {
                playing.delete(source);
                rest();
            });
            return { source, norm: one.norm };
        },
        awake(on) {
            kept = on;
            if (on) audio?.resume().catch(() => {});
            else rest();
        },
        close() {
            kept = false;
            playing.clear();
            audio?.close().catch(() => {});
            audio = null;
        },
    };
}
