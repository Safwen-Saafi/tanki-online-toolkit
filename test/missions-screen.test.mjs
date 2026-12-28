// The Missions screen (src/missions_screen.ts). Its first page: the game's card of a section with no end date gets our class, an event's
// card does not (glass_missions.css puts the first two of that kind in one column). Its missions: a click on one opens no window while the
// "Lobby buttons" mark is on the page, a click on a ready one still collects it. Checked on a tiny made-up game file in the game's own shape
// (run for real in the stand-in page) and on the saved game file (skipped without one).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const NAME = 'main.5afe7e57.js';
const CLASS = 'kasp-regular-section';
// a section's data with its text, a card's style that keeps the classes it is given, and the card's drawing, as main.ee3e6f05.js writes them
// (names of our own; one with a $, as the game has)
const GAME = [
    'function fi(c){return c.prototype}function hr(x){return String(x)}',
    'function Mb(id,end){this.ied_1=id,this.g$d_1=end,this.hed_1=!1}',
    'fi(Mb).toString=function(){var t="QuestCategoryData [";return(t=(t=(t=(t=t+"description = "+""+" ")+"endDate = "+hr(this.g$d_1)+" ")+"hideIfEmpty = "+this.hed_1+" ")+"id = "+this.ied_1.toString()+" ")+"]"};',
    'function St(){this.names=[],this.edge=""}fi(St).bar=function(t){this.names.push(t)},fi(St).npf=function(t,n){this.edge=n};',
    'function bwi(t){return{hpe:function(){return"red"}}}',
    'function Twi(c){this.props={category:c}}',
    'fi(Twi).rar=function(t){var n,e=new St;e.bar("scrollCard"),e.bar("cardImg"),e.npf("box-shadow","0em 0em 0em 2px "+bwi(this).hpe(.15).toString());var o=this.props.category.ied_1;t.push({id:o,names:e.names,edge:e.edge})};',
    // the battle list's card: the same class, no edge of its own
    'function Pick(){}fi(Pick).rar=function(t){var i=new St;i.bar("cardImg");var u=1;t.push({id:u,names:i.names})};',
    // a mission in progress and a ready one, each with its click, and the store that keeps what the clicks send
    'var sent=[];function J2t(){return{iat:function(){return{oas:function(t){sent.push(t)}}}}}function YI(t){this.window=t}function VY(t,n){this.quest=t,this.category=n}function TX(t){this.collect=t}',
    'function play(t){var u;return(u=t,function(t){return J2t().iat().oas(new YI(new VY(u.props.quest,u.props.categoryId))),"done"})}',
    'function ready(t){var u;return(u=t,function(t){return J2t().iat().oas(new TX([u.props.quest])),"done"})}',
    'window.click=function(kind){sent.length=0;var t={props:{quest:"q",categoryId:7}},r=("ready"===kind?ready:play)(t)();return{answer:r,sent:sent.slice()}};',
    'window.draw=function(id,end){var t=[];return new Twi(new Mb(id,end)).rar(t),t[0]};window.drawBattle=function(){var t=[];return(new Pick).rar(t),t[0]};',
].join('\n');

async function startGame(code = GAME) {
    const run = await openPage({}, { scripts: 'run' });
    const result = await run.giveBundle(NAME, code);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    return { page: run.page, result };
}

test('a section with no end date gets the class, an event does not, and the rest of the card is as before', async () => {
    const { page, result } = await startGame();
    assert.ok(result.hooked.includes('missions-sections'), `the hook did not go in: ${result.warnings.join('; ')}`);
    for (const none of [null, undefined]) {
        const daily = page.draw(7, none);
        assert.deepEqual([...daily.names], ['scrollCard', 'cardImg', CLASS]);
        assert.equal(daily.edge, '0em 0em 0em 2px red');
        assert.equal(daily.id, 7);
    }
    assert.deepEqual([...page.draw(8, { time: 1 }).names], ['scrollCard', 'cardImg']);
});

test('the battle list\'s cards are left alone', async () => {
    const { page } = await startGame();
    assert.deepEqual([...page.drawBattle().names], ['cardImg']);
});

test('with a part of the game missing nothing is changed, and the log says so', async () => {
    for (const [part, other] of [['"hideIfEmpty = "', '"hidden = "'], ['0em 0em 0em 2px ', '0em 0em 0em 3px '], ['o=this.props.category.ied_1', 'o=bwi(this)&&7']]) {
        assert.ok(GAME.includes(part));
        const { page, result } = await startGame(GAME.replace(part, other));
        assert.ok(!result.hooked.includes('missions-sections'), part);
        assert.ok(result.warnings.some((line) => line.includes('keeps one card in a column')), result.warnings.join('; '));
        assert.deepEqual([...page.draw(7, null).names], ['scrollCard', 'cardImg']);
    }
});

test('the stylesheet and the hook use the same class', () => {
    const styles = fs.readFileSync(path.join(ROOT, 'extension', 'styles', 'glass_missions.css'), 'utf8');
    assert.ok(styles.includes(`.${CLASS} {`));
});

test('a click on a mission opens no window with "Lobby buttons" on, opens it with the switch off, and always collects a ready one', async () => {
    const { page, result } = await startGame();
    assert.ok(result.hooked.includes('missions-click'), `the hook did not go in: ${result.warnings.join('; ')}`);
    const root = page.document.documentElement;
    root.setAttribute('data-kasp-lobby-ui', '');
    assert.equal(page.click('play').sent.length, 0);
    assert.equal(page.click('play').answer, 'done');
    assert.equal(page.click('ready').sent.length, 1);
    assert.equal(page.click('ready').sent[0].collect[0], 'q');
    root.removeAttribute('data-kasp-lobby-ui');
    assert.equal(page.click('play').sent[0].window.quest, 'q');
    assert.equal(page.click('ready').sent.length, 1);
});

test('with the click written another way it is left alone, and the log says so', async () => {
    const { page, result } = await startGame(GAME.replace('u.props.quest,u.props.categoryId', 'u.props.quest,7'));
    assert.ok(!result.hooked.includes('missions-click'));
    assert.ok(result.hooked.includes('missions-sections'));
    assert.ok(result.warnings.some((line) => line.includes('opens it as in the game')), result.warnings.join('; '));
    page.document.documentElement.setAttribute('data-kasp-lobby-ui', '');
    assert.equal(page.click('play').sent.length, 1);
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test('the saved game file takes both hooks: one card, and the six clicks', { skip }, async () => {
    const page = await openPage({});
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    assert.ok(run.hooked.includes('missions-sections'), `the hook did not go in: ${run.warnings.join('; ')}`);
    assert.equal(run.patchedCode.split(`("${CLASS}")`).length - 1, 1);
    assert.ok(run.hooked.includes('missions-click'), `the hook did not go in: ${run.warnings.join('; ')}`);
    assert.equal(run.patchedCode.split('return document.documentElement.hasAttribute("data-kasp-lobby-ui")||').length - 1, 6);
});
