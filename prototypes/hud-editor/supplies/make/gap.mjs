// How far the supplies' icons stand from the container round the two bars, in each theme, in the game's pixels: the icons end at 999 of 1080 (less
// `up`), the container's picture starts at 986. For a row of 3 (130 wide) and of 7 (310 wide). node gap.mjs [up]
import path from 'node:path'; import { read } from '../../ice/make/canvas.mjs';
const up = Number(process.argv[2] ?? 0), root = path.join(import.meta.dirname, '../../../..');
for (const theme of ['demonic', 'ice', 'retrofuture', 'xt', 'dark', 'steampunk', 'gt', 'vt', 'legacy', 'kitty']) {
    const jaw = read(path.join(root, 'extension/hud_editor', theme, 'jaw.png')), k = jaw.width / 396;
    // the least room between a round icon of 20 and the container under it, over all the icons of the row
    const room = (n) => { let least = 99; for (let i = 0; i < n; i++) { const mid = 198 + (i - (n - 1) / 2) * 45; for (let x = Math.round((mid - 20) * k); x < (mid + 20) * k; x++) { let y = 0; while (y < jaw.height && jaw.px[(y * jaw.width + x) * 4 + 3] < 100) y++; const dx = (x + 0.5) / k - mid, low = 979 - up + Math.sqrt(Math.max(0, 400 - dx * dx)); least = Math.min(least, 986 + y / k - low); } } return least; };
    console.log(theme.padEnd(12), 'row of 3:', room(3).toFixed(1).padStart(5), ' row of 5:', room(5).toFixed(1).padStart(5), ' row of 7:', room(7).toFixed(1).padStart(5));
}
