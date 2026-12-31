// The dark round the two bars in the jaw's picture: node gums.mjs <jaw.png>...   (3d/compose.py draws the jaw without it: run this after it)
// The game's bars have round ends and a dark rim, 2 wide: this lies over half of the rim, in its own colour, so no map shows round a bar. It
// goes under all that is in the picture already, which stays as it is, pixel for pixel; a second run changes nothing.
import fs from 'node:fs';
import { Ice, png } from '../../ice/make/ice.mjs'; import { read } from '../../ice/make/canvas.mjs';
const x0 = 47, x1 = 349, bar = (y) => `M${x0 + 4} ${y + 1.200}H${x1 - 4}a2.800 2.800 0 0 1 0 5.600H${x0 + 4}a2.800 2.800 0 0 1 0 -5.600Z`;
const art = new Ice(396, 52, 4, 1).flat(`<path fill-rule="evenodd" d="M${x0 - 1} 16.500H${x1 + 1}V36.500H${x0 - 1}Z${bar(18)}${bar(27)}"/>`, '#0c0f0a');
for (const file of process.argv.slice(2)) {
    const { width, height, px } = read(file), under = art.pixels(1584 / width); if (under.w !== width || under.h !== height) throw new Error(`${file}: ${width} by ${height}`);
    for (let i = 0; i < px.length; i += 4) { const a = px[i + 3] / 255, u = (under.px[i + 3] / 255) * (1 - a), all = a + u; if (u <= 0) continue; for (let c = 0; c < 3; c++) px[i + c] = (px[i + c] * a + under.px[i + c] * u) / all; px[i + 3] = all * 255; }
    fs.writeFileSync(file, png(width, height, Buffer.from(px.buffer)));
}
