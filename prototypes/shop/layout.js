// Where every box of the Shop mockup stands, in the pixels of a 1920 x 1080 screen. No page needed, so Node can check it.
const SHOP = (() => {
    const LEFT = 32, TOP = 132, HIGH = 852, GAP = 16, WIDE = 352, INNER = 1856;
    const PANEL = { x: 1272, w: 616 }; // idea 1: where the offers stand
    const WALL_END = PANEL.x - GAP; // idea 1: where the first page ends while a section is open
    const SLIM = 84, SLIM_GAP = 12; // idea 2: a closed section
    const LEAD = { x: 96, w: 440 }; // idea 3: the card that stepped forward
    const TILE = { y: 888, h: 96, gap: 12 }; // idea 4: the row of sections
    const STAGE = { x: 960, y: 470 }; // idea 4: the middle of the turntable

    // tall sections stand alone, the others two in a column
    const columns = (talls) => {
        const list = [];
        talls.forEach((tall, index) => {
            const last = list[list.length - 1];
            if (!tall && last && !last.tall && last.items.length < 2) last.items.push(index);
            else list.push({ tall, items: [index] });
        });
        return list;
    };
    const right = (talls) => LEFT + columns(talls).length * (WIDE + GAP) - GAP;

    // how far the first page can glide
    const reach = (idea, open, talls) => {
        if (open < 0) return Math.max(0, right(talls) - LEFT - INNER);
        return idea === 1 ? Math.max(0, right(talls) - WALL_END) : 0;
    };
    // idea 1: the page goes left until the open section stands beside its offers
    const goal = (open, talls) => {
        const column = columns(talls).findIndex((one) => one.items.includes(open));
        return Math.max(0, LEFT + column * (WIDE + GAP) + WIDE - WALL_END);
    };

    // every section's box, already moved by the glide
    const wall = (idea, open, scroll, talls) => {
        const boxes = [];
        const list = columns(talls);
        if (idea === 4 && open >= 0) {
            const w = (INNER - TILE.gap * (talls.length - 1)) / talls.length;
            return talls.map((_, index) => ({ x: LEFT + index * (w + TILE.gap), y: TILE.y, w, h: TILE.h, mode: 'tile' }));
        }
        if (idea === 2 && open >= 0) {
            const big = INNER - (list.length - 1) * (SLIM + SLIM_GAP);
            let x = LEFT;
            for (const { items } of list) {
                const here = items.includes(open);
                const w = here ? big : SLIM;
                let y = TOP;
                for (const index of items) {
                    let h = (HIGH - SLIM_GAP * (items.length - 1)) / items.length;
                    if (here && items.length > 1) h = index === open ? HIGH - SLIM - SLIM_GAP : SLIM;
                    boxes[index] = { x, y, w, h, mode: !here ? 'slim' : index === open ? 'big' : 'bar' };
                    y += h + SLIM_GAP;
                }
                x += w + SLIM_GAP;
            }
            return boxes;
        }
        list.forEach(({ tall, items }, column) => {
            const h = (HIGH - GAP * (items.length - 1)) / items.length;
            items.forEach((index, row) => {
                boxes[index] = { x: LEFT + column * (WIDE + GAP) - scroll, y: TOP + row * (h + GAP), w: WIDE, h, mode: tall ? 'tall' : 'half' };
            });
        });
        if (idea === 3 && open >= 0) boxes[open] = { x: LEAD.x, y: TOP, w: LEAD.w, h: HIGH, mode: 'lead' };
        return boxes;
    };

    // the offers of the open section: the box they stand in, each card inside it, the Buy all button
    const offers = (idea, kind, count, buyAll, card) => {
        let box, buy = null, across, alone;
        if (idea === 1) {
            box = { x: PANEL.x, y: TOP, w: PANEL.w, h: HIGH };
            across = kind === 'ware' ? 2 : 1;
            alone = PANEL.w;
        } else if (idea === 2) {
            box = { x: card.x + 28, y: card.y + 116, w: card.w - 56, h: card.h - 144 };
            across = kind === 'ware' ? 3 : 2;
            alone = 560;
            if (buyAll) buy = { x: card.x + card.w - 28 - 198, y: card.y + 34, w: 198, h: 50 };
        } else {
            box = { x: 560, y: TOP, w: 1264, h: HIGH };
            across = kind === 'ware' ? 3 : 2;
            alone = 616;
        }
        if (buyAll && idea !== 2) {
            box.h -= 56 + GAP;
            buy = { x: box.x, y: box.y + box.h + GAP, w: box.w, h: 56 };
        }
        if (kind === 'big' || kind === 'code') {
            const h = kind === 'big' ? box.h : 300;
            const x = idea === 2 ? (box.w - alone) / 2 : 0;
            return { box, buy, cards: [{ x, y: 0, w: alone, h }], high: h };
        }
        const down = kind === 'ware' && idea === 1 ? 3 : 2;
        const rows = Math.ceil(count / across);
        // more rows than fit: the next one shows its top edge, so the player sees that the list goes on
        const h = rows > down ? (box.h - down * GAP) / (down + 0.2) : (box.h - (down - 1) * GAP) / down;
        const w = (box.w - (across - 1) * GAP) / across;
        const cards = Array.from({ length: count }, (_, index) => ({ x: (index % across) * (w + GAP), y: Math.floor(index / across) * (h + GAP), w, h }));
        return { box, buy, cards, high: rows * (h + GAP) - GAP };
    };

    // idea 4: the offers in a ring, the one in front is number `turn`
    const ring = (kind, count, turn, index) => {
        const [w, h] = { ware: [440, 540], deal: [640, 500], big: [480, 560], code: [616, 300] }[kind];
        const step = count >= 6 ? 360 / count : count === 5 ? 68 : 72;
        let place = (((index - turn) % count) + count) % count;
        if (place > count / 2) place -= count;
        const angle = (place * step * Math.PI) / 180;
        const near = (Math.cos(angle) + 1) / 2;
        const spread = kind === 'deal' ? 680 : 590;
        return { x: STAGE.x + Math.sin(angle) * spread - w / 2, y: STAGE.y - (1 - near) * 130 - h / 2, w, h, size: 0.5 + near * 0.5, near, front: place === 0 };
    };

    return { WALL_END, columns, reach, goal, wall, offers, ring };
})();
