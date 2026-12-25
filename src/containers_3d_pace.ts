// Which of the screen's frames are drawn with the light containers (build-plan 50, for slow PCs), part of js/containers_3d.js: at most 120 a second while
// something moves (owner 2026-12-24: 60 was not smooth enough), and at most 30 while only the key and the sky do. Without them every one is drawn.
const MOVING_MS = 1000 / 120;
const RESTING_MS = 1000 / 30;
const EARLY_MS = 1; // the browser's times are a little uneven: this much too early is in time

// time: the browser's frame time (ms). True: this frame is drawn.
export function buildPace(): (time: number, moving: boolean) => boolean {
    let last = Number.NEGATIVE_INFINITY;
    return (time, moving) => {
        const step = moving ? MOVING_MS : RESTING_MS;
        const since = time - last;
        if (since < step - EARLY_MS) return false;
        // On a screen whose frames do not fit (144, 180 Hz) the next one is counted from when this one should have come, so it is 120 a second
        // all the same, not 72 or 90. Not after a pause, or it would hurry to catch up.
        last = since < step + EARLY_MS || since > 2 * step ? time : last + step;
        return true;
    };
}
