// The idea page of the Legacy theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.LEGACY;
const now = { view: 'battle', look: 'legacy', map: 'sunny', buttons: 'ready', drive: 'ready', design: 'gold', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
// the ideas for the overdrive: its name, what it is while it charges and when it is full
const DRIVES = {
    gold: ['Gold box', 'My pick. "Gold box will be dropped soon!" Charging: the box is shut and dark. Full: golden light comes out between its boards and from behind it.'],
    crystal: ['Crystals', 'Three cut crystals. Charging: dark. Full: they glow from inside.'],
    para: ['Parachute', 'A drop box comes down on its white parachute. Charging: it hangs in the dark. Full: light behind it, the cloth is bright.'],
    rail: ['Railgun', 'You look into the old Railgun. Charging: dark. Full: blue light runs between its two rails.'],
    turret: ['Smoky', 'The old Smoky seen from above. Charging: dark. Full: fire comes out of its gun.'],
};
const SETS = {
    view: ['', [['battle', 'In battle'], ['drives', 'Overdrive ideas'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['legacy', 'Legacy'], ['game', "The game's"]]],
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
    const own = now.look === 'legacy';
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
        ['Health and reload', 'An old turret seen from above at each end, with its silver lid and its rivets. Each one has two silver guns, one over the bars and one under them, as on the old Twins, and your bars stand between them. Your health is the blue on top, the reload is the yellow under it, as you know them.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'A silver ring held by four green clamps. The signs stay the ones you know. The ring still shows the time left: white helps you, red harms you.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'The gold box, in a round stand like the one the flag stood on: eight sides, silver blocks and four green lamps. While it charges, the box is dark, with the percent in front of it. When it is full, golden light comes out of the box and the four lamps burn. The four other ideas are in the tab "Overdrive ideas".', () => overdrive('gold')],
    ]],
    ['Buttons', [
        ['Supplies', 'The drop boxes that came down on parachutes. Each box is made of boards in the colour of what is in it: green for the repair kit, red for double damage, yellow for speed, gold for the gold box. Two have silver corners, two have a rope, two are plain with a crack. From the top: ready, resting, pressed (the light behind the glass is full on), and blocked: then two boards are nailed over it.', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'A black key with cut corners in a silver rim, your own key in white. Faint while the button rests, as in the game.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'Small doors of an old turret: green armour, a silver frame and two hinges on top. An old silver track goes on under the row. The two device signs keep the shape of the device you wear. The same four states.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'The front of an old turret in flat faces: the round silver lid and two rows of slits over the time, the long slotted gun of the old Railgun over each score bar, a silver bumper below. Beside the bars of the two sides there is nothing red or blue.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'The ring of an old flag stand, round dark glass, so you see both sides at once. In the four corners, outside the place where an enemy\'s mark can be: green plates with a silver block, two with a green lamp, two with a silver lid. One mark stands at the very edge here, on the right. The other tanks are badges with eight sides. You are the white arrow.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in an old white.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture. Round it: green armour with slits on top, the silver ladder of the old Railgun down the left side, a silver door on the right, the exhaust of the old Wasp below. The XP bar is the bare silver gun of the old Smoky, and it fills in the green of the old game.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'A dark plate with a green block on both sides, a green lamp on the left, three slits on the right. FPS and ping numbers keep the game\'s colours.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'A whole old tank from above, on its side: the silver lid, the slits over the engine, a door, rivets, a slotted gun, and its silver track along the bottom. A small drop box stands on it at the right. The names and words keep the game\'s letters, so Russian works and it reads fast.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'Dark glass between two silver rails, a drop box at both ends. The colour still says whose news it is.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'The lid of a drop box with silver corners. Only in pro battles with a fund.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four green arrows with silver tips look at the enemy from the corners, with pieces of track between them. Gauss: six slotted guns that point at it, with green lamps. Juggernaut: two green jaws with silver teeth that shut from above and below. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'An old turret with eight sides, its rivets and slits, a silver block on top. The glass is red, because danger stays red, with the sign of the turret that aims at you on it. The second one here flashes, as it does once the lock is complete.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left in yellow, power on the right in blue, in three straight pieces, as in the eight other themes.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'Silver guns of the old Smoky hang from a green plate at the top and the bottom and burn. It runs along the edge as the stripes do now, over the game\'s own red.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The game\'s own signs, in a thin silver rim with a small green corner on both upper sides.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['Legacy figures', 'Plain straight numbers with cut corners, as flat as the faces of the old tanks. For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">Every part has the same place and the same size as in the eight finished themes, which work in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['thunder', 'Thunder and Viking', "The game's model of the two Legacy skins", 'The green, the slits, the flat faces of all green plates'],
    ['smoky', 'Smoky and Wasp', "The game's model of the two Legacy skins", 'The silver gun: the bars, the XP bar, the self-destruct. The silver bumper: the clock'],
    ['railgun', 'Railgun and Hornet', "The game's model of the two Legacy skins", 'The slotted gun: the clock, the chat box, the Gauss lock mark. The ladder: the rank'],
    ['lid', 'The round lid with its bar', 'The top of the Legacy Smoky', 'The bars, the clock, the radar, the chat box, the Juggernaut lock mark'],
    ['door', 'A small silver door with two hinges', 'The side of the Legacy Smoky', 'The left row, the bars, the rank, the clock'],
    ['track', 'The silver track', 'The front of the Legacy Hornet', 'The chat box, under the left row, the Striker lock mark'],
    ['box', 'A drop box', "The game's own screenshot of Tanki Classic", 'All supplies, the battle message, the fund, and the gold box as the overdrive'],
    ['para', 'A drop box on its parachute', "The game's own screenshot of Tanki Classic", 'One of the five overdrive ideas'],
    ['stand', 'The stand of a flag', "The game's own screenshot of Tanki Classic", 'The ring round the overdrive, the corners of the radar'],
];
const COLOURS = [['#5e6346', 'Green, pale edge'], ['#4a5030', 'Green in the light'], ['#3e4423', 'Old green'], ['#2f331a', 'Green in the shade'], ['#b9bcc4', 'Silver in the light'], ['#6f7279', 'Silver'], ['#1c1d1e', 'Wheels and grooves'], ['#5b7a2a', 'Green drop box'], ['#8c3a33', 'Red drop box']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What it comes from</h2><p class="lead">Two things together. First, the Legacy skins: the first tanks of the game, just as they were, with few flat faces and everything painted on by hand. The skins page of the game has 3D models of six of them, and I looked at them from all sides. Second, the old game itself: its drop boxes, parachutes and flag stands, from the game\'s own screenshots of Tanki Classic. The pictures here are only to compare: all drawings of the theme are our own.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>From: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on the old textures and the screenshots.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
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
    if (set === 'pick') { now.design = id; now.drive = 'ready'; now.view = 'battle'; now.look = 'legacy'; }
    else if (set === 'some') now.some[now.some.has(id) ? 'delete' : 'add'](id); else now[set] = id;
    draw();
    $(`[data-do="${set === 'pick' ? 'design' : set}"][data-id="${id}"]`)?.focus();
});
addEventListener('resize', draw);
draw();
globalThis.PAGE = { GROUPS, now, draw };
})();
