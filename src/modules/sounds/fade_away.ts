// The extension world's fade for a battle sound that must go before it ends (owner 2027-01-01): a stronger sound starts over it, or
// the player leaves the battle. It is never cut. kill_sounds.ts and grenade_sounds.ts use it, and battle_music.ts for its length and
// its fallback element. The page world's sounds have their own (fadeOut in core/sound.ts).
import type { KaspBox } from '../core/box';

export const FADE_MS = 400;
const STEP_MS = 20;

// Down to silence from now on, then stopped and its file let go: the element must not be played again. The time is read at each
// step, so late steps (a busy battle, a hidden tab) never make the fade longer. Stopped at once if the feature goes off.
export async function fadeAway(feature: KaspBox, sound: HTMLAudioElement): Promise<void> {
    const loudness = sound.volume;
    const start = performance.now();
    for (let left = 1; left > 0 && feature.on(); left = 1 - (performance.now() - start) / FADE_MS) {
        sound.volume = loudness * left;
        await feature.sleep(STEP_MS);
    }
    sound.pause();
    sound.removeAttribute('src');
    sound.load();
}
