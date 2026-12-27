// Extension-world helper: the parts of the augment info box, drawn after the wiki's augment page, that the box itself (augments.ts: the
// battle tab's, and the garage's left panel) and its copy in the battle tab colours editor (battle_tab_editor.ts) share. It runs in its
// caller's feature box. What a status effect in the text looks like is the caller's: the real box draws its picture, the copy only its
// name.
import { element } from '../../dom';

// A number with its sign or comparison ("+25%", "<=25%"), so values stand out the way they do on the wiki.
const NUMBER_PATTERN = /([<>≤≥]?[+\-−]?\d+(?:[.,]\d+)?%?)/;
const FRAME_RANKS: ReadonlySet<string> = new Set(['rare', 'epic', 'legendary', 'exotic']);
// The game has no exotic container, so that rank shows none.
const CONTAINER_RANKS: ReadonlySet<string> = new Set(['rare', 'epic', 'legendary']);

// a picture of extension/icons/
export function icon(className: string, path: string): HTMLImageElement {
    const image = document.createElement('img');
    image.className = className;
    image.alt = '';
    image.src = chrome.runtime.getURL(`icons/${path}`);
    return image;
}

export function appendNumbers(parent: HTMLElement, text: string): void {
    // split() with one capture group puts the numbers at the odd positions.
    text.split(NUMBER_PATTERN).forEach((part, index) => {
        if (part === '') return;
        parent.append(index % 2 === 1 ? element('span', 'kasp-spec-num', part) : document.createTextNode(part));
    });
}

// The advantages or the disadvantages: the heading with its sign, and a line each, which fill draws.
export function specColumn(kind: 'positive' | 'negative', heading: string, lines: readonly string[], fill: (item: HTMLElement, line: string) => void): HTMLElement {
    const column = element('div', `kasp-spec-col kasp-spec-${kind}`);
    const title = element('div', 'kasp-spec-heading');
    title.append(icon('kasp-spec-sign', kind === 'positive' ? 'corners/advantages.svg' : 'corners/disadvantages.svg'), heading);
    const list = element('ul', 'kasp-spec-lines');
    for (const line of lines) {
        const item = element('li', 'kasp-spec-line');
        fill(item, line);
        list.append(item);
    }
    column.append(title, list);
    return column;
}

// The corner ornaments and the container icon that go with the augment's rank.
export function specDecorations(rarity: string | null): HTMLElement[] {
    const decorations: HTMLElement[] = [];
    if (rarity !== null && FRAME_RANKS.has(rarity)) {
        decorations.push(icon('kasp-spec-corner-start', `corners/corner_${rarity}.svg`));
        decorations.push(icon('kasp-spec-corner-end', `corners/corner_${rarity}.svg`));
    }
    if (rarity !== null && CONTAINER_RANKS.has(rarity)) {
        decorations.push(icon('kasp-spec-container', `containers/${rarity}_container.svg`));
    }
    return decorations;
}
