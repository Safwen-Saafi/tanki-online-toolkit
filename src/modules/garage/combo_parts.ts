// What the garage's Combos screen (combos_screen.ts) and the lobby's Combos window (lobby_combos.ts) both say and show (audit F-112,
// 2026-12-27): the words of the equip, the file and the code, and the small parts made from them, once. Each of the two keeps its own
// layout, its own words where they differ on purpose, and its own stylesheet, whose class names start with its own prefix.
import type { KaspBox } from '../core/box';
import { kaspGlide } from '../core/glide';
import type { KaspComboCodeAdd, KaspComboImport, KaspComboService } from './combos';

export type Words = Readonly<Record<string, string>>;
const EN: Words = {
    equip: 'Equip',
    equipping: 'Equipping...',
    wait: 'Wait',
    empty: 'No combos yet',
    noAccount: "Your combos can't be shown now",
    noAccountHint: "Your account can't be read. Your combos are safe, they are still saved in this browser.",
    sumApplied: 'changed',
    sumUnchanged: 'already on',
    sumSkipped: 'skipped',
    sumFailed: 'failed',
    busy: 'Still equipping the last one',
    missing: 'This combo is gone',
    selectTip: 'Select combos to export',
    export: 'Export',
    all: 'All',
    none: 'None',
    cancel: 'Cancel',
    selected: 'selected',
    fileAdded: 'added',
    fileKnown: 'already saved',
    fileBroken: 'broken, skipped',
    fileNothing: 'No combos in this file',
    'file-not-ours': 'This is not a combos file',
    'file-damaged': 'This file is damaged or was changed',
    'file-newer': 'This file is from a newer version of the extension',
    'file-too-big': 'This file is too big',
    'file-storage': 'The browser refused to save',
    'file-account': "Your account can't be read, so nothing was saved",
    copied: 'Code copied',
    copyFailed: 'The browser refused to copy',
    pasteHint: 'Paste a combo code here (Ctrl+V)',
    add: 'Add',
    codeAdded: 'Added: {name}',
    codeLeft: 'left out: {n} (not in your game)',
    'code-not-code': 'This is not a combo code',
    'code-broken': 'This code is broken',
    'code-newer': 'This code is from a newer version of the extension',
    'code-known': 'Already saved',
    'code-nothing': 'Nothing in this code is in your game',
    'code-storage': 'The browser refused to save',
    'code-account': "Your account can't be read, so nothing was saved",
};
const RU: Words = {
    equip: 'Установить',
    equipping: 'Устанавливаю...',
    wait: 'Жди',
    empty: 'Комбо пока нет',
    noAccount: 'Комбо сейчас не видно',
    noAccountHint: 'Не получилось узнать твой аккаунт. Комбо целы, они сохранены в браузере.',
    sumApplied: 'заменено',
    sumUnchanged: 'уже стоит',
    sumSkipped: 'пропущено',
    sumFailed: 'не вышло',
    busy: 'Ещё ставлю прошлое комбо',
    missing: 'Этого комбо больше нет',
    selectTip: 'Выбрать комбо для экспорта',
    export: 'Экспорт',
    all: 'Все',
    none: 'Снять все',
    cancel: 'Отмена',
    selected: 'выбрано',
    fileAdded: 'добавлено',
    fileKnown: 'уже есть',
    fileBroken: 'сломано, пропущено',
    fileNothing: 'В файле нет комбо',
    'file-not-ours': 'Это не файл с комбо',
    'file-damaged': 'Файл повреждён или изменён',
    'file-newer': 'Файл из более новой версии расширения',
    'file-too-big': 'Файл слишком большой',
    'file-storage': 'Браузер не дал сохранить',
    'file-account': 'Не получилось узнать твой аккаунт, комбо не сохранено',
    copied: 'Код скопирован',
    copyFailed: 'Браузер не дал скопировать',
    pasteHint: 'Вставь сюда код комбо (Ctrl+V)',
    add: 'Добавить',
    codeAdded: 'Добавлено: {name}',
    codeLeft: 'пропущено: {n} (нет в твоей игре)',
    'code-not-code': 'Это не код комбо',
    'code-broken': 'Код повреждён',
    'code-newer': 'Код из более новой версии расширения',
    'code-known': 'Уже сохранено',
    'code-nothing': 'Ничего из этого кода нет в твоей игре',
    'code-storage': 'Браузер не дал сохранить',
    'code-account': 'Не получилось узнать твой аккаунт, комбо не сохранено',
};

// the last Copy's or Add's words, shown in the equip summary's place
export interface CodeNote {
    readonly text: string;
    readonly ok: boolean;
}

export const russian = (): boolean => (window.__kaspPage?.language() ?? 'EN') === 'RU';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    if (cls !== undefined) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
}

interface ComboParts {
    readonly say: (key: string) => string;
    readonly picture: (address: string | null, cls?: string) => HTMLImageElement;
    readonly emptyCard: (accountKnown: boolean) => HTMLDivElement;
    readonly summary: (done: readonly KaspComboReportPart[], names: boolean) => HTMLDivElement | null;
    readonly fileSummary: (r: KaspComboImport) => HTMLDivElement;
    readonly codeWords: (r: KaspComboCodeAdd) => CodeNote;
    readonly copyCode: (service: KaspComboService, id: string) => Promise<CodeNote>;
    readonly pasteLine: (add: (text: string, button: HTMLButtonElement) => void, close: () => void) => HTMLDivElement;
    readonly coolDown: (button: HTMLButtonElement, seconds: number, over: () => void) => void;
    readonly wheel: (area: HTMLElement, list: HTMLElement, down: boolean, yields: boolean) => void;
}

export function comboParts(feature: KaspBox, prefix: 'kasp-cb' | 'kasp-lc', own: { readonly EN: Words; readonly RU: Words }): ComboParts {
    const words = { EN: { ...EN, ...own.EN }, RU: { ...RU, ...own.RU } };
    const say = (key: string): string => words[russian() ? 'RU' : 'EN'][key] ?? key;

    function picture(address: string | null, cls?: string): HTMLImageElement {
        const img = el('img', cls);
        img.alt = '';
        img.draggable = false;
        if (address !== null) img.src = address;
        feature.onElement(img, 'error', () => (img.style.visibility = 'hidden'));
        return img;
    }

    // no combos yet (owner 2026-12-03, the plain line was ugly): a card with the Combos icon in a round badge, a title and the hint;
    // with the account not known, that they are only out of sight (audit F-141)
    function emptyCard(accountKnown: boolean): HTMLDivElement {
        const card = el('div', `${prefix}-empty`);
        card.append(el('i'), el('b', undefined, say(accountKnown ? 'empty' : 'noAccount')), el('span', undefined, say(accountKnown ? 'emptyHint' : 'noAccountHint')));
        return card;
    }

    // a count with its coloured dot and its word
    function counted(count: number, status: KaspComboReportPart['status'], word: string): HTMLSpanElement {
        const part = el('span');
        part.append(el('i', `${prefix}-dot ${prefix}-st-${status}`), el('b', undefined, String(count)), document.createTextNode(` ${say(word)}`));
        return part;
    }

    // the last equip in one line: how many parts it changed, found already on, skipped (not owned) or could not change. names: which
    // ones, under the mouse
    function summary(done: readonly KaspComboReportPart[], names: boolean): HTMLDivElement | null {
        if (done.length === 0) return null;
        const out = el('div', `${prefix}-sum`);
        const counts: Array<[KaspComboReportPart['status'], string]> = [
            ['applied', 'sumApplied'],
            ['unchanged', 'sumUnchanged'],
            ['not-owned', 'sumSkipped'],
            ['failed', 'sumFailed'],
        ];
        for (const [status, word] of counts) {
            const these = done.filter((p) => p.status === status);
            if (these.length === 0) continue;
            const part = counted(these.length, status, word);
            if (names) part.title = these.map((p) => p.name).filter((name) => name !== '').join(', ');
            out.append(part);
        }
        return out;
    }

    // the import's report in one line: how many combos were added, already saved, or broken and skipped; or why the file was refused
    function fileSummary(r: KaspComboImport): HTMLDivElement {
        const out = el('div', `${prefix}-sum`);
        if (!r.ok) {
            out.classList.add(`${prefix}-filebad`);
            out.textContent = say(`file-${r.reason}`);
            return out;
        }
        const counts: Array<[number, KaspComboReportPart['status'], string]> = [
            [r.added, 'applied', 'fileAdded'],
            [r.known, 'unchanged', 'fileKnown'],
            [r.broken, 'failed', 'fileBroken'],
        ];
        for (const [count, status, word] of counts) if (count > 0) out.append(counted(count, status, word));
        if (out.childElementCount === 0) out.textContent = say('fileNothing');
        return out;
    }

    function codeWords(r: KaspComboCodeAdd): CodeNote {
        if (!r.ok) return { text: say(`code-${r.reason}`), ok: false };
        const left = r.left > 0 ? ` · ${say('codeLeft').replace('{n}', String(r.left))}` : '';
        return { text: say('codeAdded').replace('{name}', r.name) + left, ok: true };
    }

    async function copyCode(service: KaspComboService, id: string): Promise<CodeNote> {
        const line = await service.shareLine(id);
        if (line === null) return { text: say('missing'), ok: false };
        try {
            await navigator.clipboard.writeText(line);
        } catch {
            // the page not focused, or the permission taken away
            return { text: say('copyFailed'), ok: false };
        }
        return { text: say('copied'), ok: true };
    }

    // the paste line: the field, Add and Cancel; Enter adds and Escape closes while the field has the keys (the game sees none)
    function pasteLine(add: (text: string, button: HTMLButtonElement) => void, close: () => void): HTMLDivElement {
        const line = el('div', `${prefix}-pasteline`);
        const input = el('input');
        input.placeholder = say('pasteHint');
        input.spellcheck = false;
        input.autocomplete = 'off';
        input.maxLength = 2000;
        const go = el('button', `${prefix}-pill ${prefix}-go`, say('add'));
        go.type = 'button';
        const cancel = el('button', `${prefix}-pill`, say('cancel'));
        cancel.type = 'button';
        for (const type of ['keydown', 'keyup', 'keypress'] as const) {
            feature.onElement(input, type, (event) => {
                event.stopPropagation();
                if (type === 'keydown' && event.key === 'Enter') add(input.value, go);
                if (type === 'keydown' && event.key === 'Escape') close();
            });
        }
        feature.onElement(go, 'click', () => add(input.value, go));
        feature.onElement(cancel, 'click', close);
        line.append(input, go, cancel);
        feature.timeout(() => input.focus(), 0);
        return line;
    }

    // the Equip button counts down by a CSS animation (both stylesheets use combos_screen.css's kasp-cb-countdown)
    function coolDown(button: HTMLButtonElement, seconds: number, over: () => void): void {
        button.classList.add(`${prefix}-cool`);
        button.style.setProperty('--kasp-cb-from', String(seconds));
        button.style.animationDuration = `${seconds}s`;
        feature.onElement(button, 'animationend', (event) => {
            if (event.animationName === 'kasp-cb-countdown') over();
        });
    }

    // the wheel over the area glides the list, up and down or sideways, by the page's one glide (core/glide.ts); yields: any other move
    // of the list ends it
    function wheel(area: HTMLElement, list: HTMLElement, down: boolean, yields: boolean): void {
        const glide = kaspGlide.glider(yields);
        feature.onElement(
            area,
            'wheel',
            (event) => {
                if (event.ctrlKey) return;
                event.preventDefault();
                event.stopPropagation();
                glide.notch(list, down, event);
            },
            { passive: false },
        );
    }

    return { say, picture, emptyCard, summary, fileSummary, codeWords, copyCode, pasteLine, coolDown, wheel };
}
