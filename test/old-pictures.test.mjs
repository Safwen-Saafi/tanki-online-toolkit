// Old augment pictures (src/injector.ts): once the extension posts its list, an augment picture's address on the game's server
// becomes the bundled old picture's, matched by the address's stable path. A wrong match shows new pictures again, or swaps a
// picture that is not an augment's, with no error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './page.mjs';

const BASE = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/old_pictures/';
// A key in the form of extension/data/old_pictures.json, and a game address for it: the folder before image.svg changes with
// each game version and is not part of the key.
const KEY = '/546/137515/231/276/image.svg';
const GAME = 'https://s.eu.tankionline.com/546/137515/231/276/1a2b3c/image.svg';
const OLD = `${BASE}546-137515-231-276.svg`;

const GOOD_MESSAGE = { type: 'kasp:old-pictures', base: BASE, keys: [KEY] };

// What the page holds after the game sets each address the three ways it sets one.
function setEveryWay(page, address) {
    const link = new page.Element();
    link.setAttribute('href', address);
    const styled = new page.Element();
    styled.setAttribute('style', `background-image: url("${address}")`);
    const image = new page.HTMLImageElement();
    image.setAttribute('src', address);
    return [link.getAttribute('href'), styled.getAttribute('style'), image.getAttribute('src')];
}

const unchanged = (address) => [address, `background-image: url("${address}")`, address];

test('a listed game address becomes its old picture, set any of the three ways', async () => {
    const run = await openPage();
    run.send(GOOD_MESSAGE);
    assert.deepEqual(setEveryWay(run.page, GAME), [OLD, `background-image: url("${OLD}")`, OLD]);
});

test('an address that is not a listed augment picture on the game server stays', async () => {
    const run = await openPage();
    run.send(GOOD_MESSAGE);
    const others = [
        'https://s.eu.tankionline.com/546/137515/231/999/1a2b3c/image.svg',
        'https://example.com/546/137515/231/276/1a2b3c/image.svg',
        'http://s.eu.tankionline.com/546/137515/231/276/1a2b3c/image.svg',
        'https://s.eu.tankionline.com/546/137515/231/276/1a2b3c/image.png',
        'https://s.eu.tankionline.com/546/abc/231/276/1a2b3c/image.svg',
    ];
    for (const address of others) assert.deepEqual(setEveryWay(run.page, address), unchanged(address), address);
});

test('a message it cannot trust swaps nothing', async () => {
    const bad = [
        { base: 'https://example.com/old_pictures/', keys: [KEY] },
        { base: 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/pictures/', keys: [KEY] },
        { base: BASE, keys: [] },
        { base: BASE, keys: new Array(5001).fill(KEY) },
        { base: BASE, keys: [KEY, '/546/image.svg'] },
    ];
    for (const message of bad) {
        const run = await openPage();
        run.send({ type: 'kasp:old-pictures', ...message });
        assert.deepEqual(setEveryWay(run.page, GAME), unchanged(GAME), JSON.stringify(message).slice(0, 120));
        assert.ok(run.lines.warn.some((line) => line.includes('an old pictures message was not understood')));
    }
});

test('with the switch off nothing is swapped', async () => {
    const run = await openPage({ kasp_old_pictures: '0' });
    run.send(GOOD_MESSAGE);
    assert.deepEqual(setEveryWay(run.page, GAME), unchanged(GAME));
});
