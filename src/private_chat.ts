// The lobby chat's private talks (build-plan 45b and 45c, owner 2026-12-17). The game files a private message under the channel
// open when it arrives (live proof, 2026-12-17), so it is gone from view on a channel change and pushed out after 100 newer
// messages there. Every new message passes through keep() (the injector's hook in the game's new-messages loop); the private ones
// are kept here, one talk per player, for the Private view of the chat. Built into js/injector.js (src/injector.ts imports it);
// test/private-chat.test.mjs runs it alone.

// The game's names for the message's and the user's parts, read from its code when it is patched.
export interface ChatFields {
    readonly mode: string;
    readonly id: string;
    readonly source: string;
    readonly target: string;
    // seconds since the message was sent, as the game got it (its timePassedInSec)
    readonly time: string;
    // the user's name, a method
    readonly uid: string;
    // the game's list methods (its Kotlin lists): iterator(), hasNext(), next(), add(item)
    readonly list: { readonly iterator: string; readonly hasNext: string; readonly next: string; readonly add: string };
}

// One talk: the other player's name and the game's own message objects, oldest first.
export interface PrivateTalk {
    readonly partner: string;
    readonly messages: unknown[];
    unread: number;
    // the order of the talk's last message among all kept, for the chips (newest talk first)
    last: number;
}

// Caps, so a long session never grows without end: the newest are kept.
export const TALK_MESSAGES = 200;
export const TALKS = 50;
// A message older than this when it comes is not new (the chat's history, loaded when the game starts): kept, but not counted unread.
export const FRESH_SECONDS = 60;

export const talks = new Map<string, PrivateTalk>();
const seenIds = new Set<string>();
let order = 0;

// The chat's view (step 5, A1 of the pictures): null is the game's own list (GENERAL); a name is that player's talk (PRIVATE, his
// chip picked); '' is PRIVATE with no talk yet, which the first talk to come opens.
let view: string | null = null;
// whether the clan chat is open (its list is always the game's own, and the switch bar hides)
let clan = false;

export function viewOf(): string | null {
    return view;
}

export function inClan(): boolean {
    return clan;
}

export function setView(partner: string | null): void {
    view = partner;
    changed();
}

// Who a typed message with no address of its own goes to (step 6, the injector's patchChatAddress): the picked talk's player, never
// in the clan chat; null: where the game sends it.
export function sendTo(): string | null {
    return view === null || view === '' || clan ? null : view;
}

// Whether the game's writing of an address into the chat box (after a send) is left out: the picked talk's own private address,
// which a message with none gets anyway, so the box stays clean.
export function hidesAddress(uid: unknown, mode: unknown): boolean {
    const to = sendTo();
    return to !== null && uid === to && String(mode) === 'PRIVATE';
}

// Told (once per turn of the page's work, however many changes) whenever a talk, a count, the view or the clan chat changes, for the
// switch bar.
let listener: (() => void) | null = null;
let due = false;

export function onChange(action: () => void): void {
    listener = action;
}

function changed(): void {
    if (due || listener === null) return;
    due = true;
    queueMicrotask(() => {
        due = false;
        listener?.();
    });
}

function call(target: unknown, method: string): unknown {
    const fn = (target as Record<string, unknown> | null)?.[method];
    return typeof fn === 'function' ? (fn as () => unknown).call(target) : undefined;
}

// The player's own id is the game's user id (a Long, its text the same number as the user's id part): a user object of the
// player's own has a part whose text is that id.
function isOwn(user: unknown, ownUserId: string): boolean {
    if (user === null || typeof user !== 'object') return false;
    return Object.values(user).some((value) => value !== null && typeof value === 'object' && String(value) === ownUserId);
}

// Keeps a private message in its talk. Returns the talk, or null for a message that is not private (or already kept).
export function keep(message: unknown, fields: ChatFields, ownUserId: string): PrivateTalk | null {
    if (message === null || typeof message !== 'object' || ownUserId === '') return null;
    const parts = message as Record<string, unknown>;
    if (!isPrivate(message, fields)) return null;
    const id = String(parts[fields.id]);
    if (seenIds.has(id)) return null;
    const source = parts[fields.source];
    const target = parts[fields.target];
    const fromMe = isOwn(source, ownUserId);
    const partner = call(fromMe ? target : source, fields.uid);
    if (typeof partner !== 'string' || partner === '') return null;
    seenIds.add(id);
    let talk = talks.get(partner);
    if (talk === undefined) {
        talk = { partner, messages: [], unread: 0, last: 0 };
        talks.set(partner, talk);
    }
    talk.messages.push(message);
    if (talk.messages.length > TALK_MESSAGES) talk.messages.shift();
    talk.last = ++order;
    // counted even in the talk on screen: the chat clears it as it draws the talk (listFor), which it does only while it is open
    if (!fromMe && !(Number(parts[fields.time]) > FRESH_SECONDS)) talk.unread++;
    if (view === '') view = partner;
    if (talks.size > TALKS) {
        const oldest = [...talks.values()].reduce((a, b) => (a.last <= b.last ? a : b));
        talks.delete(oldest.partner);
        if (view === oldest.partner) view = '';
    }
    changed();
    return talk;
}

// The game's own maker of an empty list, handed over with every new message (the new-messages loop has it at hand).
let makeList: (() => unknown) | null = null;

export function setListMaker(maker: unknown): void {
    if (makeList === null && typeof maker === 'function') makeList = maker as () => unknown;
}

function isPrivate(message: unknown, fields: ChatFields): boolean {
    return message !== null && typeof message === 'object' && String((message as Record<string, unknown>)[fields.mode]) === 'PRIVATE';
}

function itemsOf(list: unknown, fields: ChatFields): unknown[] {
    const items: unknown[] = [];
    const walker = call(list, fields.list.iterator);
    while (call(walker, fields.list.hasNext) === true) items.push(call(walker, fields.list.next));
    return items;
}

// The channel's messages without the private ones: the same list when it has none (nothing to redraw), else a new list of the
// game's own kind. Without the game's list maker the list is given back whole. The chat asks on every change of the game's store,
// so the last answer is kept: the same messages (the game adds to its list in place, so they are compared, not the list) give the
// same list back, which the game sees as unchanged at once, instead of a new one it compares message by message.
let filtered: { readonly items: readonly unknown[]; readonly list: unknown } | null = null;

export function withoutPrivate(list: unknown, fields: ChatFields): unknown {
    const items = itemsOf(list, fields);
    if (makeList === null || !items.some((message) => isPrivate(message, fields))) return list;
    const last = filtered;
    if (last !== null && last.items.length === items.length && last.items.every((message, at) => message === items[at])) return last.list;
    const kept = makeList();
    for (const message of items) if (!isPrivate(message, fields)) call1(kept, fields.list.add, message);
    filtered = { items, list: kept };
    return kept;
}

function call1(target: unknown, method: string, value: unknown): void {
    const fn = (target as Record<string, unknown> | null)?.[method];
    if (typeof fn === 'function') (fn as (value: unknown) => unknown).call(target, value);
}

// A talk as a list of the game's own kind, made again only when the talk has a new message or another talk is shown (the chat asks
// on every change of the game's store, and the same list is then the same picture, with nothing redrawn).
let made: { readonly talk: PrivateTalk | undefined; readonly last: number; readonly list: unknown } | null = null;

function talkList(talk: PrivateTalk | undefined, fields: ChatFields): unknown {
    if (makeList === null) return null;
    const last = talk?.last ?? 0;
    if (made !== null && made.talk === talk && made.last === last) return made.list;
    const list = makeList();
    for (const message of talk?.messages ?? []) call1(list, fields.list.add, message);
    made = { talk, last, list };
    return list;
}

// The list the chat window shows, asked by the game's chat on every change of its store while the chat is open: the clan chat's
// list as it is; in GENERAL the channel's list without its private messages; in PRIVATE the picked talk (read now: its count goes).
export function listFor(list: unknown, clanChat: unknown, fields: ChatFields): unknown {
    const nowClan = clanChat === true;
    if (nowClan !== clan) {
        clan = nowClan;
        changed();
    }
    if (nowClan) return list;
    if (view === null) return withoutPrivate(list, fields);
    const talk = talks.get(view);
    if (talk !== undefined && talk.unread > 0) {
        talk.unread = 0;
        changed();
    }
    return talkList(talk, fields) ?? withoutPrivate(list, fields);
}

// The talks, newest first.
export function talksByLast(): PrivateTalk[] {
    return [...talks.values()].sort((a, b) => b.last - a.last);
}

// For a test only: forget everything.
export function clearTalks(): void {
    talks.clear();
    seenIds.clear();
    order = 0;
    view = null;
    clan = false;
    made = null;
    filtered = null;
    due = false;
}
