// The idea page of the XT theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.XT;
const now = { view: 'battle', look: 'xt', map: 'sunny', buttons: 'ready', drive: 'charge', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
const SETS = {
    view: ['', [['battle', 'In battle'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['xt', 'XT'], ['game', "The game's"]]],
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
    const own = now.look === 'xt';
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
        ['Health and reload', 'The golden head from Tsunami XT at each end, looking outward: thick golden plates, a red eye deep under its brow, an open steel jaw with teeth. Golden plates lie over its neck. Under the bars: green armour with red lamps and a steel plate in the middle. Your health is the blue on top, the reload is the yellow under it, as you know them.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'A steel ring held by four small golden plates. The signs stay the ones you know. The ring still shows the time left: white helps you, red harms you.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'The round iris of Paladin XT: green blades that lie over each other. While it charges it is dark, and the percent is in front of it. When it is full, red light burns between the blades.', () => piece(['drive'], [62, 916, 104, 130], 2.6) + piece(['drive'], [62, 916, 104, 130], 2.6, { drive: true })],
    ]],
    ['Buttons', [
        ['Supplies', 'Green armour with cut corners, a steel rim and golden plates on two corners. The small lamps, slots and screws are not the same on all six. From the top: ready, resting, pressed (the lamp behind the glass is full on), and blocked: then steel armour is shut over it, with the supply\'s sign painted on it.', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'A golden plate with cut corners and your own key on it. Faint while the button rests, as in the game.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'Steel with green shoulders, and a piece of tank track under each. The two device signs keep the shape of the device you wear. The same four states.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'The wings of Hornet XT over the score, five golden feathers on each side, on a steel arm with a hinge. A golden hood with a red lamp over the time, golden plates in steps at its sides, green blades with golden tips and a steel chin under it. Beside the bars of the two sides there is nothing red or blue.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'Dark glass with pale lines, so you see both sides at once. The golden plates and red lamps stand only in the four corners, outside the place where an enemy\'s mark can be: one stands at the very edge here, on the right. The other tanks are small eagle faces. You are the golden arrow.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in gold.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture, in green armour with golden plates on the left. The XP bar ends in the gun barrel of Tsunami XT.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'A dark steel plate with a golden brow and a red eye on the left. FPS and ping numbers keep the game\'s colours.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'A whole tank with the elephant of Freeze XT: its head on the left, its golden trunk along the top, a tusk, the ear down the side, and tracks with two wheels under it. The names and words keep the game\'s letters, so Russian works and it reads fast.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'The open jaws of Striker XT hold it at both ends. The colour still says whose news it is.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'Only in pro battles with a fund.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four golden heads, seen from above, look at the enemy. Gauss: an open iris of golden plates. Juggernaut: the jaws of Striker XT close from above and below. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'An eagle looks at you: golden brows, red eyes, a beak. The glass is red, because danger stays red, with the sign of the turret that aims at you on it. The second one here flashes, as it does once the lock is complete.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left in yellow, power on the right in blue, in three straight pieces, as in the three other themes.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'A tank track with golden spikes, their tips red hot, from the top and the bottom. It runs along the edge as the stripes do now, over the game\'s own red.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The game\'s own signs, in a thin golden rim with a small golden plate on both upper corners.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['XT figures', 'Straight lines, corners cut off and slanted ends, like the two letters on the game\'s own XT badge. For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">Every part has the same place and the same size as in the three finished themes, which work in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['head', 'A golden animal head with a red eye', 'Tsunami XT HD', 'Both ends of your bars, the Striker and Scorpion lock mark'],
    ['jaw', 'An open jaw with teeth', 'Striker XT HD', "The battle message, Juggernaut's lock mark"],
    ['trunk', 'An elephant: a trunk of golden rings and a tusk', 'Freeze XT HD', 'The chat box'],
    ['wings', 'Golden feathers', 'Hornet XT HD', 'Over the score, the sides of the chat box and the rank'],
    ['iris', 'A round iris with a red ring', 'Paladin XT', "The overdrive, Gauss's lock mark"],
    ['armour', 'Olive green armour with cut corners, and grey steel', 'Viking XT HD, and all the others', 'All frames and buttons'],
    ['lamp', 'Red lamps in a steel hood', 'Tsunami, Scorpion, Viking', 'The small lights'],
    ['track', 'Tracks', 'Viking XT HD', 'Under the left buttons and the chat box, self-destruct'],
    ['badge', 'The XT letters', "The game's own badge of the series", 'The clock and all the numbers'],
];
const COLOURS = [['#d6b164', 'Gold in the light'], ['#b28b46', 'Gold'], ['#663910', 'Gold in the shade'], ['#8f966c', 'Green armour in the light'], ['#5c6538', 'Green armour'], ['#383d20', 'Green armour in the shade'], ['#c2c3c2', 'Steel in the light'], ['#545258', 'Steel'], ['#222325', 'Dark steel'], ['#f85d40', 'The red eye'], ['#aca794', 'The tusk'], ['#ffffff', 'The XT letters']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What the XT skins have</h2><p class="lead">Looked at: Tsunami, Striker, Freeze, Hammer, Scorpion and Tesla, and the hulls Viking, Hornet, Crusader and Paladin, all named XT in the game, in the game's own pictures and models. All of them are green, gold and grey with red eyes, so this theme has one paint, not three. Nothing is cut out of them: all drawings of the theme are new, except the signs the game draws itself.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>Seen on: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on the game's pictures of Tsunami, Freeze and Viking, and its XT badge.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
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
