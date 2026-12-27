// MAIN-world content script: the garage main screen's Paints and Combos buttons (build-plan 38, the owner's place of 2026-12-07):
// two glass icon buttons one above the other, left of the GS block, placed by garage_buttons.css. A click sends the game the same
// two messages a main screen card sends (window.__kaspGarageOpen, the injector's garage-open hook), so the back arrow returns to
// the main screen. page_marks.ts hands over the garage's box while the main screen shows and null when it does not, from the frame
// check it already runs, so nothing here watches the page; a box the game draws anew is a new handover. Combos only while our
// Combos tab works. The Paints button carries the game's new dot (data-new) while the game has a new paint: the main screen's
// state function tells window.__kaspPaintsNew on every store change (the injector's patchGarageOpen), so nothing here asks.
import { startBox } from '../core/box';
import { onScreen } from '../core/page_marks';
import { addStatusLine } from '../core/status';

startBox('garage-buttons', (feature) => {
    'use strict';

    const EN = { paints: 'Paints', combos: 'Combos' };
    const RU = { paints: 'Краски', combos: 'Комбо' };
    let row: HTMLElement | null = null;
    let paints: HTMLElement | null = null;
    let paintsNew = false;

    // read when asked, not at start: the injector fills its hooks once the game's file is patched, after this file starts
    const hooks = (): readonly string[] => window.__kaspInjector?.hooks ?? [];
    addStatusLine(() => {
        const say = (state: string): string => `garage buttons (Paints, Combos): ${state}`;
        const edited = hooks().includes('garage-open');
        if (edited && window.__kaspGarageOpen !== undefined) return say('there');
        if (edited) return say("MISSING: the edit went into the game's code, but the game never ran it");
        if (!(window.__kaspPage?.isOn('kasp_showroom') ?? true)) return say('off (the switch "Showroom garage")');
        return say("MISSING: the edit did not go into the game's code");
    });

    window.__kaspPaintsNew = feature.guard((hasNew: boolean) => {
        if (hasNew === paintsNew) return;
        paintsNew = hasNew;
        paints?.toggleAttribute('data-new', hasNew);
    });

    function button(kind: 'paints' | 'combos', category: string, label: string): HTMLElement {
        const b = document.createElement('div');
        b.className = `kasp-gb kasp-gb-${kind}`;
        // icons only (the owner, 2026-12-07): the word stays as its name for screen readers; a plain div like the game's own buttons,
        // with no button role it could not keep (no focus, no keys: audit F-79)
        b.setAttribute('aria-label', label);
        feature.onElement(b, 'click', () => window.__kaspGarageOpen?.(category));
        return b;
    }

    function hide(): void {
        row?.remove();
        row = null;
        paints = null;
    }

    function show(box: Element | null): void {
        hide();
        if (box === null || window.__kaspGarageOpen === undefined || !hooks().includes('garage-open')) return;
        const words = window.__kaspPage?.language() === 'RU' ? RU : EN;
        row = document.createElement('div');
        row.id = 'kasp-garage-buttons';
        paints = button('paints', 'PAINT', words.paints);
        paints.toggleAttribute('data-new', paintsNew);
        row.append(paints);
        // Combos while our tab works: its label is '' when it is not in the game or its box has switched off (audit F-78)
        if (hooks().includes('combo-tab') && (window.__kaspCombosTab?.label() ?? '') !== '') row.append(button('combos', 'INVISIBLE', words.combos));
        box.append(row);
    }

    onScreen('garage-main', feature.guard(show));
    feature.onOff(hide);
});
