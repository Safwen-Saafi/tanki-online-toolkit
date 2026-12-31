// The idea page of the VT theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.VT;
const now = { view: 'battle', look: 'vt', map: 'sunny', buttons: 'ready', drive: 'ready', design: 'star', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
// the ideas for the overdrive: its name, what it is while it charges and when it is full
const DRIVES = {
    tank: ['Old tank', 'An old tank comes at you. Charging: it stands in the dark. Full: its lamps burn, there is fire in its gun and red smoke behind it.'],
    gun: ['Gun barrel', 'You look into the barrel of a big gun. Charging: it is dark. Full: a shell glows deep inside.'],
    star: ['Medal', "Picked: a veteran's brass star. Charging: dark. Full: the star shines and five lamps burn between its points."],
    hatch: ['Hatch', 'The round hatch on top of a tank. Charging: shut and dark. Full: blue light comes out all round the lid.'],
    shells: ['Six shells', 'A drum with six shells. Charging: dark. Full: all their noses glow.'],
};
const SETS = {
    view: ['', [['battle', 'In battle'], ['drives', 'Overdrive ideas'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['vt', 'VT'], ['game', "The game's"]]],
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
    const own = now.look === 'vt';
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
        ['Health and reload', 'The side of an old tank: a big wheel in its track at each end, a chipped green plate with a lamp over it, and the track runs on under the bars over small wheels. In the middle a steel badge with two stripes. Your health is the blue on top, the reload is the yellow under it, as you know them.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'A steel ring held by four green clamps. The signs stay the ones you know. The ring still shows the time left: white helps you, red harms you.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'The brass star of a veteran on a steel dish, inside a ring of track, with an armour plate in each corner. While it charges it is dark, with the percent in front of it. When it is full, the star shines and five lamps burn between its points. The four other ideas are in the tab "Overdrive ideas".', () => overdrive('star')],
    ]],
    ['Buttons', [
        ['Supplies', 'The lids of ammunition boxes: green, chipped, with a steel guard on two corners and a latch. Two have a lamp, two a hinge, two pressed ridges. From the top: ready, resting, pressed (the light behind the glass is full on), and blocked: then a steel plate with an X is bolted over it, with the supply\'s sign painted on it.', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'The metal tag a soldier wears: dark steel with a light rolled edge, your own key in white. Faint while the button rests, as in the game.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'Steel hatches with a leather strap and a buckle on top. A steel tow rope goes on under the row. The two device signs keep the shape of the device you wear. The same four states.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'The front of a turret: a hatch and two lamps over the time, a long gun over each score bar, a rolled canvas on two straps below, and a tow rope on each side. Beside the bars of the two sides there is nothing red or blue.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'The big steel ring a turret turns in, round dark glass, so you see both sides at once. In the four corners, outside the place where an enemy\'s mark can be: green armour, two with a lamp, two with an X plate. One mark stands at the very edge here, on the right. The other tanks are badges with five sides. You are the white arrow.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in an old white.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture. Round it: green armour with a lamp and ridges on top, a rolled canvas on straps down the left side, steel on the right, an X plate below. The XP bar is a gun barrel.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'A dark plate with a green block on both sides, a lamp on the left, ridges on the right. FPS and ping numbers keep the game\'s colours.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'The whole side of an old tank: ridges, a lamp, an X plate and worn white stripes on top, a rolled canvas on the right, and under it the track over its small wheels. The names and words keep the game\'s letters, so Russian works and it reads fast.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'Dark glass between two steel rails, a round hatch on green armour at both ends. The colour still says whose news it is.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'An ammunition box with steel corners. Only in pro battles with a fund.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four steel-tipped arrows look at the enemy from the corners, with pieces of track between them. Gauss: six shells that point at it. Juggernaut: two jaws with steel teeth that shut from above and below. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'The ring of a turret with its bolts and a green hood on top. The glass is red, because danger stays red, with the sign of the turret that aims at you on it. The second one here flashes, as it does once the lock is complete.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left in yellow, power on the right in blue, in three straight pieces, as in the seven other themes.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'The ammunition burns: shells hang nose down in their rack at the top and the bottom, with fire at their noses. It runs along the edge as the stripes do now, over the game\'s own red.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The game\'s own signs, in a thin steel rim with a small green corner on both upper sides.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['VT figures', 'Straight numbers with small gaps, as they are painted on a tank through a metal sheet. For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">Every part has the same place and the same size as in the seven finished themes, which work in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['tank', 'The whole tank', 'Viking VT', 'The colours and the feeling of the whole theme'],
    ['track', 'Tracks and road wheels', 'Viking VT, Wasp VT', 'The bars, the chat box, the ring round the overdrive, the lock marks'],
    ['canvas', 'A rolled canvas on leather straps', 'Viking VT, Wasp VT', 'The clock, the rank, the chat box; the straps also on the left row'],
    ['xplate', 'A steel plate with an X', 'Viking VT, Smoky VT', 'The blocked supplies, the radar, the rank, the chat box'],
    ['ribs', 'Pressed ridges, chipped edges', 'Viking VT', 'The bars, the rank, the F11, P and TAB buttons, all green plates'],
    ['lamp', 'A small blue lamp under a steel hood', 'All four', 'The bars, the clock, the radar, the rank, two supplies'],
    ['gun', 'A gun with a slotted end', 'Thunder VT', 'Over the score bars, the end of the XP bar'],
    ['hatch', 'A round hatch with a cross', 'Thunder VT, Smoky VT', 'The clock, the battle message'],
    ['stencil', 'Worn white paint', 'Viking VT, Thunder VT', 'The stripes on the green plates, the numbers'],
];
const COLOURS = [['#51553e', 'Green in the light'], ['#454930', 'Old green'], ['#3d4128', 'Green in the shade'], ['#7c7b76', 'Steel in the light'], ['#4b4b3f', 'Bare steel'], ['#27221c', 'Track and dirt'], ['#7e715a', 'Canvas in the light'], ['#5e4f3a', 'Canvas'], ['#453626', 'Leather'], ['#999895', 'White paint'], ['#01e7fd', 'Lamp']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What the VT skins have</h2><p class="lead">VT stands for Veteran: tanks that have been in many battles. The game writes about them: tarnished metal, deep scratches and dents. I found four of them, Wasp, Smoky, Viking and Thunder, and looked at the game\'s pictures of all four. The skins page of the game has no 3D model of them. The pictures here are only to compare: all drawings of the theme are our own.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>Seen on: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on the game\'s pictures.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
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
    if (set === 'pick') { now.design = id; now.drive = 'ready'; now.view = 'battle'; now.look = 'vt'; }
    else if (set === 'some') now.some[now.some.has(id) ? 'delete' : 'add'](id); else now[set] = id;
    draw();
    $(`[data-do="${set === 'pick' ? 'design' : set}"][data-id="${id}"]`)?.focus();
});
addEventListener('resize', draw);
draw();
globalThis.PAGE = { GROUPS, now, draw };
})();
