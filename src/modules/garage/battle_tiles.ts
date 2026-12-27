// MAIN-world content script: in a battle, a number on the garage's own Turrets and Protection tiles (build-plan 49d, the owner's
// approved pictures of blueprint/reference/combo-ideas/recommended-prots.html). A turret: how many enemies are protected against it.
// A protection: how many enemies use the turret it stops, and their kills. The game calls window.__kaspGarageTile each time it draws
// a tile (the injector's patchGarageTiles); the item's id is kept on the tile. page_marks.ts tells each change of the garage's lit
// tab: when Turrets or Protection opens the battle is read once (combos.ts, tileNumbers) and the numbers stay until it opens again.
// The game lights the tab before it draws the screen or after, so a tile takes its number at both moments. No timer, no watcher.
// The numbers go with the Combo manager switch: without its hook the game never calls and there is nothing to read.
import { startBox } from '../core/box';
import { onScreen } from '../core/page_marks';
import { kaspComboService } from './combos';
import type { KaspTileNumber } from './combos';

startBox('battle-tiles', (feature) => {
    'use strict';

    const service = kaspComboService;
    if (service === undefined) return;

    const ID = 'data-kasp-item';
    const BADGE = 'kasp-tile-number';
    // the garage bar's tabs by place (page_marks.ts): 0 Turrets, 4 Protection
    const TABS: readonly (string | null)[] = ['0', '4'];

    let numbers: ReadonlyMap<string, KaspTileNumber> | null = null;

    // the Russian word is short: the whole one runs into the tile's upgrade arrow
    function kills(n: number): string {
        if (window.__kaspPage?.language() === 'RU') return `${n} уб.`;
        return `${n} ${n === 1 ? 'kill' : 'kills'}`;
    }

    function lookOf(number: KaspTileNumber): { readonly cls: string; readonly words: string } {
        if (number.kind === 'shield') {
            const { shield } = number;
            return { cls: `kasp-tile-shield kasp-tile-${shield === 0 ? 'green' : shield < 3 ? 'yellow' : 'red'}`, words: String(shield) };
        }
        if (number.users === 0) return { cls: 'kasp-tile-users kasp-tile-grey', words: '×0' };
        return { cls: `kasp-tile-users kasp-tile-${number.best ? 'green' : 'white'}`, words: `×${number.users} · ${kills(number.kills)}` };
    }

    // the tile's number put in, changed or taken away; it is the tile's last child, after the game's own
    function draw(tile: Element): void {
        const had = Array.from(tile.children).find((child) => child.classList.contains(BADGE));
        const number = numbers?.get(tile.getAttribute(ID) ?? '');
        if (number === undefined) {
            had?.remove();
            return;
        }
        const badge = had ?? tile.appendChild(document.createElement('span'));
        const { cls, words } = lookOf(number);
        badge.className = `${BADGE} ${cls}`;
        badge.textContent = words;
    }

    const drawAll = (): void => {
        for (const tile of document.querySelectorAll(`[${ID}]`)) draw(tile);
    };

    window.__kaspGarageTile = feature.guard((tile: Element, id: string) => {
        tile.setAttribute(ID, id);
        draw(tile);
    });

    onScreen(
        'garage-tab',
        feature.guard((tab: string | null) => {
            const had = numbers !== null;
            numbers = TABS.includes(tab) ? service.tileNumbers() : null;
            if (had || numbers !== null) drawAll();
        }),
    );

    feature.onOff(() => {
        numbers = null;
        drawAll();
    });
});
