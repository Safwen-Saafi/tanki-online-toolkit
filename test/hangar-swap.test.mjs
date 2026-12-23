// The New Year 2027 looks' hangar (build-plan 46a step 3): with one of them picked, the game's normal hangar folder is answered with
// the 2027 square bundled in extension/hangars/ (its meta.info with our list, each listed file with our copy); the game's own 2027
// folder (while the event is on) and every other look go through untouched. src/modules/lobby/hangar_files.ts is bundled here with
// esbuild (nothing written) and run in Node with small stand-ins for the page: the settings reader, the injector's fetch wrapper
// slot, <html>'s attributes, and a fetch that answers the game's server and the extension's own files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HANGARS = path.join(ROOT, 'extension', 'hangars');
const BASE = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/hangars/';
const NORMAL = 'https://s.eu.tankionline.com/0/16/14/26/52/24/1/02/31/1/5321330/1234567';
const EVENT = 'https://s.eu.tankionline.com/0/16/14/26/52/24/1/02/31/1/5321330/7654321';
const NORMAL_LIST = [{ name: 'gar1.webp' }, { name: 'race1.webp' }, { name: 'object.3ds' }, { name: 'flr1.webp' }];
const EVENT_LIST = [{ name: 'object.a3d' }, { name: 'Wall_4096.webp' }, { name: 'race1.webp' }];

let code;
let loaded = 0;

// The file started once in a fresh stand-in page with this look picked; returns the page's request slot and what went out.
async function openPage(look, kept = null) {
    code ??= (await build({ entryPoints: [path.join(ROOT, 'src/modules/lobby/hangar_files.ts')], bundle: true, format: 'esm', write: false }))
        .outputFiles[0].text;
    const attributes = new Map([['data-kasp-hangar-base', BASE]]);
    const asked = [];
    const answer = (address) => {
        asked.push(address);
        const plain = address.split('?')[0];
        if (plain.startsWith(BASE)) {
            const file = path.join(HANGARS, decodeURIComponent(plain.slice(BASE.length)));
            return fs.existsSync(file) ? new Response(fs.readFileSync(file)) : new Response('', { status: 404 });
        }
        if (plain === NORMAL + '/meta.info') return new Response(JSON.stringify(NORMAL_LIST));
        if (plain === EVENT + '/meta.info') return new Response(JSON.stringify(EVENT_LIST));
        // the event's model: the game's own, byte for byte our bundled copy (as in December 2026)
        if (plain === EVENT + '/object.a3d') return new Response(fs.readFileSync(path.join(HANGARS, 'newyear2027-object.a3d')));
        // a real hangar model (the bundled Halloween one, the same kind of file with the same piece names)
        if (plain === NORMAL + '/object.3ds') return new Response(fs.readFileSync(path.join(HANGARS, 'halloween2024-object.3ds')));
        return new Response('game file ' + plain);
    };
    const requests = { fetch: async (input) => answer(String(input)), hangar: null };
    globalThis.window = globalThis;
    globalThis.document = {
        documentElement: {
            getAttribute: (name) => attributes.get(name) ?? null,
            setAttribute: (name, value) => attributes.set(name, String(value)),
            hasAttribute: (name) => attributes.has(name),
        },
    };
    globalThis.__kaspPage = { isOn: (key) => key === 'kasp_lobby', choice: (key) => (key === 'kasp_lobby_look' ? look : null), volume: () => 100, language: () => 'EN' };
    globalThis.__kaspRequests = requests;
    const store = new Map(kept === null ? [] : [['kasp_hangar_folder', kept]]);
    globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) };
    // a new copy each time (the file reads the page once, when it starts)
    const { kaspHangarPictures } = await import(`data:text/javascript;base64,${Buffer.from(code + `\n// page ${++loaded}`).toString('base64')}`);
    assert.equal(typeof requests.hangar, 'function', 'the hangar part took its slot');
    return { ask: (address) => requests.hangar(address), asked, attributes, store, pictures: kaspHangarPictures };
}

const ourList = () => JSON.parse(fs.readFileSync(path.join(HANGARS, 'newyear2027-meta.info'), 'utf8'));

test('the bundled 2027 square: its list names only files that are there, and the model', () => {
    const list = ourList();
    assert.ok(list.some((item) => item.name === 'object.a3d'));
    for (const item of list) {
        const file = path.join(HANGARS, 'newyear2027-' + item.name);
        assert.ok(fs.existsSync(file), `${item.name} is bundled`);
        assert.equal(fs.statSync(file).size, item.size, `${item.name} has the listed size`);
    }
});

for (const look of ['new-year-2027', 'new-year-2027-day']) {
    test(`${look}: the normal hangar's list and files are answered with the bundled square`, async () => {
        const page = await openPage(look);
        const list = await page.ask(NORMAL + '/meta.info');
        assert.deepEqual(await list.json(), ourList(), 'our list');
        assert.equal(page.attributes.get('data-kasp-hangar-folder'), NORMAL, 'the folder is still noted for the lobby');
        // a retry of the list, a picture of ours, and the model (made like the game's 2027 model, or our copy as it is)
        assert.deepEqual(await (await page.ask(NORMAL + '/meta.info?rnd=0.5')).json(), ourList(), 'a retry gets our list too');
        const wall = await page.ask(NORMAL + '/Wall_4096.webp');
        assert.equal((await wall.arrayBuffer()).byteLength, fs.statSync(path.join(HANGARS, 'newyear2027-Wall_4096.webp')).size, 'our wall');
        const model = await page.ask(NORMAL + '/object.a3d');
        assert.ok(model !== null && model.ok, 'the model is answered');
        assert.ok(page.asked.includes(BASE + 'newyear2027-object.a3d'), 'from our copy');
        // the normal hangar's own files are not in our list: they go out as they are
        assert.equal(page.ask(NORMAL + '/sky1.webp'), null);
        assert.equal(page.ask('https://s.eu.tankionline.com/maps/1/map.json'), null);
    });
}

test("new-year-2027: the game's own 2027 folder (the event) goes through as it is", async () => {
    const page = await openPage('new-year-2027');
    const list = await page.ask(EVENT + '/meta.info');
    assert.deepEqual(await list.json(), EVENT_LIST, "the game's own list");
    assert.equal(page.ask(EVENT + '/Wall_4096.webp'), null, "the game's own picture goes out");
    assert.ok(!page.asked.some((address) => address.startsWith(BASE + 'newyear2027')), 'nothing of ours asked');
});

test('another look: the normal hangar is left as it is', async () => {
    const page = await openPage('night-snowy');
    const list = await page.ask(NORMAL + '/meta.info');
    assert.deepEqual(await list.json(), NORMAL_LIST, "the game's own list");
    assert.equal(page.ask(NORMAL + '/Wall_4096.webp'), null);
    assert.equal(page.ask(NORMAL + '/object.a3d'), null);
    assert.ok(!page.asked.some((address) => address.startsWith(BASE + 'newyear2027')), 'nothing of ours asked');
});

// 46b: any other look while the event is on: the event's square folder is answered with the normal hangar, in either order.
test("another look, the normal list first: the event's square folder is answered with the normal hangar", async () => {
    const page = await openPage('night-snowy');
    assert.deepEqual(await (await page.ask(NORMAL + '/meta.info')).json(), NORMAL_LIST, "the normal hangar's own list");
    assert.equal(page.store.get('kasp_hangar_folder'), NORMAL, 'the normal folder is kept for the next start');
    assert.deepEqual(await (await page.ask(EVENT + '/meta.info')).json(), NORMAL_LIST, "the event's list is the normal one");
    assert.deepEqual(await (await page.ask(EVENT + '/meta.info?rnd=0.5')).json(), NORMAL_LIST, 'a retry too');
    assert.equal(await (await page.ask(EVENT + '/race1.webp')).text(), 'game file ' + NORMAL + '/race1.webp', "a picture is the normal folder's");
    assert.equal(page.ask('https://s.eu.tankionline.com/maps/1/map.json'), null, 'other requests go out');
});

test("another look, the event's list first: it waits for the normal list", async () => {
    const page = await openPage('night-snowy');
    const event = page.ask(EVENT + '/meta.info');
    await new Promise((resolve) => setTimeout(resolve, 20));
    await page.ask(NORMAL + '/meta.info');
    assert.deepEqual(await (await event).json(), NORMAL_LIST, "the event's list is the normal one");
    assert.equal(await (await page.ask(EVENT + '/race1.webp')).text(), 'game file ' + NORMAL + '/race1.webp');
});

test("another look, the event's list first: the folder kept at the last start answers at once", async () => {
    const page = await openPage('night-snowy', NORMAL);
    assert.deepEqual(await (await page.ask(EVENT + '/meta.info')).json(), NORMAL_LIST, "the event's list is the normal one");
    assert.equal(page.attributes.get('data-kasp-hangar-folder'), NORMAL, 'the folder is noted for the lobby');
    // the game's own list of the normal folder, asked later, still goes through as it is
    assert.equal(page.ask(NORMAL + '/meta.info'), null);
});

test('another look: a kept folder that is no longer the normal hangar is not used', async () => {
    const page = await openPage('night-snowy', 'https://s.eu.tankionline.com/0/gone');
    const event = page.ask(EVENT + '/meta.info');
    await new Promise((resolve) => setTimeout(resolve, 20));
    await page.ask(NORMAL + '/meta.info');
    assert.deepEqual(await (await event).json(), NORMAL_LIST, 'the normal list, once the game asked it');
});

// The hangar lists come while the lobby loads: once a battle is on with the hangar found, the game's other lists go out unread.
test("a battle with the hangar found: the game's other lists are no longer read", async () => {
    const page = await openPage('night-snowy');
    const OTHER = 'https://s.eu.tankionline.com/0/16/14/26/52/24/1/02/31/1/5321330/5555555/meta.info';
    await page.ask(NORMAL + '/meta.info');
    assert.ok(page.ask(OTHER) !== null, 'read in the lobby');
    page.attributes.set('data-kasp-at-battle', '');
    assert.equal(page.ask(OTHER), null, 'not read in a battle');
    page.attributes.delete('data-kasp-at-battle');
    assert.equal(page.ask(OTHER), null, 'nor after it');
});

test('a battle before the hangar was found (a reload in a battle): the hangar list is still read after it', async () => {
    const page = await openPage('night-snowy');
    page.attributes.set('data-kasp-at-battle', '');
    assert.ok(page.ask(NORMAL + '/meta.info') !== null, 'read during the battle');
    page.attributes.delete('data-kasp-at-battle');
    assert.ok(page.ask(EVENT + '/meta.info') !== null, 'the event list too, in the lobby after it');
});

test('new-year-2027 during the event: the same square model in both slots is made once, both answers the same', async () => {
    const page = await openPage('new-year-2027');
    await page.ask(NORMAL + '/meta.info');
    const ours = new Uint8Array(await (await page.ask(NORMAL + '/object.a3d')).arrayBuffer());
    await page.ask(EVENT + '/meta.info');
    const game = new Uint8Array(await (await page.ask(EVENT + '/object.a3d')).arrayBuffer());
    const source = fs.readFileSync(path.join(HANGARS, 'newyear2027-object.a3d'));
    assert.ok(!Buffer.from(ours).equals(source), 'our copy is the made one (its lamps in parts of their own)');
    assert.ok(Buffer.from(game).equals(Buffer.from(ours)), "the game's own model gets the same made copy");
});

// The boxes of a model's pieces as the game measures them: from the corners of their faces.
function boxesByFaces(buffer) {
    const view = new DataView(buffer);
    const boxes = new Map();
    const walk = (start, end, name, points) => {
        for (let at = start; at + 6 <= end; ) {
            const id = view.getUint16(at, true), length = view.getUint32(at + 2, true), body = at + 6;
            if (length < 6 || at + length > end) break;
            if (id === 0x4d4d || id === 0x3d3d) walk(body, at + length);
            else if (id === 0x4000) {
                let stop = body;
                while (view.getUint8(stop) !== 0) stop++;
                walk(stop + 1, at + length, Buffer.from(buffer, body, stop - body).toString());
            } else if (id === 0x4100) walk(body, at + length, name);
            else if (id === 0x4110) points = body + 2;
            else if (id === 0x4120) {
                const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
                for (let f = 0; f < view.getUint16(body, true); f++)
                    for (let k = 0; k < 3; k++)
                        for (let a = 0; a < 3; a++) {
                            const v = view.getFloat32(points + view.getUint16(body + 2 + f * 8 + k * 2, true) * 12 + a * 4, true);
                            lo[a] = Math.min(lo[a], v);
                            hi[a] = Math.max(hi[a], v);
                        }
                boxes.set(name, { lo, hi });
            }
            at += length;
        }
    };
    walk(0, buffer.byteLength);
    return boxes;
}

// Halloween and Christmas were approved with the sky and the town cut out of the model; they stay in it since 2026-12-23, and the
// lobby places its street by the boxes they had then.
test("a seasonal look: the sky's and the town's boxes are those of the model they were cut out of", async (t) => {
    t.after(() => delete globalThis.__kaspLobby);
    const modelWith = async (removed) => {
        globalThis.__kaspLobby = { prepare() {}, removesPart: (name) => removed.includes(name), removedTag: () => removed.join('+') };
        const page = await openPage('halloween');
        await page.ask(NORMAL + '/meta.info');
        const model = await (await page.ask(NORMAL + '/object.3ds')).arrayBuffer();
        return { boxes: boxesByFaces(model), cut: page.pictures.cutBoxes };
    };
    const before = await modelWith(['Sky0', 'bg0']);
    const now = await modelWith([]);
    for (const name of ['Sky0', 'bg0']) {
        assert.deepEqual(now.cut.get(name), before.boxes.get(name), `${name}: the box it had when it was cut out`);
        assert.notDeepEqual(now.boxes.get(name), before.boxes.get(name), `${name}: whole again, the game measures another one`);
    }
});
