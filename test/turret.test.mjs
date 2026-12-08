// The player's turret (window.__kaspTurret in src/injector.ts): the game's own turret list is read from its file when it is
// patched (readTurretList), and the battle's tank info for the player's own tank (SetTankInfo's weaponBaseId) is looked up in it.
// No garage step, nothing saved. The list is checked on the saved game file (skipped with none saved, as on GitHub's machines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

const ME = '3074457415728181208';
// (the stand-in page answers any name it does not hold with a stand-in, so a turret not set is one the page does not own)
const tankInfo = (user, base) =>
    `SetTankInfo(user=${user}, info=TankInfoCC [hullBaseId = 921009707333 hullDeviceId = null hullId = 921009707339 weaponBaseId = ${base} weaponDeviceId = null weaponId = ${base}9 ])`;

async function patched(storage = {}) {
    const run = await openPage(storage);
    const result = await run.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    return { run, result };
}

// The game's own ids (the same in every saved game file, 27 Nov to 4 Dec 2026), with the names our assist table uses.
const GAME_TURRETS = {
    '1931009780251': 'tsunami', '920009630983': 'firebird', '920009631074': 'freeze', '920009630913': 'isida',
    '920009631046': 'hammer', '920009630997': 'twins', '920009631088': 'ricochet', '920009630969': 'smoky',
    '920009630990': 'striker', '920009631144': 'vulcan', '920009631123': 'thunder', '920009631011': 'railgun',
    '920009630976': 'magnum', '920009631158': 'shaft', '920009631151': 'gauss', '920009631165': 'terminator',
    '921009714084': 'tesla', '921009741519': 'bonk', '931009771122': 'scorpion',
};

test('the game file gives its turret list, nothing is edited for it, and it is listed with the hooks', { skip }, async () => {
    const { run, result } = await patched();
    assert.ok(result.hooked.includes('turret-list'), `turret-list did not go in: ${result.warnings.join('; ')}`);
    const said = run.lines.log.find((line) => line.startsWith("[KI-test][turret] the game's turret list:"));
    assert.ok(said?.includes('19 turrets'), said);
    for (const [id, plain] of Object.entries(GAME_TURRETS)) {
        run.page.__kaspSendUserId({ u: ME }, 'u');
        run.page.__kaspSendTankInfo('SetTankInfo', tankInfo(ME, id));
        assert.deepEqual({ ...run.page.__kaspTurret }, { id, plain }, id);
    }
});

test('a battle says my turret once, another player tank changes nothing, an id not in the list is said and stays unknown', { skip }, async () => {
    const { run } = await patched();
    run.page.__kaspSendUserId({ u: ME }, 'u');
    run.page.__kaspSendTankInfo('SetTankInfo', tankInfo('7', '920009631144'));
    assert.equal(Object.getOwnPropertyDescriptor(run.page, '__kaspTurret'), undefined, 'another player tank');
    run.page.__kaspSendTankInfo('SetTankInfo', tankInfo(ME, '920009631144'));
    run.page.__kaspSendTankInfo('SetTankInfo', tankInfo(ME, '920009631144'));
    const mine = run.lines.log.filter((line) => line.startsWith('[KI-test][turret] my turret'));
    assert.deepEqual(mine, ["[KI-test][turret] my turret: vulcan (id 920009631144, from the game's own turret list)"]);
    run.page.__kaspSendTankInfo('SetTankInfo', tankInfo(ME, '123456789'));
    assert.deepEqual({ ...run.page.__kaspTurret }, { id: '123456789', plain: '' });
    assert.ok(run.lines.warn.some((line) => line.startsWith("[KI-test][turret] my turret's id 123456789 is not in the game's turret list (19 turrets read)")));
    // the lock sounds still get the battle's ids
    assert.equal(run.posted.filter((message) => message.type === 'kasp:mounted').at(-1)?.baseId, '123456789');
});

test('nothing is saved and the garage teaches nothing: a mounted garage turret leaves the battle turret alone', { skip }, async () => {
    const { run } = await patched();
    run.page.__kaspSendGarageItem({ i: '920009631144', n: 'Vulcan', c: 'WEAPON', m: true }, 'i', 'n', 'c', 'm');
    assert.equal(Object.getOwnPropertyDescriptor(run.page, '__kaspTurret'), undefined);
    assert.equal(run.posted.find((message) => message.type === 'kasp:mounted')?.name, 'Vulcan', 'the lock sounds still hear the garage');
    assert.ok(!fs.readFileSync(path.join(ROOT, 'extension', 'js', 'injector.js'), 'utf8').includes('kasp_turret_names'));
});

test('a game file without the battle tab turret code: one warning, no list, and the turret stays unknown', async () => {
    const run = await openPage();
    const result = await run.giveBundle('main.0000test.js', 'window.x=1;');
    assert.ok(!result.hooked.includes('turret-list'));
    assert.ok(result.warnings.some((line) => line.includes("the game's turret list is not read")), result.warnings.join('; '));
    run.page.__kaspSendUserId({ u: ME }, 'u');
    run.page.__kaspSendTankInfo('SetTankInfo', tankInfo(ME, '920009631144'));
    assert.deepEqual({ ...run.page.__kaspTurret }, { id: '920009631144', plain: '' });
});
