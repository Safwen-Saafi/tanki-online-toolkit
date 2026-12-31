// The idea page of the Steampunk theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.STEAM;
const now = { view: 'battle', look: 'steampunk', map: 'sunny', buttons: 'ready', drive: 'ready', design: 'gauge', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
// the overdrives of the round of ideas: its name, what it is while it charges and when it is full. The gauge was picked
const DRIVES = {
    skull: ['Skull', 'A skull in a leather top hat, with a monocle and two crossed spanners behind it. Full: its eyes burn and fire shows between its teeth.'],
    furnace: ['Furnace', 'The iron front of a boiler. Charging: its doors are shut. Full: the doors are open and the fire leaps up behind the grate.'],
    owl: ['Owl', 'A clockwork owl with copper feathers and brass brows. Full: its great eyes and the grate in its chest burn.'],
    kraken: ['Octopus', 'A copper octopus that holds the ring with its arms. Full: its eyes and the window in its head burn.'],
    bull: ['Bull', 'A bull of copper and brass. Its horns reach out over the ring. Full: its eyes and nostrils burn.'],
    diver: ['Diver', 'The brass helmet of an old diver, with a valve in every corner. Full: light fills the helmet.'],
    train: ['Train', 'A steam train that comes at you. Full: its big lamp and its two side lamps are on.'],
    mask: ['Mask', 'From before: the mask of a stoker. Full: fire in its eyes and behind its teeth.'],
    gauge: ['Gauge', 'Picked: the pressure gauge of a boiler. Full: it lights up and the needle stands in the red.'],
    bulb: ['Lamp', 'From before: a glass lamp with a lightning bolt between two coils. Full: the bolt burns and a spark jumps.'],
    wheels: ['Old wheels', 'The first one, that you did not like. Only here to compare.'],
};
const SETS = {
    view: ['', [['battle', 'In battle'], ['drives', 'Overdrive ideas'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['steampunk', 'Steampunk'], ['game', "The game's"]]],
    map: ['Photo', [['sunny', 'Sunny'], ['snow', 'Snow'], ['city', 'City'], ['night', 'Night'], ['night-2', 'Night 2']]],
    some: ['Now and then', [['chat', 'Chat'], ['news', 'Message'], ['fund', 'Fund'], ['lock', 'Lock mark'], ['magnum', 'Magnum'], ['alert', 'Warning'], ['points', 'Points'], ['signs', 'Map signs'], ['destroy', 'Self-destruct']]],
    buttons: ['Buttons', [['ready', 'Ready'], ['rest', 'Resting'], ['lit', 'Pressed'], ['block', 'Blocked']]],
    drive: ['Overdrive', [['charge', 'Charging'], ['ready', 'Full']]],
    design: ['Overdrive as', D.DRIVES.map((id, i) => [id, `${i + 1} ${DRIVES[id][0]}`])],
    lock: ['Lock mark of', [['striker', 'Striker, Scorpion'], ['gauss', 'Gauss'], ['terminator', 'Juggernaut']]],
    size: ['', [['fit', 'Fit'], ['real', 'Real size']]],
};
const $ = (q) => document.querySelector(q);
const how = (more = {}) => ({ ...D.NOW, spot: SPOT[now.map], points: now.some.has('points'), buttons: now.buttons, drive: now.drive === 'ready', design: now.design, lock: now.lock, ...more });
const small = (n) => (n === 'log' ? `art/${n}.png` : `art/small/${n}.png`), large = (n) => `art/${n}.png`;

function drawBar() {
    for (const [set, [words, all]] of Object.entries(SETS)) {
        const box = $(`[data-set="${set}"]`);
        box.hidden = set !== 'view' && (now.view !== 'battle' || (now.look === 'game' && !['look', 'map', 'size'].includes(set)) || (set === 'lock' && !now.some.has('lock')));
        box.innerHTML = (words ? `<span>${words}</span>` : '') + all.map(([id, name]) => { const on = set === 'some' ? now.some.has(id) : now[set] === id; return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-do="${set}" data-id="${id}">${name}</button>`; }).join('');
    }
}
function drawBattle() {
    const own = now.look === 'steampunk';
    $('#screen').innerHTML = `<img alt="" src="${own ? `../maps/${now.map}.jpg` : `../../../extension/battle_tab_copy/maps/${now.map}.webp`}">` + (own ? D.stage(D.ORDER.filter((n) => D.ALWAYS.includes(n) || now.some.has(n)), how(), small) : '');
    $('#battle').className = now.size === 'real' ? 'real' : '';
}

// ---------- every part ----------
// a piece of the screen, drawn large: the parts, their state, the piece (x, y, wide, high), how many times its size
const piece = (what, box, zoom, more = {}) => D.stage(what, how({ buttons: 'ready', drive: false, points: false, ...more }), large).replace(/viewBox="0 0 1920 1080" width="1920" height="1080"/, `viewBox="${box.join(' ')}" width="${box[2] * zoom}" height="${box[3] * zoom}"`);
const states = (what, box, zoom) => ['ready', 'rest', 'lit', 'block'].map((buttons) => piece([what], box, zoom, { buttons })).join('');
const line = (words, size) => { const all = D.runes(words, size); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${all.wide + 8} ${size + 8}" width="${all.wide + 8}" height="${size + 8}"><g stroke="${D.HEX.cream}">${all.inside}</g></svg>`; };
const mark = (lock) => piece(['lock'], [240, 240, 120, 120], 1.8, { lock, spot: [300, 300] });
const overdrive = (design, zoom = 2.6, all = [false, true]) => all.map((drive) => piece(['drive'], [62, 916, 104, 130], zoom, { drive, design })).join('');
// every overdrive on one page: full and charging large, then both as big as in the game on two photos
function drawDrives() {
    const real = (map, id) => `<div class="real" style="background-image:url(../maps/${map}.jpg)">${overdrive(id, 1, [true, false])}</div>`;
    $('#drives').innerHTML = `<h2>The ideas for the overdrive</h2><p class="lead">Large on the left: full, then charging. On the photos: as big as in the game. Click one to see it on the battle screen. All of them do the same thing in the game: the ring fills, and the picture lights up when it is full.</p><div class="picks">` +
        D.DRIVES.map((id, i) => `<div class="card pick" data-do="pick" data-id="${id}"><div class="show">${overdrive(id, 2, [true, false])}</div><div class="strip">${real('sunny', id)}${real('night', id)}</div><div class="say"><b>${i + 1}. ${DRIVES[id][0]}</b><p>${DRIVES[id][1]}</p><button data-do="pick" data-id="${id}">See it in battle</button></div></div>`).join('') + '</div>';
}
const GROUPS = [
    ['Your tank', [
        ['Health and reload', 'A cog wheel at each end, with the fire of a furnace behind its spokes, and two small wheels that turn on it. Over it a leather guard in brass with a small gauge. Copper steam pipes run under the bars to a brass shield with a lamp. Your health is the blue on top, the reload is the yellow under it, as you know them. The gauge is only decoration: it shows no number.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'A brass ring held by four copper claws. The signs stay the ones you know. The ring still shows the time left: white helps you, red harms you.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'The big pressure gauge of a boiler, with a toothed iron ring round it and a small brass wheel in each corner. While it charges it is dark, with the needle at the start and the percent in front of it. When it is full, it lights up and the needle stands in the red. The needle has only these two places: the ring round it shows how far you are.', () => overdrive('gauge')],
    ]],
    ['Buttons', [
        ['Supplies', 'Brass and leather, with a riveted copper boss on each corner. Two have a cog wheel on a corner, two a steam pipe round it, two a gauge. From the top: ready, resting, pressed (the lamp behind the glass is full on), and blocked: then a copper roll shutter is down, with the supply\'s sign painted on it.', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'The keys of an old typewriter: round, black, in a brass ring, with your own key in cream. Faint while the button rests, as in the game.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'The hatches of a boiler: copper with rivets, two brass hinges and a latch. A steam pipe goes on under the row. The two device signs keep the shape of the device you wear. The same four states.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'An old mantel clock: brass columns at its sides, half a cog wheel that rises behind the scrolls on top. Over the score bars a steam pipe that ends in a whistle, with a toothed rack and the wheel that drives it. Under them two pipes and a valve. Beside the bars of the two sides there is nothing red or blue.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'The porthole of a ship, its glass dark, so you see both sides at once. In the four corners, outside the place where an enemy\'s mark can be: two cog wheels and two valves. One mark stands at the very edge here, on the right. The other tanks are small cog wheels. You are the brass needle.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in a warm white.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture. Round it: brass with rivets, a steam pipe up the left side to a gauge, copper corners with brass leaves, a lamp below. The XP bar ends in a steam whistle.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'Olive leather in a brass rim, a cog wheel with a lamp on the left, copper slots on the right. FPS and ping numbers keep the game\'s colours.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'A whole steam engine: its copper boiler on top with a gauge, a lamp and a valve, a long steam pipe, three exhaust pipes down the side, and wheels with a rod under it. The names and words keep the game\'s letters, so Russian works and it reads fast.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'Dark glass between two brass rails, a cog wheel and brass leaves at both ends. The colour still says whose news it is.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'Only in pro battles with a fund.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four brass needles look at the enemy from the corners. Gauss: six copper coils with a blue lamp between them. Juggernaut: a trap with iron teeth that shuts from above and below. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'The alarm of a boiler, with a brass bell on top. The glass is red, because danger stays red, with the sign of the turret that aims at you on it. The second one here flashes, as it does once the lock is complete.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left in yellow, power on the right in blue, in three straight pieces, as in the five other themes.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'The boiler is about to burst: fire comes out of a row of copper pipes at the top and the bottom. It runs along the edge as the stripes do now, over the game\'s own red.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The game\'s own signs, in a thin brass rim with a small riveted corner on both upper sides.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['Steampunk figures', 'Round letters with small feet, as on the name plate of an old machine. For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">Every part has the same place and the same size as in the five finished themes, which work in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['wheels', 'Cog wheels with copper spokes', 'Titan SP, Hornet SP', 'The ends of the bars, the overdrive, the chat box, the tanks on the radar'],
    ['fire', 'Fire behind a wheel', 'Mammoth SP', 'The ends of the bars, the full overdrive, the self-destruct'],
    ['valve', 'The hand wheel of a valve, brass pipes', 'Twins SP', 'The clock, the radar, the chat box'],
    ['gauge', 'A small gauge, pipes with brass rings', 'Dictator SP, Titan SP', 'The guard over the bars, the rank, two supplies, the chat box'],
    ['arcs', 'Iron arcs with teeth, riveted copper', 'Magnum SP', 'The toothed racks, the trap of Juggernaut, all rivets'],
    ['scroll', 'Brass scrolls and leaves', 'Magnum SP, Hunter SP', 'The top of the clock, the shield under the bars, the corners of the rank'],
    ['leather', 'Olive leather with lines pressed into it', 'Dictator SP, Hammer SP', 'The guards, the corners, the F11, P and TAB buttons'],
    ['lamps', 'Blue lamps behind bars', 'Dictator SP, Hunter SP', 'The lamps between the coils of Gauss; the other lamps are amber, as on Twins and Mammoth'],
];
const COLOURS = [['#f7db7e', 'Brass in the light'], ['#ac9355', 'Brass'], ['#604922', 'Brass in the shade'], ['#c3805d', 'Copper in the light'], ['#714432', 'Copper'], ['#362117', 'Copper in the shade'], ['#807f7e', 'Iron in the light'], ['#3a3a3b', 'Dark iron'], ['#484d2a', 'Leather in the light'], ['#2e331a', 'Olive leather'], ['#ffb916', 'An amber lamp'], ['#09cbf8', 'A blue lamp']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What the Steampunk skins have</h2><p class="lead">In the game they are named SP. Looked at: all eight that I found in the game's news, Twins, Hammer, Magnum, Mammoth, Titan, Dictator, Hunter and Hornet, six in the game's pictures and four as 3D models from the game's own skins page. On that page the leather is blue; here it is olive, as in the game's pictures, because blue is the colour of your own side on the screen. Nothing is cut out of the pictures: all drawings of the theme are our own.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>Seen on: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on the game's pictures of the skins, the amber on the model of Mammoth.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
}

function draw() {
    drawBar();
    for (const view of ['drives', 'battle', 'parts', 'skins']) $(`#${view}`).hidden = now.view !== view;
    // (the letters' cuts, the filter and the flames are named in each drawing, and the browser takes the first one of a name: it may not be a hidden one)
    if (now.view === 'battle') drawBattle(); else $('#screen').innerHTML = '';
    if (now.view !== 'drives') $('#drives').innerHTML = ''; else if ($('#drives').innerHTML === '') drawDrives();
    if (now.view === 'parts' && $('#parts').innerHTML === '') drawParts();
    if (now.view === 'skins' && $('#skins').innerHTML === '') drawSkins();
    document.documentElement.style.setProperty('--bar', `${$('#bar').offsetHeight}px`);
}
document.addEventListener('click', (event) => {
    const hit = event.target.closest('[data-do]');
    if (!hit) return;
    const { do: set, id } = hit.dataset;
    if (set === 'pick') { now.design = id; now.drive = 'ready'; now.view = 'battle'; now.look = 'steampunk'; }
    else if (set === 'some') now.some[now.some.has(id) ? 'delete' : 'add'](id); else now[set] = id;
    draw();
    $(`[data-do="${set === 'pick' ? 'design' : set}"][data-id="${id}"]`)?.focus();
});
addEventListener('resize', draw);
draw();
globalThis.PAGE = { GROUPS, now, draw };
})();
