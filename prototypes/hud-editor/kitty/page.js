// The idea page of the Kitty theme: the battle screen over a photo and every part close up.
(() => {
const D = globalThis.KITTY;
const now = { view: 'battle', look: 'bow', map: 'sunny', buttons: 'ready', drive: 'ready', design: 'kitty', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
// the ideas for the overdrive: its name, what it is while it charges and when it is full
const DRIVES = {
    kitty: ['Mochi', 'My pick. Charging: asleep in the dark. Full: smiling, with light behind.'],
    paw: ['Paw', 'One big paw. Charging: dark. Full: white and pink.'],
    bell: ['Golden bell', 'The bell on its collar. Charging: dark. Full: golden.'],
    fish: ['Fish', 'A goldfish. Charging: dark. Full: orange.'],
    yarn: ['Ball of wool', 'Mochi holds a ball of wool. Charging: asleep. Full: awake.'],
};
const SETS = {
    view: ['', [['battle', 'In battle'], ['drives', 'Overdrive ideas'], ['parts', 'Every part']]],
    look: ['', [['bow', 'Mochi with the bow'], ['kitty', 'Mochi before'], ['game', "The game's"]]],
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
// (the look "Mochi with the bow" has its own folder, drawn with LOOK=bow; only the battle photo shows it)
const folder = () => (now.look === 'bow' ? 'art-bow' : 'art'), small = (n) => (n === 'log' ? `${folder()}/${n}.png` : `${folder()}/small/${n}.png`), large = (n) => `art/${n}.png`;

function drawBar() {
    for (const [set, [words, all]] of Object.entries(SETS)) {
        const box = $(`[data-set="${set}"]`);
        box.hidden = set !== 'view' && (now.view !== 'battle' || (now.look === 'game' && !['look', 'map', 'size'].includes(set)) || (set === 'lock' && !now.some.has('lock')));
        box.innerHTML = (words ? `<span>${words}</span>` : '') + all.map(([id, name]) => { const on = set === 'some' ? now.some.has(id) : now[set] === id; return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-do="${set}" data-id="${id}">${name}</button>`; }).join('');
    }
}
function drawBattle() {
    const own = now.look !== 'game';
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
        ['Health and reload', 'Mochi as a long, long kitten. The two bars lie in its belly: your health is the blue one on top, the reload is the yellow one under it, as you know them.', () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'A pink ring with two small ears. The signs stay the ones you know, and the ring still shows the time left.', () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'Mochi sleeps in the dark while it charges, with the percent in front. When it is full, Mochi smiles and the light comes on. The four other ideas are in the tab "Overdrive ideas".', () => overdrive('kitty')],
    ]],
    ['Buttons', [
        ['Supplies', 'A white frame with two ears, one of them caramel. Inside: the sign, in the colour you know. From the top: ready, resting, pressed, blocked (two pink ribbons).', () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'A white key with two ears, your own key in dark pink.', () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'Pink frames with a small heart on top. The two device signs keep the shape of the device you wear.', () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'The clock has ears, a pink collar and a golden bell. The scores stand in plain white frames, with nothing red or blue beside the bars of the two sides.', () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'Two ears above, two paws below. The other tanks are small cat heads in the colour of their side. You are the white arrow.', () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know.', () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture, in a frame with ears and a bell. The XP bar is an arm with a paw at its end.', () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'A pink plate with a small Mochi and a heart.', () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'Mochi sleeps on the chat box, beside a ball of wool. The names and words keep the letters of the game.', () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'Mochi at both ends, awake on the left, happy on the right.', () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'A plain white frame.', () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: four paws. Gauss: six fish. Juggernaut: a mouth that shuts. The middle stays open, so you see the enemy.', () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'A cat head with the red warning in the middle. Only the red part beats.', () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left in yellow, power on the right in blue, as in the other themes.', () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'Paws hang from a pink edge at the top and the bottom.', () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'The signs of the game in a white rim with two ears.', () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x - 6, y - 6, 62, 62], 2)).join('')],
    ]],
    ['Letters', [
        ['Round figures', 'For the clock, the scores, the percent, the keys and the numbers under the buttons.', () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    $('#parts').innerHTML = `<p class="lead">Every part has the same place and the same size as in the nine finished themes, which work in your battles, so it goes in the same way. These drawings themselves have not been in a battle yet.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p></div></div>`).join('')}</div>`).join('');
}

function draw() {
    drawBar();
    for (const view of ['drives', 'battle', 'parts']) $(`#${view}`).hidden = now.view !== view;
    // (the letters' cuts, the filter and the flames are named in each drawing, and the browser takes the first one of a name: it may not be a hidden one)
    if (now.view === 'battle') drawBattle(); else $('#screen').innerHTML = '';
    if (now.view !== 'drives') $('#drives').innerHTML = ''; else if ($('#drives').innerHTML === '') drawDrives();
    if (now.view === 'parts' && $('#parts').innerHTML === '') drawParts();
    document.documentElement.style.setProperty('--bar', `${$('#bar').offsetHeight}px`);
}
document.addEventListener('click', (event) => {
    const hit = event.target.closest('[data-do]');
    if (!hit) return;
    const { do: set, id } = hit.dataset;
    if (set === 'pick') { now.design = id; now.drive = 'ready'; now.view = 'battle'; if (now.look === 'game') now.look = 'kitty'; }
    else if (set === 'some') now.some[now.some.has(id) ? 'delete' : 'add'](id); else now[set] = id;
    draw();
    $(`[data-do="${set === 'pick' ? 'design' : set}"][data-id="${id}"]`)?.focus();
});
addEventListener('resize', draw);
draw();
globalThis.PAGE = { GROUPS, now, draw };
})();
