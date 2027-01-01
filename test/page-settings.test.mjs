// The page world's reader of the saved settings (window.__kaspPage in src/injector.ts): every page script reads its switches,
// picks and volumes through it, so a wrong rule here turns features on or off quietly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './page.mjs';

const settingsWith = async (storage) => (await openPage(storage)).page.__kaspPage;

test('a switch is on with no key or any text but 0, and off at 0', async () => {
    assert.equal((await settingsWith({})).isOn('kasp_killsounds'), true);
    assert.equal((await settingsWith({ kasp_killsounds: '0' })).isOn('kasp_killsounds'), false);
    assert.equal((await settingsWith({ kasp_killsounds: '1' })).isOn('kasp_killsounds'), true);
    assert.equal((await settingsWith({ kasp_killsounds: 'off' })).isOn('kasp_killsounds'), true);
});

test('an off-by-default switch is on only at 1', async () => {
    assert.equal((await settingsWith({})).isOn('kasp_lobbybanners'), false);
    assert.equal((await settingsWith({ kasp_lobbybanners: '1' })).isOn('kasp_lobbybanners'), true);
    assert.equal((await settingsWith({ kasp_lobbybanners: '0' })).isOn('kasp_lobbybanners'), false);
    assert.equal((await settingsWith({ kasp_lobbybanners: 'yes' })).isOn('kasp_lobbybanners'), false);
});

test('a storage that cannot be read leaves every switch at its default', async () => {
    const settings = await settingsWith('throws');
    assert.equal(settings.isOn('kasp_killsounds'), true);
    assert.equal(settings.isOn('kasp_lobbybanners'), false);
    assert.equal(settings.choice('kasp_theme'), null);
    assert.equal(settings.volume('kasp_lobby_volume'), 1);
});

test('a choice is the saved text, or null with no key', async () => {
    assert.equal((await settingsWith({ kasp_theme: 'pink' })).choice('kasp_theme'), 'pink');
    assert.equal((await settingsWith({})).choice('kasp_theme'), null);
});

test('the account is the number the game sent last, and none before the login and after a logout', async () => {
    const { page } = await openPage();
    assert.equal(page.__kaspPage.account(), '');
    page.__kaspSendUserId({ u: '100200300' }, 'u');
    assert.equal(page.__kaspPage.account(), '100200300');
    page.__kaspSendUserId({ u: '7' }, 'u');
    assert.equal(page.__kaspPage.account(), '7');
    page.__kaspSendUserId({ u: null }, 'u');
    assert.equal(page.__kaspPage.account(), '');
});

test('a volume is the square of its share, kept between 0 and 1', async () => {
    const volumeAt = async (saved) => (await settingsWith(saved === undefined ? {} : { kasp_lobby_volume: saved })).volume('kasp_lobby_volume');
    assert.equal(await volumeAt(undefined), 1);
    assert.equal(await volumeAt('100'), 1);
    assert.equal(await volumeAt('50'), 0.25);
    assert.equal(await volumeAt('0'), 0);
    assert.equal(await volumeAt('150'), 1);
    assert.equal(await volumeAt('-20'), 0);
    assert.equal(await volumeAt('loud'), 1);
});
