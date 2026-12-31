// The idea page of the Dark theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.DARK;
const now = { view: 'battle', look: 'dark', map: 'sunny', buttons: 'ready', drive: 'charge', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
const SETS = {
    view: ['', [['battle', 'In battle'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['dark', 'Dark'], ['game', "The game's"]]],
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
    const own = now.look === 'dark';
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
        ['Health and reload', 'The head you liked in XT, now in black steel: a red eye deep under its brow, a silver jaw with steel teeth. Silver and black plates lie over its neck. Under the bars: dark green armour with red lamps, ribbed black carbon and a steel plate in the middle. Your health is the blue on top, the reload is the yellow under it, as you know them.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'A steel ring held by four small black plates. The signs stay the ones you know. The ring still shows the time left: white helps you, red harms you.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'The round iris, in the dark green. Its ring is red, as the round red lights on Crusader DK. While it charges it is dark, and the percent is in front of it. When it is full, red light burns between the blades.', () => piece(['drive'], [62, 916, 104, 130], 2.6) + piece(['drive'], [62, 916, 104, 130], 2.6, { drive: true })],
    ]],
    ['Buttons', [
        ['Supplies', 'Dark green armour with cut corners, a steel rim and black steel plates on two corners. The small lamps, slots and screws are not the same on all six. From the top: ready, resting, pressed (the lamp behind the glass is full on), and blocked: then steel armour is shut over it, with the supply\'s sign painted on it.', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'A black key with cut corners and your own key on it in white, like a real keyboard. Faint while the button rests, as in the game.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'Steel with dark green shoulders, a silver plate on top, and a piece of tank track under each. The two device signs keep the shape of the device you wear. The same four states.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'The wings over the score, five feathers on each side, silver and black in turn, on a steel arm with a hinge. A black hood with a red lamp over the time, a silver and a black plate at its sides, dark green blades with silver tips and a chin of black carbon under it. Beside the bars of the two sides there is nothing red or blue.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'Dark glass with pale lines, so you see both sides at once. The black plates and red lamps stand only in the four corners, outside the place where an enemy\'s mark can be: one stands at the very edge here, on the right. The other tanks are small eagle faces. You are the silver arrow.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in silver.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture, in dark green armour and ribbed carbon, with black and silver plates on the left. The XP bar ends in a black gun barrel with silver rings.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'A dark steel plate with a black brow, a silver cheek and a red eye on the left. FPS and ping numbers keep the game\'s colours.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'The same tank with the elephant: its black head on the left, its trunk along the top in black and silver rings, a steel tusk, the ear down the side, and tracks with two wheels under it. The names and words keep the game\'s letters, so Russian works and it reads fast.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'Open black jaws with steel teeth hold it at both ends. The colour still says whose news it is.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'Only in pro battles with a fund.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four black and silver heads, seen from above, look at the enemy. Gauss: an open iris of black and silver plates. Juggernaut: black jaws with steel teeth close from above and below. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'An eagle looks at you: black brows, red eyes, a silver beak. The glass is red, because danger stays red, with the sign of the turret that aims at you on it. The second one here flashes, as it does once the lock is complete.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left in yellow, power on the right in blue, in three straight pieces, as in the four other themes.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'A tank track with black spikes, their tips red hot, from the top and the bottom. It runs along the edge as the stripes do now, over the game\'s own red.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The game\'s own signs, in a thin silver rim with a small black plate on both upper corners.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['Dark figures', 'The same as in XT: straight lines, corners cut off and slanted ends. The game\'s own DK badge has such letters too. For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">Every part has the same place and the same size as in the four finished themes, which work in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['pair', 'XT above, DK below', 'Striker and Viking, in both series', 'The whole theme: the same shapes, the gold turned into black steel'],
    ['black', 'Black steel plates with worn silver edges', 'Viking DK, Thunder DK', 'All that is golden in XT'],
    ['silver', 'Silver strips beside the black', 'Striker DK, Thunder DK', 'Feathers, plates of the neck, the key pieces of every part'],
    ['green', 'A darker olive green', 'Crusader DK, and all the others', 'All frames and buttons'],
    ['carbon', 'Black carbon in fine ribs', 'Hopper DK', 'Under the bars, the rank, the chat box, the chin of the clock'],
    ['teeth', 'Teeth of steel', 'Thunder DK', 'The heads, the message, Juggernaut\'s lock mark'],
    ['light', 'A round red ring of light', 'Crusader DK', 'The ring of the overdrive'],
    ['lamps', 'Red lamps', 'Striker DK, and all the others', 'The eyes and the small lights'],
    ['badge', 'The DK letters', "The game's own badge of the series", 'The clock and all the numbers'],
];
const COLOURS = [['#b0b1b4', 'Silver in the light'], ['#8b8c90', 'Silver'], ['#5b5b5d', 'Steel'], ['#3a3a3a', 'Black steel in the light'], ['#272726', 'Black steel'], ['#54593b', 'Green armour in the light'], ['#34391d', 'Green armour'], ['#1d1f10', 'Green armour in the shade'], ['#ff3c04', 'A lamp in the light'], ['#ca1312', 'A red lamp'], ['#ffffff', 'The DK letters']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What the Dark skins have</h2><p class="lead">In the game they are named DK. Looked at: Striker, Thunder, Crusader, Viking, Hopper and Paladin, in the game's own pictures. (Tsunami, Scorpion, Freeze, Tesla, Hornet and Ares have one too; the game's site shows no picture of those.) They are the XT skins in another paint: no gold, much black. So this theme has the places and shapes of the XT theme, and new materials. Nothing is cut out of the pictures: all drawings of the theme are our own.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>Seen on: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on the game's pictures of the six skins, and its DK badge.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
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
