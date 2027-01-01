// MAIN-world content script: the skins the account that plays wears, read from the game (build-plan 54). The game's garage knows the
// worn skin of every turret and hull the account owns, worn on the tank or not (proven on two accounts, 2027-01-01), while its tiles
// show each one's plain picture. So nothing is saved: garage_skins.ts (the other world) is told which picture goes over which one, and
// another account, or a skin put on from another PC, is right by itself. Read when the garage opens and after the game made a turret
// or hull anew (an equip, a combo, the garage coming in), never on a clock. It does not hang on the Combo manager's switch.
import { startBox } from '../core/box';
import { onScreen } from '../core/page_marks';
import { garageState, idOf, pictureOf, readGarage, skinLook } from './game_garage';
import type { Garage } from './game_garage';
import { text } from './game_objects';

// Posted each time the list changes; garage_skins.ts paints it.
interface KaspWornSkinsMessage {
    readonly type: 'kasp:worn-skins';
    readonly skins: readonly KaspWornSkin[];
}

const WITH_SKINS: ReadonlySet<string> = new Set(['WEAPON', 'ARMOR']);

// For each owned turret and hull in a skin: its plain picture and the skin's. All its Mk levels share one plain picture and one skin.
// Standard is a skin of the game's too, one that nobody owns, so it gives nothing and the plain picture stays.
export function wornSkins(g: Garage): readonly KaspWornSkin[] {
    const n = g.names;
    const worn = new Map<string, string>();
    for (const item of g.items) {
        if (item[n.owned] !== true || !WITH_SKINS.has(text(item[n.category]))) continue;
        const skinId = text(item[n.mountedSkin]);
        const plain = pictureOf(item[n.preview], n.url);
        if (plain === null || skinId === idOf(g, item) || g.byId.get(skinId)?.[n.owned] !== true) continue;
        const look = skinLook(g, skinId);
        if (look !== null && look !== plain) worn.set(plain, look);
    }
    return [...worn].map(([plain, skin]) => ({ plain, skin }));
}

startBox('worn-skins', (box) => {
    'use strict';

    // the game makes its items one by one: read once, this long after the first of them
    const AFTER_MS = 60;
    // the items come before the game says its garage is loaded; asked again until then, this long at most
    const WAIT_MS = 30000;

    let timer: number | undefined;
    let until = 0;
    let said = '';

    function send(skins: readonly KaspWornSkin[]): void {
        const message: KaspWornSkinsMessage = { type: 'kasp:worn-skins', skins };
        window.postMessage(message, window.location.origin);
    }

    function tell(): void {
        const g = readGarage();
        if (g === null) return;
        const skins = wornSkins(g);
        const now = JSON.stringify(skins);
        if (now === said) return;
        said = now;
        send(skins);
    }

    function later(): void {
        timer ??= box.timeout(() => {
            timer = undefined;
            if (garageState() !== null) tell();
            else if (performance.now() < until) later();
        }, AFTER_MS);
    }

    // called by the game's code each time it makes a turret or hull (the injector's __kaspSendGarageItem)
    window.__kaspGarageChanged = box.guard(() => {
        until = performance.now() + WAIT_MS;
        later();
    });

    // the reader gone off after errors: the painted skins go with it, or one put on later would never show
    box.onOff(() => send([]));

    let open = false;
    onScreen(
        'garage-tab',
        box.guard((tab: string | null) => {
            if (tab !== null && !open) tell();
            open = tab !== null;
        }),
    );
});
