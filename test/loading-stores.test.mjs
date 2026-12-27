// The player's own loading pictures and videos kept in the site's IndexedDB (src/modules/screens/loading_pictures_store.ts and
// loading_videos_store.ts, through loading_database.ts): what is saved is read back, and a save that fails says why and leaves nothing
// behind. The files are bundled here with esbuild (nothing written) and run on a small stand-in of IndexedDB, which does its work a
// moment later and in the browser's order.
import { before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

let made; // the databases: name -> store -> { keys: Map, next }
let refuse; // (store, action) => the error this request ends with, or null
let commitFails; // the error the next transaction ends with once its work is done
let opened; // the databases open now

const later = () => new Promise((resolve) => setImmediate(resolve));
function transactionOn(stores, names) {
    const transaction = { error: null, queue: [], over: false };
    const undo = new Map(names.map((name) => [name, new Map(stores[name].keys)]));
    const end = (error) => {
        transaction.over = true;
        for (const [name, keys] of undo) stores[name].keys = keys;
        transaction.error = error;
        transaction.onabort?.();
    };
    transaction.abort = () => {
        if (transaction.over) throw new Error('InvalidStateError');
        end(null);
    };
    transaction.objectStore = (name) => {
        assert.ok(names.includes(name), `${name} is not in the transaction`);
        const ask = (action, work) => {
            const request = { result: undefined, error: null };
            transaction.queue.push(async () => {
                const error = refuse(name, action);
                if (error === null) {
                    request.result = work(stores[name]);
                    request.onsuccess?.();
                    return;
                }
                request.error = error;
                request.onerror?.();
                await Promise.resolve().then(() => {}).then(() => {}).then(() => {}).then(() => {}).then(() => {});
                transaction.onerror?.();
                if (!transaction.over) end(error);
            });
            return request;
        };
        return {
            add: (value) => ask('add', (store) => (store.keys.set(++store.next, value), store.next)),
            put: (value, key) => ask('put', (store) => (store.keys.set(key, value), key)),
            get: (key) => ask('get', (store) => store.keys.get(key)),
            delete: (key) => ask('delete', (store) => void store.keys.delete(key)),
            clear: () => ask('clear', (store) => void store.keys.clear()),
            count: () => ask('count', (store) => store.keys.size),
            getAllKeys: () => ask('getAllKeys', (store) => [...store.keys.keys()]),
            getAll: () => ask('getAll', (store) => [...store.keys.values()]),
        };
    };
    (async () => {
        await later();
        while (!transaction.over && transaction.queue.length > 0) {
            await transaction.queue.shift()();
            await later();
        }
        if (transaction.over) return;
        if (commitFails !== null) end(commitFails);
        else {
            transaction.over = true;
            transaction.oncomplete?.();
        }
    })();
    return transaction;
}
const indexedDB = {
    open(name) {
        const request = { result: null, error: null };
        later().then(() => {
            const first = made[name] === undefined;
            const stores = (made[name] ??= {});
            const database = (request.result = {
                objectStoreNames: { contains: (store) => store in stores },
                createObjectStore: (store, options) => (stores[store] = { keys: new Map(), next: 0, options }),
                transaction: (names) => transactionOn(stores, [names].flat()),
                close: () => opened.delete(database),
            });
            opened.add(database);
            if (first) request.onupgradeneeded?.();
            request.onsuccess?.();
        });
        return request;
    },
};

let pictures;
let videos;
before(async () => {
    const load = async (file) => {
        const out = await build({ stdin: { contents: `export * from './src/modules/screens/${file}';`, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
        return import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
    };
    [pictures, videos] = await Promise.all([load('loading_pictures_store'), load('loading_videos_store')]);
});
beforeEach(() => {
    globalThis.indexedDB = indexedDB;
    [made, refuse, commitFails, opened] = [{}, () => null, null, new Set()];
});

test('the pictures: each saved with its small copy, read back one by one, taken out together', async () => {
    const [first, second] = [await pictures.addLoadingPicture('big 1', 'small 1'), await pictures.addLoadingPicture('big 2', 'small 2')];
    assert.deepEqual([await pictures.loadingPictureKeys(), await pictures.countLoadingPictures()], [[first, second], 2]);
    assert.equal(await pictures.loadingPicture(second), 'big 2');
    assert.deepEqual(await pictures.loadingThumbs(), [{ key: first, thumb: 'small 1' }, { key: second, thumb: 'small 2' }]);
    await pictures.removeLoadingPicture(first);
    assert.deepEqual([await pictures.loadingPictureKeys(), (await pictures.loadingThumbs()).length, await pictures.loadingPicture(first)], [[second], 1, null]);
    await pictures.clearLoadingPictures();
    assert.deepEqual([await pictures.countLoadingPictures(), await pictures.loadingThumbs()], [0, []]);
    assert.equal(opened.size, 0, 'the database is closed after each piece of work');
    // the player's saved ones stay where they are: the names and the keys of before
    assert.deepEqual(Object.keys(made), ['kasp-loading-pictures']);
    assert.deepEqual(Object.keys(made['kasp-loading-pictures']).sort(), ['pictures', 'thumbs']);
    assert.equal(made['kasp-loading-pictures'].pictures.options?.autoIncrement, true);
});

test('a video: saved, read back, taken out; anything else under its name counts as none', async () => {
    const blob = new Blob(['film']);
    assert.equal(await videos.getLoadingVideo('battle'), null);
    await videos.saveLoadingVideo('battle', { blob, name: 'mine.mp4' });
    assert.deepEqual(await videos.getLoadingVideo('battle'), { blob, name: 'mine.mp4' });
    assert.equal(await videos.getLoadingVideo('plain'), null);
    await videos.removeLoadingVideo('battle');
    assert.equal(await videos.getLoadingVideo('battle'), null);
    made['kasp-loading-videos'].videos.keys.set('start', 'not a video');
    assert.equal(await videos.getLoadingVideo('start'), null);
    assert.deepEqual([Object.keys(made), Object.keys(made['kasp-loading-videos']), opened.size], [['kasp-loading-videos'], ['videos'], 0]);
});

test('a save that fails says why, and nothing of it stays', async () => {
    const noRoom = new Error('QuotaExceededError');
    // the picture itself goes in, its small copy does not
    refuse = (store) => (store === 'thumbs' ? noRoom : null);
    await assert.rejects(pictures.addLoadingPicture('big', 'small'), noRoom);
    refuse = () => null;
    assert.equal(await pictures.countLoadingPictures(), 0);
    refuse = () => noRoom;
    await assert.rejects(videos.saveLoadingVideo('battle', { blob: new Blob(['film']), name: 'mine.mp4' }), noRoom);
    // no room is often found only as the work is written down
    [refuse, commitFails] = [() => null, noRoom];
    await assert.rejects(pictures.addLoadingPicture('big', 'small'), noRoom);
    await assert.rejects(videos.saveLoadingVideo('battle', { blob: new Blob(['film']), name: 'mine.mp4' }), noRoom);
    commitFails = null;
    assert.deepEqual([await pictures.countLoadingPictures(), await videos.getLoadingVideo('battle'), opened.size], [0, null, 0]);
});
