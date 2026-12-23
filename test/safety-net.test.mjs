// The safety net (loadBundle in src/injector.ts): the edited game code starts with a mark line, and a browser runs none of a script
// that does not compile. So when the mark has not run once the script is added, our edits broke the game's code, and the game is
// started from its original file instead of a black screen. These tests run tiny made-up game files for real in the stand-in page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './page.mjs';

const MARK = 'window.__kaspGameRan=1;\n';
const NAME = 'main.5afe7e57.js';
const ADDRESS = `https://s.eu.tankionline.com/static/js/${NAME}`;
// the game's original file is always started with the suffix the network rule lets through (build-plan 34h)
const ORIGINAL_ADDRESS = `${ADDRESS}?kasp-original`;
const FELL_BACK = "the game's code did not start after our changes";

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const logged = (run, text) => run.lines.log.some((line) => line.includes(text));

async function startGame(gameText, before = () => {}) {
    const run = await openPage({}, { scripts: 'run' });
    before(run);
    const result = await run.giveBundle(NAME, gameText);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    return { run, result };
}

test('a good game file starts once, edited, and the mark is cleared', async () => {
    const { run, result } = await startGame('window.gameStarted = true;');
    assert.deepEqual(result.scripts, [{ text: `${MARK}window.gameStarted = true;` }]);
    assert.equal(run.page.gameStarted, true);
    assert.equal(has(run.page, '__kaspGameRan'), false);
    assert.deepEqual(result.errors, []);
    assert.ok(logged(run, "patching the game's code took "), run.lines.log.join('\n'));
    // the record the owner's __kaspStatus() prints (build-plan 34e)
    const record = run.page.__kaspInjector;
    assert.equal(typeof record.patchMs, 'number');
    assert.ok(Array.isArray(record.hooks), 'no hooks list');
    assert.equal(record.original, false);
    assert.equal(record.caughtBy, 'network rule');
});

test("the coloured key pictures are read out of the game's file, for the Containers screen's bar", async () => {
    const { run } = await startGame('window.gameStarted = "static/images/rare_key_active.a94e1131.png static/images/rare_key_inactive.c38e21a3.png";');
    assert.deepEqual([...run.page.__kaspInjector.keyPictures], ['static/images/rare_key_active.a94e1131.png']);
});

test('a game file our edits break starts from its original file, without our page marks', async () => {
    // "#!" is only allowed at the very start of a file: the original compiles, the edited copy (mark line first) does not.
    const game = '#!game\nwindow.gameStarted = true;';
    const { run, result } = await startGame(game, ({ page }) => {
        page.document.documentElement.setAttribute('data-kasp-showroom-floor', '');
        page.document.documentElement.setAttribute('data-kasp-lobby', '');
    });
    assert.deepEqual(result.scripts, [{ text: MARK + game }, { src: ORIGINAL_ADDRESS }]);
    assert.equal(result.errors.filter((line) => line.includes(FELL_BACK)).length, 1, result.errors.join('\n'));
    assert.equal(logged(run, 'hooks added to the game: '), false);
    assert.equal(logged(run, "patching the game's code took "), false);
    assert.equal(run.page.document.documentElement.hasAttribute('data-kasp-showroom-floor'), false);
    assert.equal(run.page.document.documentElement.hasAttribute('data-kasp-lobby'), false);
    assert.equal(run.page.__kaspInjector.original, true);
});

test('a game that started is never started again, even when it throws right after', async () => {
    const game = "window.gameStarted = true; throw new Error('the game broke later');";
    const { run, result } = await startGame(game);
    assert.equal(result.scripts.length, 1);
    assert.equal(run.page.gameStarted, true);
    assert.deepEqual(result.errors, []);
});

// The network rule's way in (build-plan 34h): js/game_file.js gives the injector the game file's address; only the first counts.
test('a second address given to the injector is ignored', async () => {
    const { run } = await startGame('window.gameStarted = true;');
    const downloads = [];
    const download = run.page.fetch;
    run.page.fetch = (url, options) => {
        downloads.push(String(url));
        return download(url, options);
    };
    run.page.__kaspGameFile(ADDRESS);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(downloads, []);
});

test('a failed download starts the original file with the suffix the rule lets through', async () => {
    const run = await openPage({}, { scripts: 'run' });
    const downloads = [];
    run.page.fetch = async (url) => {
        downloads.push(String(url));
        return { ok: false, status: 503, text: async () => '' };
    };
    const result = await run.giveBundle(NAME, 'window.gameStarted = true;');
    assert.deepEqual(downloads, [ORIGINAL_ADDRESS]);
    assert.deepEqual(result.scripts, [{ src: ORIGINAL_ADDRESS }]);
    assert.equal(run.page.__kaspInjector.original, true);
});
