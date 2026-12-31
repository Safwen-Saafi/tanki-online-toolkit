// Pieces that show only now and then, for all the themes: the resting supplies with their seconds, the left row's icons, the point letters, the percent. node rest.mjs <out.png>
import fs from 'node:fs'; import { hud, THEMES, Z, picture, pic, icon, runesMid, onto, words, toPng } from './parts.mjs';
const W = 560, H = 66, all = { x: 0, y: 0, w: W * Z, h: THEMES.length * H * Z, px: new Uint8Array(W * Z * THEMES.length * H * Z * 4).fill(150) }; for (let i = 3; i < all.px.length; i += 4) all.px[i] = 255;
THEMES.forEach((theme, i) => { const y = i * H + 12, C = (n) => hud.HUD_THEMES[theme].looks[n]?.colours ?? {}, sheet = picture(theme, 'buttons'), [cw, ch] = [sheet.w / 10, sheet.h / 4], put = (d) => onto(all, d); put(words(theme, 2, i * H, 12, 10, '#000000', 700));
    [0, 1, 2, 3, 4, 5, 6].forEach((c, n) => { put(pic(sheet, 4 + n * 47, y, 44, 44, [c * cw, ch, cw, ch])); put(runesMid(theme, n % 2 ? '30' : '88', 4 + n * 47 + 22, y + 22 - 13.75, 22, C('repair').wait, 0.025, 2)); });
    ['turret', 'hull'].forEach((n, k) => { put(pic(picture(theme, 'ground'), 338 + k * 47, y, 44, 44)); put(icon(`${n}.svg`, 348 + k * 47, y + 10, 24, C(n).icon)); });
    const points = picture(theme, 'points'), one = points.w / 9; [1, 2, 7, 8].forEach((c, k) => { for (const from of [0, c]) put(pic(points, 436 + k * 30, y + 10, 24, 24, [from * one, 0, one, points.h])); }); });
fs.writeFileSync(process.argv[2], toPng(all));
