// The garage panel's big picture of a hidden skin or colour. The card shows a small badge; the panel shows a bigger picture, which the
// game keeps on the chosen item's model in what the panel's components hold: the model has two picture objects, the badge and the big
// one. So the big one is the other .webp on the object that holds the badge, the first such object found looking outward from the
// components. Only plain data fields are read. The injector's card reader (src/injector.ts) imports it.
//
// The badge's address alone does not say which item it belongs to (every turret's XT skin has the same one), so no answer is kept by
// address: one kept so showed Freeze's picture on Vulcan. But the garage asks at each pass over its row, four times a second and at
// every change of the page, and a search can go through thousands of objects (audit F-93). So the last answer of a card is given again
// only while nothing it was read from has changed: the card's data is the same object, every component looked at has the same props
// and state (React makes new ones at each change), and the model and its big picture are still where they were found. A search that found
// nothing is never kept: the panel may not be drawn yet.

const MAX_MODEL_DEPTH = 6;
const MAX_MODEL_OBJECTS = 20000;
const MAX_OWN_NAMES = 300;
const WEBP_PATH = /\.webp$/;

// a field of one object that holds another
type Link = readonly [holder: object, name: string, value: object];

interface Found {
    readonly picture: string;
    readonly links: readonly Link[];
}

interface Kept extends Found {
    // the components looked at, in order, with the props and the state they had
    readonly looked: readonly (readonly [component: object, props: unknown, state: unknown])[];
}

// by the card's data; weakly, so a garage the player has left is not kept in memory
const kept = new WeakMap<object, Kept>();

function field(holder: object, name: string): unknown {
    return Object.getOwnPropertyDescriptor(holder, name)?.value as unknown;
}

function isObject(value: unknown): value is object {
    return typeof value === 'object' && value !== null;
}

function stillHolds(found: Kept, components: readonly object[]): boolean {
    return (
        found.looked.every(([component, props, state], i) => components[i] === component && field(component, 'props') === props && field(component, 'state') === state) &&
        found.links.every(([holder, name, value]) => field(holder, name) === value)
    );
}

// A breadth first look through what one component holds, for the object that holds the card's badge.
function searchIn(component: object, badge: string, addressOf: (value: object) => string | null, budget: { left: number }): Found | null {
    // every object met, with the field it was met through
    const met = new Map<object, Link | null>([[component, null]]);
    let level: object[] = [component];
    for (let depth = 0; level.length > 0 && depth <= MAX_MODEL_DEPTH; depth++) {
        const next: object[] = [];
        for (const holder of level) {
            if (budget.left-- <= 0) return null;
            const pictures: { readonly address: string; readonly link: Link }[] = [];
            for (const name of Object.getOwnPropertyNames(holder).slice(0, MAX_OWN_NAMES)) {
                const value = field(holder, name);
                if (!isObject(value)) continue;
                const link: Link = [holder, name, value];
                const address = addressOf(value);
                if (address !== null) pictures.push({ address, link });
                else if (!met.has(value) && !(value instanceof Node) && !(value instanceof Window) && !ArrayBuffer.isView(value)) {
                    met.set(value, link);
                    next.push(value);
                }
            }
            const own = pictures.find(({ address }) => address === badge);
            if (own === undefined) continue;
            const bigger = pictures.filter(({ address }) => address !== badge && WEBP_PATH.test(new URL(address).pathname));
            if (bigger.length !== 1 || bigger[0] === undefined) continue;
            const links = [bigger[0].link, own.link];
            for (let link = met.get(holder) ?? null; link !== null; link = met.get(link[0]) ?? null) links.push(link);
            return { picture: bigger[0].address, links };
        }
        level = next;
    }
    return null;
}

// The big picture for the chosen card: `card` is the card's data (the object React made for it), `badge` its picture's address,
// `components` the panel's components from the inside out, `addressOf` the address of a picture object of the badge's class, else null.
export function panelPicture(card: object, badge: string, components: readonly object[], addressOf: (value: object) => string | null): string | null {
    const last = kept.get(card);
    if (last !== undefined && stillHolds(last, components)) return last.picture;
    const budget = { left: MAX_MODEL_OBJECTS };
    for (const [i, component] of components.entries()) {
        const found = searchIn(component, badge, addressOf, budget);
        if (found === null) continue;
        const looked = components.slice(0, i + 1).map((one) => [one, field(one, 'props'), field(one, 'state')] as const);
        kept.set(card, { ...found, looked });
        return found.picture;
    }
    kept.delete(card);
    return null;
}
