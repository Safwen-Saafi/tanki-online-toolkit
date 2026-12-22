// The Containers screen's turrets (src/modules/garage/reward_turrets.ts): a tile's turret is learned from the badges in the list's own
// pictures, so one odd reward must never take a whole turret's answers away (Epic container, 2026-12-22: two shot colours named like a
// hull augment did). The source file is bundled here with esbuild (nothing written); the pictures are made up.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let workOutTurrets;
let sameDrawing;
let NOT_SURE;
let NOT_AUGMENT;

before(async () => {
    const built = await build({ entryPoints: [path.join(ROOT, 'src/modules/garage/reward_turrets.ts')], bundle: true, format: 'esm', write: false });
    const code = built.outputFiles[0].text;
    ({ workOutTurrets, sameDrawing, NOT_SURE, NOT_AUGMENT } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`));
});

// the real first drawing of the game's shot colour pictures, its numbers rounded a little another way than in the source file
const ROUND = 'M23 12C23 5.9249 18.0751 1 12 1C5.9249 1 1 5.9249 1 12C1 18.0751 5.9249 23 12 23H18.6957C21.0729 23 23 21.0729 23 18.6957V12Z';
const TURRETS = ['twins', 'ricochet', 'smoky', 'scorpion'];

// an augment's picture: the frame all of them share, the augment's own symbol, its turret's badge
const augment = (turret, name, turrets = [turret]) => [`${turret} ${name}`, { name, turrets: new Set(turrets), drawings: new Set(['frame', `symbol ${name}`, `badge ${turret}`]) }];
const shotColour = (turret, name, turrets) => [`${turret} shot ${name}`, { name, turrets: new Set(turrets), drawings: new Set([sameDrawing(ROUND), `badge ${turret}`]) }];

// four augments of its own for each turret, a Camper for each, and five hull augments
const list = () => [
    ...TURRETS.flatMap((turret) => [...['a', 'b', 'c', 'd'].map((name) => augment(turret, `${turret} ${name}`)), augment(turret, 'camper', TURRETS)]),
    ...['blaster', 'driver', 'miner', 'grenadier', 'lifeguard'].map((name) => augment('hulls', name)),
];

function assertAllRight(answers, tiles) {
    const missed = tiles.filter(([key]) => answers.get(key) !== key.split(' ')[0]).map(([key]) => `${key} => ${answers.get(key)}`);
    assert.deepEqual(missed, []);
}

test('every augment gets its turret, one with a name many turrets have too', () => {
    const tiles = list();
    assertAllRight(workOutTurrets(new Map(tiles)), tiles);
});

test('shot colours named like a hull augment take no answer away, and are not augments', () => {
    const tiles = list();
    const shots = [shotColour('twins', 'blaster', ['hulls']), shotColour('ricochet', 'blaster', ['hulls']), shotColour('smoky', 'magic', [])];
    const answers = workOutTurrets(new Map([...tiles, ...shots]));
    assertAllRight(answers, tiles);
    for (const [key] of shots) assert.equal(answers.get(key), NOT_AUGMENT, key);
});

test('any number of shot colours changes nothing, whatever their names', () => {
    const tiles = list();
    const shots = TURRETS.flatMap((turret, at) => Array.from({ length: 20 }, (_, n) => {
        const other = TURRETS[(at + 1 + (n % 3)) % TURRETS.length];
        const [name, turrets] = [['blaster', ['hulls']], [`${other} a`, [other]], [`${turret} b`, [turret]], [`new ${n}`, []]][n % 4];
        const [key, picture] = shotColour(turret, name, turrets);
        return [`${key} ${n}`, picture];
    }));
    const answers = workOutTurrets(new Map([...tiles, ...shots]));
    assertAllRight(answers, tiles);
    for (const [key] of shots) assert.equal(answers.get(key), NOT_AUGMENT, key);
});

test('an augment whose name the wiki gives to another turret only spoils neither turret, and gets no wrong text', () => {
    const tiles = list();
    const [key, picture] = augment('twins', 'uranium shell', ['scorpion']);
    const answers = workOutTurrets(new Map([...tiles, [key, picture]]));
    assertAllRight(answers, tiles);
    assert.equal(answers.get(key), NOT_SURE);
});

test('a symbol shared by augments of one name is not taken for a badge', () => {
    // The first round places Ricochet's Camper, by its badge, and it is then all Ricochet has to learn from: its symbol is on Smoky's too.
    const tiles = [
        ...['a', 'b', 'c', 'd'].map((name) => augment('twins', `twins ${name}`)),
        augment('ricochet', 'ricochet a'),
        augment('ricochet', 'camper', ['twins', 'ricochet', 'smoky']),
        augment('smoky', 'camper', ['twins', 'ricochet', 'smoky']),
    ];
    assert.equal(workOutTurrets(new Map(tiles)).get('smoky camper'), NOT_SURE);
});
