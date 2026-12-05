// The kill line reader (window.__kaspSendKill in src/injector.ts): the game prints each kill as text, and the kill sounds read
// who killed whom from it. If the game's text changes, kill sounds stop without an error, so the reading is checked here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './page.mjs';

// One player in the game's own form, as src/injector.ts writes it in its comment.
const label = ({ userId, uid, clanTag, team }) =>
    `UserLabelData(userId=${userId}, uid=${uid}, rank=31, hasPremium=false, clanTag=${clanTag}, teamRelation=${team})`;

const killLine = (killer, victim, { damageType = 'SMOKY', critical = false, kind = 'KILL' } = {}) =>
    `TankDestroyActionLog(userLabelData=${label(killer)}, destroyedUserLabelData=${label(victim)}, damageType=${damageType}, isCritical=${critical}, type=${kind})`;

const kills = (run) => run.posted.filter((message) => message.type === 'kasp:kill');
const notUnderstood = (run) => run.lines.warn.filter((line) => line.includes('a kill event was not understood'));

test('a kill line posts the killer and the victim, not swapped', async () => {
    const run = await openPage();
    const killer = { userId: 101, uid: 'Tanker_one', clanTag: 'null', team: 'ALLY' };
    const victim = { userId: 202, uid: 'x-Big.Boss', clanTag: 'WOLF', team: 'ENEMY' };
    run.page.__kaspSendKill('TankDestroyActionLog', killLine(killer, victim, { damageType: 'RAILGUN', critical: true }));
    assert.deepEqual(kills(run), [
        {
            type: 'kasp:kill',
            detail: {
                killer: { userId: '101', uid: 'Tanker_one', clanTag: null, teamRelation: 'ALLY' },
                victim: { userId: '202', uid: 'x-Big.Boss', clanTag: 'WOLF', teamRelation: 'ENEMY' },
                damageType: 'RAILGUN',
                critical: true,
                kind: 'KILL',
            },
        },
    ]);
});

test('a line it does not understand posts nothing and warns only once', async () => {
    const run = await openPage();
    run.page.__kaspSendKill('TankDestroyActionLog', 'TankDestroyActionLog(somethingNew=1)');
    run.page.__kaspSendKill('TankDestroyActionLog', 'TankDestroyActionLog(somethingNew=2)');
    assert.deepEqual(kills(run), []);
    assert.equal(notUnderstood(run).length, 1);
});

test('a value that cannot be read posts nothing and throws nothing into the game', async () => {
    const run = await openPage();
    const broken = {
        toString() {
            throw new Error('cannot be turned into text');
        },
    };
    assert.doesNotThrow(() => run.page.__kaspSendKill('TankDestroyActionLog', broken));
    assert.deepEqual(kills(run), []);
});
