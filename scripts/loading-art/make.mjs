// Makes the Random Tanki loading screens pack (build-plan 30) from a folder of pictures: every .webp, .jpg, .jpeg and .png in it
// becomes extension/loading_art/<name>.webp at 1920x1080, and extension/data/loading_art.json lists them with their credits. Both
// are replaced as a whole. A WebP already 1920x1080 is copied as it is (no second compression); any other picture is scaled to
// cover 1920x1080, its extra width or height trimmed evenly from both sides, and saved as WebP quality 92 by ffmpeg.
// Credits come from the folder's credits.json ([{ file, title, post, credit }], matched by name without the extension); a picture
// with no entry gets DEFAULT_CREDIT, and those names are listed at the end so a fan picture can be credited by hand.
//
// node scripts/loading-art/make.mjs <folder> [--only <n>]    --only: n pictures spread over the folder, for a quick test
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT_DIR = path.join(ROOT, 'extension', 'loading_art');
const LIST_FILE = path.join(ROOT, 'extension', 'data', 'loading_art.json');
const WIDTH = 1920;
const HEIGHT = 1080;
const PICTURE = /\.(webp|jpe?g|png)$/i;
const DEFAULT_CREDIT = 'Official art by Alternativa Games';

function stop(message) {
    console.error(`Stopped: ${message}`);
    process.exit(1);
}

function run(tool, args) {
    const result = spawnSync(tool, args, { encoding: 'utf8' });
    if (result.error) stop(`${tool} could not run (${result.error.code}). Install ffmpeg and put it on the PATH.`);
    return result;
}

// width and height, or null when ffprobe cannot read the file as a picture
function size(file) {
    const result = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]);
    const [w, h] = result.stdout.trim().split(',').map(Number);
    return result.status === 0 && w > 0 && h > 0 ? { w, h } : null;
}

// the name the extension accepts: lower case letters, digits, dot, dash and underscore only (it goes into a CSS url())
function cleanName(file) {
    return path.parse(file).name.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'picture';
}

const args = process.argv.slice(2);
const onlyAt = args.indexOf('--only');
const only = onlyAt === -1 ? 0 : Number(args.splice(onlyAt, 2)[1]);
if (onlyAt !== -1 && !(Number.isInteger(only) && only > 0)) stop('--only needs a number of pictures, for example --only 5.');
const folder = args[0];
if (folder === undefined) stop('give the folder of pictures: node scripts/loading-art/make.mjs <folder> [--only <n>]');
if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) stop(`${folder} is not a folder.`);

let files = fs.readdirSync(folder).filter((file) => PICTURE.test(file)).sort();
if (files.length === 0) stop(`${folder} has no .webp, .jpg or .png pictures.`);
if (only > 0 && only < files.length) {
    const step = (files.length - 1) / Math.max(1, only - 1);
    files = Array.from({ length: only }, (_, k) => files[Math.round(k * step)]);
}

const creditsFile = path.join(folder, 'credits.json');
const credits = new Map();
if (fs.existsSync(creditsFile)) {
    for (const entry of JSON.parse(fs.readFileSync(creditsFile, 'utf8'))) credits.set(path.parse(entry.file).name, entry);
}

run('ffmpeg', ['-version']);
const seen = new Set();
const list = [];
const uncredited = [];
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
files.forEach((file, k) => {
    const source = path.join(folder, file);
    const picture = size(source);
    if (picture === null) stop(`${file} cannot be read as a picture.`);
    let name = cleanName(file);
    while (seen.has(name)) name += '-2';
    seen.add(name);
    const out = path.join(OUT_DIR, `${name}.webp`);
    if (/\.webp$/i.test(file) && picture.w === WIDTH && picture.h === HEIGHT) {
        fs.copyFileSync(source, out);
    } else {
        const result = run('ffmpeg', ['-v', 'error', '-y', '-i', source, '-vf',
            `scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=increase:flags=lanczos,crop=${WIDTH}:${HEIGHT}`,
            '-c:v', 'libwebp', '-quality', '92', '-compression_level', '6', out]);
        if (result.status !== 0 || !fs.existsSync(out)) stop(`${file} could not be made into a WebP: ${result.stderr.trim()}`);
    }
    const made = size(out);
    if (made === null || made.w !== WIDTH || made.h !== HEIGHT) stop(`${name}.webp did not come out ${WIDTH}x${HEIGHT}.`);
    const entry = credits.get(path.parse(file).name);
    if (entry === undefined) uncredited.push(file);
    list.push({
        file: `${name}.webp`,
        title: entry?.title ?? name,
        credit: entry?.credit ?? DEFAULT_CREDIT,
        source: entry?.post ?? '',
    });
    process.stdout.write(`\r${k + 1}/${files.length} ${file}`.padEnd(90));
});
fs.writeFileSync(LIST_FILE, `${JSON.stringify(list, null, 1)}\n`);

const bytes = fs.readdirSync(OUT_DIR).reduce((sum, file) => sum + fs.statSync(path.join(OUT_DIR, file)).size, 0);
console.log(`\nDone: ${list.length} pictures, ${(bytes / 1024 / 1024).toFixed(1)} MB, in extension/loading_art/ and extension/data/loading_art.json.`);
if (uncredited.length > 0) {
    console.log(`${uncredited.length} with no entry in credits.json, credited "${DEFAULT_CREDIT}":`);
    for (const file of uncredited) console.log(`  ${file}`);
}
