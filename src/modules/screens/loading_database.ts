// The one way the two loading stores (loading_pictures_store.ts, loading_videos_store.ts) use the site's IndexedDB: each has a database
// of its own, opened for one piece of work and closed again.

// Runs work in one transaction over the named stores and gives its answer once the transaction is done (so a write is saved). It rejects
// with what went wrong: the request's own error, or the transaction's (QuotaExceededError when the browser has no room), or when there
// is no IndexedDB.
type Run = <T>(stores: string[], mode: IDBTransactionMode, work: (transaction: IDBTransaction) => Promise<T> | T) => Promise<T>;

// stores: each store of the database, made at its first opening, with what the browser is told of its keys
export function loadingDatabase(name: string, stores: Readonly<Record<string, IDBObjectStoreParameters>>): Run {
    const open = (): Promise<IDBDatabase> =>
        new Promise((resolve, reject) => {
            const request = indexedDB.open(name, 1);
            request.onupgradeneeded = () => {
                const database = request.result;
                for (const [store, keys] of Object.entries(stores)) if (!database.objectStoreNames.contains(store)) database.createObjectStore(store, keys);
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
        });
    return async <T>(names: string[], mode: IDBTransactionMode, work: (transaction: IDBTransaction) => Promise<T> | T): Promise<T> => {
        const database = await open();
        return new Promise<T>((resolve, reject) => {
            const transaction = database.transaction(names, mode);
            let answer: T;
            let failed: unknown = null;
            transaction.oncomplete = () => {
                database.close();
                if (failed === null) resolve(answer);
                else reject(failed);
            };
            // a failed request is told here after its own promise, so failed has its reason by now
            transaction.onerror = transaction.onabort = () => {
                database.close();
                reject(failed ?? transaction.error ?? new Error('IndexedDB transaction failed'));
            };
            Promise.resolve(work(transaction)).then(
                (value) => {
                    answer = value;
                },
                (error: unknown) => {
                    failed = error;
                    try {
                        transaction.abort();
                    } catch {
                        // it is over already
                    }
                },
            );
        });
    };
}

export function asked<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
    });
}
