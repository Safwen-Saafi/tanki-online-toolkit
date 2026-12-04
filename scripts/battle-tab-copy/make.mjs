// Makes the battle tab editor's copy (build-plan 32b) from the file probe.js saves (battle-tab-copy.json): it writes
// extension/data/battle_tab_copy.json and downloads the copy's pictures into extension/battle_tab_copy/, so the copy never breaks
// when the game renames its picture files. Run by hand, only after a big change of the game's battle tab. Never commits.
//
//   node scripts/battle-tab-copy/make.mjs <battle-tab-copy.json>
//
// No dependencies. A picture already in the folder is not downloaded again. See README.md in this folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'extension', 'data', 'battle_tab_copy.json');
const PICTURES = path.join(ROOT, 'extension', 'battle_tab_copy');
// The same address augments.ts reads. The sample box (owner, 2026-12-03): Excelsior, small (3 lines), in the enemy table, never over
// the player's own row. It opens beside the one enemy augment icon that shows Nanotech shells (a Thunder), whose picture becomes
// Excelsior's (every turret has Excelsior; the picture is in the probe file already, on other rows); its text is Thunder's Excelsior.
const AUGMENTS = 'https://safwen-saafi.github.io/tanki-online-toolkit/augments.';
const SAMPLE = { item: 'thunder', EN: 'Excelsior', RU: 'Эксельсиор', picture: 'nanotech_shells.', becomes: 'excelsior.' };
// No real name reaches the copy: the probe replaced every nickname and clan tag with a made-up one before its file was made.
const NAMED = 'BattleTabStatisticComponentStyle-';
// In the copy every extension address starts with this; battle_tab_editor.ts puts the extension's own address in its place.
const EXT = '{ext}';

const input = process.argv[2];
if (!input) {
    console.error('usage: node scripts/battle-tab-copy/make.mjs <battle-tab-copy.json>');
    process.exit(1);
}
const probe = JSON.parse(fs.readFileSync(input, 'utf8'));
if (probe.version !== 1 || typeof probe.tree !== 'object') throw new Error('not a version 1 file from probe.js');

// Only the styles that make the look. Place and size come from the measured box.
const LOOK = ['color', 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat',
    'mask-image', 'mask-size', 'mask-position', 'mask-repeat', '-webkit-mask-image', '-webkit-mask-size',
    'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-transform', 'white-space',
    'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'border-radius', 'box-shadow', 'text-shadow', 'opacity',
    'filter', 'overflow'];

// Every picture address of the game becomes the bundled file; ours become the extension's own path.
const downloads = new Map(); // address -> file name
const fixUrls = (value) => String(value)
    .replace(/chrome-extension:\/\/[a-z]+\//g, EXT)
    .replace(/https:\/\/[a-z0-9.-]+\/[^"')\s]+/g, (address) => {
        const url = new URL(address);
        if (!url.hostname.endsWith('tankionline.com')) throw new Error(`a picture outside the game's server: ${address}`);
        const name = path.posix.basename(url.pathname);
        if (!/^[A-Za-z0-9_.-]+$/.test(name)) throw new Error(`an odd picture name: ${address}`);
        const known = [...downloads.entries()].find(([a, n]) => n === name && a !== address);
        if (known) throw new Error(`two pictures named ${name}`);
        downloads.set(address, name);
        return `${EXT}battle_tab_copy/${name}`;
    });
const fixStyle = (style) => Object.fromEntries(Object.entries(style).map(([k, v]) => [k, fixUrls(v)]));

// The sample's own picture address, from the probe file.
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A game picture's address by its name's start (the name, then the game's hash).
const pictureOf = (name) => new RegExp(String.raw`https://[a-z0-9.-]+/[^"')\s\\]*/` + escape(name) + String.raw`[0-9a-f]+\.(?:svg|webp|png)`);
const becomes = JSON.stringify(probe).match(pictureOf(SAMPLE.becomes));
if (!becomes) throw new Error(`no ${SAMPLE.becomes} picture in the probe file`);

const find = (node, test) => {
    if (node.text !== undefined) return null;
    if (test(node)) return node;
    for (const c of node.children) { const f = find(c, test); if (f) return f; }
    return null;
};
// The copy's corner: the team tables' box (the panel itself is the whole screen).
const inside = find(probe.tree, (n) => n.cls.includes(`${NAMED}containerInsideTeams`));
if (!inside) throw new Error('no containerInsideTeams in the file');

// The editor colour an element carries: the background, an ally's or an enemy's row, the own row, the white text in a row.
const partOf = (node, inRow) => {
    const c = node.cls;
    if (c.includes(`${NAMED}containerInsideTeams`)) return 'bg';
    if (c.includes(`${NAMED}selectedRowBackGround`)) return 'own';
    if (c.includes(`${NAMED}rowBackGround`)) return node.kasp?.['data-kasp-ally'] !== undefined ? 'allies' : 'enemies';
    if (inRow && node.style.color === 'rgb(255, 255, 255)' && node.children.some((k) => k.text !== undefined)) return 'text';
    return undefined;
};

let counter = 0;
const pseudo = [];
let sample = null; // the sample augment icon's box, in the copy's corner's terms

// Each node with its box from its drawn parent's corner; display: contents has no box, its children belong to the parent.
const convert = (node, parentBox, origin, inRow) => {
    if (node.text !== undefined) return [node.text];
    const kidsOf = (box, o, row) => node.children.flatMap((c) => convert(c, box, o, row));
    if (node.style.display === 'contents') return kidsOf(parentBox, origin, inRow);
    const id = counter++;
    const b = node.box;
    const box = { x: b.x - parentBox.x, y: b.y - parentBox.y, w: b.w, h: b.h };
    const style = {};
    for (const k of LOOK) if (node.style[k] !== undefined) style[k] = node.style[k];
    // The sample augment's icon (a picture or a background picture), turned to the sample's picture.
    const isSample = sample === null && JSON.stringify([node.src, node.style]).includes(`/${SAMPLE.picture}`);
    const swap = (value) => String(value).replace(pictureOf(SAMPLE.picture), becomes[0]);
    if (isSample && style['background-image'] !== undefined) style['background-image'] = swap(style['background-image']);
    // The GS number is a gradient cut to its text; the game's shine is hidden unless it moves.
    if (node.cls.includes('bgClipText')) Object.assign(style, { '-webkit-background-clip': 'text', 'background-clip': 'text', '-webkit-text-fill-color': 'transparent' });
    if (node.cls.some((c) => c.startsWith('GearScoreStyle-bestGsLight'))) style.display = 'none';
    const row = inRow || node.tag === 'tr' && !!node.kasp || node.cls.some((c) => c.includes('rowBackGround') || c.includes('RowBackGround'));
    for (const [which, ps] of Object.entries(node.pseudo ?? {})) {
        pseudo.push({ id, which: which.replace(/^:+/, ''), style: fixStyle(ps) });
    }
    // No class names: in the page the game's rules and ours would reach the copy, whose colours are the editor's.
    const out = { id, tag: node.tag === 'img' ? 'img' : 'div', box, style: fixStyle(style) };
    const part = partOf(node, row);
    if (part) out.part = part;
    if (node.tag === 'img') out.src = fixUrls(isSample ? swap(node.src ?? '') : node.src ?? '');
    if (isSample) sample = { x: origin.x + box.x, y: origin.y + box.y, w: b.w, h: b.h };
    out.children = kidsOf(b, { x: origin.x + box.x, y: origin.y + box.y }, row);
    return [out];
};
const [root] = convert(inside, inside.box, { x: 0, y: 0 }, false);
root.box = { x: 0, y: 0, w: inside.box.w, h: inside.box.h };
if (sample === null) throw new Error(`no ${SAMPLE.picture} augment icon in the copy for the sample box`);
if (sample.x < root.box.w / 2) throw new Error(`the ${SAMPLE.picture} icon is in the allies' table: the sample box must open in the enemies'`);
for (const p of pseudo) if (p.which !== 'before' && p.which !== 'after') throw new Error(`an unknown pseudo element: ${p.which}`);

// The sample box's text, from the bot's published data, the way augments.ts reads it.
const box = { at: { x: sample.x + sample.w + 8, y: sample.y } };
for (const language of ['EN', 'RU']) {
    const response = await fetch(`${AUGMENTS}${language.toLowerCase()}.json`);
    if (!response.ok) throw new Error(`the augment data (${language}) answered ${response.status}`);
    const augment = (await response.json()).items?.[SAMPLE.item]?.[SAMPLE[language]];
    if (!augment || !Array.isArray(augment.advantages)) throw new Error(`no ${SAMPLE[language]} in the augment data (${language})`);
    box[language] = { name: augment.name, rarity: augment.rarity, advantages: augment.advantages, disadvantages: augment.disadvantages };
}

const copy = { version: 1, w: inside.box.w, h: inside.box.h, nodes: [root], pseudo, box };
const text = JSON.stringify(copy);
fs.writeFileSync(OUT, `${text}\n`);

fs.mkdirSync(PICTURES, { recursive: true });
let fetched = 0;
for (const [address, name] of downloads) {
    const file = path.join(PICTURES, name);
    if (fs.existsSync(file)) continue;
    const response = await fetch(address);
    if (!response.ok) throw new Error(`${address} answered ${response.status}`);
    fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    fetched++;
}
const pictureBytes = [...downloads.values()].reduce((sum, name) => sum + fs.statSync(path.join(PICTURES, name)).size, 0);
console.log(`wrote ${path.relative(ROOT, OUT)}: ${counter} elements, ${pseudo.length} pseudo rules, ${copy.w} x ${copy.h}, ${Math.round(text.length / 1024)} KB`);
console.log(`pictures: ${downloads.size} in ${path.relative(ROOT, PICTURES)} (${fetched} downloaded now), ${Math.round(pictureBytes / 1024)} KB`);
