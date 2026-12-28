import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { ZipArchive } from 'archiver';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const EXTENSION_DIR = path.join(ROOT, 'extension');

function fail(error) {
    console.error(`[package] failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
}

// The project's licence and the list of other people's files: they live at the repo's root and go into every zip.
const NOTICES = ['LICENSE', 'THIRD-PARTY.md'];

// What of extension/ stays out of the zip: _metadata/ is Chrome's own copy of the network rule, written into the folder when it is
// loaded unpacked, and a source map holds the whole TypeScript source (the licence keeps it ours; DevTools needs it only here).
export function staysHome(name) {
    return name === '_metadata' || name.startsWith('_metadata/') || (name.startsWith('js/') && name.endsWith('.map'));
}

// What is wrong with a zip, from the files that went into it ({ name, size }, paths as in the zip): every file the manifest names
// must be in it and not empty, a "folder/*" resource needs at least one file of that folder, and the notices are in it.
// Plain sentences, none when all is well.
export function zipProblems(manifest, entries) {
    const sizes = new Map(entries.map((entry) => [entry.name, entry.size]));
    const problems = [];
    const check = (file, what) => {
        if (!sizes.has(file)) problems.push(`${file} (${what}) is not in the zip`);
        else if (sizes.get(file) === 0) problems.push(`${file} (${what}) is empty in the zip`);
    };
    for (const notice of NOTICES) check(notice, 'a licence notice');
    for (const script of manifest.content_scripts ?? []) {
        for (const file of script.js ?? []) check(file, 'a content script');
        for (const file of script.css ?? []) check(file, 'a content stylesheet');
    }
    for (const rules of manifest.declarative_net_request?.rule_resources ?? []) check(rules.path, 'a network rule set');
    for (const group of manifest.web_accessible_resources ?? []) {
        for (const resource of group.resources ?? []) {
            if (resource.endsWith('/*')) {
                const folder = resource.slice(0, -1);
                const inFolder = entries.some((entry) => entry.name.startsWith(folder) && !entry.name.slice(folder.length).includes('/'));
                if (!inFolder) problems.push(`${resource} (a resource folder) has no file in the zip`);
            } else {
                check(resource, 'a resource');
            }
        }
    }
    return problems;
}

function main() {
    const manifest = JSON.parse(fs.readFileSync(path.join(EXTENSION_DIR, 'manifest.json'), 'utf8'));
    const version = manifest.version;

    if (!fs.existsSync(path.join(EXTENSION_DIR, 'js'))) {
        console.error('[package] extension/js is missing (did you run "npm run build"?)');
        process.exit(1);
    }

    const releaseDir = path.join(ROOT, 'release');
    fs.mkdirSync(releaseDir, { recursive: true });

    const zipName = `tanki-online-toolkit-v${version}.zip`;
    const zipPath = path.join(releaseDir, zipName);
    const output = fs.createWriteStream(zipPath);
    const archive = new ZipArchive({ zlib: { level: 9 } });
    // Every file that goes in, as the zip tool records it.
    const entries = [];

    output.on('close', () => {
        const problems = zipProblems(manifest, entries);
        if (problems.length > 0) {
            fs.rmSync(zipPath, { force: true });
            for (const problem of problems) console.error(`[package] ${problem}`);
            console.error(`[package] the zip was deleted: ${problems.length} file(s) it needs are missing or empty`);
            process.exit(1);
        }
        console.log(`[package] wrote release/${zipName} (${archive.pointer()} bytes)`);
    });
    output.on('error', fail);
    archive.on('error', fail);
    archive.on('entry', (entry) => {
        if (entry.type === 'file') entries.push({ name: entry.name, size: entry.stats?.size ?? 0 });
    });

    archive.pipe(output);
    archive.directory(EXTENSION_DIR, false, (entry) => (staysHome(entry.name) ? false : entry));
    for (const notice of NOTICES) archive.file(path.join(ROOT, notice), { name: notice });
    archive.finalize().catch(fail);
}

// Only as a command (npm run package): the tests import zipProblems without making a zip.
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
