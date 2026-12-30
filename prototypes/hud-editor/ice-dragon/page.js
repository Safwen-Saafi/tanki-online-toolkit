// The idea page of the Ice theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.ICE;
const now = { view: 'battle', look: 'ice', map: 'sunny', buttons: 'ready', drive: 'charge', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
const SETS = {
    view: ['', [['battle', 'In battle'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['ice', 'Ice'], ['game', "The game's"]]],
    map: ['Photo', [['sunny', 'Sunny'], ['snow', 'Snow'], ['city', 'City'], ['night', 'Night'], ['night-2', 'Night 2']]],
    some: ['Now and then', [['chat', 'Chat'], ['news', 'Message'], ['fund', 'Fund'], ['lock', 'Lock mark'], ['magnum', 'Magnum'], ['alert', 'Warning'], ['points', 'Points'], ['signs', 'Map signs'], ['destroy', 'Self-destruct']]],
    buttons: ['Buttons', [['ready', 'Ready'], ['rest', 'Resting'], ['lit', 'Pressed'], ['block', 'Blocked']]],
    drive: ['Overdrive', [['charge', 'Charging'], ['ready', 'Full']]],
    lock: ['Lock mark of', [['striker', 'Striker, Scorpion'], ['gauss', 'Gauss'], ['terminator', 'Juggernaut']]],
    size: ['', [['fit', 'Fit'], ['real', 'Real size']]],
};
const $ = (q) => document.querySelector(q);
const how = (more = {}) => ({ ...D.NOW, spot: SPOT[now.map], points: now.some.has('points'), buttons: now.buttons, drive: now.drive === 'ready', lock: now.lock, ...more });
const small = (n) => (n === 'log' ? `art/${n}.png` : `art/small/${n}.png`), large = (n) => `art/${n}.png`;

function drawBar() {
    for (const [set, [words, all]] of Object.entries(SETS)) {
        const box = $(`[data-set="${set}"]`);
        box.hidden = set !== 'view' && (now.view !== 'battle' || (now.look === 'game' && !['look', 'map', 'size'].includes(set)) || (set === 'lock' && !now.some.has('lock')));
        box.innerHTML = (words ? `<span>${words}</span>` : '') + all.map(([id, name]) => { const on = set === 'some' ? now.some.has(id) : now[set] === id; return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-do="${set}" data-id="${id}">${name}</button>`; }).join('');
    }
}
function drawBattle() {
    const own = now.look === 'ice';
    $('#screen').innerHTML = `<img alt="" src="${own ? `../maps/${now.map}.jpg` : `../../../extension/battle_tab_copy/maps/${now.map}.webp`}">` + (own ? D.stage(D.ORDER.filter((n) => D.ALWAYS.includes(n) || now.some.has(n)), how(), small) : '');
    $('#battle').className = now.size === 'real' ? 'real' : '';
}

// ---------- every part ----------
// a piece of the screen, drawn large: the parts, their state, the piece (x, y, wide, high), how many times its size
const piece = (what, box, zoom, more = {}) => D.stage(what, how({ buttons: 'ready', drive: false, points: false, ...more }), large).replace(/viewBox="0 0 1920 1080" width="1920" height="1080"/, `viewBox="${box.join(' ')}" width="${box[2] * zoom}" height="${box[3] * zoom}"`);
const states = (what, box, zoom) => ['ready', 'rest', 'lit', 'block'].map((buttons) => piece([what], box, zoom, { buttons })).join('');
const line = (words, size) => { const all = D.runes(words, size); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${all.wide + 8} ${size + 8}" width="${all.wide + 8}" height="${size + 8}"><g stroke="${D.HEX.snow}">${all.inside}</g></svg>`; };
const mark = (lock) => piece(['lock'], [240, 240, 120, 120], 1.8, { lock, spot: [300, 300] });
const GROUPS = [
    ['Your tank', [
        ['Health and reload', 'A frost dragon with two heads lies round your bars: scales, thorns, claws, open mouths. Your health is the bright blue on top, the reload is the white under it. Small icicles hang into the slot, the bars stay clear.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'Rings of raw ice, held by four ice points. The signs stay the ones you know. The ring still shows the time left: white helps you, red harms you.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'An ice bear with a mane of crystals. While it charges it sleeps in the dark, eyes and mouth shut. When it is full it wakes up and roars: its eyes and its mouth glow.', () => piece(['drive'], [62, 916, 104, 130], 2.6) + piece(['drive'], [62, 916, 104, 130], 2.6, { drive: true })],
    ]],
    ['Buttons', [
        ['Supplies', 'A hole in raw ice, with crystals growing out of it and snow on top. Each of the six has crystals of its own, no two are the same. The signs are cut from coloured ice. From the top: ready, resting, pressed, and blocked: then a block of clear ice lies over it, broken where something hit it.', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'A melted ice cube with your own key on it. Faint while the button rests, as in the game.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'A steel hatch that froze over: water ran down over it and became icicles like fangs, snow lies at the bottom. The two device signs keep the shape of the device you wear. The same four states.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'The clock has the wings of the dragon, a crown of crystals and long icicles. The score lies in frozen steel. Blue and red stay the colours of the sides, or the two you picked. Nothing blue stands behind them, so the ice never looks like your team.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'The dragon lies all the way round the glass: its head is at the top right, its tail ends under its chin, and three of its feet hold the glass. The glass itself is dark grey, so you see both sides at once. Each tank is the head of a beast, you are a point of ice.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in ice blue.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture, inside a wreath of ice leaves. The XP bar ends in a tusk.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'Steel plates with crystals on the left and the marks of three claws on the right. FPS and ping numbers keep the game\'s colours.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'Snow lies on the frame, a paw holds one corner, and the dragon\'s tail runs along the bottom and round the other end. The names and words keep the game\'s letters, so Russian works and it reads fast.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'A big snowflake at each end, each with a light in its middle. The colour still says whose news it is.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'Only in pro battles with a fund.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four claws of the dragon close on the enemy. Gauss: a big snowflake, open in the middle. Juggernaut: two rows of teeth that bite. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'A frozen shield with horns and a heart of red ice, because danger stays red. The sign of the turret that aims at you is on it. The second one here flashes, as it does once the lock is complete.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left, power on the right, in three straight pieces like cut ice.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'A roof of snow with real icicles, from the top and the bottom. They run along the edge as the stripes do now, over the game\'s own red.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The game\'s own signs, frozen over: a rim of ice with snow, small icicles and the dragon\'s horns.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['Ice figures', 'Blocks with cut corners, like the letters the game uses for its own winter event. For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">The story: a frost dragon and its beasts froze your battle screen. Every part is a thing of its own, cut in 3D and lit like real ice. Places and sizes are the ones of the Demonic theme, which works in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['dragon', 'A dragon that breathes frost', 'Freeze', 'The dragon round your bars, the radar and the chat box, its wings on the clock, its claws as the lock mark'],
    ['beast', 'The head of a beast', 'Magnum: a bear with its mouth open', 'The overdrive'],
    ['horn', 'A big horn and a small one', 'Hammer', 'The dragon\'s horns, the target warning, the signs over the map'],
    ['eye', 'Bright blue eyes', 'Hammer', 'The full overdrive, the dragon\'s eyes'],
    ['rock', 'Big rocks of ice', 'Smoky, and the body of every one of them', 'The frames of the supplies, the clock, the rank and the chat box'],
    ['shard', 'Pointed shards', 'Smoky and Freeze', 'The crystals that grow on almost every part'],
    ['vents', 'Dark steel', 'Hammer', 'The left row, the score, F11, P and TAB'],
    ['frost', 'White frost that creeps over the metal', 'Smoky', 'All steel, the edge of every dark hole'],
    ['letters', 'Letters with cut corners', 'The game\'s own "The Freezer Games"', 'The clock and all the numbers'],
];
const COLOURS = [['#e3edfd', 'Ice in the light'], ['#c3dbfd', 'Ice'], ['#76bbef', 'Its side'], ['#5395be', 'Its side in the shade'], ['#02649d', 'The cracks'], ['#0ee5ff', 'The eyes'], ['#0bb3f5', 'The vents'], ['#545657', 'Steel'], ['#313334', 'Steel in the shade']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What every ice skin has</h2><p class="lead">Looked at: Freeze, Gauss, Hammer, Magnum and the new Smoky, all named IC in the game, in the game's own pictures. No hull has an ice skin yet. Nothing is cut out of them: all drawings of the theme are new, except the signs the game draws itself.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>Seen on: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on Hammer, Smoky and Magnum.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
}

function draw() {
    drawBar();
    for (const view of ['battle', 'parts', 'skins']) $(`#${view}`).hidden = now.view !== view;
    if (now.view === 'battle') drawBattle();
    if (now.view === 'parts' && $('#parts').innerHTML === '') drawParts();
    if (now.view === 'skins' && $('#skins').innerHTML === '') drawSkins();
    document.documentElement.style.setProperty('--bar', `${$('#bar').offsetHeight}px`);
}
document.addEventListener('click', (event) => {
    const hit = event.target.closest('[data-do]');
    if (!hit) return;
    const { do: set, id } = hit.dataset;
    if (set === 'some') now.some[now.some.has(id) ? 'delete' : 'add'](id); else now[set] = id;
    draw();
    $(`[data-do="${set}"][data-id="${id}"]`)?.focus();
});
addEventListener('resize', draw);
draw();
globalThis.PAGE = { GROUPS, now, draw };
})();
