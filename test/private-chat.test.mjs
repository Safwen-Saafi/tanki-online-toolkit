// The lobby chat's private talks (src/private_chat.ts and its hook, build-plan 45b): the keeping is run alone on made-up messages
// in the game's shape (bundled with esbuild, nothing written); the hook is checked on the saved game file (skipped with none saved,
// as on GitHub's machines).
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

let chat;
let code;
let starts = 0;

before(async () => {
    const built = await build({ entryPoints: [path.join(ROOT, 'src/private_chat.ts')], bundle: true, format: 'esm', write: false });
    code = built.outputFiles[0].text;
});

// a fresh start of the file for each test: Node keeps one copy per address, so each start gets its own last line
beforeEach(async () => {
    chat = await import(`data:text/javascript;base64,${Buffer.from(`${code}\n// start ${++starts}`).toString('base64')}`);
});

const FIELDS = { mode: 'm', id: 'i', source: 's', target: 't', time: 'tp', uid: 'u', list: { iterator: 'it', hasNext: 'has', next: 'nx', add: 'ad' } };
// a list in the game's shape: iterator(), hasNext(), next(), add(item)
const gameList = (items = []) => ({
    items,
    it() { let at = 0; return { has: () => at < items.length, nx: () => items[at++] }; },
    ad(item) { items.push(item); },
});
const OWN = '3074457415728181208';
// the game's Long and enum print as their number and their name
const long = (text) => ({ toString: () => text });
const mode = (name) => ({ toString: () => name });
const user = (name, id) => ({ a: long(id), u() { return name; } });
const ME = user('me', OWN);
let next = 1;
const message = (kind, from, to) => ({ m: mode(kind), i: long(String(next++)), s: from, t: to });

test('a private message from a player opens his talk with one unread', () => {
    const talk = chat.keep(message('PRIVATE', user('Hozmi', '7'), ME), FIELDS, OWN);
    assert.equal(talk.partner, 'Hozmi');
    assert.equal(talk.unread, 1);
    assert.equal(talk.messages.length, 1);
});

test('a private message from the history loaded at start is kept but not counted unread', () => {
    const old = { ...message('PRIVATE', user('Hozmi', '7'), ME), tp: 3600 };
    const talk = chat.keep(old, FIELDS, OWN);
    assert.equal(talk.messages.length, 1);
    assert.equal(talk.unread, 0);
    assert.equal(chat.keep({ ...message('PRIVATE', user('Hozmi', '7'), ME), tp: 2 }, FIELDS, OWN).unread, 1);
});

test("the player's own private message goes in the other player's talk, unread unchanged", () => {
    chat.keep(message('PRIVATE', user('Hozmi', '7'), ME), FIELDS, OWN);
    const talk = chat.keep(message('PRIVATE', ME, user('Hozmi', '7')), FIELDS, OWN);
    assert.equal(talk.partner, 'Hozmi');
    assert.equal(talk.messages.length, 2);
    assert.equal(talk.unread, 1);
});

test('public and addressed messages are not kept', () => {
    assert.equal(chat.keep(message('PUBLIC_TO_ALL', user('A', '1'), null), FIELDS, OWN), null);
    assert.equal(chat.keep(message('PUBLIC_ADDRESSED', user('A', '1'), ME), FIELDS, OWN), null);
    assert.equal(chat.talks.size, 0);
});

test('the same message taken in twice (a channel loaded again) is kept once', () => {
    const once = message('PRIVATE', user('Nyssa', '9'), ME);
    chat.keep(once, FIELDS, OWN);
    assert.equal(chat.keep(once, FIELDS, OWN), null);
    assert.equal(chat.talks.get('Nyssa').messages.length, 1);
});

test('the talk the chat draws is read: its count goes, the others keep theirs', () => {
    chat.setListMaker(() => gameList());
    chat.keep(message('PRIVATE', user('Nyssa', '9'), ME), FIELDS, OWN);
    chat.keep(message('PRIVATE', user('Hozmi', '7'), ME), FIELDS, OWN);
    chat.setView('Nyssa');
    assert.equal(chat.talks.get('Nyssa').unread, 1, 'not read until the chat draws it (it may be closed)');
    chat.listFor(gameList(), false, FIELDS);
    assert.equal(chat.talks.get('Nyssa').unread, 0);
    assert.equal(chat.talks.get('Hozmi').unread, 1);
});

test('talks come newest first, and without the own id nothing is kept', () => {
    chat.keep(message('PRIVATE', user('Hozmi', '7'), ME), FIELDS, OWN);
    chat.keep(message('PRIVATE', user('Nyssa', '9'), ME), FIELDS, OWN);
    chat.keep(message('PRIVATE', user('Hozmi', '7'), ME), FIELDS, OWN);
    assert.deepEqual(chat.talksByLast().map((talk) => talk.partner), ['Hozmi', 'Nyssa']);
    assert.equal(chat.keep(message('PRIVATE', user('X', '5'), ME), FIELDS, ''), null);
});

test('a channel list loses its private messages; one with none comes back as the same list', () => {
    chat.setListMaker(() => gameList());
    const pub = message('PUBLIC_TO_ALL', user('A', '1'), null);
    const addressed = message('PUBLIC_ADDRESSED', user('B', '2'), ME);
    const secret = message('PRIVATE', user('C', '3'), ME);
    const mixed = gameList([pub, secret, addressed]);
    const shown = chat.withoutPrivate(mixed, FIELDS);
    assert.notEqual(shown, mixed);
    assert.deepEqual(shown.items, [pub, addressed]);
    const plain = gameList([pub, addressed]);
    assert.equal(chat.withoutPrivate(plain, FIELDS), plain);
    assert.equal(chat.withoutPrivate(mixed, FIELDS), shown, 'the same messages give the same list back');
    mixed.ad(message('PUBLIC_TO_ALL', user('D', '4'), null));
    assert.notEqual(chat.withoutPrivate(mixed, FIELDS), shown, 'a message added in place gives a new one');
});

test('the chat shows GENERAL without private, the picked talk in PRIVATE, and the clan chat as it is', () => {
    chat.setListMaker(() => gameList());
    const pub = message('PUBLIC_TO_ALL', user('A', '1'), null);
    const fromNyssa = message('PRIVATE', user('Nyssa', '9'), ME);
    const toNyssa = message('PRIVATE', ME, user('Nyssa', '9'));
    const fromHozmi = message('PRIVATE', user('Hozmi', '7'), ME);
    for (const each of [fromNyssa, toNyssa, fromHozmi]) chat.keep(each, FIELDS, OWN);
    const channel = gameList([pub, fromNyssa, toNyssa, fromHozmi]);
    assert.deepEqual(chat.listFor(channel, false, FIELDS).items, [pub]);
    chat.setView('Nyssa');
    const talk = chat.listFor(channel, false, FIELDS);
    assert.deepEqual(talk.items, [fromNyssa, toNyssa]);
    assert.equal(chat.listFor(channel, false, FIELDS), talk, 'the same list again while the talk has nothing new');
    assert.equal(chat.listFor(channel, true, FIELDS), channel);
    assert.equal(chat.inClan(), true);
});

test('PRIVATE with no talk yet is empty, and the first talk to come opens there', () => {
    chat.setListMaker(() => gameList());
    chat.setView('');
    assert.deepEqual(chat.listFor(gameList(), false, FIELDS).items, []);
    const first = message('PRIVATE', user('Nyssa', '9'), ME);
    chat.keep(first, FIELDS, OWN);
    assert.equal(chat.viewOf(), 'Nyssa');
    assert.deepEqual(chat.listFor(gameList(), false, FIELDS).items, [first]);
});

test('a change is told once, after the work at hand', async () => {
    let told = 0;
    chat.onChange(() => told++);
    chat.keep(message('PRIVATE', user('Nyssa', '9'), ME), FIELDS, OWN);
    chat.keep(message('PRIVATE', user('Hozmi', '7'), ME), FIELDS, OWN);
    chat.setView('Hozmi');
    assert.equal(told, 0);
    await Promise.resolve();
    assert.equal(told, 1);
    chat.onChange(() => {});
});

test("a message with no address goes to the picked talk's player, never in GENERAL or the clan chat", () => {
    chat.setListMaker(() => gameList());
    assert.equal(chat.sendTo(), null);
    chat.setView('');
    assert.equal(chat.sendTo(), null, 'PRIVATE with no talk yet');
    chat.setView('Nyssa');
    assert.equal(chat.sendTo(), 'Nyssa');
    assert.equal(chat.hidesAddress('Nyssa', mode('PRIVATE')), true);
    assert.equal(chat.hidesAddress('Nyssa', mode('PUBLIC_ADDRESSED')), false);
    assert.equal(chat.hidesAddress('Hozmi', mode('PRIVATE')), false);
    chat.listFor(gameList(), true, FIELDS);
    assert.equal(chat.sendTo(), null, 'the clan chat');
    assert.equal(chat.hidesAddress('Nyssa', mode('PRIVATE')), false);
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

async function patched(storage) {
    const page = await openPage(storage);
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    return run;
}

test('the hook goes into the new-messages loop once, with the lobby interface on', { skip }, async () => {
    const run = await patched({});
    assert.ok(run.hooked.includes('private-chat'), `private-chat did not go in: ${run.warnings.join('; ')}`);
    assert.equal(run.patchedCode.split('window.__kaspChatIn&&window.__kaspChatIn(').length, 2);
    assert.equal(run.patchedCode.split(',arguments[0]):').length, 2, 'the chat hands the store over');
});

test("the box's address hooks go in once each, with the lobby interface on", { skip }, async () => {
    const run = await patched({});
    assert.ok(run.hooked.includes('chat-address'), `chat-address did not go in: ${run.warnings.join('; ')}`);
    assert.equal(run.patchedCode.split('window.__kaspChatTo&&window.__kaspChatTo()').length, 2);
    assert.equal(run.patchedCode.split('window.__kaspChatHide&&window.__kaspChatHide(').length, 2);
});

test('with the lobby interface off no hook goes in', { skip }, async () => {
    const run = await patched({ kasp_lobbyui: '0' });
    assert.ok(!run.hooked.includes('private-chat'));
    assert.ok(!run.patchedCode.includes('__kaspChatIn'));
    assert.ok(!run.hooked.includes('chat-address'));
    assert.ok(!run.patchedCode.includes('__kaspChatTo'));
});
