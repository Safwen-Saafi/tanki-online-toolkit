// The designs of designs.html (2026-12-29): lock marks and Magnum's two gauges, each as flat shapes (lists of points), in interface pixels
// round a middle at 0, 0. Magnum's are made as the game makes an arc: from its inner and outer radius, a start, an end, a number of straight
// pieces and a way to fill, so everything here can be built from numbers alone.
(() => {
    const { PI, cos, sin, hypot, atan2 } = Math;
    const area = (points) => points.reduce((sum, [x, y], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y, 0);
    // all shapes turn the same way, so two that overlap never make a hole
    const shape = (...points) => (area(points) < 0 ? points.reverse() : points);
    const line = ([x1, y1], [x2, y2], width) => {
        const far = hypot(x2 - x1, y2 - y1);
        const [dx, dy] = [((y1 - y2) / far) * (width / 2), ((x2 - x1) / far) * (width / 2)];
        return shape([x1 + dx, y1 + dy], [x2 + dx, y2 + dy], [x2 - dx, y2 - dy], [x1 - dx, y1 - dy]);
    };
    // lines one after another; each is a little longer, so the corners are whole
    const lines = (width, ...points) => points.slice(1).map((to, i) => {
        const from = points[i];
        const turn = atan2(to[1] - from[1], to[0] - from[0]);
        const more = (n) => (n ? width / 2 : 0);
        const [a, b] = [more(i > 0), more(i < points.length - 2)];
        return line([from[0] - cos(turn) * a, from[1] - sin(turn) * a], [to[0] + cos(turn) * b, to[1] + sin(turn) * b], width);
    });
    const turned = (degrees, shapes) => {
        const [c, s] = [cos((degrees * PI) / 180), sin((degrees * PI) / 180)];
        return shapes.map((points) => shape(...points.map(([x, y]) => [x * c - y * s, x * s + y * c])));
    };
    const around = (degrees, shapes) => degrees.flatMap((one) => turned(one, shapes));
    // a piece of a round line, from one angle to another (0 is right, 90 is down)
    const bow = (radius, width, from, to) => {
        const at = (r, degrees) => [r * cos((degrees * PI) / 180), r * sin((degrees * PI) / 180)];
        const steps = Array.from({ length: 25 }, (_, i) => from + ((to - from) * i) / 24);
        return shape(...steps.map((one) => at(radius + width / 2, one)), ...steps.reverse().map((one) => at(radius - width / 2, one)));
    };
    const FOUR = [0, 90, 180, 270];

    // ---- the lock marks: 100 by 100, with the game's own ring (50 across) in them ----
    const LOCKS = [
        { name: 'Corners', shapes: around(FOUR, lines(5, [-42, -22], [-42, -42], [-22, -42])) },
        { name: 'Round sight', shapes: [...around(FOUR, [bow(42, 3.5, -45, 45)]), ...around(FOUR, [line([44, 0], [30, 0], 3.5)])] },
        { name: 'Arrows', shapes: around(FOUR, [shape([30, 0], [47, -10], [43, 0], [47, 10])]) },
        { name: 'Diamond', shapes: around(FOUR, lines(5, [31, -16], [47, 0], [31, 16])) },
        { name: 'Side brackets', shapes: [...around([0, 180], lines(5.5, [28, -40], [44, -40], [44, 40], [28, 40])), ...around([0, 180], [line([43, 0], [33, 0], 5.5)])] },
        { name: 'Cross with ends', shapes: around(FOUR, [line([46, 0], [30, 0], 3.5), line([46, -13], [46, 13], 5)]) },
        { name: 'Three claws', shapes: around([-90, 30, 150], [bow(42, 6, -36, 36), shape([28, 0], [41, -8], [41, 8])]) },
        { name: 'Broken rings', shapes: [...around([-90, 30, 150], [bow(46, 3, -40, 40)]), ...around([-30, 90, 210], [bow(36, 6, -26, 26)])] },
    ];

    // ---- Magnum: an arc as the game builds one. 0 is the bottom, a quarter turn is the left side, a half the top; `back` fills from its end ----
    const TURN = 2 * PI;
    const quarter = TURN / 4;
    const arcOf = ({ x = 0, y = 0, inner, outer, from, to, steps, back = false }, progress) => {
        const at = (r, angle) => [x - r * sin(angle), y + r * cos(angle)];
        const pieces = { full: [], rest: [] };
        for (let i = 0; i < steps; i++) {
            // how far along the arc this piece starts and ends, from where it fills
            const [a, b] = [i / steps, (i + 1) / steps];
            const point = (r, share) => {
                // (between its two ends a piece is straight)
                const [one, two] = [at(r, from + (to - from) * a), at(r, from + (to - from) * b)];
                return [one[0] + (two[0] - one[0]) * share, one[1] + (two[1] - one[1]) * share];
            };
            const add = (list, s, e) => e - s > 0.0001 && list.push(shape(point(outer, s), point(outer, e), point(inner, e), point(inner, s)));
            const cut = Math.max(0, Math.min(1, ((back ? 1 - progress : progress) - a) * steps));
            add(back ? pieces.rest : pieces.full, 0, cut);
            add(back ? pieces.full : pieces.rest, cut, 1);
        }
        return pieces;
    };
    // a straight bar: one piece of a very big arc, so far away that its bend is gone
    const BIG = 500;
    const bar = (x, y, long, thick, middle, back) => {
        const half = Math.asin(long / 2 / BIG);
        const flat = BIG * cos(half);
        return { x: x + flat * sin(middle), y: y - flat * cos(middle), inner: BIG, outer: BIG + thick, from: middle - half, to: middle + half, steps: 1, back };
    };
    // the numbers: where they stand, and which side of them that is
    const text = (x, y, side) => ({ x, y, side });
    const GAUGES = [
        { name: "The game's own", own: true,
          angle: { x: -150, inner: 50, outer: 55, from: quarter, to: 2 * quarter, steps: 20 }, power: { x: 150, inner: 50, outer: 55, from: 2 * quarter, to: 3 * quarter, steps: 20, back: true },
          texts: [text(-185, -11, 'left'), text(185, -11, 'right')] },
        { name: 'Round the aim',
          angle: { inner: 120, outer: 128, from: TURN / 8, to: (3 * TURN) / 8, steps: 24 }, power: { inner: 120, outer: 128, from: (5 * TURN) / 8, to: (7 * TURN) / 8, steps: 24, back: true },
          texts: [text(-140, 0, 'right'), text(140, 0, 'left')] },
        { name: 'Straight bars', angle: bar(-120, 0, 120, 9, quarter, false), power: bar(120, 0, 120, 9, 3 * quarter, true), texts: [text(-124, 80, 'center'), text(124, 80, 'center')] },
        { name: 'Lines under the aim', angle: bar(-72, 70, 124, 7, 0, false), power: bar(72, 70, 124, 7, 0, true), texts: [text(-72, 95, 'center'), text(72, 95, 'center')] },
        { name: 'Cut corners',
          angle: { inner: 112, outer: 123, from: TURN / 16, to: (7 * TURN) / 16, steps: 3 }, power: { inner: 112, outer: 123, from: (9 * TURN) / 16, to: (15 * TURN) / 16, steps: 3, back: true },
          texts: [text(-94, 0, 'left'), text(94, 0, 'right')] },
        { name: 'Round dials',
          angle: { x: -150, inner: 34, outer: 42, from: TURN / 8, to: (7 * TURN) / 8, steps: 40 }, power: { x: 150, inner: 34, outer: 42, from: TURN / 8, to: (7 * TURN) / 8, steps: 40 },
          texts: [text(-150, 0, 'center'), text(150, 0, 'center')] },
        { name: 'Filled fans',
          angle: { x: -112, y: 24, inner: 0, outer: 58, from: quarter, to: 2 * quarter, steps: 20 }, power: { x: 112, y: 24, inner: 0, outer: 58, from: 2 * quarter, to: 3 * quarter, steps: 20, back: true },
          texts: [text(-141, 38, 'center'), text(141, 38, 'center')] },
    ];
    // the game's ring in a lock mark: 50 across, 3 thick, filled from its bottom
    const RING = { inner: 22, outer: 25, from: 0, to: TURN, steps: 20 };
    globalThis.HUD_DESIGNS = { LOCKS, GAUGES, RING, arcOf };
})();
