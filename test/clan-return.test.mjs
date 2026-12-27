// The clan screen that blinks when it is opened again (patchClanReturn in src/injector.ts): the game opens it on the old loaded mark, the
// server takes the old clan away and gives it again, and the screen goes empty in between. With the hook the game's loader waits for the
// server's answer, for 3 seconds after its first question at most. Checked on a tiny made-up game file in the game's own shape (run for real in the
// stand-in page) and on the saved game file (skipped without one).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const NAME = 'main.5afe7e57.js';
// the clan user's data with its loaded mark, the server's ClanLoaded action, the clan screen with its leave, and the three questions the
// loader asks, as main.ee3e6f05.js writes them (names of our own; one with a $, as the game has)
const GAME = [
    'function li(c){return c.prototype}function Bx(x){return String(x)}',
    'function K$(t){this.zr5=t}li(K$).toString=function(){return"ClanLoaded(isLoaded="+this.zr5+")"};',
    'function Qo(t){this.zr8=t}li(Qo).toString=function(){return"ClanLoaded(clan="+this.zr8.toString()+")"};',
    'function Us(t,n){this.tr3=t,this.ur3=n}li(Us).toString=function(){return"ClanUser(rank="+0+", hasClan="+this.tr3+", isLoaded="+this.ur3+", incomingUsers="+0+")"};',
    'function Mc(t,n,i){this.v1=t,this.w1=n,this.y1=i}function Oc(t,n,i){var r=1;return new Mc(t.nas.gq2,r,t.nas.yq2.ur3||!(null==t.other))}',
    'function Dc(t){return t}function Yx(t){this.map=t}function Kc(){Yx.call(this,Oc)}',
    'li(Mc).toString=function(){return"State(screenId="+Bx(this.v1)+", currentInfo="+this.w1.toString()+", isLoaded="+this.y1+")"};',
    'var XP="left",JP="no other clan";li(Kc).iat=function(){return store};li(Kc).sav=function(){this.iat().oas(XP),this.iat().oas(JP)};',
    'var store={sent:[],nas:{gq2:"info",yq2:new Us(!0,!1)},iat:function(){return this},oas:function(t){t instanceof K$?this.nas.yq2.ur3=t.zr5:this.sent.push(t)}};',
    'function button(t){return function(){return!t.clan||store.iat().nas.yq2.ur3}}',
    'function menu(t){return function(t){return function(){return!t.iat().nas.yq2.tr3||t.iat().nas.yq2.ur3}}(t)}',
    'function joined(t){return function(t){return function(){return t.nas.yq2.ur3}}(t)}',
    'window.game={store:store,screen:new Kc,answer:function(t){store.oas(new K$(t))},questions:[button({clan:!0}),menu(store),joined(store)],noClan:button({clan:!1})};',
].join('\n');

// The game started, with its clock in the test's hand: `at(ms)` sets it.
async function startGame() {
    const run = await openPage({}, { scripts: 'run' });
    const result = await run.giveBundle(NAME, GAME);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    assert.ok(result.hooked.includes('clan-return'), `the hook did not go in: ${result.warnings.join('; ')}`);
    const { page } = run;
    let now = 100;
    page.performance = { now: () => now };
    // what each of the loader's three questions says
    const opens = () => [...page.game.questions].map((question) => question());
    return { page, game: page.game, opens, at: (ms) => (now = ms) };
}

const YES = [true, true, true];
const NO = [false, false, false];

test('the first visit opens as soon as the clan is loaded, as in the game', async () => {
    const { game, opens } = await startGame();
    assert.deepEqual(opens(), NO);
    game.answer(true);
    assert.deepEqual(opens(), YES);
});

test('back quickly: the screen waits for the clan to go and come back, then opens once', async () => {
    const { game, opens, at } = await startGame();
    game.answer(true);
    game.screen.sav();
    // the game still sends its own two messages, in their order
    assert.deepEqual([...game.store.sent], ['left', 'no other clan']);
    at(150);
    // the game's old mark is still on: this is where it opened too early
    assert.equal(game.store.nas.yq2.ur3, true);
    assert.deepEqual(opens(), NO);
    game.answer(false);
    assert.deepEqual(opens(), NO);
    game.answer(true);
    assert.deepEqual(opens(), YES);
});

test('back after 3.2 s, as in the owner\'s record of the flash: the clan goes only once it is asked for again, and the screen waits all the same', async () => {
    const { game, opens, at } = await startGame();
    game.answer(true);
    game.screen.sav();
    at(3300);
    assert.deepEqual(opens(), NO);
    at(3650);
    game.answer(false);
    assert.deepEqual(opens(), NO);
    at(4300);
    game.answer(true);
    assert.deepEqual(opens(), YES);
});

test('a clan taken away long before the player is back changes nothing', async () => {
    const { game, opens, at } = await startGame();
    game.answer(true);
    game.screen.sav();
    game.answer(false);
    at(10000);
    assert.deepEqual(opens(), NO);
    game.answer(true);
    assert.deepEqual(opens(), YES);
});

test('a server that never answers holds the screen back for 3 seconds after the first question, never longer', async () => {
    const { game, opens, at } = await startGame();
    game.answer(true);
    game.screen.sav();
    at(60000);
    assert.deepEqual(opens(), NO);
    at(62999);
    assert.deepEqual(opens(), NO);
    at(63000);
    assert.deepEqual(opens(), YES);
    // the next leave starts a wait of its own
    game.screen.sav();
    assert.deepEqual(opens(), NO);
});

test('a player with no clan never waits', async () => {
    const { game } = await startGame();
    game.screen.sav();
    assert.equal(game.noClan(), true);
});

test('with one part of the game missing nothing is changed, and the log says so', async () => {
    const run = await openPage({}, { scripts: 'run' });
    const result = await run.giveBundle(NAME, GAME.replace('", isLoaded="+this.ur3', '", loaded="+this.ur3'));
    assert.ok(!result.hooked.includes('clan-return'));
    assert.ok(result.warnings.some((line) => line.includes('the clan screen may blink')), result.warnings.join('; '));
    assert.ok(!result.patchedCode.includes('__kaspClanLeft'));
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test('the saved game file takes the hook: one leave, one answer, three questions', { skip }, async () => {
    const page = await openPage({});
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    assert.ok(run.hooked.includes('clan-return'), `the hook did not go in: ${run.warnings.join('; ')}`);
    const count = (text) => run.patchedCode.split(text).length - 1;
    assert.equal(count('window.__kaspClanLeft(),this.'), 1);
    assert.equal(count(',window.__kaspClanAnswered()}'), 1);
    assert.equal(count('&&window.__kaspClanReady()}}'), 3);
});
