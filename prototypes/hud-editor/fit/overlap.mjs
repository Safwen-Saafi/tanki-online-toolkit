// Which parts lie on one another, in every theme and look, by the solid pixels of what is really drawn (parts of the same row too). Only pairs closer than
// `near` pixels are told. node overlap.mjs [near] [slider] [wide chat: 1] [short: 1, one line for a pair]
import { THEMES, Z, lay } from './parts.mjs'; import { FULL, partsOf } from './screen.mjs';
const near = Number(process.argv[2] ?? 1), unit = Number(process.argv[3] ?? 1), isWide = process.argv[4] === '1', LOOKS = ['default', 'clean', 'close', 'big'], SOLID = 90;
const seen = new Map();
for (const theme of THEMES) for (const look of LOOKS) {
    const parts = partsOf(theme, look, { stage: { ...FULL, unit, isWide } }).map((p) => { const img = lay([...p.bars, ...p.plates, ...p.texts]); const pts = new Set(); for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.px[(y * img.w + x) * 4 + 3] >= SOLID) pts.add((img.y + y) * 8192 + img.x + x + 512); return { ...p, img, pts }; });
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
        const [a, b] = [parts[i], parts[j]], R = Math.ceil(near * Z); if (a.img.x > b.img.x + b.img.w + R || b.img.x > a.img.x + a.img.w + R || a.img.y > b.img.y + b.img.h + R || b.img.y > a.img.y + a.img.h + R) continue;
        if ((a.name === 'health' && b.name === 'reload') || (a.name === 'reload' && b.name === 'health')) continue;
        let on = 0, least = 99; const [few, many] = a.pts.size < b.pts.size ? [a.pts, b.pts] : [b.pts, a.pts];
        for (const p of few) { if (many.has(p)) { on++; least = 0; continue; } if (least === 0) continue; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (many.has(p + dy * 8192 + dx)) least = Math.min(least, (Math.max(1, Math.hypot(dx, dy)) - 1) / Z); }
        if (least > near) continue; const key = `${a.name} / ${b.name}`; if (!seen.has(key)) seen.set(key, []); seen.get(key).push(`${theme}, ${look}: ${on ? `ON IT, ${(on / Z / Z).toFixed(1)} square px` : `${least.toFixed(1)} px between`}`);
    }
}
if (process.argv[5] === '1') { for (const [pair, list] of seen) { const on = list.map((l) => Number(/ON IT, ([\d.]+)/.exec(l)?.[1] ?? 0)); console.log(`${pair}: ${list.length} of ${THEMES.length * LOOKS.length}, on one another ${Math.min(...on)} to ${Math.max(...on)} square px`); } process.exit(); }
for (const [pair, list] of seen) console.log(`\n${pair} (${list.length})\n   ${list.join('\n   ')}`);
