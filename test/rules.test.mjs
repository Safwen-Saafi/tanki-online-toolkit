// Rules the type check cannot see: the manifest and the files it names, the versions, no `any` type, and the one list two files
// keep in step by hand. Files are only read here, nothing is run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import ts from 'typescript';
import { classNameUsers } from '../scripts/game-update-check/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSION = path.join(ROOT, 'extension');
const SRC = path.join(ROOT, 'src');

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const readText = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const manifest = readJson('extension/manifest.json');

// Every file under a folder, as paths relative to it with forward slashes.
function filesUnder(folder) {
    const found = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else found.push(path.relative(folder, full).split(path.sep).join('/'));
        }
    };
    walk(folder);
    return found;
}

// The TypeScript files that go into the built scripts (types.d.ts only holds types and builds nothing).
const sourceFiles = filesUnder(SRC).filter((file) => file.endsWith('.ts') && !file.endsWith('.d.ts'));

test('every file the manifest names exists', () => {
    const missing = [];
    for (const entry of manifest.content_scripts) {
        for (const file of [...(entry.js ?? []), ...(entry.css ?? [])]) {
            if (!fs.existsSync(path.join(EXTENSION, file))) missing.push(file);
        }
    }
    for (const group of manifest.web_accessible_resources) {
        for (const resource of group.resources) {
            if (resource.endsWith('/*')) {
                const folder = path.join(EXTENSION, resource.slice(0, -2));
                const hasFile = fs.existsSync(folder) && fs.readdirSync(folder, { withFileTypes: true }).some((entry) => entry.isFile());
                if (!hasFile) missing.push(`${resource} (no file in the folder)`);
            } else if (!fs.existsSync(path.join(EXTENSION, resource))) {
                missing.push(resource);
            }
        }
    }
    for (const rules of manifest.declarative_net_request?.rule_resources ?? []) {
        if (!fs.existsSync(path.join(EXTENSION, rules.path))) missing.push(rules.path);
    }
    assert.deepEqual(missing, [], `the manifest names files that are not in extension/: ${missing.join(', ')}`);
});

// The website is on the game's own address (tankionline.com) and shares its saved settings, so a script of ours that starts there
// paints it in the game colour. Chrome's match pattern: "*" for the scheme is http or https, "*." before a host takes the host
// itself too, and "*" in the path is any text (the query is part of it).
function takesPage(pattern, address) {
    const parts = /^\*:\/\/\*\.([^/*]+)(\/.*)$/.exec(pattern);
    assert.ok(parts, `${pattern} is not written as *://*.host/path`);
    const url = new URL(address);
    const path = new RegExp(`^${parts[2].split('*').map((text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
    return /^https?:$/.test(url.protocol) && (url.hostname === parts[1] || url.hostname.endsWith(`.${parts[1]}`)) && path.test(url.pathname + url.search);
}

test("our scripts and styles start on the game's pages only, never on the website", () => {
    for (const { js, matches } of manifest.content_scripts) {
        const starts = (address) => matches.some((pattern) => takesPage(pattern, address));
        for (const address of [
            'https://tankionline.com/play/',
            'https://tankionline.com/play/?lang=ru',
            'https://ru.tankionline.com/play/',
            'https://public-deploy2.test-eu.tankionline.com/browser-public/index.html',
        ]) {
            assert.ok(starts(address), `${js} should start on ${address}`);
        }
        for (const address of [
            'https://tankionline.com/',
            'https://tankionline.com/en/',
            'https://tankionline.com/ru/',
            'https://tankionline.com/en/2025/12/tanki-and-the-snow-trap-mini-game-2025/',
            'https://tankionline.com/en/skins/preview/DC/dc-hammer-viking/',
            'https://ratings.tankionline.com/en/',
            'https://test-eu.tankionline.com/en/',
        ]) {
            assert.ok(!starts(address), `${js} should not start on ${address}`);
        }
    }
});

// The network rule (build-plan 34h): the game's main file, asked for by the page or its service worker, goes to js/game_file.js.
// Chrome reads the pattern with RE2, case ignored; this pattern uses nothing RE2 and JavaScript read differently.
const gameFileRules = () => {
    const sets = manifest.declarative_net_request?.rule_resources ?? [];
    assert.equal(sets.length, 1, 'the manifest should name one rule set');
    return readJson(path.join('extension', sets[0].path));
};

test('the network rule sends the game file to the small file, which the page may load', () => {
    const rules = gameFileRules();
    assert.equal(rules.length, 1, 'one rule');
    const [rule] = rules;
    assert.equal(rule.action.type, 'redirect');
    const target = rule.action.redirect.extensionPath.replace(/^\//, '');
    assert.ok(fs.existsSync(path.join(EXTENSION, target)), `${target} is not in extension/ (run npm run build)`);
    const shared = manifest.web_accessible_resources.some((group) => group.resources.includes(target));
    assert.ok(shared, `${target} is not in web_accessible_resources`);
    assert.deepEqual([...rule.condition.resourceTypes].sort(), ['script', 'xmlhttprequest']);
    assert.ok(manifest.permissions.includes('declarativeNetRequestWithHostAccess'), 'the rule needs its permission');
});

test("the network rule's pattern takes only the game's main file, and never an address with the suffix", () => {
    const pattern = new RegExp(gameFileRules()[0].condition.regexFilter, 'i');
    for (const address of [
        'https://s.eu.tankionline.com/play/static/js/main.65064b57.js',
        'https://s.ru.tankionline.com/static/js/main.5afe7e57.js',
        'https://tankionline.com/browser-public/static/js/main.ABC123.js',
    ]) {
        assert.ok(pattern.test(address), `should take ${address}`);
    }
    for (const address of [
        'https://s.eu.tankionline.com/play/static/js/main.65064b57.js?kasp-original',
        'https://s.eu.tankionline.com/play/static/css/main.65064b57.css',
        'https://s.eu.tankionline.com/play/static/js/main.65064b57.js.map',
        'https://s.eu.tankionline.com/play/static/js/runtime.65064b57.js',
        'https://example.com/static/js/main.65064b57.js',
        'https://tankionline.com.example.com/static/js/main.65064b57.js',
    ]) {
        assert.ok(!pattern.test(address), `should not take ${address}`);
    }
});

test('the suffix past the network rule is the same text in the injector, the small file and the stand-in', () => {
    const files = ['src/injector.ts', 'src/game_file.ts', 'scripts/game-update-check/lib.mjs'];
    const wrong = files.filter((file) => !fs.readFileSync(path.join(ROOT, file), 'utf8').includes("const ORIGINAL = '?kasp-original';"));
    assert.deepEqual(wrong, [], `these do not write const ORIGINAL = '?kasp-original': ${wrong.join(', ')}`);
});

// scripts/build.mjs builds five scripts: the injector alone, then the page world's entry, the extension world's entry, the network
// rule's small file alone (src/game_file.ts, not a content script), and the 3D containers' module (src/containers_3d.ts, imported by
// the page when the Containers screen first opens).
const ENTRIES = { 'page.ts': 'js/page.js', 'content.ts': 'js/content.js' };

test('the manifest lists exactly the three built scripts, in their worlds', () => {
    const lists = manifest.content_scripts.map((entry) => ({ world: entry.world ?? 'ISOLATED', js: entry.js ?? [] }));
    assert.deepEqual(lists, [
        { world: 'MAIN', js: ['js/injector.js', 'js/page.js'] },
        { world: 'ISOLATED', js: ['js/content.js'] },
    ]);
});

// The import lines of an entry, as source paths: "import './modules/core/glide';" is "modules/core/glide.ts".
const importsOf = (entry) =>
    [...fs.readFileSync(path.join(SRC, entry), 'utf8').matchAll(/^import '\.\/([^']+)';/gm)].map((line) => `${line[1]}.ts`);

const BOTH_WORLDS = 'modules/core/box.ts';

// The files src/injector.ts imports by name (built into js/injector.js with it): "from './patch_edits'" is "patch_edits.ts".
const injectorImports = () =>
    [...fs.readFileSync(path.join(SRC, 'injector.ts'), 'utf8').matchAll(/^import [^;]* from '\.\/([^']+)';/gm)].map((line) => `${line[1]}.ts`);

test('every source file is imported by exactly one entry (core/box.ts by both)', () => {
    const imported = [...Object.keys(ENTRIES).flatMap(importsOf), ...injectorImports()];
    // game_classes.ts (build-plan 34i), aim_marks.ts (39), container_kinds.ts (47b), hud_page.ts (52e), hud_designs.ts (52f), hud_theme_paint.ts and hud_colour_themes.ts (52h) and dom.ts are plain data and
    // helpers, imported by name wherever they are used, so no entry starts them
    const own = new Set(['injector.ts', 'game_file.ts', 'containers_3d.ts', 'containers_3d_key.ts', 'containers_3d_magic.ts', 'containers_3d_fall.ts', 'containers_3d_levels.ts', 'containers_3d_quads.ts', 'containers_3d_rig.ts', 'containers_3d_camera.ts', 'containers_3d_room.ts', 'containers_3d_space.ts', 'containers_3d_deep_sky.ts', 'containers_3d_sky_pictures.ts', 'containers_3d_stage.ts', 'game_classes.ts', 'hud_page.ts', 'hud_colour_themes.ts', 'hud_designs.ts', 'hud_theme_paint.ts', 'aim_marks.ts', 'damage_total.ts', 'panel_picture.ts', 'card_effects.ts', 'container_kinds.ts', 'container_show.ts', 'container_sounds.ts', 'container_view.ts', 'dom.ts', 'containers_3d_show.ts', 'containers_3d_release.ts', 'containers_3d_spot.ts', 'containers_3d_pace.ts', ...Object.keys(ENTRIES)]);
    const problems = [];
    for (const file of sourceFiles.filter((name) => !own.has(name))) {
        const times = imported.filter((name) => name === file).length;
        // core/box.ts is started by both entries on purpose: one copy of the feature box in each world (build-plan 34e)
        const wanted = file === BOTH_WORLDS ? 2 : 1;
        if (times !== wanted) problems.push(`src/${file} is imported ${times} times`);
    }
    assert.deepEqual(problems, [], problems.join('; '));
});

test('every import line of an entry names a source file that exists', () => {
    const missing = Object.keys(ENTRIES).flatMap((entry) => importsOf(entry).filter((file) => !sourceFiles.includes(file)).map((file) => `src/${entry} imports ${file}`));
    assert.deepEqual(missing, [], missing.join('; '));
});

// An import starts the imported file first, so a file importing one listed after it would start it early, and an import loop
// starts files out of their place. esbuild writes a "// src/..." line above each file in the built script, in start order.
test('each built script starts its files in the order of its entry', () => {
    for (const [entry, built] of Object.entries(ENTRIES)) {
        const text = fs.readFileSync(path.join(EXTENSION, built), 'utf8');
        const started = [...text.matchAll(/^ {2}\/\/ src\/(modules\/\S+\.ts)$/gm)].map((line) => line[1]);
        assert.deepEqual(started, importsOf(entry), `extension/${built} starts its files out of the order of src/${entry}`);
    }
});

// The 3D containers' library (build-plan 47b) is big, so it must stay out of the scripts every page load runs, and the page must be
// able to import it. Its picture decoder is a copy of the one three.js brings: the two must be of one version.
test('three.js is only in js/containers_3d.js, a module the page may import', () => {
    const read = (name) => fs.readFileSync(path.join(EXTENSION, 'js', name), 'utf8');
    const withThree = fs.readdirSync(path.join(EXTENSION, 'js')).filter((name) => name.endsWith('.js') && read(name).includes('node_modules/three/'));
    assert.deepEqual(withThree, ['containers_3d.js']);
    assert.match(read('containers_3d.js'), /^export \{/m, 'it is not an ES module');
    const shared = manifest.web_accessible_resources.flatMap((group) => group.resources);
    for (const name of ['js/containers_3d.js', 'containers/*', 'containers/basis/*']) assert.ok(shared.includes(name), `${name} is not in web_accessible_resources`);
});

const KINDS = ['common', 'epic', 'legendary', 'rare'];
const MODELS = KINDS.flatMap((kind) => [`${kind}-key.glb`, `${kind}.glb`]);

// A .glb: a 12-byte head, then the JSON part (its length, its type, its text), then the binary part (8 bytes before its data).
function readModel(name) {
    const file = fs.readFileSync(path.join(EXTENSION, 'containers', name));
    const jsonEnd = 20 + file.readUInt32LE(12);
    return { file, model: JSON.parse(file.toString('utf8', 20, jsonEnd)), dataAt: jsonEnd + 8 };
}

// The browser refuses a packed picture whose width or height does not divide by 4, and the part is then drawn as a grey mirror or
// flat black (seen on the owner's test page, 2026-12-19).
test('the 3D containers and keys have no bad picture size and no tangents', () => {
    const models = fs.readdirSync(path.join(EXTENSION, 'containers')).filter((name) => name.endsWith('.glb'));
    assert.deepEqual(models.sort(), [...MODELS, ...MODELS.map((name) => `light-${name}`)].sort());
    const wrong = [];
    for (const name of models) {
        const { file, model, dataAt } = readModel(name);
        // the keys came with a list of only zeros here, which draws a model flat black (seen on the owner's test page, 2026-12-19)
        if (model.meshes.some((mesh) => mesh.primitives.some((part) => 'TANGENT' in part.attributes))) wrong.push(`${name} has a TANGENT list`);
        for (const picture of model.images) {
            const at = dataAt + (model.bufferViews[picture.bufferView].byteOffset ?? 0);
            const [width, height] = [file.readUInt32LE(at + 20), file.readUInt32LE(at + 24)];
            if (picture.mimeType !== 'image/ktx2' || width % 4 !== 0 || height % 4 !== 0) wrong.push(`${name} ${picture.name} ${picture.mimeType} ${width}x${height}`);
        }
    }
    assert.deepEqual(wrong, [], `not packed, not a multiple of 4, or with tangents: ${wrong.join(', ')}`);
});

// Drawn with the full shapes, four containers kept the owner's RTX 5060 at 95% (measured 2026-12-20), so each part brings a lighter one.
test('every part of a 3D container has a lighter shape with the same materials', () => {
    const wrong = [];
    for (const kind of KINDS) {
        const { model } = readModel(`${kind}.glb`);
        const pieces = (node) => model.meshes[node.mesh].primitives;
        const triangles = (node) => pieces(node).map((piece) => model.accessors[piece.indices].count / 3);
        for (const part of model.nodes.filter((node) => node.mesh !== undefined && node.extras?.lod === undefined)) {
            const lighter = (part.children ?? []).map((i) => model.nodes[i]).filter((node) => node.extras?.lod !== undefined);
            if (lighter.length !== 1) {
                wrong.push(`${kind} ${part.name} has ${lighter.length}`);
                continue;
            }
            const [own, light] = [triangles(part), triangles(lighter[0])];
            if (pieces(part).map((piece) => piece.material).join() !== pieces(lighter[0]).map((piece) => piece.material).join()) wrong.push(`${kind} ${part.name}: other materials`);
            if (light.some((count, i) => count === 0 || count > own[i])) wrong.push(`${kind} ${part.name}: ${own} triangles, the lighter one ${light}`);
        }
    }
    assert.deepEqual(wrong, [], wrong.join('; '));
});

// The light containers (build-plan 50) move the same parts by the same names, so a light file is the full one with less in it.
test('every light 3D file has the parts and materials of the full one, one shape a part, at most 12 MB together', () => {
    const isLighter = (node) => node.extras?.lod !== undefined;
    // each part as "its parent > its name: its materials"
    const partsOf = (model) => {
        const parentOf = (i) => model.nodes.find((node) => node.children?.includes(i))?.name ?? '';
        const materials = (node) => (node.mesh === undefined ? [] : model.meshes[node.mesh].primitives.map((piece) => model.materials[piece.material].name));
        return model.nodes.flatMap((node, i) => (isLighter(node) ? [] : [`${parentOf(i)} > ${node.name}: ${materials(node).sort().join()}`])).sort();
    };
    const triangles = (model) => model.meshes.flatMap((mesh) => mesh.primitives).reduce((sum, piece) => sum + model.accessors[piece.indices].count / 3, 0);
    let size = 0;
    for (const name of MODELS) {
        const [full, light] = [readModel(name), readModel(`light-${name}`)];
        assert.deepEqual(partsOf(light.model), partsOf(full.model), `light-${name}: other parts`);
        assert.equal(light.model.nodes.filter(isLighter).length, 0, `light-${name} has a second shape`);
        assert.equal(light.model.images.length, full.model.images.length, `light-${name}: other pictures`);
        assert.ok(triangles(light.model) <= 100000, `light-${name}: ${triangles(light.model)} triangles`);
        size += light.file.length;
    }
    assert.ok(size <= 12 * 1048576, `${(size / 1048576).toFixed(1)} MB`);
});

// The Containers screen's painted skies (scripts/sky-pictures/): the fourth channel is dust, so a packing that changes the numbers is no good.
test('the painted skies are there: six sides each, packed without loss, at most 10 MB together', () => {
    let size = 0;
    for (const name of ['milky', 'nebulae', 'clouds']) {
        for (let i = 0; i < 6; i++) {
            const file = fs.readFileSync(path.join(ROOT, `extension/containers/sky-${name}-${i}.webp`));
            size += file.length;
            const at = file.indexOf('VP8L');
            assert.ok(file.toString('latin1', 0, 4) === 'RIFF' && at > 0, `${name} ${i} is not a WebP without loss`);
            assert.equal(file[at + 8], 0x2f);
            const sides = file.readUInt32LE(at + 9);
            assert.deepEqual([(sides & 0x3fff) + 1, ((sides >> 14) & 0x3fff) + 1], [1024, 1024], `${name} ${i}`);
        }
    }
    assert.ok(size <= 10 * 1048576, `${(size / 1048576).toFixed(1)} MB`);
});

// The room's first view in each look, shown until the 3D is there (scripts/sky-pictures/views.mjs): 2.4 times as wide as high, as the style says.
test('one first view for every look and game colour is there, and no more, and the style places it by its shape', () => {
    const kinds = readText('src/container_kinds.ts');
    const hues = [...(/ROOM_HUES = \[BLUE_HUE, ([\d, ]+)\]/.exec(kinds)?.[1] ?? '').split(', ')].map(Number);
    const themes = [...(/const THEMES[^=]+= \{([\s\S]+?)\n {4}\};/.exec(readText('src/injector.ts').replaceAll('\r\n', '\n'))?.[1] ?? '').matchAll(/hue: (\d+)/g)].map((one) => Number(one[1]));
    assert.ok(themes.length > 0);
    assert.deepEqual(hues.toSorted(), themes.toSorted(), 'a game colour without its pictures: run scripts/sky-pictures/make.mjs');
    const names = ['space-common', 'eclipse-common', ...[208, ...hues].map((hue) => `fluid-common-${hue}`)];
    const there = fs.readdirSync(path.join(EXTENSION, 'containers')).filter((name) => name.endsWith('.webp') && !name.startsWith('sky-'));
    assert.deepEqual(there.toSorted(), names.map((name) => `view-${name}.webp`).toSorted());
    let size = 0;
    for (const name of there) {
        const file = fs.readFileSync(path.join(EXTENSION, 'containers', name));
        assert.equal(file.toString('latin1', 12, 16), 'VP8 ', name);
        assert.deepEqual([file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff], [3456, 1440], name);
        size += file.length;
    }
    assert.ok(size <= 1048576, `${(size / 1048576).toFixed(1)} MB`);
    const style = /\.kasp-cn-first \{([^}]+)\}/.exec(readText('extension/styles/glass_containers.css'))?.[1] ?? '';
    assert.match(style, /width: 240vh;/);
    assert.match(style, /left: calc\(52vw - 124\.8vh\);/);
    assert.match(readText('src/containers_3d_stage.ts'), /MIDDLE = 0\.52;/);
});

test("the bundled picture decoder is the installed three.js's own", () => {
    const theirs = path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'basis');
    for (const name of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
        const same = fs.readFileSync(path.join(theirs, name)).equals(fs.readFileSync(path.join(EXTENSION, 'containers', 'basis', name)));
        assert.ok(same, `extension/containers/basis/${name} differs; copy it again from node_modules/three`);
    }
});

test('the version is the same in the manifest, package.json and the lockfile', () => {
    const lock = readJson('package-lock.json');
    const versions = {
        'extension/manifest.json': manifest.version,
        'package.json': readJson('package.json').version,
        'package-lock.json': lock.version,
        'package-lock.json (packages[""])': lock.packages[''].version,
    };
    const differ = Object.entries(versions).filter(([, version]) => version !== manifest.version);
    assert.deepEqual(differ, [], `versions differ: ${Object.entries(versions).map(([file, version]) => `${file} ${version}`).join(', ')}`);
});

// Three ways a stylesheet rule makes each change in a battle's Tab screen restyle the whole table or page (2026-12-26). Chrome keeps a
// mark on every element a :has() above the last part, or a + or ~, was tried on, and a marked element restyles everything under it at
// each change, for as long as it lives. It skips a rule at once only by a class, id or attribute above the last part, outside an :is()
// of several choices, and it reads a part from left to right, so a class before the :has() keeps the mark off other elements.
test('no stylesheet rule makes a change in a battle restyle the whole page', async () => {
    const split = (text, marks) => {
        const parts = [{ text: '', then: '' }];
        let depth = 0;
        for (const char of text) {
            if (char === '(' || char === '[') depth++;
            if (char === ')' || char === ']') depth--;
            if (depth === 0 && marks.includes(char)) {
                parts.at(-1).then = char;
                parts.push({ text: '', then: '' });
            } else {
                parts.at(-1).text += char;
            }
        }
        return parts;
    };
    // a part without its brackets, but for an :is() or :where() of one choice, which counts as written out
    const outside = (part) => {
        let text = part;
        for (let before = ''; before !== text; ) {
            before = text;
            text = text.replace(/(:[\w-]+)?\(([^()]*)\)/g, (_, name, inner) => ((name === ':is' || name === ':where') && !inner.includes(',') ? inner : ''));
        }
        return text;
    };
    // names something a battle's page does not have on every element (a mark on <html> only counts when it names the screen)
    const named = (part) => /[.#][\w-]|\[data-kasp-at-/.test(outside(part));
    // what stands before a :has() keeps it off <html>, <body> and the game's own root, a plain <div>
    const keepsOff = (part) => /[.#][\w-]|^(?!html|body|div)[a-z]/.test(part.replace(/:not\(.*$/, ''));
    const namesNothing = (part) => !/^[a-z]|[.#[]/.test(outside(part));
    const wide = [];
    for (const file of filesUnder(path.join(EXTENSION, 'styles'))) {
        // esbuild writes nested rules out in full and drops the comments
        const { code } = await esbuild.transform(readText(`extension/styles/${file}`), { loader: 'css', minify: true, target: 'chrome100' });
        for (const [, list] of code.matchAll(/([^{}]+)\{/g)) {
            for (const { text: selector } of split(list, ',')) {
                const parts = split(selector, ' >+~');
                const sibling = (part) => part.then === '+' || part.then === '~';
                parts.forEach((part, place) => {
                    if (place === parts.length - 1) return;
                    const skipped = parts.slice(0, place).some((above) => !sibling(above) && named(above.text));
                    const has = /:not\(:has\(|:has\(/.exec(part.text);
                    if (has && !keepsOff(part.text.slice(0, has.index)) && (part.then === ' ' || !skipped)) wide.push(`${file}: ${selector}`);
                    if (sibling(part) && namesNothing(parts[place + 1].text) && (!skipped || namesNothing(part.text))) wide.push(`${file}: ${selector}`);
                });
            }
        }
    }
    assert.deepEqual(wide, [], `write a class before the :has(), or one above the last part outside the :is(): ${wide.join(' | ')}`);
});

// Chrome leaves such a part out without a word: the rule then styles only the others in the brackets (2026-12-29: the rings round the
// points on the battle screen editor's page were full squares).
test('no ::before or other part made by the style stands inside the brackets of an :is(), :where(), :not() or :has()', () => {
    const inside = (style) => {
        const code = style.replace(/\/\*[\s\S]*?\*\//g, '');
        return [...code.matchAll(/:(?:is|where|not|has)\(/g)].map(({ index }) => {
            let end = code.indexOf('(', index);
            for (let open = 1; open > 0 && end < code.length; ) open += { '(': 1, ')': -1 }[code[++end]] ?? 0;
            return code.slice(index, end + 1);
        }).filter((brackets) => brackets.includes('::'));
    };
    assert.deepEqual(inside('/* :is(a::before) */ :is(.a, .b:not(.c)) b::before, :is(.a, .b:not(.c) i::after) {}'), [':is(.a, .b:not(.c) i::after)']);
    const files = filesUnder(path.join(EXTENSION, 'styles')).filter((file) => file.endsWith('.css'));
    assert.ok(files.length > 10);
    for (const file of files) assert.deepEqual(inside(readText(`extension/styles/${file}`)), [], file);
});

test('no any type in src', () => {
    const found = [];
    for (const file of filesUnder(SRC).filter((name) => name.endsWith('.ts'))) {
        const source = ts.createSourceFile(file, fs.readFileSync(path.join(SRC, file), 'utf8'), ts.ScriptTarget.Latest, true);
        const visit = (node) => {
            if (node.kind === ts.SyntaxKind.AnyKeyword) found.push(`src/${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    assert.deepEqual(found, [], `any is used at ${found.join(', ')}`);
});

// A file in a feature box (core/box.ts, build-plan 34f) makes its timers, frames, observers and window or document listeners
// through the box, so they are undone when it goes off, and listens only through it: box.listen (window, document, anything kept)
// and box.onElement (its own elements).
const RAW_TIMERS = new Set(['setTimeout', 'setInterval', 'requestAnimationFrame']);
// The game's class names (build-plan 34i) are written in code only in src/game_classes.ts, so a renamed one is a one-line fix there.
// Comments may still name them. The stylesheets keep their own copies (a stylesheet cannot read a .ts file).
const GAME_CLASS_NAME = /\b[A-Z][A-Za-z0-9]*Style-[A-Za-z0-9_-]+/;

test('a game class name is written in code only in src/game_classes.ts', () => {
    const found = [];
    for (const file of sourceFiles.filter((name) => name !== 'game_classes.ts')) {
        const source = ts.createSourceFile(file, fs.readFileSync(path.join(SRC, file), 'utf8'), ts.ScriptTarget.Latest, true);
        const visit = (node) => {
            const text = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateLiteralToken(node) ? node.text : null;
            const name = text === null ? null : GAME_CLASS_NAME.exec(text);
            if (name !== null) found.push(`src/${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${name[0]}`);
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    assert.deepEqual(found, [], `write these as GAME_CLASS names (src/game_classes.ts): ${found.join(', ')}`);
});

// The game update check's report (part 4) lists, for a gone class name, its line in src/game_classes.ts and each file that uses
// its key, so a renamed class still points at the screens it breaks.
test("the update check follows a gone class name's key to the files that use it", () => {
    const users = classNameUsers(ROOT, 'GarageCommonStyle-garageContainer');
    const files = new Set(users.map((user) => user.file));
    assert.ok(files.has('src/game_classes.ts'), 'its line in src/game_classes.ts');
    for (const file of ['src/modules/core/page_marks.ts', 'src/modules/core/garage_tab.ts', 'src/modules/garage/combos_screen.ts']) {
        assert.ok(users.some((user) => user.file === file && user.key === 'garage'), `${file} uses GAME_CLASS.garage`);
    }
    assert.ok(users.some((user) => user.file.startsWith('extension/styles/') && user.key === undefined), 'a stylesheet that writes it');
});

test('a boxed file makes no timer, frame, observer or listener outside its box', () => {
    const found = [];
    for (const file of sourceFiles.filter((name) => name !== BOTH_WORLDS)) {
        const source = ts.createSourceFile(file, fs.readFileSync(path.join(SRC, file), 'utf8'), ts.ScriptTarget.Latest, true);
        let boxed = false;
        const raw = [];
        const note = (node, what) => raw.push(`src/${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${what}`);
        const visit = (node) => {
            if (ts.isCallExpression(node)) {
                const callee = node.expression;
                if (ts.isIdentifier(callee)) {
                    if (callee.text === 'startBox') boxed = true;
                    if (RAW_TIMERS.has(callee.text)) note(node, callee.text);
                    // a bare call, with no window. in front, is the window's own listener
                    if (callee.text === 'addEventListener' || callee.text === 'removeEventListener') note(node, callee.text);
                } else if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)) {
                    const owner = callee.expression.text;
                    const name = callee.name.text;
                    if (owner === 'window' && RAW_TIMERS.has(name)) note(node, `window.${name}`);
                }
                if (ts.isPropertyAccessExpression(callee) && (callee.name.text === 'addEventListener' || callee.name.text === 'removeEventListener')) {
                    note(node, callee.name.text);
                }
            }
            if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'MutationObserver') note(node, 'new MutationObserver');
            ts.forEachChild(node, visit);
        };
        visit(source);
        if (boxed) found.push(...raw);
    }
    assert.deepEqual(found, [], `made outside the box: ${found.join(', ')}`);
});

// The extension's world shares a helper by import: the file that makes it exports it, its users import it. Nothing of ours hangs
// on that world's window (the page's world's window.__kasp... names are another matter).
test('no extension-world helper on window in src', () => {
    const found = [];
    for (const file of filesUnder(SRC).filter((name) => name.endsWith('.ts'))) {
        fs.readFileSync(path.join(SRC, file), 'utf8').split('\n').forEach((line, index) => {
            if (/window\.kasp[A-Z]/.test(line)) found.push(`src/${file}:${index + 1}`);
        });
    }
    assert.deepEqual(found, [], `window.kasp... is used at ${found.join(', ')}; export the helper and import it instead`);
});

// A type lives in the file that owns it; src/types.d.ts keeps only what has to be shared: what the injector (built alone) names, what
// Window names, what files of both worlds name, and the types those use.
test('every type in types.d.ts is shared', () => {
    const idsIn = (file, text) => {
        const ids = new Set();
        const visit = (node) => {
            if (ts.isIdentifier(node)) ids.add(node.text);
            ts.forEachChild(node, visit);
        };
        visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
        return ids;
    };
    const declared = ts.createSourceFile('types.d.ts', fs.readFileSync(path.join(SRC, 'types.d.ts'), 'utf8'), ts.ScriptTarget.Latest, true);
    const types = new Map(declared.statements.filter((s) => s.name !== undefined).map((s) => [s.name.text, s]));
    const named = (files) => {
        const ids = new Set();
        for (const file of files) for (const id of idsIn(file, fs.readFileSync(path.join(SRC, file), 'utf8'))) ids.add(id);
        return ids;
    };
    const injector = named(['injector.ts']);
    const page = named(importsOf('page.ts'));
    const content = named(importsOf('content.ts'));
    const kept = new Set([...types.keys()].filter((name) => name === 'Window' || injector.has(name) || (page.has(name) && content.has(name))));
    for (let grew = true; grew; ) {
        grew = false;
        for (const name of kept) {
            for (const id of idsIn(name, types.get(name).getText())) {
                if (types.has(id) && !kept.has(id)) {
                    kept.add(id);
                    grew = true;
                }
            }
        }
    }
    const notShared = [...types.keys()].filter((name) => !kept.has(name));
    assert.deepEqual(notShared, [], `only one world uses ${notShared.join(', ')}; move each to the file that owns it`);
});

// The page's world shares by import too. Its window keeps only what the injector (built apart, it cannot import) or the game's code
// it patches reaches, so a name there must be one src/injector.ts, or a file built into it, uses as well, or the owner's console tool below.
test('the page world keeps on window only what the injector or the console reaches', () => {
    const CONSOLE = new Set(['__kaspSearchSound', '__kaspStatus']);
    const itself = fs.readFileSync(path.join(SRC, 'injector.ts'), 'utf8');
    const builtIn = [...itself.matchAll(/^import [^;]* from '\.\/(\w+)';/gm)].map(([, name]) => fs.readFileSync(path.join(SRC, `${name}.ts`), 'utf8'));
    assert.ok(builtIn.length > 0, 'src/injector.ts has no import line this test can read');
    const injector = new Set([itself, ...builtIn].join('\n').match(/__kasp[A-Z]\w*/g));
    const found = [];
    for (const file of filesUnder(path.join(SRC, 'modules')).filter((name) => name.endsWith('.ts'))) {
        fs.readFileSync(path.join(SRC, 'modules', file), 'utf8').split('\n').forEach((line, index) => {
            for (const [, name] of line.matchAll(/window\.(__kasp[A-Z]\w*)/g)) {
                if (!injector.has(name) && !CONSOLE.has(name)) found.push(`${name} at src/modules/${file}:${index + 1}`);
            }
        });
    }
    assert.deepEqual(found, [], `on window but not reached by the injector: ${found.join(', ')}; export it and import it instead`);
});

// injector.ts (the page's world) and switches.ts (the extension's world) cannot share code, so each keeps the list of switches
// that are off by default, and both say to change them together.
test('the off-by-default switches are the same list in injector.ts and switches.ts', () => {
    const listIn = (file) => {
        const text = fs.readFileSync(path.join(SRC, file), 'utf8');
        const match = /const OFF_BY_DEFAULT\b[^=]*=\s*new Set\(\[([^\]]*)\]\)/.exec(text);
        assert.ok(match !== null, `src/${file} has no OFF_BY_DEFAULT list this test can read`);
        return [...match[1].matchAll(/'([^']+)'/g)].map((key) => key[1]).sort();
    };
    assert.deepEqual(listIn('injector.ts'), listIn('modules/core/switches.ts'));
    assert.ok(listIn('injector.ts').includes('kasp_containerslight'), 'only a player who asks for the light containers gets them');
});

// A comment that points to a file must point to one that is there: when the modules were grouped into folders, 42 comments kept
// their old paths (audit F-73). Every path from the repo's root written in the code, the tests, the scripts (their READMEs too) and
// the stylesheets must exist; one with a wildcard or a <placeholder> in it is a pattern, not a path. Runs after the build, so the
// built scripts in extension/js are there.
test('every file path written in the code, tests, scripts and stylesheets exists', () => {
    // a path starts there, not inside a longer one (bot/src/contract.ts is the bot's)
    const PATH = /(?<![\w./-])(?:src|test|scripts|extension)\/[\w./-]*\w\.(?:ts|mjs|js|json|css|md|cmd|webp|svg|ogg|mp3)\b/g;
    const folders = ['src', 'test', 'scripts', 'extension/styles'];
    const missing = [];
    for (const folder of folders) {
        for (const file of filesUnder(path.join(ROOT, folder)).filter((name) => /\.(?:ts|mjs|js|css|md)$/.test(name))) {
            fs.readFileSync(path.join(ROOT, folder, file), 'utf8').split('\n').forEach((line, index) => {
                for (const [found] of line.matchAll(PATH)) {
                    if (!fs.existsSync(path.join(ROOT, found))) missing.push(`${found} at ${folder}/${file}:${index + 1}`);
                }
            });
        }
    }
    assert.deepEqual(missing, [], `these paths do not exist: ${missing.join(', ')}`);
});
