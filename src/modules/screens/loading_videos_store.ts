// The player's own loading screen videos (owner 2026-12-16): one for the battle loading screen, one for the plain loading screen and
// one for the start screen. A video is
// far too big for localStorage (about 5 MB for the whole site, shared with the game), so it is kept as the file itself in the site's
// IndexedDB, which the extension's scripts in both worlds share with the page. Nothing is shrunk: the browser cannot re-encode a
// video, so a file is checked (fromFile) and kept as picked. The settings tab saves and removes them; the screens read them.

import type { KaspLoadingScreenKey } from './loading_screens';

export type KaspLoadingVideoKey = KaspLoadingScreenKey;

export interface KaspLoadingVideo {
    readonly blob: Blob;
    readonly name: string;
}

export type KaspVideoCheck =
    | { readonly ok: true; readonly video: KaspLoadingVideo }
    | { readonly ok: false; readonly reason: 'notVideo' | 'videoTooBig' | 'videoTooLarge' };

const DATABASE = 'kasp-loading-videos';
const STORE = 'videos';
// The owner's limits (2026-12-16): at most 50 MB and full HD, either way round; a bigger video slows a battle's loading on a weak PC.
const MAX_BYTES = 50 * 1024 * 1024;
const MAX_LONG_SIDE = 1920;
const MAX_SHORT_SIDE = 1080;
// How long the browser may take to show the first frame before the file counts as one it cannot play.
const CHECK_MS = 15_000;

function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE, 1);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    });
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return open().then(
        (database) =>
            new Promise<T>((resolve, reject) => {
                const transaction = database.transaction(STORE, mode);
                const request = work(transaction.objectStore(STORE));
                transaction.oncomplete = () => {
                    database.close();
                    resolve(request.result);
                };
                transaction.onerror = transaction.onabort = () => {
                    database.close();
                    reject(transaction.error ?? request.error ?? new Error('IndexedDB transaction failed'));
                };
            }),
    );
}

function isVideo(value: unknown): value is KaspLoadingVideo {
    if (typeof value !== 'object' || value === null) return false;
    const { blob, name } = value as { blob?: unknown; name?: unknown };
    return blob instanceof Blob && blob.size > 0 && blob.size <= MAX_BYTES && typeof name === 'string';
}

// The saved video, or null with none (or one that is not what this file saves).
export async function getLoadingVideo(key: KaspLoadingVideoKey): Promise<KaspLoadingVideo | null> {
    const value: unknown = await run('readonly', (store) => store.get(key));
    return isVideo(value) ? value : null;
}

// Rejects when the browser has no room left (QuotaExceededError) or no IndexedDB.
export async function saveLoadingVideo(key: KaspLoadingVideoKey, video: KaspLoadingVideo): Promise<void> {
    await run('readwrite', (store) => store.put({ blob: video.blob, name: video.name }, key));
}

export async function removeLoadingVideo(key: KaspLoadingVideoKey): Promise<void> {
    await run('readwrite', (store) => store.delete(key));
}

// Checks a picked file before it is saved: at most MAX_BYTES, a video the browser can show (its first frame decodes) and at most
// full HD. Done on a hidden video element of its own, never put in the page.
export function checkLoadingVideo(file: File): Promise<KaspVideoCheck> {
    if (file.size > MAX_BYTES) return Promise.resolve({ ok: false, reason: 'videoTooBig' });
    return new Promise((resolve) => {
        const video = document.createElement('video');
        const address = URL.createObjectURL(file);
        let timer = 0;
        const done = (result: KaspVideoCheck): void => {
            clearTimeout(timer);
            video.onloadeddata = video.onerror = null;
            video.removeAttribute('src');
            video.load();
            URL.revokeObjectURL(address);
            resolve(result);
        };
        timer = window.setTimeout(() => done({ ok: false, reason: 'notVideo' }), CHECK_MS);
        video.onerror = () => done({ ok: false, reason: 'notVideo' });
        video.onloadeddata = () => {
            const long = Math.max(video.videoWidth, video.videoHeight);
            const short = Math.min(video.videoWidth, video.videoHeight);
            if (long === 0) done({ ok: false, reason: 'notVideo' });
            else if (long > MAX_LONG_SIDE || short > MAX_SHORT_SIDE) done({ ok: false, reason: 'videoTooLarge' });
            else done({ ok: true, video: { blob: file, name: file.name } });
        };
        video.muted = true;
        video.preload = 'auto';
        video.src = address;
    });
}
