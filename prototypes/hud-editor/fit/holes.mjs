// How far every text stands from the first drawn thing round it: from each letter to the left, right, up and down, over the plate it is on, until the plate's
// colour changes by more than `step` from the colour under the text, or the plate ends. node holes.mjs [least] [step] [samples as JSON]
import { THEMES, Z, lay, onto } from './parts.mjs'; import { partsOf, SAMPLES, FULL } from './screen.mjs';
const least = Number(process.argv[2] ?? 2), step = Number(process.argv[3] ?? 60), { isWide, ...more } = JSON.parse(process.argv[4] ?? '{}'), NOT = new Set(['count', 'free points', 'name', 'xp', 'chat', 'log', undefined]);
const seen = new Map();
for (const theme of THEMES) for (const p of partsOf(theme, 'default', { samples: { ...SAMPLES, ...more }, stage: { ...FULL, isWide } })) for (const t of p.texts) {
    if (NOT.has(t.of) || (p.name === 'xpText')) continue;
    const plate = lay(p.plates), ink = lay([t]), pts = []; let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
    for (let y = 0; y < ink.h; y++) for (let x = 0; x < ink.w; x++) if (ink.px[(y * ink.w + x) * 4 + 3] > 128) { const q = [x + ink.x - plate.x, y + ink.y - plate.y]; pts.push(q); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const at = (x, y) => (x < 0 || y < 0 || x >= plate.w || y >= plate.h ? [0, 0, 0, 0] : plate.px.subarray((y * plate.w + x) * 4, (y * plate.w + x) * 4 + 4)), mid = [0, 1, 2].map((c) => pts.map(([x, y]) => at(x, y)[c]).sort((a, b) => a - b)[pts.length >> 1]);
    const other = (x, y) => { const c = at(x, y); return c[3] < 90 || Math.hypot(c[0] - mid[0], c[1] - mid[1], c[2] - mid[2]) > step; };
    const go = (dx, dy) => { let best = 99; for (const [x, y] of pts) { let n = 1; while (n < best * Z + 1 && n < 60 * Z && !other(x + dx * n, y + dy * n)) n++; best = Math.min(best, (n - 1) / Z); } return best; };
    const under = pts.filter(([x, y]) => other(x, y)).length / pts.length, sides = [go(-1, 0), go(1, 0), go(0, -1), go(0, 1)], key = `${p.name}: ${t.of}${t.text ? ` "${t.text}"` : ''}`;
    if (!seen.has(key)) seen.set(key, []); seen.get(key).push([theme, sides, under]);
}
for (const [key, list] of seen) { const bad = list.filter(([, sides, under]) => Math.min(...sides) < least || under > 0.02); if (bad.length === 0) { console.log(`ok   ${key}: least ${Math.min(...list.flatMap(([, s]) => s)).toFixed(1)}`); continue; } console.log(`LOOK ${key}`); for (const [theme, sides, under] of bad) console.log(`       ${theme.padEnd(12)} left ${sides[0].toFixed(1)} right ${sides[1].toFixed(1)} up ${sides[2].toFixed(1)} down ${sides[3].toFixed(1)}${under > 0.02 ? `   on another colour: ${(under * 100).toFixed(0)}%` : ''}`); }
