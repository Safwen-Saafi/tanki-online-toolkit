// The game's own OPEN of the Containers screen (patchContainerOwnOpen in src/injector.ts): hidden in 3D, it still opened real containers
// at Enter (owner 2027-01-01). With the hook its click does nothing while the page says it rests. Checked on a tiny made-up game file in
// the game's own shape (run for real in the stand-in page) and on the saved game file (skipped without one).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const NAME = 'main.5afe7e57.js';
const GROUP = 'container-own-open';
// the texts, OPEN and the Epic kind's Buy keys as main.ee3e6f05.js writes them (names of our own; the text's getter has a $, as names
// in the game can), and the game's keys: the button drawn last that has the key is pressed
const GAME = [
    'var Lq={},Nq="unit",done=[];function Bq(t){return t}function gin(){return texts}function NVt(){return"green"}function QE(){return"Enter"}function VL(){return"KeyB"}',
    'function min(){}min.prototype.z2e=function(t,n){return n};min.prototype.r1$k=function(){var t=Lq;return this.z2e.z2e(this,Bq("OPEN_CONTAINER",1,t,null))};',
    'min.prototype.s1nk=function(){var t=Lq;return this.z2e.z2e(this,Bq("BUY_KEYS",1,t,null))};min.prototype.z2e.z2e=function(t,n){return n};var texts=new min;',
    'function open(t){return function(n){return n.text=t.uav(gin().r1$k()),n.color=NVt(),n.onClick=function(t){return function(){return function(t){done.push("opened")}(t),done.push("sound"),Nq}}(t),n.buttonKey=QE(),Nq}}',
    'function buy(t){return function(n){return n.text=t.uav(gin().s1nk()),n.color=NVt(),n.onClick=function(t){return function(){return done.push("buy keys"),Nq}}(t),n.buttonKey=VL(),Nq}}',
    'var screen={uav:function(t){return t}},buttons=[open,buy].map(function(t){var n={};return t(screen)(n),n});',
    'window.game={done:done,buttons:buttons,press:function(t){for(var n=buttons.length-1;n>=0;n--)if(buttons[n].buttonKey===t)return void buttons[n].onClick()}};',
].join('\n');

async function startGame(code = GAME) {
    const run = await openPage({}, { scripts: 'run' });
    const result = await run.giveBundle(NAME, code);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    return { page: run.page, game: run.page.game, result };
}

test('while the 3D container stands there Enter and a click on OPEN do nothing, and every other button keeps its key', async () => {
    const { page, game, result } = await startGame();
    assert.ok(result.hooked.includes(GROUP), result.warnings.join('; '));
    assert.equal(game.buttons[0].text, 'OPEN_CONTAINER');
    page.__kaspContainerOpenRests = () => true;
    game.press('Enter');
    game.buttons[0].onClick();
    assert.deepEqual([...game.done], []);
    game.press('KeyB');
    assert.deepEqual([...game.done], ['buy keys']);
});

test('with the 3D off or failed, or nothing of ours on the page, Enter opens as in the game', async () => {
    const { page, game } = await startGame();
    const opens = () => {
        game.done.length = 0;
        game.press('Enter');
        return [...game.done];
    };
    page.__kaspContainerOpenRests = undefined; // the stand-in page has a function for every name it does not know
    assert.deepEqual(opens(), ['opened', 'sound']);
    page.__kaspContainerOpenRests = () => false;
    assert.deepEqual(opens(), ['opened', 'sound']);
});

test('without the button, or with two of them, nothing goes in and the game runs', async () => {
    const button = GAME.split('\n')[3];
    for (const code of [GAME.replace('"OPEN_CONTAINER"', '"OPEN_BOX"'), GAME.replace('n.onClick=function', 'n.onPress=function'), `${GAME}\n${button.replace('function open(', 'function open2(')}`]) {
        assert.notEqual(code, GAME);
        const { result } = await startGame(code);
        assert.ok(!result.hooked.includes(GROUP));
        assert.ok(result.warnings.some((line) => line.includes("the containers' own OPEN")), 'it says so');
    }
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test("on the saved game file the question stands once, at the start of OPEN's click", { skip }, async () => {
    const result = await (await openPage({})).giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    assert.ok(result.hooked.includes(GROUP), result.warnings.join('; '));
    const asked = result.patchedCode.split('if(window.__kaspContainerOpenRests&&window.__kaspContainerOpenRests())return;');
    assert.equal(asked.length, 2);
    assert.match(asked[0].slice(-200), /\.onClick=function\(\w+\)\{return function\(\)\{$/);
    // its two keys are set right after the click
    assert.match(asked[1].slice(0, 500), /\.buttonKey=[^,]+,[\w$]+\.additionalButtonKey=/);
});
