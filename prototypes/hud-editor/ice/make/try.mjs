import { Ice, blob } from './ice.mjs'; import path from 'node:path';
const out = process.argv[2], at = (d) => `<path d="${d}"/>`;
let b = new Ice(100, 70); b.rock(blob(50, 35, 44, 30, 7, 3)); b.save(path.join(out, 't1.png'));
b = new Ice(100, 70); b.rocks([[30, 20, 22, 15], [66, 18, 20, 13, 7], [20, 44, 16, 16, 5], [50, 42, 20, 16, 7], [80, 42, 17, 18, 6], [40, 60, 14, 8], [66, 60, 12, 8, 5]], { seed: 5 }); b.shard([44, 24], [62, 24], [50, 1]); b.save(path.join(out, 't2.png'));
b = new Ice(100, 70); b.rocks([[30, 20, 22, 15], [66, 18, 20, 13, 7], [20, 44, 16, 16, 5], [50, 42, 20, 16, 7], [80, 42, 17, 18, 6], [40, 60, 14, 8], [66, 60, 12, 8, 5]], { seed: 9, rise: 1.2 }); b.save(path.join(out, 't3.png'));
