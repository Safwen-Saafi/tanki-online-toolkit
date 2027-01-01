// Isolated-world content script. Keeps the worn skins shown on the garage's tiles and its main screen: the game draws every turret and
// hull there in its plain picture, so the worn skin's picture is put over it. Which picture goes over which one comes from the game
// through worn_skins.ts (the page's world); nothing is saved. Its switch in the extension's settings tab applies at once.
// It runs in a feature box (core/box.ts): switched off, the painted skins go, as with its switch off.
import { isRecord } from '../../dom';
import { GAME_CLASS, dot } from '../../game_classes';
import { startBox } from '../core/box';
import { kaspMessages } from '../core/messages';
import { kaspSwitches } from '../core/switches';

startBox('garage-skins', (box) => {
    'use strict';

    const SWITCH_KEY = 'kasp_garageskins';

    // Every place that shows an item's picture: a tile's own picture, any other picture on a tile, the main screen's previews.
    const PICTURE_PLACES = [dot(GAME_CLASS.itemImage), '.garage-item img', dot(GAME_CLASS.itemPreview)];

    // The addresses come by a message any script of the page could post, and end up inside a CSS url("...") and an attribute
    // selector, so anything but a plain game image address is refused.
    const SAFE_ART_URL = /^https:\/\/[a-z0-9.-]+\.tankionline\.com\/[A-Za-z0-9/_.-]+\.webp$/;
    const isSafeUrl = (value: unknown): value is string => typeof value === 'string' && SAFE_ART_URL.test(value);

    // What this file saved before the game was asked (build-plan 54): one list for every account, read by nothing now.
    try {
        for (const old of ['kasp_equipped_skins', 'kasp_base_images', 'kasp_skin_art']) localStorage.removeItem(old);
    } catch {
        // a storage that cannot be reached holds nothing of ours
    }

    const sheet = document.createElement('style');
    sheet.id = 'kasp-garage-skins';

    let worn: readonly KaspWornSkin[] = [];
    let switchedOn = kaspSwitches.isOn(SWITCH_KEY);

    function paint(skins: readonly KaspWornSkin[]): void {
        const rules = skins
            .map(({ plain, skin }) => {
                const pictures = PICTURE_PLACES.map((place) => `${place}[src="${plain}"]`).join(', ');
                return `${pictures} { content: url("${skin}") !important; object-fit: contain !important; pointer-events: none !important; }`;
            })
            .join('\n');
        if (!sheet.isConnected) document.head.append(sheet);
        if (sheet.textContent !== rules) sheet.textContent = rules;
    }

    kaspMessages.on('kasp:worn-skins', box.guard((data) => {
        const { skins } = data;
        if (!Array.isArray(skins)) return;
        worn = skins.filter((one: unknown): one is KaspWornSkin => isRecord(one) && isSafeUrl(one['plain']) && isSafeUrl(one['skin']));
        if (switchedOn) paint(worn);
    }));

    // Off, what was painted goes at once, on any screen; the skins are still followed, so on again shows the right ones.
    kaspSwitches.onChange(SWITCH_KEY, box.guard((on: boolean) => {
        switchedOn = on;
        paint(on ? worn : []);
    }));
    box.onOff(() => paint([]));
});
