// The battle log action reader (window.__kaspSendAction in src/injector.ts): the game prints each action as text, and the change
// marker reads the player's nickname from it. A nickname of digits only must come through as it is, not the clan tag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './page.mjs';

const actionLine = ({ uid, clanTag, type = 'CHANGE_EQUIPMENT' }) =>
    `TankUserActionLog(userLabelData=UserLabelData(userId=-41209896, uid=${uid}, rank=31, hasPremium=false, clanTag=${clanTag}, teamRelation=ALLY), type=${type})`;

const actions = (run) => run.posted.filter((message) => message.type === 'kasp:useraction');

test('an action line posts the nickname and the action, a digits-only nickname included', async () => {
    const run = await openPage();
    run.page.__kaspSendAction('TankUserActionLog', actionLine({ uid: '2093', clanTag: 'TWIZY' }));
    run.page.__kaspSendAction('TankUserActionLog', actionLine({ uid: 'x-Big.Boss', clanTag: 'null' }));
    assert.deepEqual(actions(run), [
        { type: 'kasp:useraction', uid: '2093', action: 'CHANGE_EQUIPMENT' },
        { type: 'kasp:useraction', uid: 'x-Big.Boss', action: 'CHANGE_EQUIPMENT' },
    ]);
});

test('an action line it does not understand posts nothing and warns only once', async () => {
    const run = await openPage();
    run.page.__kaspSendAction('TankUserActionLog', 'TankUserActionLog(somethingNew=1)');
    run.page.__kaspSendAction('TankUserActionLog', 'TankUserActionLog(somethingNew=2)');
    assert.deepEqual(actions(run), []);
    assert.equal(run.lines.warn.filter((line) => line.includes('a battle log action was not understood')).length, 1);
});
