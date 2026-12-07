// Far shot files (src/injector.ts): the game's getter of each far shot sound hands its sound resource to window.__kaspFarSound,
// which reads the resource's id from the text of its info object and turns it into the address numbers of the file. A wrong
// number leaves the far shot with the loud near sound or the game's own, with no error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './page.mjs';

// The four far files the owner's console named in a real battle (2026-12-07), with the ids the game gives them.
const FAR_FILES = [
    { weapon: 'gauss', id: '1558432937819', numbers: '552/154727/167/133' },
    { weapon: 'gauss', id: '1558432976506', numbers: '552/154730/16/172' },
    { weapon: 'gauss', id: '1558432982667', numbers: '552/154730/46/213' },
    { weapon: 'magnum', id: '500382610', numbers: '0/16723/73/222' },
];

// A game sound resource as the getter hands it: other fields, and its info object, whose text names the id.
function resource(id) {
    return {
        g91_1: 1.5,
        x83_1: { state: 'loaded' },
        w83_1: { toString: () => `ResourceInfo(type=SOUND, subType=41, id=${id}, version=31345722114416, isLazy=false)` },
    };
}

const named = (run) => run.lines.log.filter((line) => line.includes('far shot file of the'));

test('each far file is named by the address numbers the game builds from its id', async () => {
    const run = await openPage();
    for (const file of FAR_FILES) run.page.__kaspFarSound(file.weapon, resource(file.id));
    assert.deepEqual(
        named(run).map((line) => line.slice(line.indexOf('far shot'))),
        FAR_FILES.map((file) => `far shot file of the ${file.weapon}: ${file.numbers}`),
    );
});

test('a far file is named once, however often the game reads it', async () => {
    const run = await openPage();
    const same = resource(FAR_FILES[0].id);
    run.page.__kaspFarSound('gauss', same);
    run.page.__kaspFarSound('gauss', same);
    run.page.__kaspFarSound('gauss', resource(FAR_FILES[0].id));
    assert.equal(named(run).length, 1);
});

test('a resource with no readable id names nothing, warns once and never throws into the game', async () => {
    const run = await openPage();
    const broken = [
        { w83_1: { toString: () => 'ResourceInfo(type=SOUND, subType=41, version=1, isLazy=false)' } },
        { w83_1: { toString: () => 'ResourceInfo(type=SOUND, subType=41, id=-5, version=1, isLazy=false)' } },
        { w83_1: { toString: () => { throw new Error('no text'); } } },
        { name: 'no info at all' },
    ];
    for (const value of [...broken, null, undefined, 'text', 42]) assert.doesNotThrow(() => run.page.__kaspFarSound('gauss', value));
    assert.equal(named(run).length, 0);
    assert.equal(run.lines.warn.filter((line) => line.includes('far shot sound')).length, 1);
});
