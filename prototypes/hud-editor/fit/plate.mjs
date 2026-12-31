// A theme's clock plate alone, big, with the place of the two score bars marked: node plate.mjs <out> <theme>
import fs from 'node:fs'; import { picture, pic, box, lay, toPng } from './parts.mjs';
const [out, theme] = process.argv.slice(2), at = 118 - 49;
fs.writeFileSync(out, toPng(lay([box(0, 0, 236, 64, '#6b7075'), box(0, 17, at, 21, '#ff00ff60'), box(236 - at, 17, at, 21, '#ff00ff60'), pic(picture(theme, 'clock'), 0, 0, 236, 64)])));
