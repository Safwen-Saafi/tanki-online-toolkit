// The idea page of the GT theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.GT;
const now = { view: 'battle', look: 'gt', map: 'sunny', buttons: 'ready', drive: 'ready', design: 'revs', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
// the ideas for the overdrive: its name, what it is while it charges and when it is full
const DRIVES = {
    revs: ['Rev counter', 'My pick. Charging: a dark dial, the needle at the start. Full: the lights go from green to red, the needle stands in the red and the shift light is on.'],
    wheel: ['Hot brake', 'A racing wheel seen from the side. Charging: dark. Full: the brake disc behind the spokes glows from the heat.'],
    car: ['Race car', 'A race car that comes at you, with its big wing. Charging: its lights are off. Full: its headlights are on and there is fire behind it.'],
    pipes: ['Four exhausts', 'The back of a race car with four exhausts. Charging: dark pipes. Full: fire in all four and the brake lights on.'],
};
const SETS = {
    view: ['', [['battle', 'In battle'], ['drives', 'Overdrive ideas'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['gt', 'GT'], ['game', "The game's"]]],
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
    const own = now.look === 'gt';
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
        ['Health and reload', 'A race car, seen from the side: a wheel with an orange rim at each end, a lime wing over it with a headlight, chrome exhaust pipes under the bars, and a badge in the middle. Your health is the blue on top, the reload is the yellow under it, as you know them.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'A racing wheel round each sign. The signs stay the ones you know. The ring still shows the time left: white helps you, red harms you.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'The rev counter of a race car, in a tyre with a painted wing in each corner. While it charges it is dark, with the needle at the start and the percent in front of it. When it is full, all its lights are on and the needle stands in the red. The needle has only these two places: the ring round it shows how far you are. There are three other ideas in the tab "Overdrive ideas".', () => overdrive('revs')],
    ]],
    ['Buttons', [
        ['Supplies', 'Painted doors of a race car, with white stripes. Some have a headlight, some an orange lamp, some air slits. From the top: ready, resting, pressed (the light behind the glass is full on), and blocked: then the honeycomb of a radiator is in front, with the supply\'s sign on it.', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'The black switches of a dashboard, with a small lime line and your own key in white. Faint while the button rests, as in the game.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'The same doors in dark metal with lime pieces, and one long exhaust pipe under the row. The two device signs keep the shape of the device you wear. The same four states.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'The front of a race car: the hood with its air scoop and two headlights over the time, and an orange lamp under it. Over the score bars its long rear wing, under them two exhausts on each side. Beside the bars of the two sides there is nothing red or blue.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'A tyre round dark glass, so you see both sides at once. In the four corners, outside the place where an enemy\'s mark can be: painted wings with lamps. One mark stands at the very edge here, on the right. The other tanks are wheel nuts. You are the lime arrow.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in white.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture. Round it: carbon and dark metal, lime panels with stripes, a headlight on top and an orange lamp below. The XP bar ends in a chrome exhaust.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'A black plate with a lime end on both sides, a lamp on the left, air slits on the right. FPS and ping numbers keep the game\'s colours.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'The side of a race car: a lime panel with a stripe, a headlight and air slits on top, two wheels at the bottom and a long exhaust pipe between them. The names and words keep the game\'s letters, so Russian works and it reads fast.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'Dark glass between two rails, a wheel under a lime wing at both ends. The colour still says whose news it is.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'Only in pro battles with a fund.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four lime arrows look at the enemy from the corners. Gauss: six spark plugs that point at it. Juggernaut: two brake clamps with teeth that shut from above and below. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'A brake disc with holes and a lime clamp on top. The glass is red, because danger stays red, with the sign of the turret that aims at you on it. The second one here flashes, as it does once the lock is complete.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left in yellow, power on the right in blue, in three straight pieces, as in the six other themes.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'The engine is about to blow up: fire comes out of a row of chrome exhausts at the top and the bottom. It runs along the edge as the stripes do now, over the game\'s own red.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The game\'s own signs, in a thin light metal rim with a small lime corner on both upper sides.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['GT figures', 'Slanted numbers, as on the door of a race car. For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">Every part has the same place and the same size as in the six finished themes, which work in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['car', 'The whole car', 'Isida GT and Hornet GT', 'The colours and the feeling of the whole theme'],
    ['wheel', 'Fat tyres, orange rims', 'Isida GT and Hornet GT', 'The ends of the bars, the chat box, the message, the ring of the radar'],
    ['stripe', 'White stripes with a black edge', 'Isida GT', 'The panels of nearly every part'],
    ['exhaust', 'Bare exhaust pipes on the side', 'Hornet GT', 'Under the bars, the clock, the chat box and the left row, the end of the XP bar'],
    ['headlight', 'Pale blue headlights', 'Hornet GT', 'The wings over the bars, the clock, the rank, two supplies'],
    ['splitter', 'The low front lip', 'Hornet GT', 'The badge under the bars, the foot of the rank'],
    ['brake', 'Slanted orange lamps', 'Hornet GT', 'The clock, the rank, the radar'],
    ['vent', 'Air slits', 'Hornet GT', 'The rank, the chat box, the F11, P and TAB buttons'],
];
const COLOURS = [['#b9fd3c', 'Lime in the light'], ['#88d720', 'Lime'], ['#40670e', 'Lime in the shade'], ['#fffeff', 'White stripe'], ['#ac3b01', 'Orange rim'], ['#fa5d0a', 'Orange lamp'], ['#01f3f3', 'Headlight'], ['#b7b8b7', 'Light metal'], ['#a3a4a6', 'Bare pipe'], ['#1e1f21', 'Dark metal'], ['#101114', 'Tyre']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What the GT skins have</h2><p class="lead">GT turns a tank into a race car. Found: skins for Railgun, Isida, Thunder, Twins, Hammer and Firebird, and for Dictator, Hornet, Viking, Hunter and Wasp. Looked at closely: six of them, Isida, Hornet, Railgun, Dictator, Thunder and Viking. The game paints them in many colours. I took this lime one, because red is the colour of your enemies and of the Retrofuture theme, and blue is your own side. The pictures here are the game\'s own 3D model, only to compare: all drawings of the theme are our own.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>Seen on: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on that model.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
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
    if (set === 'pick') { now.design = id; now.drive = 'ready'; now.view = 'battle'; now.look = 'gt'; }
    else if (set === 'some') now.some[now.some.has(id) ? 'delete' : 'add'](id); else now[set] = id;
    draw();
    $(`[data-do="${set === 'pick' ? 'design' : set}"][data-id="${id}"]`)?.focus();
});
addEventListener('resize', draw);
draw();
globalThis.PAGE = { GROUPS, now, draw };
})();
