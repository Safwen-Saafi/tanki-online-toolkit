// The Shop's slide (src/modules/screens/shop_slide.ts): at an opened section the first page glides until its card stands at the page's end,
// the cards come in and take no click meanwhile, the same section drawn again moves nothing, closing stops the glide. The script itself
// runs here on a few made-up boxes: no browser, no layout, so the places of glass_shop.css are checked by eye.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const { outputFiles } = await esbuild.build({
    entryPoints: [fileURLToPath(new URL('../src/modules/screens/shop_slide.ts', import.meta.url))],
    bundle: true,
    format: 'iife',
    write: false,
});
const CODE = outputFiles[0].text;

const PAGE = 'ShopSelectedSectionComponentStyle-scrollContainerShop';
// pixels of a 1920 wide screen, 16 to an em: 9 columns of 352 with 16 between, from 32; the page ends 41.5em from the right
const WIDE = 352;
const STEP = 368;
const COLUMNS = 9;
const ROOM = 664;

class Element {
    constructor(names) {
        this.names = names;
        this.marks = new Map();
        this.moves = [];
        this.children = [];
        this.scrollTop = 0;
        this.isConnected = true;
    }
    has(name) { return this.names.includes(name); }
    setAttribute(name, value) { this.marks.set(name, value); }
    removeAttribute(name) { this.marks.delete(name); }
    toggleAttribute(name, on) { if (on) this.marks.set(name, ''); else this.marks.delete(name); }
    animate(steps, how) { this.moves.push(how); }
    addEventListener() {}
    querySelectorAll(selector) { return this.children.filter((child) => child.has(selector.slice(1))); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    closest(selector) { return selector.startsWith('.') && this.has(selector.slice(1)) ? this : null; }
}

function openShop({ switchOn = true, cards = 6 } = {}) {
    const page = new Element([PAGE]);
    let scrolled = 0;
    Object.assign(page, { clientWidth: 1920, room: 32, getBoundingClientRect: () => ({ left: 0 }) });
    Object.defineProperties(page, {
        scrollWidth: { get: () => 32 + COLUMNS * STEP - 16 + page.room },
        scrollLeft: { get: () => scrolled, set: (to) => { scrolled = Math.max(0, Math.min(page.scrollWidth - 1920, to)); } },
    });
    page.children = Array.from({ length: COLUMNS }, (_, index) => {
        const card = new Element(['cardImg']);
        card.getBoundingClientRect = () => ({ left: 32 + index * STEP - scrolled, right: 32 + index * STEP + WIDE - scrolled });
        return card;
    });
    const panel = new Element(['panel']);
    panel.children = Array.from({ length: cards }, () => new Element(['shop-item-component']));
    const list = new Element(['list']);

    const timers = new Map();
    const heard = new Map();
    let next = 1;
    let now = 0;
    const later = (action, at) => { timers.set(next, { action, at }); return next++; };
    const window = {
        Element, console, WeakMap, WeakSet, queueMicrotask, parseFloat,
        performance: { now: () => now },
        getComputedStyle: (box) => ({ scrollPaddingRight: `${box.room}px` }),
        requestAnimationFrame: (action) => later(() => action(now), now + 16),
        cancelAnimationFrame: (id) => timers.delete(id),
        setTimeout: (action, ms) => later(action, now + ms),
        clearTimeout: (id) => timers.delete(id),
        addEventListener: (name, action) => heard.set(name, action),
        removeEventListener() {},
        document: {
            querySelector: (selector) => (selector === `.${PAGE}` ? page : selector.includes('largeCardContainer') ? panel : null),
            querySelectorAll: () => [list],
        },
        __kaspPage: { isOn: () => switchOn },
        __kaspShop: { open: false, canClose: false, section: '', changed: null },
    };
    window.window = window;
    vm.runInNewContext(CODE, window);
    const shop = window.__kaspShop;
    return {
        page, panel, list, shop, heard,
        // the game draws the Shop with this section open (its column), or with none
        async draw(section) {
            shop.open = section !== null;
            shop.section = section === null ? '' : String(section);
            page.room = shop.open ? ROOM : 32;
            page.children.forEach((card, index) => { card.names = index === section ? ['cardImg', 'kasp-open-section'] : ['cardImg']; });
            // (twice: the Shop and the card each call it)
            shop.changed();
            shop.changed();
            await Promise.resolve();
            await Promise.resolve();
        },
        // the clock runs on
        pass(ms) {
            const end = now + ms;
            for (;;) {
                const due = [...timers].filter(([, { at }]) => at <= end).sort((a, b) => a[1].at - b[1].at)[0];
                if (due === undefined) break;
                timers.delete(due[0]);
                now = Math.max(now, due[1].at);
                due[1].action();
            }
            now = end;
        },
        end: (index) => 32 + index * STEP + WIDE - scrolled,
        waiting: () => timers.size,
    };
}

test('the page glides until the open card stands at its end, and does not fade out there', async () => {
    const { page, draw, pass, end, waiting } = openShop();
    await draw(7);
    assert.equal(page.scrollLeft, 0, 'it glides, it does not jump');
    pass(1500);
    assert.ok(Math.abs(end(7) - (1920 - ROOM)) < 1, `the card ends at ${end(7)}`);
    assert.equal(page.marks.has('data-kasp-cut'), false);
    assert.equal(waiting(), 0, 'nothing runs once it stands');
});

test('the last card reaches the end too; for a first one the page stays, faded where a card is cut', async () => {
    const { page, draw, pass, end } = openShop();
    await draw(COLUMNS - 1);
    pass(1500);
    assert.ok(Math.abs(end(COLUMNS - 1) - (1920 - ROOM)) < 1);
    await draw(1);
    pass(1500);
    assert.equal(page.scrollLeft, 0);
    assert.equal(page.marks.has('data-kasp-cut'), true);
});

test('the cards come in one after the other and take no click until they stand', async () => {
    const { panel, list, draw, pass } = openShop();
    list.scrollTop = 300;
    await draw(2);
    assert.equal(list.scrollTop, 0, 'a list the game uses again starts at its top');
    assert.equal(panel.marks.has('data-kasp-coming'), true);
    const waits = panel.children.map((card) => card.moves[0].delay);
    assert.deepEqual(waits, [60, 105, 150, 195, 240, 285]);
    pass(waits[5] + 300);
    assert.equal(panel.marks.has('data-kasp-coming'), true);
    pass(100);
    assert.equal(panel.marks.has('data-kasp-coming'), false);
});

test('a long list is not waited for: its later cards come with the last one seen', async () => {
    const { panel, draw, pass } = openShop({ cards: 20 });
    await draw(2);
    assert.equal(panel.children[19].moves[0].delay, 60 + 6 * 45);
    pass(60 + 6 * 45 + 330);
    assert.equal(panel.marks.has('data-kasp-coming'), false);
});

test('the same section drawn again moves nothing; closed and opened again it comes in again', async () => {
    const { page, panel, draw, pass } = openShop();
    await draw(7);
    pass(1500);
    page.scrollLeft = 200;
    await draw(7);
    pass(1500);
    assert.equal(page.scrollLeft, 200, 'where the player glided it');
    assert.equal(panel.children[0].moves.length, 2);
    await draw(null);
    await draw(7);
    assert.equal(panel.children[0].moves.length, 4);
});

test('closing while the page glides stops the glide', async () => {
    const { page, draw, pass } = openShop();
    await draw(8);
    pass(50);
    await draw(null);
    const stood = page.scrollLeft;
    assert.ok(stood > 0);
    pass(1000);
    assert.equal(page.scrollLeft, stood);
});

test('the wheel glides the page; beside a section it fades out while it moves, and not at its very end', async () => {
    const { page, heard, draw, pass } = openShop();
    const turn = (deltaY) => {
        let stopped = false;
        heard.get('wheel')({ target: page, deltaX: 0, deltaY, deltaMode: 0, ctrlKey: false, stopPropagation: () => { stopped = true; } });
        return stopped;
    };
    assert.equal(turn(100), true, 'the game does not see the wheel');
    pass(1500);
    assert.equal(page.scrollLeft, 160);
    assert.equal(page.marks.has('data-kasp-cut'), false, 'no section open: the page ends at the screen');
    await draw(0);
    pass(1500);
    turn(100);
    assert.equal(page.marks.has('data-kasp-cut'), true);
    turn(9000);
    pass(2000);
    assert.equal(page.scrollLeft, page.scrollWidth - 1920);
    assert.equal(page.marks.has('data-kasp-cut'), false);
});

test('with "Lobby buttons" off it does nothing', () => {
    const { shop, heard } = openShop({ switchOn: false });
    assert.equal(shop.changed, null);
    assert.equal(heard.has('wheel'), false);
});
