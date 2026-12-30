// The idea page of the Retrofuture theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.RETRO;
const now = { view: 'battle', look: 'retro', paint: 'red', map: 'sunny', buttons: 'ready', drive: 'charge', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
const SETS = {
    view: ['', [['battle', 'In battle'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['retro', 'Retrofuture'], ['game', "The game's"]]],
    paint: ['Paint', [['red', 'Red'], ['green', 'Green'], ['black', 'Black']]],
    map: ['Photo', [['sunny', 'Sunny'], ['snow', 'Snow'], ['city', 'City'], ['night', 'Night'], ['night-2', 'Night 2']]],
    some: ['Now and then', [['chat', 'Chat'], ['news', 'Message'], ['fund', 'Fund'], ['lock', 'Lock mark'], ['magnum', 'Magnum'], ['alert', 'Warning'], ['points', 'Points'], ['signs', 'Map signs'], ['destroy', 'Self-destruct']]],
    buttons: ['Buttons', [['ready', 'Ready'], ['rest', 'Resting'], ['lit', 'Pressed'], ['block', 'Blocked']]],
    drive: ['Overdrive', [['charge', 'Charging'], ['ready', 'Full']]],
    lock: ['Lock mark of', [['striker', 'Striker, Scorpion'], ['gauss', 'Gauss'], ['terminator', 'Juggernaut']]],
    size: ['', [['fit', 'Fit'], ['real', 'Real size']]],
};
const $ = (q) => document.querySelector(q);
const how = (more = {}) => ({ ...D.NOW, spot: SPOT[now.map], points: now.some.has('points'), buttons: now.buttons, drive: now.drive === 'ready', lock: now.lock, ...more });
const small = (n) => (n === 'log' ? `art/${n}.png` : `art${now.paint === 'red' ? '' : `-${now.paint}`}/small/${n}.png`), large = (n) => `art/${n}.png`;

function drawBar() {
    for (const [set, [words, all]] of Object.entries(SETS)) {
        const box = $(`[data-set="${set}"]`);
        box.hidden = set !== 'view' && (now.view !== 'battle' || (now.look === 'game' && !['look', 'map', 'size'].includes(set)) || (set === 'lock' && !now.some.has('lock')));
        box.innerHTML = (words ? `<span>${words}</span>` : '') + all.map(([id, name]) => { const on = set === 'some' ? now.some.has(id) : now[set] === id; return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-do="${set}" data-id="${id}">${name}</button>`; }).join('');
    }
}
function drawBattle() {
    const own = now.look === 'retro';
    $('#screen').innerHTML = `<img alt="" src="${own ? `../maps/${now.map}.jpg` : `../../../extension/battle_tab_copy/maps/${now.map}.webp`}">` + (own ? D.stage(D.ORDER.filter((n) => D.ALWAYS.includes(n) || now.some.has(n)), how(), small) : '');
    $('#battle').className = now.size === 'real' ? 'real' : '';
}

// ---------- every part ----------
// a piece of the screen, drawn large: the parts, their state, the piece (x, y, wide, high), how many times its size
const piece = (what, box, zoom, more = {}) => D.stage(what, how({ buttons: 'ready', drive: false, points: false, ...more }), large).replace(/viewBox="0 0 1920 1080" width="1920" height="1080"/, `viewBox="${box.join(' ')}" width="${box[2] * zoom}" height="${box[3] * zoom}"`);
const states = (what, box, zoom) => ['ready', 'rest', 'lit', 'block'].map((buttons) => piece([what], box, zoom, { buttons })).join('');
const line = (words, size) => { const all = D.runes(words, size); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${all.wide + 8} ${size + 8}" width="${all.wide + 8}" height="${size + 8}"><g stroke="${D.HEX.cream}">${all.inside}</g></svg>`; };
const mark = (lock) => piece(['lock'], [240, 240, 120, 120], 1.8, { lock, spot: [300, 300] });
const GROUPS = [
    ['Your tank', [
        ['Health and reload', 'A jet engine in a red pod at each end, with a golden middle and blue light behind the blades. Thin chrome rails hold the bars. Under them: exhaust pipes that turned gold, purple and blue from the heat, and the grille of an old car with two lamps. Your health is the blue on top, the reload is the yellow under it, as you know them.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'A chrome ring held by four small fins. The signs stay the ones you know. The ring still shows the time left: cream helps you, red harms you.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'One big jet engine. While it charges it stands still and dark, and the percent is in front of it. When it is full it starts: blue light behind the blades, the golden middle shines.', () => piece(['drive'], [62, 916, 104, 130], 2.6) + piece(['drive'], [62, 916, 104, 130], 2.6, { drive: true })],
    ]],
    ['Buttons', [
        ['Supplies', 'Red car paint with two tail fins and a chrome frame. The small lamps and slots are not the same on all six. From the top: ready, resting, pressed (the lamp behind the glass is full on), and blocked: then a metal shutter is down, with the supply\'s sign painted on it.', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'A cream key of an old typewriter, with your own key on it. Faint while the button rests, as in the game.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'A steel cover with red shoulders and three small lamps. Four exhaust pipes come out under it. The two device signs keep the shape of the device you wear. The same four states.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'The clock is an instrument out of an old car: steel, chrome, a small propeller on top, three lamps on each side. Speed lines go over the score, pipes under it. Nothing red or blue stands here but the colours of the two sides.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'A round gauge with cream lines on dark grey glass, so you see both sides at once. The red metal stands only in the four corners, outside the place where an enemy\'s mark can be: one stands at the very edge here, on the right. Tanks are small flying saucers. You are the arrow.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in amber.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture, in a red frame with two tail fins. The XP bar ends in a rocket engine that burns.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'Switches of a dashboard: a red cap with a fin on the left, three amber lights on the right. FPS and ping numbers keep the game\'s colours.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'The dashboard of the car: red paint, chrome, like a car from the side: a headlight on the left, a tail fin and two red lights on the right, a small jet engine in both lower corners and the pipes between them. The names and words keep the game\'s letters, so Russian works and it reads fast.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'A winged propeller at both ends. The colour still says whose news it is.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'Only in pro battles with a fund.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four rockets fly at the enemy. Gauss: the front of a jet engine. Juggernaut: two old cars, nose to nose, with bumpers like teeth. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'A red signal glass in chrome with a siren on top, because danger stays red. The sign of the turret that aims at you is on it. The second one here flashes, as it does once the lock is complete.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left in yellow, power on the right in blue, in three straight pieces, as in the two other themes.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'A row of rocket engines, all burning, from the top and the bottom. They run along the edge as the stripes do now, over the game\'s own red.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The game\'s own signs, in a thin chrome rim with a small amber lamp on both upper corners.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['Retrofuture figures', 'Round shoulders and slanted ends, like the two letters on the game\'s own RF badge. For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">Every part has the same place and the same size as in the Demonic and Ice themes, which work in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet. They are shown in red here; the other two paints are in "In battle".</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['paint', 'Shiny car paint with long grooves', "Gauss and Railgun in red, the others in green, in the game's own pictures", 'All red parts. The Paint switch shows green and black too'],
    ['propeller', 'Jet engines and propellers', 'Ares, Crusader, Gauss', 'The overdrive, the two ends of your bars, the chat box, the battle message'],
    ['hub', 'A golden egg in the middle of them', 'Gauss on its hull, Crusader', 'The middle of every engine'],
    ['pipes', 'Pipes the heat turned gold, purple and blue', 'Gauss, Scorpion, Twins', 'Under your bars, the clock, the rank, the chat box'],
    ['exhausts', 'Short pipes that come out of the body', 'Ares', 'Under the left buttons'],
    ['grille', 'The nose of a car: a grille and two lamps', 'Ares', 'Under your bars, the chat box, Juggernaut\'s lock mark'],
    ['fins', 'Tail fins with orange tips', 'Ares, Scorpion', 'The corners of the overdrive, your bars, the supply buttons, the radar and the rank'],
    ['lamps', 'Orange lamps like bullets', 'Scorpion, Crusader', 'The small lights, the noses of the rockets, Juggernaut\'s teeth'],
    ['badge', 'The RF letters', 'The game\'s own badge of the series', 'The clock and all the numbers'],
];
const COLOURS = [['#d45a5d', 'Red paint in the light'], ['#a01733', 'Red paint'], ['#6b070b', 'Red paint in the shade'], ['#7d9151', 'Green paint in the light'], ['#4e5d26', 'Green paint'], ['#d5d4d3', 'Polished steel'], ['#72797f', 'Steel'], ['#9f601a', 'The golden egg'], ['#e8a942', 'Tips of the fins'], ['#fff265', 'The lamp'], ['#424262', 'A hot pipe'], ['#f1f4fd', 'The RF letters']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What the Retrofuture skins have</h2><p class="lead">Looked at: Twins, Ricochet, Scorpion, Gauss and Railgun, and the hulls Crusader, Paladin and Ares, all named RF in the game, in the game's own pictures and models. Nothing is cut out of them: all drawings of the theme are new, except the signs the game draws itself.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>Seen on: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on the game's pictures of Gauss, Railgun, Ares and Scorpion.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
}

function draw() {
    drawBar();
    for (const view of ['battle', 'parts', 'skins']) $(`#${view}`).hidden = now.view !== view;
    // (the letters' cuts, the filter and the flames are named in each drawing, and the browser takes the first one of a name: it may not be a hidden one)
    if (now.view === 'battle') drawBattle(); else $('#screen').innerHTML = '';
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
