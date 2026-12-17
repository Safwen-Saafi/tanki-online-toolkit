// The lobby chat's message times (build-plan 45a): the injector turns on the game's own time display (showDate) for every chat
// channel, where the game turns it on only for the clan chat. Checked on the saved game file (skipped with none saved, as on
// GitHub's machines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

async function patched(storage) {
    const page = await openPage(storage);
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    return run;
}

// How the chat window's state is made: [the clan chat test, the showDate value, the showClan value], or null when not found once.
function stateMade(code) {
    const name = /[\w$]+\(([\w$]+)\)\.toString=function\(\)\{return"State\(clanChatOpened="/.exec(code)[1].replace(/\$/g, '\\$');
    const made = [...code.matchAll(new RegExp(`return new ${name}\\(([\\w$]+),(?:window\\.__kaspLobbyChatList\\?window\\.__kaspLobbyChatList\\.call\\(this,[\\w$]+,[\\w$]+,arguments\\[0\\]\\):)?[\\w$]+,(!?[\\w$]+),(!?[\\w$]+),`, 'g'))];
    return made.length === 1 ? made[0].slice(1) : null;
}

test('every chat channel is made with showDate on', { skip }, async () => {
    const run = await patched({});
    // the game's own file sets showDate from the clan chat test
    const [gameOpen, gameShowDate] = stateMade(fs.readFileSync(saved.file, 'utf8'));
    assert.equal(gameShowDate, gameOpen);
    assert.ok(run.hooked.some((hook) => hook.startsWith('chat-times')), `chat-times did not go in: ${run.warnings.join('; ')}`);
    const [open, showDate, showClan] = stateMade(run.patchedCode);
    assert.equal(showDate, '!0');
    assert.equal(showClan, `!${open}`);
});

test('the times go in beside every other edit, with a game colour and the owner-style settings on', { skip }, async () => {
    const run = await patched({ kasp_theme: 'purple', kasp_lobbybanners: '1', kasp_protectioncompact: '1', kasp_aimmark_shape: 'gunner' });
    assert.ok(run.hooked.some((hook) => hook.startsWith('chat-times')), `chat-times did not go in: ${run.warnings.join('; ')}`);
});
