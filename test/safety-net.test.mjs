// The safety net (loadBundle in src/injector.ts): the edited game code starts with a mark line, and a browser runs none of a script
// that does not compile. So when the mark has not run once the script is added, our edits broke the game's code, and the game is
// started from its original file instead of a black screen. These tests run tiny made-up game files for real in the stand-in page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './page.mjs';

const MARK = 'window.__kaspGameRan=1;\n';
const NAME = 'main.5afe7e57.js';
const ADDRESS = `https://s.eu.tankionline.com/static/js/${NAME}`;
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
});

test('a game file our edits break starts from its original file, without our page marks', async () => {
    // "#!" is only allowed at the very start of a file: the original compiles, the edited copy (mark line first) does not.
    const game = '#!game\nwindow.gameStarted = true;';
    const { run, result } = await startGame(game, ({ page }) => {
        page.document.documentElement.setAttribute('data-kasp-showroom-floor', '');
        page.document.documentElement.setAttribute('data-kasp-lobby', '');
    });
    assert.deepEqual(result.scripts, [{ text: MARK + game }, { src: ADDRESS }]);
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
