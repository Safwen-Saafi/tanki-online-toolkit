// The possible rewards of a container, asked once (patchContainerRewards in src/injector.ts): the game asks its server on every switch of
// container; with the hook a container's answer is kept, and a later ask is answered from memory without a request. Checked on a tiny
// made-up game file in the game's own shape (run for real in the stand-in page) and on the saved game file (skipped without one).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const NAME = 'main.5afe7e57.js';
// the network class of the container part, as main.3c2ed6ee.js writes it: the client half makes its server half, the server half asks
// with the container's type, the client half reads the answer and hands it on
const GAME = [
    'function li(c){return c.prototype}function or(p){return Object.create(p)}function mi(n){throw new Error(n)}',
    'function Ii(x,c){return!0}var Ti={};function di(){return{items:[]}}function bl(){}function ml(){this.gez_1={m7j:function(x){return x}}}',
    'li(ml).rb0=function(){var t,n;this.bez_1=(t=this,n=or(li(bl)),bl.call(n),n.sez_1=t,n)};',
    'li(ml).n7l=function(t,n){if("open"===t){}else if("rewards"===t){var r=function(t){var n=t.gez_1;if(null!=n)return n;mi("_setPossibleRewards_rewardsCodec")}(this).m7j(n);this.jez(null!=r&&Ii(r,Ti)?r:di())}};',
    'li(ml).jez=function(t){window.shown.push(t)};',
    'function Rw(n){this.n=n}Rw.prototype.toString=function(){return"DescriptionRewards [name = "+this.n+" ]"};',
    'li(bl).tez=function(t){window.sent.push(String(t))};li(bl).uez=function(t,n){};',
    'window.shown=[];window.sent=[];',
].join('\n');
const kind = (name) => ({ toString: () => name });
// a list as the game decodes one: an object holding an array of rewards
const listOf = (page, ...names) => ({ items: names.map((name) => new page.Rw(name)) });
const namesOf = (list) => list.items.map((reward) => reward.n).join(',');
// the page's own arrays come from another realm: copied before they are compared
const later = () => new Promise((resolve) => setImmediate(resolve));

async function startGame() {
    const run = await openPage({}, { scripts: 'run' });
    const result = await run.giveBundle(NAME, GAME);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    assert.ok(result.hooked.includes('container-rewards'), `the hook did not go in: ${result.warnings.join('; ')}`);
    assert.ok(!result.warnings.some((line) => line.includes('empty list')), result.warnings.join('; '));
    const { page } = run;
    const client = new page.ml();
    client.rb0();
    return { page, client, server: client.bez_1 };
}

const shownNames = (page) => [...page.shown].map(namesOf);

test('a container is asked for once; back on it, its rewards come from memory, at once and without a request', async () => {
    const { page, client, server } = await startGame();
    const [common, rare] = [listOf(page, 'c1', 'c2'), listOf(page, 'r1')];
    server.tez(kind('COMMON'));
    client.n7l('rewards', common);
    server.tez(kind('RARE'));
    client.n7l('rewards', rare);
    server.tez(kind('COMMON'));
    await later();
    server.tez(kind('RARE'));
    await later();
    assert.deepEqual([...page.sent], ['COMMON', 'RARE']);
    assert.deepEqual(shownNames(page), ['c1,c2', 'r1', 'c1,c2', 'r1']);
    // two switches at the same moment: only the last one is shown
    server.tez(kind('COMMON'));
    server.tez(kind('RARE'));
    await later();
    assert.deepEqual(shownNames(page), ['c1,c2', 'r1', 'c1,c2', 'r1', 'r1']);
});

test('a list from memory is made of new reward objects with the same fields, so the game picks its 3 again', async () => {
    const { page, client, server } = await startGame();
    const common = listOf(page, 'c1', 'c2');
    server.tez(kind('COMMON'));
    client.n7l('rewards', common);
    // the screen left and opened again: the same container asked for once more
    server.tez(kind('COMMON'));
    await later();
    const again = page.shown[1];
    assert.notEqual(again, common);
    again.items.forEach((reward, i) => {
        assert.notEqual(reward, common.items[i]);
        assert.equal(Object.getPrototypeOf(reward), page.Rw.prototype);
        assert.equal(String(reward), String(common.items[i]));
    });
});

test('an answer for a container already left is kept, not shown, and the one picked since stays', async () => {
    const { page, client, server } = await startGame();
    const [common, epic] = [listOf(page, 'c1'), listOf(page, 'e1')];
    server.tez(kind('COMMON'));
    client.n7l('rewards', common);
    server.tez(kind('EPIC'));
    server.tez(kind('COMMON'));
    client.n7l('rewards', epic);
    await later();
    assert.deepEqual(shownNames(page), ['c1', 'c1']);
    server.tez(kind('EPIC'));
    await later();
    assert.deepEqual([...page.sent], ['COMMON', 'EPIC']);
    assert.deepEqual(shownNames(page), ['c1', 'c1', 'e1']);
});

test('an answer nobody asked for goes to the game untouched, and a new connection asks again', async () => {
    const { page, client, server } = await startGame();
    const [loose, common] = [listOf(page, 'l1'), listOf(page, 'c1')];
    client.n7l('rewards', loose);
    assert.equal(page.shown[0], loose);
    server.tez(kind('COMMON'));
    client.n7l('rewards', common);
    client.rb0();
    client.bez_1.tez(kind('COMMON'));
    await later();
    assert.deepEqual([...page.sent], ['COMMON', 'COMMON']);
    assert.deepEqual(shownNames(page), ['l1', 'c1']);
});

test('leaving the containers forgets every kept answer: the next visit asks the server again', async () => {
    const { page, client, server } = await startGame();
    const [common, again] = [listOf(page, 'c1'), listOf(page, 'c2')];
    server.tez(kind('COMMON'));
    client.n7l('rewards', common);
    page.__kaspRewardsForget();
    server.tez(kind('COMMON'));
    client.n7l('rewards', again);
    await later();
    assert.deepEqual([...page.sent], ['COMMON', 'COMMON']);
    // the game's own list is emptied on leaving, so the last visit's rewards never show on the next one
    assert.deepEqual(shownNames(page), ['c1', '', 'c2']);
});

test('an answer still on its way when the player leaves is dropped', async () => {
    const { page, client, server } = await startGame();
    server.tez(kind('COMMON'));
    client.n7l('rewards', listOf(page, 'c1'));
    server.tez(kind('RARE'));
    page.__kaspRewardsForget();
    server.tez(kind('COMMON'));
    client.n7l('rewards', listOf(page, 'r1'));
    client.n7l('rewards', listOf(page, 'c2'));
    await later();
    assert.deepEqual([...page.sent], ['COMMON', 'RARE', 'COMMON']);
    assert.deepEqual(shownNames(page), ['c1', '', 'c2']);
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test('in the saved game file the ask and the answer each get their line', { skip }, async () => {
    const page = await openPage({});
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    assert.ok(run.hooked.includes('container-rewards'), `the hook did not go in: ${run.warnings.join('; ')}`);
    assert.match(run.patchedCode, /\.[\w$]+=function\(([\w$]+)\)\{if\(window\.__kaspRewardsAsk&&!window\.__kaspRewardsAsk\(\1,this\)\)return;/);
    assert.match(run.patchedCode, /"_setPossibleRewards_rewardsCodec"\)\}\(this\)\.[\w$]+\(n\);if\(window\.__kaspRewardsCame&&!window\.__kaspRewardsCame\(([\w$]+),this,"([\w$]+)",[\w$]+\)\)return;this\.\2\(null!=\1/);
    assert.ok(!run.warnings.some((line) => line.includes('empty list')), run.warnings.join('; '));
});
