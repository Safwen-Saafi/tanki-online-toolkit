// PLAY without the game's screen of 4 tiles (src/play_wheel.ts): Festive mode and Pro battles start with the game's own actions, in the
// game's order, only when the game's own tiles would let this player; state() says what those tiles would show. Checked on a tiny made-up
// game file in the game's own shape (run for real in the stand-in page) and on the saved game file (skipped without one).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const NAME = 'main.5afe7e57.js';
const HOOK = 'play-wheel';
// PLAY's click, the two tiles with their clicks, their data and the function that makes it, as main.ee3e6f05.js writes them (names of our
// own; some with a $, as the game has)
const GAME = [
    'var Nq="unit",sent=[],XE="close",$R="stop",now=0;function Oq(c){return c.prototype}function Jp(x){return String(x)}',
    'function Mode(n){this.n=n}Oq(Mode).toString=function(){return this.n};Oq(Mode).equals=function(o){return o===this};var hol=new Mode("HOLIDAY");function bR(){return hol}',
    'function Long(n){this.n=n}Oq(Long).toString=function(){return String(this.n)};function Day(n){this.n=n}Oq(Day).o2o=function(){return new Long(this.n)};function pR(){return new Day(now)}function kC(a,b){return a.n-b.n}',
    'function Pic(u){this.u=u}Oq(Pic).r95=function(){return this.u};',
    'function wR(m){this.select=m}function Ox(m,c,s){this.play=m,this.cross=c,this.source=s}function Mx(){return"cross"}function Nx(){return"source"}function mx(s){this.goTo=s}function gR(){return"pro screen"}function AK(){return"4 tiles"}function YI(s){this.open=s}function mR(f){this.sure=f}function kR(n,x){this.told=n}',
    'function zR(){return{ip6:function(){}}}function xxt(){return 0}',
    // the search's state and the numbers of Pro battles, in the store
    'function BH(o,z,a,b,c,e,d,g,k,l){this.wq5_1=[8],this.yq5_1=o,this.zq5_1=z,this.aq6_1=a,this.bq6_1=b,this.cq6_1=c,this.eq6_1=e,this.dq6_1=d,this.gq6_1=g,this.kq6_1=k,this.lq6_1=l,this.iq6_1=null}',
    'Oq(BH).toString=function(){return"MatchmakingState(matchmakingModeRanks="+Jp(this.wq5_1)+", disabledModes="+Jp(this.yq5_1)+", matchmakingAndLoadingBattleInProgress="+this.zq5_1+", startLoadingBattle="+this.aq6_1+", holidayEnabled="+this.bq6_1+", holidayTitle="+this.cq6_1+", holidayIcon="+Jp(this.dq6_1)+", eventBigTile="+Jp(this.eq6_1)+", minRankForProBattle="+this.gq6_1+", mode="+Jp(this.iq6_1)+", groupsInEventMode="+this.kq6_1+", eventEndDate="+Jp(this.lq6_1)+")"};',
    'var root={rank:30,group:!1,active:!0,kq3_1:new BH("[DM_ONLY, JGR_ONLY]",!1,!1,!0,"Winter Festival",new Pic("https://s/fest.webp"),null,8,!1,new Day(5000)),limit:{zc1_1:1000,ac2_1:250,bc2_1:3000,cc2_1:3000}};',
    'var store={nas_1:root,oas:function(a){sent.push(a)}};function J2t(){return{iat:function(){return store}}}',
    'function zxt(t,n,i,r,e,y,z,d,f){this.s1l1_1=t,this.t1l1_1=n,this.u1l1_1=i,this.v1l1_1=r,this.w1l1_1=e,this.y1l1_1=y,this.z1l1_1=z,this.d1l2_1=d,this.f1l2_1=f}',
    'Oq(zxt).toString=function(){return"State(currentUserRank="+this.s1l1_1+", minRankForProBattle="+this.t1l1_1+", isGroupMember="+this.u1l1_1+", isMatchmakingSearchBattle="+this.v1l1_1+", isPlayButtonActive="+this.w1l1_1+", isHolidayEnabled="+this.y1l1_1+", isInGroup="+this.z1l1_1+", proLimit="+this.d1l2_1.toString()+", isProBattlesAvailable="+this.f1l2_1+")"};',
    'function C$xt(t,n,i){var r=t.nas_1,e=r.kq3_1,u=e.zq5_1&&!e.aq6_1,s=r.active,l=null==i?null:i.a1l2_1;return new zxt(r.rank,e.gq6_1,r.group,u,s,e.bq6_1,r.group,r.limit,e.gq6_1>=0)}',
    // PLAY's click
    'function k5n(t){var n=0;return zR().ip6(new kR("PLAY",n)),J2t().iat().oas(new YI(AK())),Nq}',
    // the game's own files, and the pictures of the ranks
    'var files={p:""};files.p="https://s.eu.tankionline.com/";var pics=[files.p+"static/images/battle_main_pick_pro_battles.015a9f72.webp",files.p+"static/images/dm_mode.cedf5c30.svg"];var pI={zq1:function(r){return"https://s/rank"+r+".webp"}};function Img(){}Img.prototype={iar:function(){return this},yuo:function(s){this.src=s},x9m:function(){return this}};',
    // the two tiles: each gives back its click
    'function kj(n,u){n.picture=u}function festiveTile(t){var i,click=(i=t,function(t){return zR().ip6(new kR("BattlePick.HOLIDAY",xxt(i))),function(t,n){if(t.xau_1.v1l1_1)return t.iat().oas(new YI(new mR(function(t){return function(){return t.iat().oas($R),Nq}}(t)))),Nq;t.iat().oas(new wR(n)),t.iat().oas(new Ox(n,Mx(),Nx())),t.iat().oas(XE)}(i,bR()),Nq});var box={};(function(t){return function(n){var i=t.iat().nas_1.kq3_1.eq6_1;return null==i||kj(n,"url("+i.r95()+")"),Nq}})(t)(box);var f=t.iat().nas_1.kq3_1.lq6_1;if(null==f);else{box.left=(kC(f.o2o(),pR().o2o()))}return click}',
    'function proTile(t){var i,click=(i=t,function(t){return zR().ip6(new kR("BattlePick.PRO_BATTLES",xxt(i))),function(t){if(t.xau_1.v1l1_1)return t.iat().oas(new YI(new mR(function(t){return function(){return t.iat().oas($R),Nq}}(t)))),Nq;t.iat().oas(new mx(gR()))}(i),i.iat().oas(XE),Nq});var box={},l=t.xau_1.d1l2_1,f=(l.zc1_1-l.ac2_1|0)<=0,v=(l.bc2_1-l.cc2_1|0)<=0,w=f&&v;box.grey=w;(function(t,n,i){if(t.xau_1.s1l1_1<i){var e=new Img;0,e.iar().yuo(pI.zq1(i)),n.aar(e.x9m())}}(t,{aar:function(){}},99));return click}',
    // for the test: the game's own clicks beside ours
    'function shown(a){return a.map(function(x){return x===XE?"close":x.select?"select "+x.select:x.play?"play "+x.play+" "+x.cross+" "+x.source:x.goTo?"go to "+x.goTo:x.open?"open "+x.open:"?"})}',
    'window.root=root;window.search=root.kq3_1;window.after=function(f){sent.length=0;var r=f();return{answer:r,sent:shown(sent)}};window.gameClick=function(which){var t={xau_1:C$xt(store,null,null),iat:function(){return store}},click=(which==="festive"?festiveTile:proTile)(t);return window.after(click)};window.pressPlay=function(){return window.after(k5n)};',
].join('\n');

async function startGame(code = GAME) {
    const run = await openPage({}, { scripts: 'run' });
    const result = await run.giveBundle(NAME, code);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    return { page: run.page, play: run.page.__kaspPlay, result };
}
const festive = ({ page, play }) => page.after(() => play.startFestive());
const pro = ({ page, play }) => page.after(() => play.openPro());
const plain = (value) => JSON.parse(JSON.stringify(value));

test('both starts send what the game\'s own tiles send, in the same order, but for the closing of the 4 tiles', async () => {
    const game = await startGame();
    assert.ok(game.result.hooked.includes(HOOK), `the hook did not go in: ${game.result.warnings.join('; ')}`);
    for (const [ours, theirs] of [[festive(game), game.page.gameClick('festive')], [pro(game), game.page.gameClick('pro')]]) {
        assert.equal(ours.answer, true);
        assert.ok(ours.sent.length > 0);
        assert.deepEqual([...ours.sent, 'close'], [...theirs.sent]);
    }
    assert.deepEqual([...game.page.pressPlay().sent], ['open 4 tiles'], 'PLAY itself is the game\'s own still');
});

test('the state is what the 4 tiles would show', async () => {
    const { page, play } = await startGame();
    assert.deepEqual(plain(play.state()), {
        rank: 30,
        inGroup: false,
        pro: { rank: 8, rankPicture: 'https://s/rank8.webp', picture: 'https://s.eu.tankionline.com/static/images/battle_main_pick_pro_battles.015a9f72.webp', crystals: 750, xp: 0 },
        festive: { name: 'Winter Festival', picture: 'https://s/fest.webp', end: 5000 },
        modesOff: ['DM_ONLY', 'JGR_ONLY'],
        deathmatchIcon: 'https://s.eu.tankionline.com/static/images/dm_mode.cedf5c30.svg',
    });
    page.search.lq6_1 = null;
    page.search.eq6_1 = null;
    page.search.yq5_1 = '[]';
    page.root.limit = { zc1_1: 0, ac2_1: 0, bc2_1: 0, cc2_1: 0 };
    const now = plain(play.state());
    assert.deepEqual([now.festive.picture, now.festive.end, now.pro.crystals, now.pro.xp, now.modesOff], [null, null, null, null, []]);
    page.search.wq5_1 = [];
    assert.equal(play.state().modesOff, null, 'not known before the server has sent its modes');
});

test('Festive mode: not while the event is off, nor in a group the server does not take', async () => {
    const game = await startGame();
    game.page.root.group = true;
    assert.equal(game.play.state().festive, null);
    assert.deepEqual(plain(festive(game)), { answer: false, sent: [] });
    game.page.search.kq6_1 = true;
    assert.equal(game.play.state().festive.name, 'Winter Festival');
    assert.equal(festive(game).answer, true);
    game.page.search.bq6_1 = false;
    assert.equal(game.play.state().festive, null);
    assert.deepEqual(plain(festive(game)), { answer: false, sent: [] });
});

test('Pro battles: not in a group, below its rank or while the server has it off', async () => {
    const game = await startGame();
    game.page.root.group = true;
    assert.deepEqual(plain(pro(game)), { answer: false, sent: [] });
    game.page.root.group = false;
    game.page.root.rank = 7;
    assert.equal(game.play.state().pro.rank, 8);
    assert.deepEqual(plain(pro(game)), { answer: false, sent: [] });
    game.page.root.rank = 8;
    assert.equal(pro(game).answer, true);
    game.page.search.gq6_1 = -1;
    assert.equal(game.play.state().pro, null);
    assert.deepEqual(plain(pro(game)), { answer: false, sent: [] });
});

test('nothing starts while PLAY is grey or a search runs', async () => {
    const game = await startGame();
    game.page.root.active = false;
    assert.deepEqual([festive(game).answer, pro(game).answer], [false, false]);
    game.page.root.active = true;
    game.page.search.zq5_1 = true;
    assert.deepEqual(plain([festive(game), pro(game)]), [{ answer: false, sent: [] }, { answer: false, sent: [] }]);
});

test('the mode of the search, for the icon on the search card: none before the first search, or when it cannot be read', async () => {
    const { page, play } = await startGame();
    assert.equal(play.searching(), null);
    page.search.iq6_1 = { toString: () => 'HOLIDAY' };
    assert.equal(play.searching(), 'HOLIDAY');
    page.search.iq6_1 = { toString: () => 'SGE_ONLY' };
    assert.equal(play.searching(), 'SGE_ONLY');
    const without = await startGame(GAME.replace('", mode="', '", searched="'));
    without.page.search.iq6_1 = { toString: () => 'HOLIDAY' };
    assert.ok(without.result.hooked.includes(HOOK));
    assert.equal(without.play.searching(), null);
});

test('without the event\'s end or a picture in the code the rest still works', async () => {
    for (const [part, other, read] of [
        ['if(null==f);else{', 'if(null===f);else{', (now) => now.festive.end],
        ['null==i||kj(n,', 'null===i||kj(n,', (now) => now.festive.picture],
        ['pick_pro_battles.', 'pick_pro.', (now) => now.pro.picture],
        ['dm_mode.', 'dm.', (now) => now.deathmatchIcon],
        ['e.iar().yuo(pI.zq1(i))', 'e.iar().yuo(pI.zq1(i),0)', (now) => now.pro.rankPicture],
    ]) {
        assert.ok(GAME.includes(part), part);
        const game = await startGame(GAME.replace(part, other));
        assert.ok(game.result.hooked.includes(HOOK), part);
        assert.equal(read(game.play.state()), null, part);
        assert.equal(festive(game).answer, true);
    }
});

test('the lobby is told as the game\'s code starts, and only with the hook in', async () => {
    for (const [code, told] of [[GAME, 1], [GAME.replace('u=e.zq5_1&&!e.aq6_1', 'u=e.zq5_1'), 0]]) {
        const run = await openPage({}, { scripts: 'run' });
        let times = 0;
        run.page.__kaspPlay.changed = () => times++;
        assert.equal(run.page.__kaspPlay.ready, false);
        await run.giveBundle(NAME, code);
        assert.deepEqual([times, run.page.__kaspPlay.ready], [told, told === 1]);
    }
});

test('with a part of the game missing nothing is changed, and the log says so', async () => {
    for (const [part, other] of [
        ['J2t().iat().oas(new YI(AK())),Nq}', 'J2t().iat().oas(new YI(AK())),0,Nq}'],
        ['new Ox(n,Mx(),Nx())', 'new Ox(n,Mx())'],
        ['t.iat().oas(new mx(gR()))', 't.iat().oas(new mx(gR(),0))'],
        ['", isPlayButtonActive="', '", isPlayActive="'],
        ['", groupsInEventMode="', '", groups="'],
        ['u=e.zq5_1&&!e.aq6_1', 'u=e.zq5_1'],
        ['f=(l.zc1_1-l.ac2_1|0)<=0', 'f=(l.zc1_1-l.ac2_1)<=0'],
    ]) {
        assert.ok(GAME.includes(part), part);
        const game = await startGame(GAME.replace(part, other));
        assert.ok(!game.result.hooked.includes(HOOK), part);
        assert.ok(game.result.warnings.some((line) => line.includes("PLAY opens the game's 4 tiles as in the game")), game.result.warnings.join('; '));
        assert.equal(game.play.state(), null);
        assert.deepEqual(plain([festive(game), pro(game)]), [{ answer: false, sent: [] }, { answer: false, sent: [] }]);
    }
});

test('with "Lobby buttons" off the hook stays out', async () => {
    const run = await openPage({ kasp_lobbyui: '0' }, { scripts: 'run' });
    const result = await run.giveBundle(NAME, GAME);
    assert.ok(!result.hooked.includes(HOOK));
    assert.equal(run.page.__kaspPlay.state(), null);
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test('the saved game file takes the hook', { skip }, async () => {
    const page = await openPage({});
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    assert.ok(run.hooked.includes(HOOK), `the hook did not go in: ${run.warnings.join('; ')}`);
    assert.equal(run.patchedCode.split('window.__kaspPlay.game({').length - 1, 1);
    // the word the search card's icon is read by
    assert.equal(run.patchedCode.match(/"MatchmakingState\([^}]*\+", mode="\+/g)?.length, 1);
    assert.match(run.patchedCode, /rankPicture:function\(r\)\{return [\w$]+\.[\w$]+\(r\)\}/);
});
