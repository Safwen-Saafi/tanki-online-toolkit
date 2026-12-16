// Makes smaller copies of the extension's sounds (extension/sounds, extension/hangars) in scripts/compress-media/compare/, next to a
// page (compare/index.html) that plays each original beside its copy, with both sizes, so the owner can listen before anything is
// swapped. Opus (.ogg) at 128 kbps for the end of battle music (the one lossless file), 64 kbps for sounds recorded at 24 kHz or
// less, 96 kbps for the rest. A copy that is not smaller is dropped and the original stays. Never touches extension/, never commits.
//
//   node scripts/compress-media/compress.mjs
//
// Needs ffmpeg on the PATH. See README.md in this folder.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const run = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(HERE, 'compare');
const SOUND_FOLDERS = ['sounds', 'hangars'];
const SOUND = /\.(mp3|ogg|flac|wav)$/i;
const WORKERS = Math.max(2, Math.min(8, os.cpus().length - 1));

function fail(message) {
    console.error(`[compress-media] ${message}`);
    process.exit(1);
}

async function probeRate(file) {
    const { stdout } = await run('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', file]);
    return Number(stdout.trim()) || 48000;
}

async function soundBitrate(file) {
    if (/\.(flac|wav)$/i.test(file)) return '128k';
    return (await probeRate(file)) <= 24000 ? '64k' : '96k';
}

// One job per file: { kind, folder, name, source, target, args }.
async function jobs() {
    const list = [];
    for (const folder of SOUND_FOLDERS) {
        for (const name of fs.readdirSync(path.join(ROOT, 'extension', folder)).filter((n) => SOUND.test(n)).sort()) {
            const source = path.join(ROOT, 'extension', folder, name);
            const target = path.join(OUT, folder, name.replace(SOUND, '.ogg'));
            const bitrate = await soundBitrate(source);
            list.push({ kind: 'sound', folder, name, source, target, bitrate, args: ['-i', source, '-map_metadata', '-1', '-vn', '-c:a', 'libopus', '-b:a', bitrate, target] });
        }
    }
    return list;
}

async function encode(job) {
    fs.mkdirSync(path.dirname(job.target), { recursive: true });
    await run('ffmpeg', ['-v', 'error', '-y', ...job.args]);
    const before = fs.statSync(job.source).size;
    const after = fs.statSync(job.target).size;
    if (after >= before) {
        fs.rmSync(job.target);
        return { ...job, before, after: before, kept: true };
    }
    return { ...job, before, after, kept: false };
}

function kb(bytes) {
    return `${Math.round(bytes / 1024)} KB`;
}

function mb(bytes) {
    return `${(bytes / 1048576).toFixed(1)} MB`;
}

function escape(text) {
    return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function link(file) {
    return escape(path.relative(OUT, file).split(path.sep).map(encodeURIComponent).join('/'));
}

function page(results) {
    const before = results.reduce((sum, r) => sum + r.before, 0);
    const after = results.reduce((sum, r) => sum + r.after, 0);
    const summary = `<li>Sounds: ${mb(before)} &rarr; ${mb(after)} (${Math.round((1 - after / before) * 100)}% smaller)</li>`;
    const rows = results.map((r) => {
        const sizes = r.kept
            ? `${kb(r.before)}, no smaller copy, the original stays`
            : `${kb(r.before)} &rarr; ${kb(r.after)} (${Math.round((1 - r.after / r.before) * 100)}% smaller)${r.bitrate ? `, Opus ${r.bitrate}bps` : ''}`;
        const media = (file) => `<audio controls preload="none" src="${link(file)}"></audio>`;
        const copy = r.kept ? '<div class="none">kept as it is</div>' : media(r.target);
        return `<section><h2>${escape(r.folder)}/${escape(r.name)}</h2><p>${sizes}</p>`
            + `<div class="pair"><figure><figcaption>Original</figcaption>${media(r.source)}</figure>`
            + `<figure><figcaption>Smaller copy</figcaption>${copy}</figure></div></section>`;
    }).join('\n');
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Media compression check</title><style>
body { margin: 0; padding: 24px; background: #11161f; color: #dfe7f5; font: 15px/1.5 system-ui, sans-serif; }
h1 { margin: 0 0 8px; font-size: 22px; } h2 { margin: 0; font-size: 15px; } p { margin: 4px 0 10px; color: #9fb0c8; }
section { margin: 0 0 18px; padding: 14px; border-radius: 8px; background: #19202c; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; } figure { margin: 0; } figcaption { margin-bottom: 4px; color: #9fb0c8; font-size: 13px; }
audio { width: 100%; } .none { color: #6f7f96; }
</style></head><body>
<h1>Media compression check</h1><ul>${summary}</ul>
<p>Nothing in the extension has changed yet.</p>
${rows}
</body></html>
`;
}

async function main() {
    try {
        await run('ffmpeg', ['-version']);
    } catch {
        fail('ffmpeg was not found on the PATH.');
    }
    fs.rmSync(OUT, { recursive: true, force: true });
    const list = await jobs();
    const results = new Array(list.length);
    let next = 0;
    let done = 0;
    async function worker() {
        while (next < list.length) {
            const index = next++;
            results[index] = await encode(list[index]);
            done += 1;
            process.stdout.write(`\r[compress-media] ${done}/${list.length}`);
        }
    }
    await Promise.all(Array.from({ length: WORKERS }, worker));
    process.stdout.write('\n');
    fs.writeFileSync(path.join(OUT, 'index.html'), page(results));
    const before = results.reduce((sum, r) => sum + r.before, 0);
    const after = results.reduce((sum, r) => sum + r.after, 0);
    console.log(`[compress-media] sounds: ${mb(before)} -> ${mb(after)}, ${results.filter((r) => r.kept).length} kept as they are`);
    console.log(`[compress-media] open ${path.join(OUT, 'index.html')}`);
}

main().catch((error) => fail(error.message));
