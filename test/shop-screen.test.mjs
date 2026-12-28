// The Shop on one page (src/shop_screen.ts): while a section is open the first page is drawn beside its cards, at the same place, so it
// is the same page; the open section's card gets our class and a click on it goes back; from one section to another the back list stays
// as it is; with the "Lobby buttons" mark off all is as in the game. Checked on a tiny made-up game file in the game's own shape (run for
// real in the stand-in page) and on the saved game file (skipped without one).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const NAME = 'main.5afe7e57.js';
const CLASS = 'kasp-open-section';
const HOOK = 'shop-one-page';
// the Shop's drawing, the first page's list, a card with its click, the menu's list and the back button, as main.ee3e6f05.js writes them
// (names of our own; one with a $, as the game has)
const GAME = [
    'var Nq="unit",Mq,HOME="home",sent=[];function eq(v){this.v=v}eq.prototype.equals=function(o){return o instanceof eq&&o.v===this.v};eq.prototype.toString=function(){return String(this.v)};',
    'function List(){this.a=[]}List.prototype={y:function(x){this.a.push(x)},t:function(){var a=this.a,n=0;return{u:function(){return n<a.length},v:function(){return a[n++]}}},e1:function(){return this.a.length}};function Hj(){return new List}function hC(){return Hj()}function _S(){return 0}',
    // the store: the sections and the open one (its kind, its id), and what the clicks send
    'var pick={st4_1:new eq("none"),tt4_1:null,all:Hj(),zso:function(){return this.all}},root={nas_1:{sq3_1:{tqa_1:pick}}};',
    'function add(id,kind,special){pick.all.y({xt3_1:id,bt4_1:new eq(kind),dt4_1:special,gt4_1:null})}add(new eq(1),"event",!0);add(new eq(2),"event",!0);add(new eq(3),"crystals",!1);add(null,"premium",!1);',
    'function v0(k){this.kind=k}function w0(i){this.id=i}function CW(k){this.kind=k}function mx(s,h){this.screen=s,this.history=void 0===h||h}function cy(){return"back"}',
    'function F2t(){return{iat:function(){return{oas:function(a){sent.push(a)}}}}}',
    'function Css(){this.names=[]}Css.prototype={bar:function(n){this.names.push(n)},qpf:function(){},kpf:function(){}};',
    'var GHi="card",CHi="section",Xq={bv3:function(k){return new Box(k)}};function Box(k){this.kind=k,this.css=new Css,this.kids=[]}Box.prototype={xv4:function(){return this.css},gar:function(c,p){this.kids.push(c)},aar:function(c){this.kids.push(c)},x9m:function(){return this},iar:function(){return this}};',
    'function Zj(a,f){a.click=f}function RVi(){return{l1ta:function(){},k1ra:function(){}}}function OGi(){return{j1kq:function(){}}}function Wq(c){return c}',
    'var YHi="first page",SHi="no props",yGi="menu",EHi=0,NWi="notice",THi=0,yYi="cards",IHi=0;',
    'function NHi(t,n,i){var r,e,u=GHi,s=Xq.bv3(u),o=s.xv4(),_=i.gt4_1;if(null==_||o.kpf("(any-hover:hover)",0),o.bar("cardImg"),i.dt4_1?(o.qpf(RVi().l1ta())):(o.qpf(RVi().k1ra())),!0){var a=s.iar();Zj(a,(e=i,function(t){return F2t().iat().oas(new v0(e.bt4_1)),F2t().iat().oas(new w0(e.xt3_1)),F2t().iat().oas(new mx(new CW(e.bt4_1))),Nq}))}n.aar(s.x9m())}',
    'function OHi(t,n,i){for(var r=t.nas_1.sq3_1.tqa_1.zso(t.nas_1),e=Hj(),u=r.t();u.u();){var s=u.v();s.dt4_1||e.y(s)}i.generalCategories=e;for(var o=Hj(),_=r.t();_.u();){var a=_.v();a.dt4_1&&o.y(a)}return i.specialCategories=o,Nq}',
    'function jGi(t,n,i){for(var r=t.nas_1.sq3_1.tqa_1,e=r.zso(t.nas_1),u=r.st4_1,s=r.tt4_1,o=0;o<1;o++)i.menu=[u,s,e.e1()]}',
    'var steps={e1:function(){return 1}};function t1n(){return steps}function i1n(t){t.xau_1.d1qc_1||(t1n(t).e1()>1?t1n(t).g1(t1n(t).e1()-2|0).x1qb_1():t.iat().oas(cy()))}',
    // the Shop's own drawing: its first page, or a section
    'function R$Hi(){}R$Hi.prototype.f1ta=function(t,open){var e=Xq.bv3("shop");e.aar("crumbs");{if(!open){if(open===7){}else{var g=Wq(YHi);e.gar(g,SHi)}}else{var b=CHi,z=Xq.bv3(b);z.xv4().qpf(OGi().j1kq());var k=Wq(yGi);z.gar(k,EHi);var q=Wq(NWi);z.gar(q,THi);var x=Wq(yYi);z.gar(x,IHi),e.aar(z.x9m())}}t.aar(e.x9m())};',
    // for the test: draw a Shop, then the first page's cards; click one of them
    'window.newShop=function(){return new R$Hi};window.drawShop=function(shop,open){var t=new Box("root");shop.f1ta(t,open);return t.kids[0].kids.map(function(k){return k.kind||k})};',
    'window.choose=function(kind,id){pick.st4_1=new eq(kind),pick.tt4_1=null===id?null:new eq(id)};',
    'window.drawCards=function(){var i={},n=new Box("list");OHi(root,0,i);var c={state:i};[i.specialCategories,i.generalCategories].forEach(function(l){for(var t=l.t();t.u();)NHi(c,n,t.v())});return n.kids};',
    'window.press=function(card){sent.length=0;var r=card.click();return{answer:r,sent:sent.slice()}};window.pressBack=function(){sent.length=0;i1n({xau_1:{},iat:function(){return F2t().iat()}});return sent.slice()};',
].join('\n');

async function startGame(code = GAME, mark = true) {
    const run = await openPage({}, { scripts: 'run' });
    const result = await run.giveBundle(NAME, code);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    if (mark) run.page.document.documentElement.setAttribute('data-kasp-lobby-ui', '');
    return { page: run.page, result };
}
const marked = (page) => [...page.drawCards()].map((card) => card.css.names.includes(CLASS));

test('the first page stays beside an open section, at the same place, and the section keeps its own parts', async () => {
    const { page, result } = await startGame();
    assert.ok(result.hooked.includes(HOOK), `the hook did not go in: ${result.warnings.join('; ')}`);
    const shop = page.newShop();
    assert.deepEqual([...page.drawShop(shop, false)], ['crumbs', 'first page']);
    assert.deepEqual([...page.drawShop(shop, true)], ['crumbs', 'first page', 'section']);
    assert.deepEqual([...page.drawShop(shop, false)], ['crumbs', 'first page']);
});

test('only the open section\'s card has the class: after a change, between two events, by kind when there is no id, none after going back', async () => {
    const { page } = await startGame();
    const shop = page.newShop();
    page.drawShop(shop, false);
    page.choose('crystals', 3);
    assert.deepEqual(marked(page), [false, false, false, false]);
    page.drawShop(shop, true);
    assert.deepEqual(marked(page), [false, false, true, false]);
    page.choose('event', 1);
    assert.deepEqual(marked(page), [true, false, false, false]);
    page.choose('event', 2);
    assert.deepEqual(marked(page), [false, true, false, false]);
    page.choose('premium', null);
    assert.deepEqual(marked(page), [false, false, false, true]);
    page.drawShop(shop, false);
    assert.deepEqual(marked(page), [false, false, false, false]);
    assert.deepEqual([...page.drawCards()].map((card) => card.css.names[0]), ['cardImg', 'cardImg', 'cardImg', 'cardImg']);
});

test('the slide is told of each drawing, with the section that is open', async () => {
    const { page } = await startGame();
    const told = [];
    page.__kaspShop.changed = () => told.push(page.__kaspShop.open ? page.__kaspShop.section : 'closed');
    const shop = page.newShop();
    page.drawShop(shop, false);
    page.drawCards();
    assert.deepEqual(told, ['closed']);
    page.choose('event', 1);
    page.drawShop(shop, true);
    page.drawCards();
    page.choose('event', 2);
    page.drawCards();
    assert.deepEqual(told.slice(-2), ['1', '2']);
});

test('a click opens a section as in the game, a second section without a new step back, and the open one goes back', async () => {
    const { page } = await startGame();
    const shop = page.newShop();
    page.drawShop(shop, false);
    const first = page.press(page.drawCards()[2]);
    assert.equal(first.answer, 'unit');
    assert.equal(first.sent.length, 3);
    assert.equal(first.sent[0].kind.v, 'crystals');
    assert.equal(first.sent[1].id.v, 3);
    assert.equal(first.sent[2].screen.kind.v, 'crystals');
    assert.equal(first.sent[2].history, true);
    page.choose('crystals', 3);
    page.drawShop(shop, true);
    const second = page.press(page.drawCards()[0]);
    assert.equal(second.sent.length, 3);
    assert.equal(second.sent[2].history, false);
    const same = page.press(page.drawCards()[2]);
    assert.equal(same.answer, 'unit');
    assert.deepEqual([...same.sent], ['back']);
    assert.deepEqual([...page.pressBack()], ['back']);
});

test('a Shop opened straight on a section: a click on its card sends nothing, another section opens', async () => {
    const { page } = await startGame();
    page.choose('crystals', 3);
    page.drawShop(page.newShop(), true);
    const same = page.press(page.drawCards()[2]);
    assert.equal(same.answer, 'unit');
    assert.equal(same.sent.length, 0);
    assert.equal(page.press(page.drawCards()[0]).sent.length, 3);
});

test('with "Lobby buttons" off the Shop is the game\'s own', async () => {
    const { page } = await startGame(GAME, false);
    const shop = page.newShop();
    page.drawShop(shop, false);
    page.choose('crystals', 3);
    assert.deepEqual([...page.drawShop(shop, true)], ['crumbs', 'section']);
    assert.deepEqual(marked(page), [false, false, false, false]);
    assert.equal(page.press(page.drawCards()[2]).sent[2].history, true);
});

test('with a part of the game missing nothing is changed, and the log says so', async () => {
    for (const [part, other] of [['z.xv4().qpf(OGi().j1kq());', 'z.xv4();'], ['i.generalCategories=e;', 'i.generalCategories=e,0;'], ['u=r.st4_1,s=r.tt4_1,', 'u=r.st4_1,s=(0,r.tt4_1),'], ['var a=s.iar();Zj(a,(e=i,function(t){return F2t()', 'var a=s.iar();Zj(a,(e=i,function(t){return 0,F2t()'], ['o.bar("cardImg")', 'o.bar("card")'], ['-2|0).x1qb_1()', '-3|0).x1qb_1()']]) {
        assert.ok(GAME.includes(part), part);
        const { page, result } = await startGame(GAME.replace(part, other));
        assert.ok(!result.hooked.includes(HOOK), part);
        assert.ok(result.warnings.some((line) => line.includes('a section opens on a page of its own as in the game')), result.warnings.join('; '));
        const shop = page.newShop();
        page.drawShop(shop, false);
        assert.deepEqual([...page.drawShop(shop, true)], ['crumbs', 'section']);
    }
});

test('the stylesheet and the hook use the same class', () => {
    const styles = fs.readFileSync(path.join(ROOT, 'extension', 'styles', 'glass_shop.css'), 'utf8');
    assert.ok(styles.includes(`.cardImg.${CLASS}::after {`));
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test('the saved game file takes the hook', { skip }, async () => {
    const page = await openPage({});
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    assert.ok(run.hooked.includes(HOOK), `the hook did not go in: ${run.warnings.join('; ')}`);
    assert.equal(run.patchedCode.split('window.__kaspShop.drawn(this,').length - 1, 2);
    assert.equal(run.patchedCode.split(`("${CLASS}")`).length - 1, 1);
    assert.equal(run.patchedCode.split('window.__kaspShop.shown(').length - 1, 1);
    assert.equal(run.patchedCode.split(',!window.__kaspShop.open').length - 1, 1);
});
