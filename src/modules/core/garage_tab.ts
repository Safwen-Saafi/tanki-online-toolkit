// Isolated-world content script. Exports kaspGarageTab.read(), which says which tab of an item's
// garage screen is open. The Augments, Skins and Shot color tabs share one row of cards, so the tab is told
// apart by which menu item is active. The position is used, not the label, which changes with the language.

import { GAME_CLASS, dot, having } from '../../game_classes';

export type KaspGarageTab = "augments" | "skins" | "shot-color";

// Published by src/modules/core/garage_tab.ts; read() is null when no item tab menu is on screen.
interface KaspGarageTabReader {
    readonly read: () => KaspGarageTab | null;
}

export const kaspGarageTab: KaspGarageTabReader = (function () {
    'use strict';

    const TAB_ITEMS_SELECTOR = `${dot(GAME_CLASS.tabMenu)} ${dot(GAME_CLASS.menuItem)}`;
    const TABS: readonly KaspGarageTab[] = ['augments', 'skins', 'shot-color'];

    // Other screens (Friends and Request, for one) use the same two or three item menu, so it only counts inside the garage.
    const GARAGE_CONTAINER_SELECTOR = having(GAME_CLASS.garage);

    function read(): KaspGarageTab | null {
        const items = Array.from(document.querySelectorAll(TAB_ITEMS_SELECTOR));
        // The garage's top category bar uses the same classes with seven items, so only two or three are tabs.
        if (items.length < 2 || items.length > 3) return null;
        if (items[0]?.closest(GARAGE_CONTAINER_SELECTOR) == null) return null;
        const active = items.findIndex((item) => item.classList.contains('-activeMenu'));
        return TABS[active] ?? null;
    }

    return { read };
})();
