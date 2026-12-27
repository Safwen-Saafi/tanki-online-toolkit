// Small plain helpers, imported by name by the files of either world (audit F-126: each was written in three files or more). Nothing here
// runs by itself.

export function element(tag: string, className: string, text?: string): HTMLElement {
    const made = document.createElement(tag);
    made.className = className;
    if (text !== undefined) made.textContent = text;
    return made;
}

// a saved or downloaded value that is a plain object, not a list
export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
