// Small plain helpers, imported by name by the files of either world (audit F-126: each was written in three files or more). Nothing here
// runs by itself.

export function element(tag: string, className: string, text?: string): HTMLElement {
    const made = document.createElement(tag);
    made.className = className;
    if (text !== undefined) made.textContent = text;
    return made;
}

// a key pressed there is text being typed
export function isTypingTarget(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA'].includes(target.tagName));
}

// a pop-up of the game stands over the screen: they are boxes of #modal-root, there only while they show
export function gamePopUp(): boolean {
    return document.getElementById('modal-root')?.hasChildNodes() ?? false;
}

// a saved or downloaded value that is a plain object, not a list
export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
