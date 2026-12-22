// Isolated-world content script. Shows the selected augment's advantages and disadvantages in the left panel of the garage's
// Augments tab (shown on a click, never on hover). The augment data is what the Augments bot publishes on GitHub Pages; only the
// file for the game's language is loaded, and it is cached for a few hours.
// The file's parts, in reading order: the data, the item and augment on screen, the spec, the tick, the hidden "?" cards (on the
// Augments, Skins and Shot color tabs) and the left panel's spec, the Containers screen, the battle tab. It has three switches in
// the extension's settings tab: the augment info (the left panel's spec and the Containers screen's matching), the hidden cards,
// and the battle tab's augment info.
// It runs in a feature box (core/box.ts; called feature here, since box names the info boxes): switched off, the battle box hides
// and the garage's drawings (hidden cards, the side panel and its spec, the Containers tiles' answers) go, since nothing would
// follow the game's screens any more.
import { GAME_CLASS, dot } from '../../game_classes';
import { kaspGarage } from '../core/battle';
import { startBox } from '../core/box';
import { kaspGarageTab } from '../core/garage_tab';
import { kaspLanguage } from '../core/language';
import { kaspOldPictures } from '../core/old_pictures';
import { kaspSwitches } from '../core/switches';
import type { KaspGarageTab } from '../core/garage_tab';

// The augment file the Augments bot publishes (bot/src/contract.ts). The names are load-bearing.
interface Augment {
    readonly name: string;
    readonly advantages: readonly string[];
    readonly disadvantages: readonly string[];
    // The wiki's rank word (rare, epic, legendary, exotic); null in a version 1 file or when the wiki gives none.
    readonly rarity: string | null;
}

interface AugmentsFile {
    readonly schemaVersion: 1 | 2;
    readonly language: KaspLanguageCode;
    readonly generatedAt: string;
    // item slug (a turret, or "hulls") -> augment name -> augment
    readonly items: Readonly<Record<string, Readonly<Record<string, Augment>>>>;
}

startBox('augments', (feature) => {
    'use strict';

    const LOG = '[KI-test][augments]';
    const BASE_URL = 'https://safwen-saafi.github.io/tanki-online-toolkit/';
    const FILE_NAMES = { EN: 'augments.en.json', RU: 'augments.ru.json' } as const;
    const CACHE_KEY = 'kasp_augments_cache';
    const INFO_SWITCH_KEY = 'kasp_augments';
    const HIDDEN_SWITCH_KEY = 'kasp_hiddencards';
    const BATTLE_INFO_SWITCH_KEY = 'kasp_battleaugments';
    // The bot publishes once a day, so asking more often than this only costs requests.
    const FRESH_MS = 6 * 60 * 60 * 1000;
    const TICK_MS = 250;

    const LANGUAGES: readonly KaspLanguageCode[] = ['EN', 'RU'];

    interface CacheEntry {
        readonly fetchedAt: number;
        readonly file: AugmentsFile;
    }
    // One entry per language: only the game's language is loaded, but the other one is kept for a later switch.
    type AugmentsCache = Partial<Record<KaspLanguageCode, CacheEntry>>;

    // ---- 1. the data ----

    // The augment file of the game's language, or null until it is loaded (or when there is none).
    let augmentsFile: AugmentsFile | null = null;

    function isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === 'object' && value !== null && !Array.isArray(value);
    }

    function describeError(e: unknown): string {
        return e instanceof Error ? e.message : String(e);
    }

    function isStringArray(value: unknown): value is string[] {
        return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
    }

    const RARITY_PATTERN = /^[a-z]{1,20}$/;

    function readAugment(value: unknown): Augment | null {
        if (!isRecord(value) || typeof value['name'] !== 'string') return null;
        const advantages = value['advantages'];
        const disadvantages = value['disadvantages'];
        if (!isStringArray(advantages) || !isStringArray(disadvantages)) return null;
        const rarity = value['rarity'];
        return {
            name: value['name'],
            advantages,
            disadvantages,
            rarity: typeof rarity === 'string' && RARITY_PATTERN.test(rarity) ? rarity : null,
        };
    }

    // Turns untrusted JSON (from the network or the cache) into an AugmentsFile, or null when it is not one for this language.
    function parseAugmentsFile(value: unknown, language: KaspLanguageCode): AugmentsFile | null {
        if (!isRecord(value)) return null;
        const schemaVersion = value['schemaVersion'];
        if ((schemaVersion !== 1 && schemaVersion !== 2) || value['language'] !== language) return null;
        const generatedAt = value['generatedAt'];
        const rawItems = value['items'];
        if (typeof generatedAt !== 'string' || !isRecord(rawItems)) return null;

        const items: Record<string, Record<string, Augment>> = {};
        for (const [item, rawAugments] of Object.entries(rawItems)) {
            if (!isRecord(rawAugments)) return null;
            const byName: Record<string, Augment> = {};
            for (const [name, rawAugment] of Object.entries(rawAugments)) {
                const augment = readAugment(rawAugment);
                if (augment === null) return null;
                byName[name] = augment;
            }
            items[item] = byName;
        }
        return { schemaVersion, language, generatedAt, items };
    }

    function countAugments(file: AugmentsFile): number {
        return Object.values(file.items).reduce((total, byName) => total + Object.keys(byName).length, 0);
    }

    // The user's switches, set in the extension's settings tab, through the switch service (src/modules/core/switches.ts). The
    // garage's two are read once at start, so a change applies after a reload; the battle tab's is followed live (18e).
    // Without the service every switch counts as on.
    const infoOn = kaspSwitches.isOn(INFO_SWITCH_KEY);
    const hiddenOn = kaspSwitches.isOn(HIDDEN_SWITCH_KEY);
    let battleInfoOn = kaspSwitches.isOn(BATTLE_INFO_SWITCH_KEY);

    // Keeps only the entries that are still a valid file; anything else counts as no cache.
    function readCache(): AugmentsCache {
        const cache: AugmentsCache = {};
        try {
            const raw = localStorage.getItem(CACHE_KEY);
            if (raw === null) return cache;
            const parsed: unknown = JSON.parse(raw);
            if (!isRecord(parsed)) return cache;
            for (const language of LANGUAGES) {
                const entry = parsed[language];
                if (!isRecord(entry)) continue;
                const fetchedAt = entry['fetchedAt'];
                const file = parseAugmentsFile(entry['file'], language);
                if (typeof fetchedAt === 'number' && Number.isFinite(fetchedAt) && file !== null) cache[language] = { fetchedAt, file };
            }
        } catch (e) {
            console.warn(`${LOG} could not read the cache:`, describeError(e));
        }
        return cache;
    }

    function writeCache(cache: AugmentsCache): void {
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
        } catch (e) {
            console.warn(`${LOG} could not save the cache:`, describeError(e));
        }
    }

    async function fetchFile(language: KaspLanguageCode): Promise<AugmentsFile | null> {
        try {
            const res = await fetch(BASE_URL + FILE_NAMES[language], { cache: 'no-cache' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const file = parseAugmentsFile(await res.json(), language);
            if (file === null) console.warn(`${LOG} ${language}: the file is not a valid augment file, ignored`);
            return file;
        } catch (e) {
            console.warn(`${LOG} could not fetch ${language}:`, describeError(e));
            return null;
        }
    }

    // Returns the cache entry to use: the cached one while it is fresh, else a new one from the network, else the stale
    // cached one when the network fails.
    async function loadLanguage(language: KaspLanguageCode, cached: CacheEntry | undefined): Promise<CacheEntry | undefined> {
        const age = cached === undefined ? Infinity : Date.now() - cached.fetchedAt;
        if (cached !== undefined && age >= 0 && age < FRESH_MS) return cached;

        const file = await fetchFile(language);
        if (file !== null) return { fetchedAt: Date.now(), file };

        if (cached === undefined) console.warn(`${LOG} no augment data for ${language}: not reachable and nothing cached`);
        return cached;
    }

    // The garage and the battle tab both need the file; it is loaded once for both.
    let augmentsLoad: Promise<void> | null = null;

    function loadAugmentsOnce(): Promise<void> {
        augmentsLoad ??= loadAugments();
        return augmentsLoad;
    }

    // A language change reloads the page, so the language the game starts in is the only one this page needs.
    async function loadAugments(): Promise<void> {
        const language = await kaspLanguage.whenKnown;
        const cache = readCache();
        const entry = await loadLanguage(language, cache[language]);
        augmentsFile = entry?.file ?? null;
        // The other language's entry is written back unchanged, so a later switch of the game language still has it.
        if (entry !== undefined && entry !== cache[language]) {
            const next: AugmentsCache = { ...cache };
            next[language] = entry;
            writeCache(next);
        }
        console.log(`${LOG} ready: ${language}=${augmentsFile === null ? 'none' : countAugments(augmentsFile)}`);
    }

    // ---- 2. the item and the augment on screen ----

    // The turret or hull screen prints the item's name in its title ("Tsunami Mk3-8" or "Цунами Mk3-8"); the
    // Augments tab replaces that block, so the name is remembered while the title is up.
    const ITEM_TITLE_SELECTOR = `${dot(GAME_CLASS.itemDescription)} ${dot(GAME_CLASS.itemName)}`;

    let itemNames: ReadonlyMap<string, string> | null = null;
    let currentItem: string | null = null;
    let lastItemTitle: string | null = null;

    // skins.json maps the lowercase RU and EN item names to one slug; it is read here as well because scripts share no imports.
    async function loadItemNames(): Promise<void> {
        try {
            const res = await fetch(chrome.runtime.getURL('data/skins.json'));
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const data: unknown = await res.json();
            const names = isRecord(data) ? data['names'] : undefined;
            if (!isRecord(names)) throw new Error('no names table');
            const table = new Map<string, string>();
            for (const [name, slug] of Object.entries(names)) {
                if (typeof slug === 'string') table.set(name, slug);
            }
            itemNames = table;
        } catch (e) {
            console.warn(`${LOG} could not load the item names:`, describeError(e));
        }
    }

    // Only a visible title changes the remembered item, so leaving the title screen keeps the last one.
    function itemTick(): void {
        if (itemNames === null) return;
        const title = document.querySelector(ITEM_TITLE_SELECTOR)?.textContent?.trim();
        if (!title || title === lastItemTitle) return;
        lastItemTitle = title;
        const firstWord = title.toLowerCase().split(/\s+/)[0];
        currentItem = itemNames.get(firstWord) ?? null;
    }

    interface AugmentMatch {
        readonly language: KaspLanguageCode;
        readonly augment: Augment;
        // True for an augment the wiki does not have yet: the box then says so instead of listing advantages.
        readonly missing?: boolean;
    }

    // Lowercase, quotes dropped, a possessive "'s" dropped, and hyphens, dashes and runs of spaces count as one space,
    // so "High pressure pump" matches "High-pressure pump", "Dragon breath" matches "Dragon's Breath", and a name in
    // quotes matches the same name without them. The wiki also words one kind of ammunition both ways ("Jamming Rounds" for
    // Smoky, "Jamming Shells" for Scorpion), so round(s) and shell(s) count as the same word; no turret's list has two
    // augments that differ only in that word.
    function normalizeName(text: string): string {
        return text
            .toLowerCase()
            .replace(/ё/g, 'е')
            .replace(/["“”„«»]/g, '')
            .replace(/['’‘]s\b/g, '')
            .replace(/['’‘]/g, '')
            .replace(/[\s\-‐-―]+/g, ' ')
            .replace(/\b(?:rounds?|shells?)\b/g, 'shell')
            .trim();
    }

    const MIN_PARTIAL_NAME = 4;

    // The game and the wiki sometimes word one name differently ("Duplet" Firing Mode in the game, Duplet on the
    // wiki). The one wiki name that sits inside the game's name, or contains it, is taken, but only when it is the
    // only one, so a close call never picks a wrong augment.
    function closestAugment(index: ReadonlyMap<string, Augment>, wanted: string): Augment | undefined {
        if (wanted.length < MIN_PARTIAL_NAME) return undefined;
        const candidates = [...index].filter(
            ([name]) => name.length >= MIN_PARTIAL_NAME && (wanted.includes(name) || name.includes(wanted)),
        );
        return candidates.length === 1 ? candidates[0]?.[1] : undefined;
    }

    const SMALL_WORD_LENGTH = 2;
    const MIN_SAME_LETTERS = 4;
    const MAX_ENDING_LETTERS = 2;
    const MAX_EXTRA_LETTERS = 2;

    // One word is the other with a few letters added inside it: the game's "наноботов" is the wiki's "нанороботов". A wider spelling
    // allowance is not safe: it would make "Exothermic" and "Endothermic", or "Stabilization" and "Destabilization", the same augment.
    function hasExtraLetters(a: string, b: string): boolean {
        const [short, long] = a.length < b.length ? [a, b] : [b, a];
        const extra = long.length - short.length;
        if (extra < 1 || extra > MAX_EXTRA_LETTERS || short.length < MIN_SAME_LETTERS * 2) return false;
        for (let split = MIN_SAME_LETTERS; split <= short.length - MIN_SAME_LETTERS; split++) {
            if (long.startsWith(short.slice(0, split)) && long.endsWith(short.slice(split))) return true;
        }
        return false;
    }

    // Small words dropped, the same words in the same order, each differing only in its last letters or by a few letters inside it.
    function sameWords(a: string, b: string): boolean {
        const first = a.split(' ').filter((word) => word.length > SMALL_WORD_LENGTH);
        const second = b.split(' ').filter((word) => word.length > SMALL_WORD_LENGTH);
        if (first.length === 0 || first.length !== second.length) return false;
        return first.every((word, index) => {
            const other = second[index] ?? '';
            let same = 0;
            while (same < word.length && word[same] === other[same]) same++;
            return (
                word === other ||
                (same >= MIN_SAME_LETTERS && same >= Math.max(word.length, other.length) - MAX_ENDING_LETTERS) ||
                hasExtraLetters(word, other)
            );
        });
    }

    // The game and the wiki sometimes word a name a little differently. Russian word endings change with a small word: the game's
    // "Иммунитет к оглушению" is the wiki's "Иммунитет от оглушения". The one wiki name it can be is taken, but only when it
    // is the only one, and no two names on one wiki list look alike by this test (checked 2026-11-01).
    function similarAugment(index: ReadonlyMap<string, Augment>, wanted: string): Augment | undefined {
        const candidates = [...index].filter(([name]) => sameWords(name, wanted));
        return candidates.length === 1 ? candidates[0]?.[1] : undefined;
    }

    const nameIndexes = new Map<string, ReadonlyMap<string, Augment>>();

    // The index of one item's augments by normalised name, built once per file and item.
    function indexFor(file: AugmentsFile, bucket: string): ReadonlyMap<string, Augment> {
        const key = `${file.language}:${bucket}`;
        const cached = nameIndexes.get(key);
        if (cached !== undefined) return cached;
        const index = new Map<string, Augment>();
        for (const [name, augment] of Object.entries(file.items[bucket] ?? {})) index.set(normalizeName(name), augment);
        nameIndexes.set(key, index);
        return index;
    }

    // A hull has no bucket of its own: the data keeps every hull's augments under "hulls".
    function findAugment(item: string, cardName: string): AugmentMatch | null {
        const file = augmentsFile;
        if (file === null) return null;
        const bucket = file.items[item] === undefined ? 'hulls' : item;
        const index = indexFor(file, bucket);
        const wanted = normalizeName(cardName);
        const augment = index.get(wanted) ?? closestAugment(index, wanted) ?? similarAugment(index, wanted);
        return augment === undefined ? null : { language: file.language, augment };
    }

    // ---- 3. the spec ----

    // An augment's advantages and disadvantages, drawn after the wiki's augment page: in the garage's left panel for the selected
    // augment (section 5b), and in the battle tab's box (section 7).
    const CARD_ROW_SELECTOR = dot(GAME_CLASS.cardRow);
    const CARD_TITLE_SELECTOR = dot(GAME_CLASS.cardName);
    const BATTLE_BOX_GAP = 16;
    const HEADINGS = {
        EN: { advantages: 'Advantages', disadvantages: 'Disadvantages' },
        RU: { advantages: 'Преимущества', disadvantages: 'Недостатки' },
    } as const;
    // What the box says for an augment the wiki has not described yet (the game adds some before the wiki does), followed by a warning picture.
    const MISSING_NOTE = {
        EN: 'No information yet',
        RU: 'Информации пока нет',
    } as const;
    // A number with its sign or comparison ("+25%", "<=25%"), so values stand out the way they do on the wiki.
    const NUMBER_PATTERN = /([<>≤≥]?[+\-−]?\d+(?:[.,]\d+)?%?)/;

    // The images in extension/icons/. A status effect in the text arrives as {key}; an unknown key shows nothing.
    const EFFECT_ICONS: ReadonlySet<string> = new Set(['armor_piercing', 'burning', 'emp', 'freeze', 'jammer', 'stun']);
    // The English data names the effect inside the marker ({freeze|Freezing}); the Russian data leaves it after the marker
    // in guillemets ({freeze} «Заморозка»), so a quoted name right after a marker is taken as its name too.
    const MARKER_PATTERN = /\{([a-z_]+)(?:\|([^{}|]*))?\}(?:\s*«([^»]*)»)?/;
    const FRAME_RANKS: ReadonlySet<string> = new Set(['rare', 'epic', 'legendary', 'exotic']);
    // The game has no exotic container, so that rank shows none.
    const CONTAINER_RANKS: ReadonlySet<string> = new Set(['rare', 'epic', 'legendary']);

    function icon(className: string, path: string): HTMLImageElement {
        const image = document.createElement('img');
        image.className = className;
        image.alt = '';
        image.src = chrome.runtime.getURL(`icons/${path}`);
        return image;
    }

    function element(tag: string, className: string, text?: string): HTMLElement {
        const node = document.createElement(tag);
        node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function appendNumbers(parent: HTMLElement, text: string): void {
        // split() with one capture group puts the numbers at the odd positions.
        text.split(NUMBER_PATTERN).forEach((part, index) => {
            if (part === '') return;
            if (index % 2 === 1) parent.append(element('span', 'kasp-spec-num', part));
            else parent.append(document.createTextNode(part));
        });
    }

    function appendLine(list: HTMLElement, line: string): void {
        const item = element('li', 'kasp-spec-line');
        fillLine(item, line);
        list.append(item);
    }

    // One line of wiki text: its numbers marked, its status effect markers drawn as the effect's picture and name.
    function fillLine(item: HTMLElement, line: string): void {
        // split() with three capture groups gives the text, the key, the name and the quoted name, over and over.
        const parts = line.split(MARKER_PATTERN);
        for (let index = 0; index < parts.length; index += 4) {
            appendNumbers(item, parts[index] ?? '');
            const key = parts[index + 1];
            const name = parts[index + 2] || parts[index + 3];
            if (key === undefined || !EFFECT_ICONS.has(key)) continue;
            item.append(icon('kasp-spec-effect', `effects/${key}.png`));
            if (name !== undefined && name !== '') item.append(element('span', 'kasp-spec-effect-name', name));
        }
    }

    function buildColumn(kind: 'positive' | 'negative', heading: string, lines: readonly string[]): HTMLElement {
        const column = element('div', `kasp-spec-col kasp-spec-${kind}`);
        const title = element('div', 'kasp-spec-heading');
        title.append(icon('kasp-spec-sign', kind === 'positive' ? 'corners/advantages.svg' : 'corners/disadvantages.svg'), heading);
        column.append(title);
        const list = element('ul', 'kasp-spec-lines');
        for (const line of lines) appendLine(list, line);
        column.append(list);
        return column;
    }

    // Beside the mouse, on the side that keeps the whole box on screen. The size is the one measured when the box was filled
    // (build-plan 42): reading it here, on every mouse move, made the browser work out the page's style and layout each time.
    function placeNearMouse(box: HTMLElement, event: MouseEvent, size: { readonly width: number; readonly height: number }): void {
        let x = event.clientX + BATTLE_BOX_GAP;
        let y = event.clientY + BATTLE_BOX_GAP;
        if (x + size.width > window.innerWidth) x = event.clientX - size.width - BATTLE_BOX_GAP;
        if (y + size.height > window.innerHeight) y = event.clientY - size.height - BATTLE_BOX_GAP;
        box.style.left = `${Math.max(0, x)}px`;
        box.style.top = `${Math.max(0, y)}px`;
    }

    // The corner ornaments and the container icon that go with the augment's rank.
    function buildDecorations(rarity: string | null): HTMLElement[] {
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

    // The battle tab's box; its own styles make it small (styles/battle_tab.css).
    function fillSpecBox(box: HTMLElement, match: AugmentMatch): void {
        const { augment, language } = match;
        box.replaceChildren(...buildDecorations(augment.rarity), element('div', 'kasp-spec-name', augment.name));
        if (match.missing === true) {
            // The warning picture is the one the change counter puts beside a player who changed equipment.
            const note = element('div', 'kasp-spec-note', MISSING_NOTE[language]);
            note.append(icon('kasp-spec-note-icon', 'change-marker.webp'));
            box.append(note);
        } else {
            const columns = element('div', 'kasp-spec-columns');
            if (augment.advantages.length > 0) {
                columns.append(buildColumn('positive', HEADINGS[language].advantages, augment.advantages));
            }
            if (augment.disadvantages.length > 0) {
                columns.append(buildColumn('negative', HEADINGS[language].disadvantages, augment.disadvantages));
            }
            box.append(columns);
        }
        box.dataset['rarity'] = augment.rarity ?? '';
    }

    // ---- 4. the tick ----

    // An augment card with no entry in the data still gets its spec, saying there is no information yet. The card must be an
    // augment's by the game's own category (a skin's card is not), and not Standard settings, the first card.
    function missingMatch(card: HTMLElement, name: string): AugmentMatch | null {
        const file = augmentsFile;
        const game = readGameCard(card);
        if (file === null || game === null || game.category !== AUGMENT_CATEGORY || card === card.parentElement?.firstElementChild) {
            return null;
        }
        const augment: Augment = { name, advantages: [], disadvantages: [], rarity: FRAME_RANKS_BY_GAME[game.rarity] ?? null };
        return { language: file.language, augment, missing: true };
    }

    // The tab the last pass saw. Switching tab takes the left panel's spec back (it is the Augments tab's only), never the cards:
    // the game lights the new tab in the click and draws the new list about two frames later, so the old tab's cards are still on
    // screen then; each card is judged by its own data instead (section 5, cardsPass).
    let lastTab: string | null = null;

    function boxTick(): void {
        // The Containers screen has no tab and only augment info, so it comes first and takes the hidden cards and their panel back.
        const containers = document.querySelector(REWARD_ROOT_SELECTOR);
        if (containers !== null) {
            removeHiddenMarks();
            // The Containers screen only has augment info: which turret each tile's augment belongs to, and the clicked one's spec.
            if (infoOn) containerTick(containers);
            else removeSideSpec();
            return;
        }
        rewardDownloadFailed = false;
        rewardRequestGap = REWARD_REQUEST_GAP_MS;
        const item = currentItem;
        const row = document.querySelector(CARD_ROW_SELECTOR);
        const tab = kaspGarageTab.read();
        if (tab !== lastTab) {
            lastTab = tab;
            removeSideSpec();
        }
        if (row !== null) cardsPass(row, tab, item);
        else sideTick();
        if (item === null || row === null || tab !== 'augments') {
            removeSideSpec();
            return;
        }
        panelSpecTick(item, row);
    }

    // The selected augment's spec, in the left panel (the one place the garage shows it). Last, after the hidden augment's name, which
    // it may sit around, so one pass is enough.
    function panelSpecTick(item: string, row: Element): void {
        if (infoOn) sideSpecTick(item, row);
        else removeSideSpec();
    }

    // The left panel again, at once when the game changes it, before the browser draws the frame: waiting for the next frame's pass
    // drew the old augment's list for a frame or two under the new name, which then slid up (the "flash" from a hidden augment to a
    // visible one, measured with blueprint/reference/garage-flash-probe.js, 2026-11-15). Only on the Augments tab the last pass saw.
    const PANEL_SELECTOR = `${dot(GAME_CLASS.subMenu)} > :first-child`;

    function panelChanged(records: readonly MutationRecord[]): boolean {
        return records.some((record) => {
            const target = record.target instanceof Element ? record.target : record.target.parentElement;
            return target?.closest(PANEL_SELECTOR) != null;
        });
    }

    function panelTick(): void {
        const item = currentItem;
        const row = document.querySelector(CARD_ROW_SELECTOR);
        if (lastTab !== 'augments' || item === null || row === null || kaspGarageTab.read() !== 'augments') return;
        if (hiddenOn && !(infoOn && augmentsFile === null)) sideTick();
        panelSpecTick(item, row);
    }

    // ---- 5. the hidden "?" cards ----

    // The game draws an augment the player cannot see as a "?" card, but its own React data for the card still holds the real
    // name and rank, with isUnknown true. injector.ts copies five values (name, category, rank, unknown, picture address), and
    // nothing else, onto each card as data-kasp-card; this section draws the card as that augment, with the text from the bot's
    // data: the game's own picture (greyed), our own frame in the colour of the rank, and the name. Each card is judged alone, so a card the game redraws (a click on it, say) never
    // changes another. See blueprint/context/garage-augments-screen.md.
    const GAME_CARD_ATTRIBUTE = 'data-kasp-card';
    const GAME_CARD_REQUEST = 'kasp:cards-request';
    const RARITY_NAME = /^[A-Z_]{2,20}$/;
    // The game's category of an augment. A skin's and a shot colour's cards both say SKIN (read from the cards, 2026-10-31); nothing
    // here needs to tell those two apart, since each card is drawn as the item its own data names.
    const AUGMENT_CATEGORY = 'DEVICE';
    // The game's rank word on a card, and the rank word of the corner images in extension/icons/corners (the game's exotic
    // rank is SPECIAL). The frame is drawn from our own stylesheet, because the game only adds the style of a rank once it
    // draws a visible card of that rank, so a hidden card could have no frame at all.
    const FRAME_RANKS_BY_GAME: Readonly<Record<string, string | undefined>> = {
        RARE: 'rare',
        EPIC: 'epic',
        LEGENDARY: 'legendary',
        SPECIAL: 'exotic',
    };
    // The game rewrites a card's class when it redraws the card, so what we drew is marked with data attributes, which it
    // leaves alone, and every node we add has our class so the drawing can be taken back whole.
    const OWN_NODE_CLASS = 'kasp-hidden-node';
    const HIDDEN_KEY = 'kaspHidden';
    const ORIGINAL_KEY = 'kaspHiddenOriginal';
    const PICTURE_KEY = 'kaspHiddenPicture';
    // The game's own name and picture address of the item the card was drawn as, to see when the game has put another item on it.
    const GAME_KEY = 'kaspHiddenGame';
    // Set while a drawn picture is still loading (the stylesheet hides it then): the game keeps the card's element for another item,
    // and an <img> shows its old picture until the new one has loaded, so for that moment the card would show the item it showed
    // before (an owned item's picture in grey, say). A kept picture (holdPicture) is ready at once and never gets the mark.
    const LOADING_KEY = 'kaspHiddenLoading';
    // Set on an augment's card only: the left panel greys a hidden augment's picture. A hidden skin's or colour's keeps its own
    // colours, and the game's own dimming of an item the player cannot see is switched off for it. The cards' pictures are greyed
    // for all of them.
    const GREY_KEY = 'kaspHiddenGrey';
    // The pictures that did not load, so a card goes back to the game's "?" and the address is not tried again.
    const failedPictures = new Set<string>();

    // The game's address of a picture as it is shown: the old picture bundled in the extension when there is one (old_pictures.ts).
    // The page's own hooks never see what this script writes, so every picture it draws asks here, like the game's own pictures get it.
    function shownPicture(address: string): string {
        return kaspOldPictures.swap(address);
    }

    // A revealed picture is used by our card alone, so when nothing showed it the browser let it go, and the next reveal fetched it
    // from the game's server again: about two frames of empty pictures (the owner's recording, 2026-12-19: 11 requests after one tab
    // switch). Each hidden picture is loaded and decoded once into a picture kept here, as soon as its card's data is read, so every
    // later reveal shows it at once. The oldest go first past the limit, which is far more than one item's lists hold.
    const MAX_HELD_PICTURES = 400;
    const heldPictures = new Map<string, HTMLImageElement>();

    function holdPicture(address: string): void {
        if (heldPictures.has(address)) return;
        const picture = new Image();
        picture.src = address;
        // A picture that does not load is the card's own error handler's business (drawCard).
        picture.decode().catch(() => undefined);
        heldPictures.set(address, picture);
        if (heldPictures.size <= MAX_HELD_PICTURES) return;
        const oldest = heldPictures.keys().next().value;
        if (oldest !== undefined) heldPictures.delete(oldest);
    }

    // The picture is shown on the game's own page, so only an https address on the game's server is taken.
    const GAME_PICTURE_HOST = /(^|\.)tankionline\.com$/;

    function isGamePicture(value: unknown): value is string {
        if (typeof value !== 'string' || value.length > 500) return false;
        try {
            const url = new URL(value);
            return url.protocol === 'https:' && GAME_PICTURE_HOST.test(url.hostname);
        } catch {
            return false;
        }
    }

    // What injector.ts wrote on a card, checked again here since it travels as text.
    function readGameCard(card: Element): KaspGameCard | null {
        const raw = card.getAttribute(GAME_CARD_ATTRIBUTE);
        if (raw === null) return null;
        try {
            const value: unknown = JSON.parse(raw);
            if (!isRecord(value)) return null;
            const { name, category, rarity, unknown, picture, preview } = value;
            if (typeof name !== 'string' || name === '' || typeof rarity !== 'string' || !RARITY_NAME.test(rarity)) return null;
            if (typeof unknown !== 'boolean' || (picture !== null && !isGamePicture(picture))) return null;
            if (category !== null && (typeof category !== 'string' || !RARITY_NAME.test(category))) return null;
            if (preview !== null && preview !== undefined && !isGamePicture(preview)) return null;
            return {
                name,
                category,
                rarity,
                unknown,
                picture: picture === null ? null : new URL(String(picture)).href,
                preview: typeof preview === 'string' ? new URL(preview).href : null,
            };
        } catch {
            return null;
        }
    }

    // True from the first drawing until they are all removed, so the check that runs on every page change costs nothing while
    // nothing is drawn (in a battle, for one).
    let hasHiddenMarks = false;

    // Puts the card back as the game drew it: the "?" picture, none of our nodes, no marks. A picture the game has changed in
    // the meantime is left as the game has it. A card the game now shows as an item the player can see (the game put another item
    // on the element) keeps its picture too, whatever it is: an owned XT skin has the very address of a hidden XT skin's badge, so
    // the address alone cannot say the picture is still ours.
    function undrawCard(card: HTMLElement, gameShowsItem = false): void {
        if (card.dataset[HIDDEN_KEY] === undefined) return;
        card.querySelectorAll(`:scope > .${OWN_NODE_CLASS}`).forEach((node) => node.remove());
        const picture = card.querySelector(`:scope > img:not(.${OWN_NODE_CLASS})`);
        const original = card.dataset[ORIGINAL_KEY];
        if (!gameShowsItem && picture !== null && original !== undefined && picture.getAttribute('src') === card.dataset[PICTURE_KEY]) {
            picture.setAttribute('src', original);
        }
        delete card.dataset[HIDDEN_KEY];
        delete card.dataset[ORIGINAL_KEY];
        delete card.dataset[PICTURE_KEY];
        delete card.dataset[GAME_KEY];
        delete card.dataset[LOADING_KEY];
        delete card.dataset[GREY_KEY];
    }

    // What a card was drawn as, by the game's own data: the same name and picture is the same item.
    function gameKey(game: KaspGameCard): string {
        return `${game.name}|${game.picture ?? ''}`;
    }

    function isDrawnAs(card: HTMLElement, picture: HTMLImageElement, augment: Augment, game: KaspGameCard, image: string): boolean {
        return (
            card.dataset[HIDDEN_KEY] === augment.name &&
            card.dataset[GAME_KEY] === gameKey(game) &&
            card.dataset[PICTURE_KEY] === image &&
            picture.getAttribute('src') === image &&
            card.querySelector(`:scope > .${OWN_NODE_CLASS}`) !== null
        );
    }

    // Draws a hidden card as its augment: the game's own picture of it (greyed by the stylesheet), a frame and corner in the colour of
    // its rank, and the name. The tile box comes from the same pass as every other card's, because the name is on the card.
    function drawCard(card: HTMLElement, augment: Augment, game: KaspGameCard): void {
        const image = game.picture;
        const picture = card.querySelector<HTMLImageElement>(`:scope > img:not(.${OWN_NODE_CLASS})`);
        // A card that cannot be drawn now must not keep what it was drawn as before: the game reuses the element for another item.
        if (image === null || picture === null || failedPictures.has(image)) {
            undrawCard(card);
            return;
        }
        const shown = shownPicture(image);
        if (isDrawnAs(card, picture, augment, game, shown)) return;
        undrawCard(card);
        const original = picture.getAttribute('src');
        if (original === null) return;
        card.dataset[HIDDEN_KEY] = augment.name;
        card.dataset[ORIGINAL_KEY] = original;
        card.dataset[PICTURE_KEY] = shown;
        card.dataset[GAME_KEY] = gameKey(game);
        if (game.category === AUGMENT_CATEGORY) card.dataset[GREY_KEY] = '';
        hasHiddenMarks = true;
        holdPicture(shown);
        picture.setAttribute('src', shown);
        if (!picture.complete) {
            card.dataset[LOADING_KEY] = '';
            feature.onElement(
                picture,
                'load',
                () => {
                    if (card.dataset[PICTURE_KEY] === shown) delete card.dataset[LOADING_KEY];
                },
                { once: true },
            );
        }
        feature.onElement(
            picture,
            'error',
            () => {
                if (card.dataset[PICTURE_KEY] !== shown || failedPictures.has(image)) return;
                // The old picture did not load: the next pass draws the card with the game's own picture.
                if (shown !== image) {
                    kaspOldPictures.markFailed(image);
                    undrawCard(card);
                    return;
                }
                failedPictures.add(image);
                console.warn(`${LOG} the picture of ${augment.name} did not load: ${image}`);
                undrawCard(card);
            },
            { once: true },
        );
        const nodes: HTMLElement[] = [];
        const rank = FRAME_RANKS_BY_GAME[game.rarity];
        if (rank !== undefined) {
            const frame = element('div', `kasp-hidden-frame ${OWN_NODE_CLASS}`);
            frame.dataset['rank'] = rank;
            nodes.push(frame, icon(`kasp-hidden-corner ${OWN_NODE_CLASS}`, `corners/corner_${rank}.svg`));
        }
        nodes.push(element('p', `${GAME_CLASS.cardName} ${OWN_NODE_CLASS}`, augment.name));
        picture.before(...nodes);
    }

    // The wiki's entry for a hidden card, or, when the wiki does not have the augment yet, one made of what the game says (its name and
    // rank), so the card is still drawn and its box says there is no information. With the garage's info off the game's own is
    // used even when the file is loaded for the battle tab, so that switch keeps the wiki out of the garage.
    function hiddenAugment(item: string | null, game: KaspGameCard): Augment {
        const known = item === null || !infoOn ? undefined : findAugment(item, game.name)?.augment;
        return known ?? { name: game.name, advantages: [], disadvantages: [], rarity: FRAME_RANKS_BY_GAME[game.rarity] ?? null };
    }

    // Whether a hidden card can be drawn now. Only on the three lists of an item; an augment waits, with the info on, for the item
    // and the augment data, which give its name (with the info off it is drawn from the game's own name and rank at once). A skin or
    // a colour has no wiki text and waits for nothing.
    function canDraw(tab: KaspGarageTab | null, item: string | null, game: KaspGameCard): boolean {
        if (tab === null || !hiddenOn) return false;
        if (game.category !== AUGMENT_CATEGORY) return true;
        return item !== null && (!infoOn || augmentsFile !== null);
    }

    // Every card of the row, each judged alone by the game's own data, read fresh first: the game gives its cards a place, not an
    // item, so on a tab or item switch it keeps every card element and only changes its data, and it draws a new list about two
    // frames after the tab lights, sometimes in two passes. A hidden card is drawn as the item its data names; a card we drew stays
    // drawn while its data still names that item (the old tab's cards, while the game still shows them), and goes back the moment
    // its data names anything else. Nothing is judged by the tab having changed: taking every card back when the new tab lit put
    // the game's "?" on the old tab's cards for a frame, and waiting for the whole row to change left the new tab's first cards as
    // "?" for a frame (both in the owner's recording, 2026-12-19). On the Augments tab item is the turret or hull (the wiki's name);
    // a skin or a colour is drawn with the game's name, its picture and frame only.
    function cardsPass(row: Element, tab: KaspGarageTab | null, item: string | null): void {
        // With the hidden cards off, nothing is drawn; the Augments tab's spec still reads the cards' data (missingMatch).
        if (!hiddenOn) {
            if (tab === 'augments') window.dispatchEvent(new CustomEvent(GAME_CARD_REQUEST));
            return;
        }
        // Off the three lists the row is read only while a card we drew is on it, so the other screens cost nothing.
        if (tab === null && !hasHiddenMarks) {
            sideTick();
            return;
        }
        window.dispatchEvent(new CustomEvent(GAME_CARD_REQUEST));
        let drawn = false;
        for (const child of Array.from(row.children)) {
            if (!(child instanceof HTMLElement)) continue;
            const game = readGameCard(child);
            if (game === null) {
                undrawCard(child);
                continue;
            }
            if (!game.unknown) {
                undrawCard(child, true);
                continue;
            }
            if (game.picture !== null && !failedPictures.has(game.picture)) holdPicture(shownPicture(game.picture));
            if (game.preview !== null) holdPicture(shownPicture(game.preview));
            if (canDraw(tab, item, game)) drawCard(child, hiddenAugment(game.category === AUGMENT_CATEGORY ? item : null, game), game);
            else if (child.dataset[GAME_KEY] !== gameKey(game)) undrawCard(child);
            if (child.dataset[HIDDEN_KEY] !== undefined) drawn = true;
        }
        // Only the row's cards are ever drawn; a row the game is taking away may still hold some for a moment.
        hasHiddenMarks = drawn || document.querySelector('[data-kasp-hidden]') !== null;
        sideTick();
    }

    // The row's own changes are judged at once, in the page watcher's callback, before the browser paints: a pass in the next frame
    // could come a frame late when the game changes the row inside its own frame callback. Our own nodes' changes are left out.
    function rowChanged(records: readonly MutationRecord[], row: Element): boolean {
        const ours = (node: Node): boolean => node instanceof Element && node.classList.contains(OWN_NODE_CLASS);
        return records.some((record) => {
            if (!row.contains(record.target) && !Array.from(record.addedNodes).some((node) => node.contains(row))) return false;
            return !(Array.from(record.addedNodes).every(ours) && Array.from(record.removedNodes).every(ours));
        });
    }

    function rowTick(records: readonly MutationRecord[]): void {
        const row = document.querySelector(CARD_ROW_SELECTOR);
        if (row === null || !rowChanged(records, row) || document.querySelector(REWARD_ROOT_SELECTOR) !== null) return;
        itemTick();
        cardsPass(row, kaspGarageTab.read(), currentItem);
    }

    // Selecting a hidden card makes the game show its panel for an item the player cannot see: the "?" is a background picture
    // of one element, with a "Not available" button below. The panel is told from any other picture by its background being the
    // game's "unavailable" one. Its picture is swapped for the augment's (greyed) and its name put under it. Which card was
    // chosen is the last one clicked; the game gives no readable selected card for an unknown item (checked 2026-10-30).
    const PICTURE_PANEL_SELECTOR = '[class~="-backgroundImageContain"]';
    const UNAVAILABLE_BACKGROUND = /unavailable\.[^/]*\.svg/;
    const SIDE_ATTRIBUTE = 'data-kasp-side';
    const SIDE_NAME_CLASS = 'kasp-hidden-side-name';
    // For an item the player cannot see, the game puts the panel's picture in a wrapper with filter: invert(0.25), which dims the
    // picture and the name we add next to it (measured 2026-10-31; a panel of an owned item has no such wrapper). A skin's or a
    // colour's panel switches that filter off, and the wrapper's own inline value is kept here to put it back.
    const WRAPPER_FILTER_KEY = 'kaspSideFilter';
    let clickedCard: HTMLElement | null = null;
    // The item the clicked card showed when clicked (its game key): the game puts another item on the same element after a tab or
    // item switch, and the card then no longer stands for the panel's item.
    let clickedItem: string | undefined;
    // True from the first change to the sidebar until it is put back, like hasHiddenMarks.
    let hasSide = false;

    feature.listen<MouseEvent>(
        document,
        'click',
        (event) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const row = target.closest(CARD_ROW_SELECTOR);
            if (row === null) return;
            let card: Element = target;
            while (card.parentElement !== null && card.parentElement !== row) card = card.parentElement;
            // A click on the list's empty space (between cards, its margins, which the showroom's sideways list stretches across the
            // screen) picks nothing: the game keeps its selected card, so ours stays too (blueprint/reference/garage-reveal-probe.js,
            // 2026-11-15: forgetting it there put the game's "?" back in the panel).
            if (card.parentElement !== row) return;
            clickedCard = card instanceof HTMLElement && card.dataset[HIDDEN_KEY] !== undefined ? card : null;
            clickedItem = clickedCard?.dataset[GAME_KEY];
        },
        true,
    );

    function findUnavailablePanel(): HTMLElement | null {
        for (const candidate of document.querySelectorAll<HTMLElement>(PICTURE_PANEL_SELECTOR)) {
            if (candidate.hasAttribute(SIDE_ATTRIBUTE) || UNAVAILABLE_BACKGROUND.test(getComputedStyle(candidate).backgroundImage)) {
                return candidate;
            }
        }
        return null;
    }

    // The game slides a long name in this panel back and forth while the mouse is over it (measured 2026-10-31): the hidden part of the
    // text is scrolled into view and back in 2.1 s per round trip, smoothly, with no pause at the ends. Ours does the same.
    const SLIDE_PERIOD_MS = 2100;

    function slideOnHover(node: HTMLElement): void {
        let frame = 0;
        feature.onElement(node, 'mouseenter', () => {
            const distance = node.scrollWidth - node.clientWidth;
            if (distance <= 0) return;
            const start = performance.now();
            const step = (now: number): void => {
                if (!node.isConnected) return;
                node.scrollLeft = distance * Math.sin((Math.PI * (now - start)) / SLIDE_PERIOD_MS) ** 2;
                frame = feature.frame(step);
            };
            frame = feature.frame(step);
        });
        feature.onElement(node, 'mouseleave', () => {
            feature.clear(frame);
            node.scrollLeft = 0;
        });
    }

    function removeSide(): void {
        if (!hasSide) return;
        hasSide = false;
        document.querySelectorAll<HTMLElement>(`[${SIDE_ATTRIBUTE}]`).forEach((panel) => {
            panel.removeAttribute(SIDE_ATTRIBUTE);
            panel.style.removeProperty('background-image');
            panel.style.removeProperty('filter');
            const wrapper = panel.parentElement;
            const kept = wrapper?.dataset[WRAPPER_FILTER_KEY];
            if (wrapper !== null && kept !== undefined) {
                if (kept === '') wrapper.style.removeProperty('filter');
                else wrapper.style.setProperty('filter', kept);
                delete wrapper.dataset[WRAPPER_FILTER_KEY];
            }
        });
        document.querySelectorAll(`.${SIDE_NAME_CLASS}`).forEach((node) => node.remove());
    }

    // The hidden skin or colour the game itself has selected: its card's data carries the panel's bigger picture only while it is
    // selected (injector.ts). A tab switch takes our drawings back and the clicked card with them, but the game keeps its pick, so
    // coming back to the tab showed the game's "?" in the panel again (owner 2026-12-02); this finds the pick again.
    function selectedHiddenCard(): HTMLElement | null {
        const row = document.querySelector(CARD_ROW_SELECTOR);
        if (row === null) return null;
        for (const child of Array.from(row.children)) {
            if (child instanceof HTMLElement && child.dataset[HIDDEN_KEY] !== undefined && readGameCard(child)?.preview != null) return child;
        }
        return null;
    }

    function sideTick(): void {
        const card = clickedCard;
        const stillClicked = card?.isConnected === true && clickedItem !== undefined && card.dataset[GAME_KEY] === clickedItem;
        const connected = stillClicked ? card : selectedHiddenCard();
        const name = connected?.dataset[HIDDEN_KEY];
        // A skin or colour has a bigger picture for this panel than its card's; an augment's panel uses the card's.
        const preview = connected === null ? null : (readGameCard(connected)?.preview ?? null);
        const image = (preview === null ? null : shownPicture(preview)) ?? connected?.dataset[PICTURE_KEY];
        const panel = name === undefined || image === undefined ? null : findUnavailablePanel();
        if (name === undefined || image === undefined || panel === null) {
            removeSide();
            return;
        }
        const key = `${name}|${image}`;
        // The name may have our rank word between it and the picture (section 5b), so it is looked for beside the picture, not right after it.
        if (panel.getAttribute(SIDE_ATTRIBUTE) === key && panel.parentElement?.querySelector(`:scope > .${SIDE_NAME_CLASS}`) != null) return;
        removeSide();
        hasSide = true;
        panel.setAttribute(SIDE_ATTRIBUTE, key);
        panel.style.setProperty('background-image', `url("${image}")`, 'important');
        const grey = connected?.dataset[GREY_KEY] !== undefined;
        panel.style.setProperty('filter', grey ? 'grayscale(1) brightness(0.75)' : 'none', 'important');
        const wrapper = panel.parentElement;
        if (!grey && wrapper !== null && getComputedStyle(wrapper).filter !== 'none') {
            wrapper.dataset[WRAPPER_FILTER_KEY] = wrapper.style.getPropertyValue('filter');
            wrapper.style.setProperty('filter', 'none', 'important');
        }
        const label = element('p', SIDE_NAME_CLASS, name);
        slideOnHover(label);
        panel.after(label);
    }

    function removeHiddenMarks(): void {
        clickedCard = null;
        clickedItem = undefined;
        removeSide();
        if (!hasHiddenMarks) return;
        hasHiddenMarks = false;
        document.querySelectorAll<HTMLElement>('[data-kasp-hidden]').forEach((card) => undrawCard(card));
    }

    // ---- 5b. the left panel's spec (showroom garage, build-plan 25g) ----

    // The garage shows an augment's spec in one place only: the Augments tab's left panel lists the selected (clicked) augment's
    // advantages and disadvantages under its name, with its rank word above (styles/augments.css; the showroom garage also hides the
    // game's own description, styles/showroom_lists.css). It is read from the panel's own name, so it follows the game's selection,
    // and a hidden augment's name (the one drawn in section 5) too. Not drawn for Standard settings, which has no entry and no card to
    // say "no information".
    const SIDE_SPEC_CLASS = 'kasp-side-node';
    const DESCRIPTION_BLOCK_SELECTOR = dot(GAME_CLASS.itemDescriptionBlock);
    const PANEL_NAME_SELECTOR = dot(GAME_CLASS.itemName);
    // Since the game update of 2026-12-04 (bundle main.01e07fd1.js) the Augments, Skins and Shot colour lists no longer use that
    // description block: the panel's column draws its own box after the picture, the name in a small wrapper, then the description.
    // The box's own style has a generated class name, so it is found by its place and the game's shared scroll class. The name is never
    // looked for by its place in the box: our rank word goes first in it, and a ":first-child" name then found nothing, which took the
    // spec away, which found the name again, endlessly (froze the game, 2026-12-04).
    const LIST_BOX_SELECTOR = `${PANEL_SELECTOR} > [class~="-displayFlexColumn"] > [class~="-scrollBarVisible"]`;
    const LIST_BOX_NAME_SELECTOR = `:scope > :not(.${SIDE_SPEC_CLASS}) > [class~="-medium"]`;
    const RARITY_WORDS: Readonly<Record<KaspLanguageCode, Readonly<Record<string, string | undefined>>>> = {
        EN: { rare: 'Rare', epic: 'Epic', legendary: 'Legendary', exotic: 'Exotic' },
        RU: { rare: 'Редкий', epic: 'Эпический', legendary: 'Легендарный', exotic: 'Экзотический' },
    };

    // "inside": both added at the end of the anchor (the garage's description block). "top": the rank word first in the anchor and the
    // spec last (the lists' box, which is not a flex column, so the rank word cannot be moved up by CSS). "around": the rank word right
    // before the anchor and the spec right after it (a hidden augment's name, the Containers screen's name box).
    type SidePlace = 'inside' | 'top' | 'around';

    interface SideSpec {
        readonly key: string;
        readonly rarity: HTMLElement | null;
        readonly box: HTMLElement;
        readonly anchor: HTMLElement;
        readonly place: SidePlace;
    }

    let sideSpec: SideSpec | null = null;

    function removeSideSpec(): void {
        if (sideSpec === null) return;
        sideSpec.rarity?.remove();
        sideSpec.box.remove();
        sideSpec = null;
    }

    // The selected augment's entry, or the "no information yet" one when its card says it is an augment the wiki lacks.
    function selectedMatch(item: string, row: Element, name: string): AugmentMatch | null {
        const found = findAugment(item, name);
        if (found !== null) return found;
        for (const title of row.querySelectorAll(CARD_TITLE_SELECTOR)) {
            const card = title.parentElement;
            if (card !== null && (title.textContent ?? '').trim() === name) return missingMatch(card, name);
        }
        return null;
    }

    function sideLine(kind: 'positive' | 'negative', line: string): HTMLElement {
        const item = element('li', 'kasp-side-line');
        item.append(icon('kasp-side-sign', kind === 'positive' ? 'corners/advantages.svg' : 'corners/disadvantages.svg'));
        fillLine(item, line);
        return item;
    }

    function buildSideSpec(match: AugmentMatch): { readonly rarity: HTMLElement | null; readonly box: HTMLElement } {
        const { augment, language } = match;
        const box = element('div', `${SIDE_SPEC_CLASS} kasp-side-spec`);
        if (match.missing === true) {
            const note = element('div', 'kasp-side-note', MISSING_NOTE[language]);
            note.append(icon('kasp-spec-note-icon', 'change-marker.webp'));
            box.append(note);
        } else {
            const list = element('ul', 'kasp-side-lines');
            for (const line of augment.advantages) list.append(sideLine('positive', line));
            for (const line of augment.disadvantages) list.append(sideLine('negative', line));
            box.append(list);
        }
        const rank = augment.rarity;
        const word = rank === null ? undefined : RARITY_WORDS[language][rank];
        let rarity: HTMLElement | null = null;
        if (word !== undefined) {
            rarity = element('div', `${SIDE_SPEC_CLASS} kasp-side-rarity`, word);
            rarity.dataset['rarity'] = rank ?? '';
        }
        return { rarity, box };
    }

    function sideSpecPlaced(spec: SideSpec): boolean {
        const { rarity, box, anchor } = spec;
        if (spec.place !== 'around') return box.parentElement === anchor && (rarity === null || rarity.parentElement === anchor);
        return box.previousElementSibling === anchor && (rarity === null || rarity.nextElementSibling === anchor);
    }

    // Built again only when the augment, the anchor or the place changed, or the game moved our nodes away.
    function showSideSpec(key: string, match: AugmentMatch, anchor: HTMLElement, place: SidePlace): void {
        if (sideSpec !== null && sideSpec.key === key && sideSpec.anchor === anchor && sideSpec.place === place && sideSpecPlaced(sideSpec)) return;
        removeSideSpec();
        const { rarity, box } = buildSideSpec(match);
        if (place === 'inside') {
            if (rarity !== null) anchor.append(rarity);
            anchor.append(box);
        } else if (place === 'top') {
            if (rarity !== null) anchor.prepend(rarity);
            anchor.append(box);
        } else {
            if (rarity !== null) anchor.before(rarity);
            anchor.after(box);
        }
        sideSpec = { key, rarity, box, anchor, place };
    }

    // The list stops 1em above the Equip/Unequip button (styles/augments.css). In the showroom garage the button is placed by itself
    // (styles/showroom_lists.css), so the list cannot push it down, and the room above it depends on the window, the picture and how
    // many lines the name takes: a guess in CSS ran the list under the button on some windows. So it is measured on every pass, from the
    // list's top to the button's top, and written only when it changed. The game's own panel and the Containers screen keep the CSS.
    const SIDE_ROOM_PROPERTY = '--kasp-side-room';

    function fitSideSpec(box: HTMLElement): void {
        const button = box.closest(PANEL_SELECTOR)?.lastElementChild ?? null;
        if (!(button instanceof HTMLElement) || button.contains(box) || getComputedStyle(button).position !== 'absolute') {
            if (box.style.getPropertyValue(SIDE_ROOM_PROPERTY) !== '') box.style.removeProperty(SIDE_ROOM_PROPERTY);
            return;
        }
        const room = `${Math.max(0, Math.floor(button.getBoundingClientRect().top - box.getBoundingClientRect().top))}px`;
        if (box.style.getPropertyValue(SIDE_ROOM_PROPERTY) !== room) box.style.setProperty(SIDE_ROOM_PROPERTY, room);
    }

    function sideSpecTick(item: string, row: Element): void {
        placeSideSpec(item, row);
        if (sideSpec !== null) fitSideSpec(sideSpec.box);
    }

    function placeSideSpec(item: string, row: Element): void {
        // The game's own description block decides first: a visible augment has one, a hidden one does not. A hidden augment's panel is
        // the game's "?" picture and our name beside it, and the spec goes around that name, inside the picture's wrapper (outside it,
        // the panel's spaced-out column pushed the spec onto the button). Our hidden name can still be there for a moment after the game
        // brought its block back, so it is never trusted over the block. The lists' box (LIST_BOX_SELECTOR) counts as the game's block.
        const host = document.querySelector<HTMLElement>(DESCRIPTION_BLOCK_SELECTOR);
        const listBox = host === null ? document.querySelector<HTMLElement>(LIST_BOX_SELECTOR) : null;
        const label = host === null && listBox === null ? document.querySelector<HTMLElement>(`.${SIDE_NAME_CLASS}`) : null;
        const gameName = host?.querySelector(PANEL_NAME_SELECTOR) ?? listBox?.querySelector(LIST_BOX_NAME_SELECTOR) ?? null;
        const name = (gameName?.textContent ?? label?.textContent ?? '').trim();
        const anchor = host ?? listBox ?? label;
        if (anchor === null || name === '') {
            removeSideSpec();
            return;
        }
        const place: SidePlace = host !== null ? 'inside' : listBox !== null ? 'top' : 'around';
        // The same augment in the same place: nothing to look up (this runs on every change of the panel).
        const key = `${item}|${name}|${augmentsFile?.language ?? ''}`;
        if (sideSpec !== null && sideSpec.key === key && sideSpec.anchor === anchor && sideSpec.place === place && sideSpecPlaced(sideSpec)) return;
        const match = selectedMatch(item, row, name);
        if (match === null) {
            removeSideSpec();
            return;
        }
        showSideSpec(key, match, anchor, place);
    }

    // ---- 6. the Containers screen ----

    // A tile on this screen has no name and no turret, and the game's list of rewards (read by injector.ts) has the name only. But each
    // augment's picture is an SVG that draws its turret's badge in the corner, the same on all of that turret's augments. So the badge is
    // learned from the tiles whose name belongs to one turret only, and then every tile has to show its turret's badge to get an answer.
    // A tile the rule is not sure of says there is no information, because a wrong spec is worse than none. Reading every picture takes
    // about a second, so the answers of the last few lists are saved and taken again, after a reload too, only for the exact same list,
    // augment file, version and rule. See blueprint/context/containers-augments-research.md.
    const REWARD_ROOT_SELECTOR = dot(GAME_CLASS.containersScreen);
    const REWARD_TILE_SELECTOR = dot(GAME_CLASS.rewardTile);
    const REWARD_PICTURE_SELECTOR = '[class~="-backgroundImageContain"]';
    const REWARDS_ATTRIBUTE = 'data-kasp-rewards';
    const REWARDS_REQUEST = 'kasp:rewards-request';
    const REWARD_ANSWER_ATTRIBUTE = 'data-kasp-reward-item';
    // A list that cannot be found will not turn up in a second, so the wait between searches doubles until the list changes or the screen is left.
    const REWARD_REQUEST_GAP_MS = 1000;
    const MAX_REWARD_REQUEST_GAP_MS = 60000;
    const REWARD_DOWNLOADS_AT_ONCE = 6;
    const NOT_SURE = '?';
    // How many of a turret's reference tiles must have a drawing for it to count as the turret's badge.
    const BADGE_SHARE = 0.6;
    const BADGE_MIN_TILES = 2;
    const CSS_URL = /url\("?([^")]+)"?\)/;
    const SVG_PATH = /\sd="([^"]+)"/g;
    const ANSWERS_KEY = 'kasp_container_answers';
    const MAX_SAVED_LISTS = 5;
    // Part of the saved answers' id: raise it whenever a change to the name matching, sameDrawing, judgeTiles or workOutTurrets can
    // change an answer, so the answers saved by the old rule are worked out again.
    const RULE_VERSION = 1;

    let rewardListText: string | null = null;
    // Pictures are known by their stable path (old_pictures.ts), because the tile may show the old picture while the game's list holds
    // the new one's address; rewardAddresses keeps that game address, which is the one the badge is learned from.
    let rewardNames: ReadonlyMap<string, string> = new Map();
    let rewardAddresses: ReadonlyMap<string, string> = new Map();
    let rewardRanks: ReadonlyMap<string, string> = new Map();
    let rewardAnswers: ReadonlyMap<string, string> = new Map();
    let answeredList: string | null = null;
    let rewardWorking = false;
    let rewardDownloadFailed = false;
    let lastRewardRequest = 0;
    let rewardRequestGap = REWARD_REQUEST_GAP_MS;
    const rewardDrawings = new Map<string, ReadonlySet<string>>();
    const tilePictures = new WeakMap<Element, { readonly className: string; readonly key: string | null }>();

    function pictureKey(address: string): string {
        return kaspOldPictures.keyOf(address);
    }

    // The devs redrew most augment pictures but not all, and an old file can write a badge's numbers rounded another way
    // (17.255 in the old Vulcan Excelsior, 17.2549 in the new Vulcan tiles). So two drawings with the same letters whose numbers all
    // differ by at most this much are one drawing: in the game's 527 pictures the same drawing differs by at most 0.0005, two
    // different ones by at least 0.25.
    const DRAWING_ALLOWANCE = 0.001;
    const DRAWING_TOKEN = /[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;
    const drawingsByShape = new Map<string, { readonly drawing: string; readonly numbers: readonly number[] }[]>();

    // The first drawing seen that is the same as this one within the allowance, or this one.
    function sameDrawing(drawing: string): string {
        const tokens = drawing.match(DRAWING_TOKEN) ?? [];
        const shape = tokens.map((token) => (/[A-Za-z]/.test(token) ? token : 'n')).join('');
        const numbers = tokens.filter((token) => !/[A-Za-z]/.test(token)).map(Number);
        const known = drawingsByShape.get(shape) ?? [];
        const same = known.find((other) => other.numbers.every((value, index) => Math.abs(value - (numbers[index] ?? NaN)) <= DRAWING_ALLOWANCE));
        if (same !== undefined) return same.drawing;
        known.push({ drawing, numbers });
        drawingsByShape.set(shape, known);
        return drawing;
    }

    // The picture is a CSS background set by a class the game makes per picture, so it is read again only when that class changes:
    // getComputedStyle on every tile of every pass would be too slow.
    function tilePicture(tile: Element): string | null {
        const picture = tile.querySelector(REWARD_PICTURE_SELECTOR);
        if (picture === null) return null;
        const className = picture.className;
        const known = tilePictures.get(tile);
        if (known?.className === className) return known.key;
        const address = CSS_URL.exec(getComputedStyle(picture).backgroundImage)?.[1] ?? null;
        const key = address === null ? null : pictureKey(address);
        tilePictures.set(tile, { className, key });
        return key;
    }

    function readRewardList(text: string | null): void {
        const names = new Map<string, string>();
        const ranks = new Map<string, string>();
        const addresses = new Map<string, string>();
        try {
            const value: unknown = text === null ? [] : JSON.parse(text);
            for (const entry of Array.isArray(value) ? (value as unknown[]) : []) {
                if (!isRecord(entry)) continue;
                const { name, picture, rank } = entry;
                if (typeof name !== 'string' || !isGamePicture(picture)) continue;
                const key = pictureKey(picture);
                names.set(key, name);
                addresses.set(key, picture);
                if (typeof rank === 'string' && RARITY_NAME.test(rank)) ranks.set(key, rank);
            }
        } catch {
            // a list that cannot be read gets no answers
        }
        rewardNames = names;
        rewardRanks = ranks;
        rewardAddresses = addresses;
    }

    async function downloadDrawings(keys: readonly string[]): Promise<boolean> {
        let next = 0;
        let failed = false;
        const worker = async (): Promise<void> => {
            while (next < keys.length) {
                const key = keys[next++];
                if (key === undefined) return;
                const address = rewardAddresses.get(key);
                if (address === undefined) {
                    failed = true;
                    continue;
                }
                try {
                    const res = await fetch(address);
                    if (!res.ok) throw new Error('HTTP ' + res.status);
                    const drawings = new Set<string>();
                    for (const match of (await res.text()).matchAll(SVG_PATH)) drawings.add(sameDrawing((match[1] ?? '').replace(/\s+/g, ' ').trim()));
                    if (drawings.size === 0) throw new Error('no drawing');
                    rewardDrawings.set(key, drawings);
                } catch (e) {
                    failed = true;
                    console.warn(`${LOG} could not read the picture ${address}:`, describeError(e));
                }
            }
        };
        await Promise.all(Array.from({ length: REWARD_DOWNLOADS_AT_ONCE }, worker));
        return !failed;
    }

    // The turrets or "hulls" whose wiki list has this name; a looser match counts only when no turret has it exactly.
    function rewardBuckets(file: AugmentsFile, name: string): ReadonlySet<string> {
        const wanted = normalizeName(name);
        const buckets = Object.keys(file.items);
        const exact = buckets.filter((bucket) => indexFor(file, bucket).has(wanted));
        if (exact.length > 0) return new Set(exact);
        return new Set(
            buckets.filter((bucket) => {
                const index = indexFor(file, bucket);
                return (closestAugment(index, wanted) ?? similarAugment(index, wanted)) !== undefined;
            }),
        );
    }

    // One round: every tile is judged against the badges learned from the given reference tiles.
    function judgeTiles(buckets: ReadonlyMap<string, ReadonlySet<string>>, references: ReadonlyMap<string, readonly string[]>): ReadonlyMap<string, string> {
        const drawnBy = new Map<string, Set<string>>();
        for (const [bucket, addresses] of references) {
            for (const address of addresses) {
                for (const drawing of rewardDrawings.get(address) ?? []) {
                    const owners = drawnBy.get(drawing) ?? new Set<string>();
                    owners.add(bucket);
                    drawnBy.set(drawing, owners);
                }
            }
        }
        // What is drawn on this turret's reference tiles and on no other turret's, leaving out the tile being judged.
        const badgeOf = (bucket: string, judged: string): ReadonlySet<string> => {
            const tiles = (references.get(bucket) ?? []).filter((address) => address !== judged);
            const counts = new Map<string, number>();
            for (const address of tiles) {
                for (const drawing of rewardDrawings.get(address) ?? []) {
                    if (drawnBy.get(drawing)?.size === 1) counts.set(drawing, (counts.get(drawing) ?? 0) + 1);
                }
            }
            const needed = tiles.length === 1 ? 1 : Math.max(BADGE_MIN_TILES, BADGE_SHARE * tiles.length);
            return new Set([...counts].filter(([, count]) => count >= needed).map(([drawing]) => drawing));
        };
        const answers = new Map<string, string>();
        for (const [address, candidates] of buckets) {
            const drawings = rewardDrawings.get(address) ?? new Set<string>();
            const scored: { bucket: string; matches: number }[] = [];
            const withoutReferences: string[] = [];
            for (const bucket of candidates) {
                if (!(references.get(bucket) ?? []).some((reference) => reference !== address)) {
                    withoutReferences.push(bucket);
                    continue;
                }
                scored.push({ bucket, matches: [...badgeOf(bucket, address)].filter((drawing) => drawings.has(drawing)).length });
            }
            scored.sort((a, b) => b.matches - a.matches);
            const best = scored[0];
            const [lone] = withoutReferences;
            let answer = NOT_SURE;
            if (best !== undefined && best.matches >= 1 && (scored[1]?.matches ?? 0) === 0) answer = best.bucket;
            // Only two turrets are possible, and one of them has no tile of its own to learn from (Firebird and Freeze share their mixes).
            else if (lone !== undefined && withoutReferences.length === 1 && candidates.size === 2 && (best?.matches ?? 0) === 0) answer = lone;
            answers.set(address, answer);
        }
        return answers;
    }

    // Two rounds. The first learns from the tiles whose name belongs to one turret only. The second learns from every tile the first placed,
    // because a turret with few such tiles has little to learn from: Firebird has none, so its Camper needs its mixes placed first.
    function workOutTurrets(file: AugmentsFile, names: ReadonlyMap<string, string>): ReadonlyMap<string, string> {
        const buckets = new Map<string, ReadonlySet<string>>();
        for (const [address, name] of names) buckets.set(address, rewardBuckets(file, name));
        const namedOnce = new Map<string, string[]>();
        for (const [address, candidates] of buckets) {
            const [only] = candidates;
            if (candidates.size === 1 && only !== undefined) namedOnce.set(only, [...(namedOnce.get(only) ?? []), address]);
        }
        const placed = new Map<string, string[]>();
        for (const [address, answer] of judgeTiles(buckets, namedOnce)) {
            if (answer !== NOT_SURE) placed.set(answer, [...(placed.get(answer) ?? []), address]);
        }
        return judgeTiles(buckets, placed);
    }

    // The answers depend on the list, the augment file's names and the rule, so all of them are in the id of the saved answers.
    async function listId(text: string, file: AugmentsFile): Promise<string | null> {
        try {
            const source = JSON.stringify([RULE_VERSION, chrome.runtime.getManifest().version, file.language, file.generatedAt, text]);
            const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
            return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
        } catch {
            return null;
        }
    }

    function readSavedLists(): Record<string, unknown>[] {
        try {
            const raw = localStorage.getItem(ANSWERS_KEY);
            const value: unknown = raw === null ? [] : JSON.parse(raw);
            return (Array.isArray(value) ? (value as unknown[]) : []).filter(isRecord).filter((saved) => typeof saved['id'] === 'string');
        } catch {
            return [];
        }
    }

    // The saved answers of this list, only when there is a valid answer for every one of its pictures.
    function savedAnswers(id: string, names: ReadonlyMap<string, string>, file: AugmentsFile): ReadonlyMap<string, string> | null {
        const stored = readSavedLists().find((saved) => saved['id'] === id)?.['answers'];
        if (!isRecord(stored)) return null;
        const answers = new Map<string, string>();
        for (const key of names.keys()) {
            const answer = stored[key];
            if (typeof answer !== 'string' || (answer !== NOT_SURE && file.items[answer] === undefined)) return null;
            answers.set(key, answer);
        }
        return answers;
    }

    let answersSaveWarned = false;

    function saveAnswers(id: string, answers: ReadonlyMap<string, string>): void {
        try {
            const others = readSavedLists().filter((saved) => saved['id'] !== id);
            const lists = [{ id, answers: Object.fromEntries(answers) }, ...others].slice(0, MAX_SAVED_LISTS);
            localStorage.setItem(ANSWERS_KEY, JSON.stringify(lists));
        } catch (e) {
            if (answersSaveWarned) return;
            answersSaveWarned = true;
            console.warn(`${LOG} could not save the Containers answers:`, describeError(e));
        }
    }

    // The whole list is learned from, never the tiles on screen, and only when every picture was read: fewer pictures could change an answer.
    // A list worked out before, on this page or an earlier one, takes its saved answers and reads no picture.
    async function learnRewards(text: string, names: ReadonlyMap<string, string>, file: AugmentsFile): Promise<void> {
        rewardWorking = true;
        try {
            const id = await listId(text, file);
            const saved = id === null ? null : savedAnswers(id, names, file);
            if (saved !== null) {
                rewardAnswers = saved;
            } else {
                const missing = [...names.keys()].filter((address) => !rewardDrawings.has(address));
                if (!(await downloadDrawings(missing))) {
                    rewardDownloadFailed = true;
                    return;
                }
                rewardAnswers = workOutTurrets(file, names);
                if (id !== null) saveAnswers(id, rewardAnswers);
            }
            answeredList = text;
        } finally {
            rewardWorking = false;
        }
        // Nothing on the page changes when the answers are ready, so the tiles' answers would wait for the timer's next pass.
        boxTick();
    }

    // The left panel of the Containers screen shows the clicked reward (its picture, the game's rank line, its name and description).
    // Like the garage's panel, it gets the augment's rank word and spec after a click on a tile. Many tiles share one name (an
    // Excelsior per turret), so the tile itself is remembered at the click, and its turret is the one worked out above. A click on the
    // card's probability label lands on the card around the tile, so the tile is found from there too.
    const REWARD_NAME_SELECTOR = dot(GAME_CLASS.rewardName);
    let clickedReward: Element | null = null;

    feature.listen<MouseEvent>(
        document,
        'click',
        (event) => {
            const target = event.target;
            if (!(target instanceof Element) || target.closest(REWARD_ROOT_SELECTOR) === null) return;
            const tile = target.closest(REWARD_TILE_SELECTOR)
                ?? target.closest(`:has(> ${REWARD_TILE_SELECTOR})`)?.querySelector(`:scope > ${REWARD_TILE_SELECTOR}`)
                ?? null;
            // A click that lands on no tile (the left panel, the space between tiles) picks nothing: the game keeps showing its
            // reward, so ours stays too, as in the garage's list (owner 2026-12-12: the spec went away on such a click).
            if (tile !== null) clickedReward = tile;
        },
        true,
    );

    // Says there is no information: a tile with no wiki text, or one the rule is not sure of.
    function noInformation(file: AugmentsFile, name: string, rank: string | undefined): AugmentMatch {
        const augment: Augment = { name, advantages: [], disadvantages: [], rarity: rank === undefined ? null : (FRAME_RANKS_BY_GAME[rank] ?? null) };
        return { language: file.language, augment, missing: true };
    }

    // Drawn only while the panel shows the clicked tile's name (the game may have moved on, by keyboard for one).
    function rewardSpecTick(root: Element): void {
        const tile = clickedReward !== null && root.contains(clickedReward) ? clickedReward : null;
        const nameBox = root.querySelector<HTMLElement>(REWARD_NAME_SELECTOR);
        const key = tile === null ? null : tilePicture(tile);
        const name = key === null ? undefined : rewardNames.get(key);
        const answer = key === null ? undefined : rewardAnswers.get(key);
        const file = augmentsFile;
        if (nameBox === null || key === null || name === undefined || answer === undefined || file === null || (nameBox.textContent ?? '').trim() !== name) {
            removeSideSpec();
            return;
        }
        const match = (answer === NOT_SURE ? null : findAugment(answer, name)) ?? noInformation(file, name, rewardRanks.get(key));
        showSideSpec(`${answer}|${name}|${match.language}|${match.missing === true}`, match, nameBox, 'around');
    }

    function containerTick(root: Element): void {
        const tiles = Array.from(root.querySelectorAll(REWARD_TILE_SELECTOR));
        const text = root.getAttribute(REWARDS_ATTRIBUTE);
        if (text !== rewardListText) {
            rewardListText = text;
            rewardRequestGap = REWARD_REQUEST_GAP_MS;
            readRewardList(text);
        }
        const pictures = tiles.map(tilePicture);
        const now = Date.now();
        const unknownTile = pictures.some((address) => address?.endsWith('.svg') === true && !rewardNames.has(address));
        if ((text === null || unknownTile) && now - lastRewardRequest >= rewardRequestGap) {
            lastRewardRequest = now;
            rewardRequestGap = Math.min(rewardRequestGap * 2, MAX_REWARD_REQUEST_GAP_MS);
            window.dispatchEvent(new CustomEvent(REWARDS_REQUEST));
        }
        const file = augmentsFile;
        if (file !== null && text !== null && text !== answeredList && !rewardWorking && !rewardDownloadFailed && rewardNames.size > 0) {
            feature.guard(learnRewards)(text, rewardNames, file);
        }
        tiles.forEach((tile, index) => {
            const address = pictures[index];
            const answer = address === null || address === undefined ? undefined : rewardAnswers.get(address);
            if (answer === undefined) tile.removeAttribute(REWARD_ANSWER_ATTRIBUTE);
            else if (tile.getAttribute(REWARD_ANSWER_ATTRIBUTE) !== answer) tile.setAttribute(REWARD_ANSWER_ATTRIBUTE, answer);
        });
        rewardSpecTick(root);
    }

    // ---- 7. the augments in the battle tab (build-plan 18d) ----

    // In the battle tab the game shows a player's augments only as icons. It writes each icon's augment number on it
    // (data-kasp-augment, src/injector.ts), and this bundled list, made from the game's own garage list with scripts/augment-ids/,
    // turns the number into the turret or hull and the augment's name in each language.
    const AUGMENT_NUMBER_ATTRIBUTE = 'data-kasp-augment';
    const AUGMENT_NUMBER = /^\d{1,20}$/;
    const AUGMENT_ITEM = /^[a-z]{2,20}$/;
    const MAX_AUGMENT_NAME = 200;

    interface NumberedAugment {
        readonly item: string;
        readonly EN: string | undefined;
        readonly RU: string | undefined;
    }

    const augmentNumbers = new Map<string, NumberedAugment>();

    function readNumberedAugment(value: unknown): NumberedAugment | null {
        if (!isRecord(value) || typeof value['item'] !== 'string' || !AUGMENT_ITEM.test(value['item'])) return null;
        const name = (text: unknown): string | undefined =>
            typeof text === 'string' && text !== '' && text.length <= MAX_AUGMENT_NAME ? text : undefined;
        return { item: value['item'], EN: name(value['EN']), RU: name(value['RU']) };
    }

    async function loadAugmentNumbers(): Promise<void> {
        try {
            const response = await fetch(chrome.runtime.getURL('data/augment_ids.json'));
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data: unknown = await response.json();
            if (!isRecord(data) || data['schemaVersion'] !== 1 || !isRecord(data['augments'])) throw new Error('not a list of augment numbers');
            let left = 0;
            for (const [number, value] of Object.entries(data['augments'])) {
                const entry = AUGMENT_NUMBER.test(number) ? readNumberedAugment(value) : null;
                if (entry === null) left++;
                else augmentNumbers.set(number, entry);
            }
            if (left > 0) console.warn(`${LOG} ${left} lines of the augment number list were left out`);
        } catch (e: unknown) {
            console.warn(`${LOG} could not load the augment number list, the battle tab shows no augment info:`, describeError(e));
        }
    }

    // The wiki's text for an augment number, or the box that says there is no information yet (a new augment the list does not
    // know, until it is made again, or one the wiki lacks).
    function battleMatch(number: string): AugmentMatch | null {
        const file = augmentsFile;
        if (file === null) return null;
        const entry = augmentNumbers.get(number);
        const name = entry?.[file.language];
        if (entry !== undefined && name !== undefined && (entry.item === 'hulls' || file.items[entry.item] !== undefined)) {
            const found = findAugment(entry.item, name);
            if (found !== null) return found;
        }
        return { language: file.language, augment: { name: name ?? '?', advantages: [], disadvantages: [], rarity: null }, missing: true };
    }

    // The battle tab's box is the garage's box with its own id, made small by styles/battle_tab.css (the owner's choice of
    // 2026-11-10).
    const BATTLE_BOX_ID = 'kasp-battle-box';

    function getBattleBox(): HTMLElement {
        const existing = document.getElementById(BATTLE_BOX_ID);
        if (existing !== null) return existing;
        const box = element('div', 'kasp-spec-tooltip');
        box.id = BATTLE_BOX_ID;
        document.body.append(box);
        return box;
    }

    // The shown box's size, measured once each time it is filled and shown: the mouse moves only place it. The effect and note
    // pictures have no fixed width, so one not loaded yet measures again when it loads (once each, not per move).
    let battleBoxSize = { width: 0, height: 0 };

    function measureBattleBox(box: HTMLElement): void {
        const { width, height } = box.getBoundingClientRect();
        battleBoxSize = { width, height };
    }

    function showBattleBox(match: AugmentMatch, event: MouseEvent): void {
        const box = getBattleBox();
        fillSpecBox(box, match);
        box.style.display = 'block';
        measureBattleBox(box);
        for (const picture of box.querySelectorAll('img')) {
            if (picture.complete) continue;
            feature.onElement(picture, 'load', () => {
                if (picture.isConnected && box.style.display !== 'none') measureBattleBox(box);
            }, { once: true });
        }
        placeNearMouse(box, event, battleBoxSize);
    }

    // The icon the box is showing for. The game removes the whole table when Tab is released, which fires no mouseout, so the
    // box also goes on Tab's keyup and as soon as the mouse moves while its icon is gone.
    let battleIcon: Element | null = null;
    // the removers of the two mouse listeners, while the box shows
    const followingMouse: Array<() => void> = [];

    // Added while the box shows and removed when it goes, so a mouse move costs nothing the rest of the time.
    function onBattleMouseMove(event: MouseEvent): void {
        if (battleIcon === null) return;
        if (battleIcon.isConnected) placeNearMouse(getBattleBox(), event, battleBoxSize);
        else hideBattleBox();
    }

    function onBattleMouseOut(event: MouseEvent): void {
        if (battleIcon === null) return;
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !battleIcon.contains(next)) hideBattleBox();
    }

    function hideBattleBox(): void {
        if (battleIcon === null) return;
        battleIcon = null;
        for (const remove of followingMouse.splice(0)) remove();
        const box = document.getElementById(BATTLE_BOX_ID);
        if (box !== null) box.style.display = 'none';
    }

    // One set of listeners for the whole page, no watcher: they only look at what the mouse is on, and the mouse moves are only
    // followed while the box shows.
    function followBattleIcons(): void {
        feature.listen<MouseEvent>(document, 'mouseover', (event) => {
            if (!battleInfoOn) return;
            const icon = event.target instanceof Element ? event.target.closest(`[${AUGMENT_NUMBER_ATTRIBUTE}]`) : null;
            if (icon === null || icon === battleIcon) return;
            const number = icon.getAttribute(AUGMENT_NUMBER_ATTRIBUTE) ?? '';
            if (!AUGMENT_NUMBER.test(number)) return;
            const match = battleMatch(number);
            if (match === null) return;
            if (battleIcon === null) {
                followingMouse.push(
                    feature.listen(document, 'mousemove', onBattleMouseMove, true),
                    feature.listen(document, 'mouseout', onBattleMouseOut, true),
                );
            }
            battleIcon = icon;
            showBattleBox(match, event);
        }, true);
        feature.listen<KeyboardEvent>(window, 'keyup', (event) => {
            if (event.code === 'Tab') hideBattleBox();
        }, true);
        feature.listen<KeyboardEvent>(window, 'keydown', (event) => {
            if (event.code === 'Escape' || event.code === 'KeyZ') hideBattleBox();
        }, true);
    }

    // The battle tab's part starts the first time its switch is on, at start or later in the session.
    let battleStarted = false;

    function startBattleInfo(): void {
        if (battleStarted) return;
        battleStarted = true;
        feature.guard(loadAugmentsOnce)();
        feature.guard(loadAugmentNumbers)();
        followBattleIcons();
    }

    function onBattleSwitch(on: boolean): void {
        battleInfoOn = on;
        if (on) startBattleInfo();
        else hideBattleBox();
    }

    // ---- 8. the tick ----

    function tick(): void {
        itemTick();
        boxTick();
    }

    // The game draws the tiles by itself and nothing says when, so the page is watched instead of polled: the boxes go on
    // in the next frame after the tiles appear. One pass per frame at most, since the page changes constantly. The timer
    // stays as a safety net for any state reached without a page change.
    let scheduled = false;
    const observer = feature.observer((records) => {
        rowTick(records);
        if (panelChanged(records)) panelTick();
        if (scheduled) return;
        scheduled = true;
        feature.frame(() => {
            scheduled = false;
            tick();
        });
    });

    // The page is watched only while one of the garage's screens or the Containers screen is on, on every screen (the screen
    // service, src/modules/core/battle.ts, from page_marks.ts's marks, so nothing here looks for them): the lobby's and a battle's
    // many page changes wake nothing (audit 2026-11-30, F-74: the lobby's were watched, with two clocks). The garage can be opened
    // from a battle to change equipment, and the service says so then too.
    let watching = false;
    let tickTimer: number | undefined;

    function setWatching(on: boolean): void {
        if (on === watching) return;
        watching = on;
        if (on) {
            observer.observe(document.documentElement, { childList: true, subtree: true });
            tickTimer = feature.interval(tick, TICK_MS);
        } else {
            observer.disconnect();
            if (tickTimer !== undefined) feature.clear(tickTimer);
            tickTimer = undefined;
        }
        // Coming back, it catches up at once; going, it takes away what is left of the garage's drawings.
        tick();
    }

    // After the load event, so the game's own start-up is not delayed.
    function start(): void {
        // First, so turning the battle switch on later works even when every switch was off at start.
        kaspSwitches.onChange(BATTLE_INFO_SWITCH_KEY, feature.guard(onBattleSwitch));
        if (!infoOn && !hiddenOn && !battleInfoOn) {
            console.log(`${LOG} disabled (switches ${INFO_SWITCH_KEY}, ${HIDDEN_SWITCH_KEY} and ${BATTLE_INFO_SWITCH_KEY} are off)`);
            return;
        }
        if (!infoOn) console.log(`${LOG} augment info off (switch ${INFO_SWITCH_KEY})`);
        if (!hiddenOn) console.log(`${LOG} hidden cards off (switch ${HIDDEN_SWITCH_KEY})`);
        if (!battleInfoOn) console.log(`${LOG} battle tab augment info off (switch ${BATTLE_INFO_SWITCH_KEY})`);
        if (infoOn) feature.guard(loadAugmentsOnce)();
        if (battleInfoOn) startBattleInfo();
        // The garage's part: the item names (bundled) are needed by the info and the hidden cards, to know the item on screen.
        if (!infoOn && !hiddenOn) return;
        feature.guard(loadItemNames)();
        // without the service (its file did not run), always watched
        setWatching(kaspGarage.isOn());
        kaspGarage.onChange(feature.guard(setWatching));
    }

    // Switched off by its box: the battle box hides, and the garage's drawings go, since nothing would follow the screens any more.
    feature.onOff(() => {
        hideBattleBox();
        removeHiddenMarks();
        removeSideSpec();
        document.querySelectorAll(`[${REWARD_ANSWER_ATTRIBUTE}]`).forEach((tile) => tile.removeAttribute(REWARD_ANSWER_ATTRIBUTE));
    });
    if (document.readyState === 'complete') start();
    else feature.listen(window, 'load', start, { once: true });
});
