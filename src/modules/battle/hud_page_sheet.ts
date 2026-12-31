// The battle screen's parts that are elements of the game's page (build-plan 52e): puts the player's style sheet for them on the page, once,
// when the game loads. The sheet itself is made in src/hud_page.ts, from what the editor's page saved (hud_editor.ts).
// Nothing changed, or the editor switched off: nothing is put on the page. In a battle no code of ours runs for them.
// With a full theme (build-plan 52h) its colours and frames are in the same sheet. Where its files are is written on the page by the extension's own
// world, which starts after this file: so the sheet is made once the page is read, still long before a battle.
import { HUD_KEY, HUD_SWITCH, readHudChoices } from '../../hud_choices';
import { HUD_THEME_MARK, hudSheet } from '../../hud_page';
import type { HudPaint } from '../../hud_page';
import { colouredChoices, hudThemeOn, themedChoices } from '../../hud_theme_choices';
import { startBox } from '../core/box';

startBox('hud-page-sheet', (box) => {
    'use strict';

    const SVG = 'http://www.w3.org/2000/svg';
    const drawing = (tag: string, about: Readonly<Record<string, string>>): SVGElement => {
        const made = document.createElementNS(SVG, tag);
        for (const [name, value] of Object.entries(about)) made.setAttribute(name, value);
        return made;
    };

    // one colour in the shape of the picture it is put on
    function filter({ id, colour, solid }: HudPaint): SVGElement {
        const made = drawing('filter', { id, x: '0', y: '0', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' });
        made.append(drawing('feFlood', { 'flood-color': colour, 'flood-opacity': String(solid) }), drawing('feComposite', { in2: 'SourceAlpha', operator: 'in' }));
        return made;
    }

    function put(): void {
        const saved = readHudChoices(window.__kaspPage?.choice(HUD_KEY) ?? null);
        const theme = hudThemeOn(document.documentElement, saved);
        // (the translation buttons beside the chat box stand in the theme's frame: chat_translation.ts)
        if (theme !== null) document.documentElement.setAttribute(HUD_THEME_MARK, theme.name);
        const sheet = theme === null ? hudSheet(colouredChoices(saved)) : hudSheet(themedChoices(saved, theme), theme.folder);
        if (sheet === null) return;
        const style = document.createElement('style');
        style.id = 'kasp-hud-sheet';
        style.textContent = sheet.rules.join('\n');
        document.documentElement.append(style);
        if (sheet.paints.length === 0) return;
        // (an element with no size, and not `display: none`: a filter in one of those paints nothing)
        const paints = drawing('svg', { id: 'kasp-hud-paints', width: '0', height: '0', 'aria-hidden': 'true', style: 'position: absolute' });
        paints.append(...sheet.paints.map(filter));
        document.documentElement.append(paints);
    }

    if (!(window.__kaspPage?.isOn(HUD_SWITCH) ?? true)) return;
    if (document.readyState === 'loading') box.listen(document, 'DOMContentLoaded', put, { once: true });
    else put();
});
