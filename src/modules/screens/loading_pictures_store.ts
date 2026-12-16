// The player's own pictures for the random loading screens (build-plan 44, owner 2026-12-16), in place of the bundled pack of item
// 30. Up to MAX_LOADING_PICTURES pictures, each already shrunk by kaspLoadingScreens.fromFileWithThumb, kept in the site's IndexedDB
// (far too many for localStorage). Two stores under the same keys: `pictures` holds the full picture, `thumbs` its small copy, so
// the settings strip reads only the small copies and a loading screen reads one full picture at a time, never the whole list.
// The page and the game share this origin's databases, so a value read back is checked before anything uses it.

export const MAX_LOADING_PICTURES = 150;

export interface KaspLoadingThumb {
    readonly key: number;
    readonly thumb: string;
}

const DATABASE = 'kasp-loading-pictures';
const PICTURES = 'pictures';
const THUMBS = 'thumbs';

function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DATABASE, 1);
        request.onupgradeneeded = () => {
            const database = request.result;
            if (!database.objectStoreNames.contains(PICTURES)) database.createObjectStore(PICTURES, { autoIncrement: true });
            if (!database.objectStoreNames.contains(THUMBS)) database.createObjectStore(THUMBS);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    });
}

// Runs work in one transaction over the named stores and gives its answer once the transaction is done (so a write is saved).
function run<T>(stores: string[], mode: IDBTransactionMode, work: (transaction: IDBTransaction) => Promise<T> | T): Promise<T> {
    return open().then(
        (database) =>
            new Promise<T>((resolve, reject) => {
                const transaction = database.transaction(stores, mode);
                let answer: T;
                let failed: unknown = null;
                transaction.oncomplete = () => {
                    database.close();
                    if (failed === null) resolve(answer);
                    else reject(failed);
                };
                transaction.onerror = () => {
                    database.close();
                    reject(transaction.error ?? new Error('IndexedDB transaction failed'));
                };
                transaction.onabort = () => {
                    database.close();
                    reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
                };
                Promise.resolve(work(transaction)).then(
                    (value) => {
                        answer = value;
                    },
                    (error: unknown) => {
                        failed = error;
                        transaction.abort();
                    },
                );
            }),
    );
}

function asked<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
    });
}

const isKey = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;

// The saved pictures' keys, oldest first.
export function loadingPictureKeys(): Promise<number[]> {
    return run([PICTURES], 'readonly', (transaction) => asked(transaction.objectStore(PICTURES).getAllKeys())).then((keys) => keys.filter(isKey));
}

// One saved picture, or null when it is gone or not text.
export function loadingPicture(key: number): Promise<string | null> {
    return run([PICTURES], 'readonly', (transaction) => asked<unknown>(transaction.objectStore(PICTURES).get(key))).then((value) =>
        typeof value === 'string' ? value : null,
    );
}

// The small copies, oldest first, for the settings strip.
export function loadingThumbs(): Promise<KaspLoadingThumb[]> {
    return run([THUMBS], 'readonly', async (transaction) => {
        const store = transaction.objectStore(THUMBS);
        const [keys, values] = await Promise.all([asked(store.getAllKeys()), asked<unknown[]>(store.getAll())]);
        const thumbs: KaspLoadingThumb[] = [];
        keys.forEach((key, index) => {
            const thumb = values[index];
            if (isKey(key) && typeof thumb === 'string') thumbs.push({ key, thumb });
        });
        return thumbs;
    });
}

export function countLoadingPictures(): Promise<number> {
    return run([PICTURES], 'readonly', (transaction) => asked(transaction.objectStore(PICTURES).count()));
}

// Saves a picture and its small copy together; rejects when the browser has no room (nothing is then saved).
export function addLoadingPicture(picture: string, thumb: string): Promise<number> {
    return run([PICTURES, THUMBS], 'readwrite', async (transaction) => {
        const key = await asked(transaction.objectStore(PICTURES).add(picture));
        if (!isKey(key)) throw new Error('unexpected key');
        await asked(transaction.objectStore(THUMBS).put(thumb, key));
        return key;
    });
}

export function removeLoadingPicture(key: number): Promise<void> {
    return run([PICTURES, THUMBS], 'readwrite', async (transaction) => {
        await asked(transaction.objectStore(PICTURES).delete(key));
        await asked(transaction.objectStore(THUMBS).delete(key));
    });
}

export function clearLoadingPictures(): Promise<void> {
    return run([PICTURES, THUMBS], 'readwrite', async (transaction) => {
        await asked(transaction.objectStore(PICTURES).clear());
        await asked(transaction.objectStore(THUMBS).clear());
    });
}
