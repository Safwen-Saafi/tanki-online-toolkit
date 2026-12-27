// The daily offer's quick buying (patchShopQuickBuy in src/injector.ts, build-plan 24): a purchase made by clicking a showcase card
// skips the game's "Purchase successful" dialog, and no other purchase does. A small made-up shop, written in the shapes of the
// game's own code, runs for real in the stand-in page with our edits in it, and the test plays the server: it answers each purchase
// as it likes. The last test checks the edits on the saved game file (skipped with none saved, as on GitHub's machines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

// The game's parts the edits read, as it writes them (the names are made up): the showcase card and its click, the buy action with
// the list of waiting purchases, the server's three answers and the dialog. window.shop is the test's hand on it.
const SHOP = `(function(){
var Nj;function Oj(c){return c.prototype}function Wj(x){return x}
function Id(n){this.n=n}Oj(Id).toString=function(){return this.n};
function Item(n,price){this.id=n;this.price=price}Oj(Item).k59=function(){return new Id(this.id)};
var list=[],crystals=1000,shown=[],opened=[];
var held={x2:function(id){return list.indexOf(String(id))>=0},g3:function(id){list.push(String(id))}};
function Wait(id){this.go=function(){held.g3(id)}}
function Done(id,good){this.go=function(){list=list.filter(function(x){return x!==String(id)})}}
function Ask(){this.go=function(){var d=new Dlg;d.rar({gar:function(){d.drawn=!0}});d.componentDidMount();opened.push(d)}}
function Buy(r){this.go=function(){if(crystals<r.price)return;var t=store;t.nas_1.rq3_1.vqb_1.x2(r.k59())||t.oas(new Wait(r.k59())),r.sent=!0}}
var store={nas_1:{rq3_1:{pte:function(){return list.length>0},vqb_1:held}},oas:function(a){a.go()},sat:function(a){a.go()}};
var api={iat:function(){return store}};function A2t(){return api}function O0(i){return !i.sold}
function State(){}Oj(State).toString=function(){return"State(lastPurchasedItem="+Rm(this.uqb_1)+", ordersInProcessing="+Rm(this.vqb_1)+")"};
var css={ppf:function(){}},Xj={yv2:function(){return{uv4:function(){return css}}}};function vJi(){return css}function Y0(){return !1}function mJi(){}
function Card(){this.props={card:{qqc_1:!1}}}
Oj(Card).rar=function(t){var n=mJi,i=Xj.yv2(n),r=i.uv4();vJi().ppf(r),this.props.card.qqc_1||Y0(this.props.card)?0:1};
function g0(card){Buy.call(this,card)}
var el={};el.onClick=function(t,n,i){return function(){var t;return t=n,O0(i)&&!A2t().iat().nas_1.rq3_1.pte()&&A2t().iat().oas(new g0(t)),Nj}};
function Dlg(){this.drawn=!1;this.closed=!1;this.xau_1={a1tb_1:{r:function(){return !1}}}}
function NVi(t){return !1}function rXt(){}function OVi(d){d.closed=!0}
function YVi(t,n){return function(i){var e,u;i.onClose=(e=n,(u=function(){return OVi(e),Nj}).callableName="close",u)}}
Oj(Dlg).g1ie=function(){shown.push(this)};
Oj(Dlg).rar=function(t){var n=!NVi(this);if(this.xau_1.a1tb_1.r())return Nj;var i=Wj(rXt);t.gar(i,YVi(this,n))};
Oj(Dlg).componentDidMount=function(){return this.g1ie()};
function Server(){this.ox9_1=store}
Oj(Server).wfp=function(t,n,i){i&&(this.ox9_1.sat(new Ask)),this.ox9_1.sat(new Done(t,!0))};
Oj(Server).zfp=function(t){this.ox9_1.sat(new Done(t,!1))};
Oj(Server).n7l=function(t,n){var r=n.id,u=n.goods,s=function(t){var n=t.ofp_1;if(null!=n)return n;mi("_goodsPurchased_showAlertCodec")}(this).m7j(n);this.wfp(r,u,null!=s&&"boolean"==typeof s?s:di())};
Oj(Server).ofp_1={m7j:function(n){return n.alert}};
var server=new Server;
window.shop={
item:function(n,price){return new Item(n,price)},
click:function(item){item.sent=!1;el.onClick(null,item,item)();return item.sent},
bought:function(n,alert){var at=opened.length;server.n7l(0,{id:new Id(n),goods:[],alert:alert!==!1});return opened[at]},
failed:function(n){server.zfp(new Id(n))},
gift:function(){store.sat(new Ask);return opened[opened.length-1]},
card:new Card};
})();`;

const HOOK = 'shop-quick-buy';

// The made-up shop, started with our edits in it. `now` is the page's clock, moved by the test; `skipped` counts the dialogs skipped.
async function openShop(storage = {}) {
    const run = await openPage(storage, { scripts: 'run' });
    const clock = { now: 1_000_000 };
    run.page.Date.now = () => clock.now;
    // (every browser has it, the stand-in page does not)
    run.page.queueMicrotask = queueMicrotask;
    const result = await run.giveBundle('main.5afe7e57.js', SHOP);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    assert.deepEqual(result.errors, []);
    const signals = { skipped: 0 };
    run.page.__kaspShopDialogShown = () => signals.skipped++;
    return { shop: run.page.shop, page: run.page, clock, signals, result };
}

// What the player saw of a dialog, once the closing (a microtask) had its turn.
async function look(dialog) {
    await null;
    await null;
    return dialog.drawn && !dialog.closed ? 'shown' : !dialog.drawn && dialog.closed ? 'skipped' : `drawn ${dialog.drawn}, closed ${dialog.closed}`;
}

test('a showcase purchase skips its own dialog, one after the other, as Buy all makes them', async () => {
    const { shop, signals, result } = await openShop();
    assert.ok(result.hooked.some((hook) => hook.startsWith(HOOK)), `the shop's edits did not go in: ${result.warnings.join('; ')}`);
    for (const id of ['9007199254740993', '9007199254740995', '12']) {
        assert.equal(shop.click(shop.item(id, 100)), true);
        assert.equal(await look(shop.bought(id)), 'skipped');
    }
    assert.equal(signals.skipped, 3);
});

test('a refused showcase purchase leaves no note: the next purchase, made by hand, keeps its dialog', async () => {
    const { shop, signals } = await openShop();
    assert.equal(shop.click(shop.item('11', 100)), true);
    shop.failed('11');
    assert.equal(await look(shop.bought('77')), 'shown');
    assert.equal(await look(shop.gift()), 'shown');
    assert.equal(signals.skipped, 0);
    // and the same card clicked again works as ever
    assert.equal(shop.click(shop.item('11', 100)), true);
    assert.equal(await look(shop.bought('11')), 'skipped');
});

test('a click that buys nothing (too few crystals) leaves no note', async () => {
    const { shop } = await openShop();
    assert.equal(shop.click(shop.item('11', 5000)), false);
    assert.equal(await look(shop.bought('77')), 'shown');
    assert.equal(await look(shop.gift()), 'shown');
});

test('a purchase by hand answered while a showcase one waits keeps its dialog, and the showcase one still skips its own', async () => {
    const { shop } = await openShop();
    assert.equal(shop.click(shop.item('9007199254740993', 100)), true);
    // (the two ids are the same number once a plain JavaScript number holds them)
    assert.equal(await look(shop.bought('9007199254740992')), 'shown');
    assert.equal(await look(shop.gift()), 'shown');
    assert.equal(await look(shop.bought('9007199254740993')), 'skipped');
    assert.equal(await look(shop.gift()), 'shown');
});

test('an answer more than 8 seconds after the click shows the dialog', async () => {
    const { shop, clock } = await openShop();
    shop.click(shop.item('11', 100));
    clock.now += 7999;
    assert.equal(await look(shop.bought('11')), 'skipped');
    shop.click(shop.item('12', 100));
    clock.now += 8001;
    assert.equal(await look(shop.bought('12')), 'shown');
});

test('a card whose id cannot be read is still bought, with its dialog', async () => {
    const { page, shop } = await openShop();
    const broken = { get k59() { throw new Error('no id'); } };
    assert.doesNotThrow(() => page.__kaspShopClicked(broken, 'k59'));
    assert.doesNotThrow(() => page.__kaspShopClicked({}, 'k59'));
    assert.doesNotThrow(() => page.__kaspShopBought({ toString() { throw new Error('no text'); } }));
    assert.equal(await look(shop.bought('undefined')), 'shown');
});

test('with the switch off nothing of it is in the game', async () => {
    const { shop, result } = await openShop({ kasp_shopquickbuy: '0' });
    assert.ok(!result.patchedCode.includes('__kaspShop'));
    shop.click(shop.item('11', 100));
    assert.equal(await look(shop.bought('11')), 'shown');
});

test('every edit goes into the saved game file, each once', { skip }, async () => {
    const page = await openPage({});
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    assert.ok(run.hooked.some((hook) => hook.startsWith(HOOK)), `the shop's edits did not go in: ${run.warnings.join('; ')}`);
    for (const name of ['Clicked', 'Bought', 'Hide', 'Mounted', 'Card', 'CardGone']) {
        assert.equal(run.patchedCode.split(`window.__kaspShop${name}(`).length - 1, 1, name);
    }
    // the bought id is told before the game asks for the dialog
    assert.match(run.patchedCode, /=function\(([\w$]+),([\w$]+),([\w$]+)\)\{window\.__kaspShopBought&&window\.__kaspShopBought\(\1\);\3&&\(/);
});
