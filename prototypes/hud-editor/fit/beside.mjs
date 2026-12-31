// The room round a score's number: from its ink to the sign and to the wall of the hole, blue and red: node beside.mjs <text>
import { THEMES, Z, lay, runesMid } from './parts.mjs';
const text = process.argv[2];
for (const theme of THEMES) { const ink = (mid) => { const t = lay([runesMid(theme, text, mid, 2, 16, '#ffffff')]); let [a, b] = [1e9, -1e9]; for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (t.px[(y * t.w + x) * 4 + 3] > 128) { a = Math.min(a, x); b = Math.max(b, x + 1); } return [(a + t.x) / Z, (b + t.x) / Z]; }, [bl, br] = ink(40), [rl, rr] = ink(22); console.log(theme.padEnd(12), 'blue: sign', (bl - 22).toFixed(1), 'wall', (57.5 - br).toFixed(1), '  red: wall', (rl - 4.5).toFixed(1), 'sign', (40 - rr).toFixed(1)); }
