// The two team colours on the battle screen editor's page (the owner's wish, 2026-12-29; hud_editor.ts): one for the allies and one for the
// enemies, for everything in battle that shows a side, so they are on no part's card but in a tab of their own, whose box is under the bar in
// the place of the list of parts. The page's drawings take them from the variables that hud_editor.ts writes on the photo; what no part shows
// (the signs over the map, the names over the tanks) has samples there (drawScene in hud_editor_drawings.ts).
import { element } from '../../dom';
import { HUD_SIDES, HUD_SIDE_NAMES, sideColour } from '../../hud_choices';
import type { KaspBox } from '../core/box';
import { hudButton } from './hud_editor_card';
import { withColour, withPart } from './hud_editor_sums';
import type { HudDraft } from './hud_editor_sums';
import { texts } from './hud_editor_texts';

export interface HudTeams {
    readonly box: HTMLElement;
    readonly show: (draft: HudDraft) => void;
}

// `now`: the draft as it is; `change` and `released` as the card's (hud_editor_card.ts)
export function hudTeams(feature: KaspBox, now: () => HudDraft | null, change: (next: HudDraft, from?: HTMLInputElement) => void, released: () => void): HudTeams {
    const box = element('div', 'kasp-hud-teams');
    box.hidden = true;
    const rows = HUD_SIDE_NAMES.map((side) => {
        const made = document.createElement('input');
        made.type = 'color';
        feature.onElement(made, 'input', () => {
            const draft = now();
            // (the game's own colour is no change)
            if (draft !== null) change(withColour(draft, 'teams', side, made.value === HUD_SIDES[side] ? undefined : made.value), made);
        });
        feature.onElement(made, 'change', released);
        const row = element('label', '');
        row.append(made, element('span', '', texts().sides[side]));
        return { side, made, row };
    });
    const both = element('div', 'kasp-hud-sides');
    both.append(...rows.map(({ row }) => row));
    const back = hudButton(feature, 'kasp-hud-small', texts().back, () => {
        const draft = now();
        if (draft !== null) change(withPart(draft, 'teams', { colours: undefined }));
    });
    box.append(both, element('p', '', texts().teamsNote), element('p', '', texts().drawnNote), back);
    return {
        box,
        show: (draft) => {
            for (const { side, made } of rows) made.value = sideColour(draft.choices, side) ?? HUD_SIDES[side];
            back.disabled = !draft.choices.has('teams');
        },
    };
}
