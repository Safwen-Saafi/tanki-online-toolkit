// The resting supplies with "88" on them, big: node resting.mjs <out> <size of the figures> [themes]
import fs from 'node:fs'; import { THEMES, Z, picture, pic, box, runesMid, lay, onto, toPng } from './parts.mjs';
const [out, size, only] = [process.argv[2], Number(process.argv[3]), process.argv[4]?.split(',') ?? THEMES], all = [box(0, 0, 7 * 48, only.length * 48, '#6b7075')];
only.forEach((theme, r) => { const s = picture(theme, 'buttons'), [cw, ch] = [s.w / 10, s.h / 4]; for (let c = 0; c < 7; c++) { all.push(pic(s, c * 48 + 2, r * 48 + 2, 44, 44, [c * cw, ch, cw, ch]), runesMid(theme, '88', c * 48 + 24, r * 48 + 24 - size * 0.625, size, '#ffffff', 0.025, 2)); } });
fs.writeFileSync(out, toPng(lay(all)));
