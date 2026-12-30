// The idea page of the Demonic theme: the battle screen over a photo, every part close up, and what each comes from.
(() => {
const D = globalThis.DEMONIC;
const now = { view: 'battle', look: 'demonic', map: 'sunny', buttons: 'ready', drive: 'charge', lock: 'striker', size: 'fit', some: new Set() };
// where an enemy stands on each photo, for the lock mark
const SPOT = { sunny: [1140, 252], snow: [1155, 172], city: [1602, 466], night: [975, 178], 'night-2': [1085, 556] };
const SETS = {
    view: ['', [['battle', 'In battle'], ['parts', 'Every part'], ['skins', 'From the skins']]],
    look: ['', [['demonic', 'Demonic'], ['game', "The game's"]]],
    map: ['Photo', [['sunny', 'Sunny'], ['snow', 'Snow'], ['city', 'City'], ['night', 'Night'], ['night-2', 'Night 2']]],
    some: ['Now and then', [['chat', 'Chat'], ['news', 'Message'], ['fund', 'Fund'], ['lock', 'Lock mark'], ['magnum', 'Magnum'], ['alert', 'Warning'], ['points', 'Points'], ['signs', 'Map signs'], ['destroy', 'Self-destruct']]],
    buttons: ['Buttons', [['ready', 'Ready'], ['rest', 'Resting'], ['lit', 'Pressed'], ['block', 'Blocked']]],
    drive: ['Overdrive', [['charge', 'Charging'], ['ready', 'Full']]],
    lock: ['Lock mark of', [['striker', 'Striker, Scorpion'], ['gauss', 'Gauss'], ['terminator', 'Juggernaut']]],
    size: ['', [['fit', 'Fit'], ['real', 'Real size']]],
};
const $ = (q) => document.querySelector(q);
const how = (more = {}) => ({ ...D.NOW, spot: SPOT[now.map], points: now.some.has('points'), buttons: now.buttons, drive: now.drive === 'ready', lock: now.lock, ...more });
const small = (n) => (n === 'log' || n === 'alerts' ? `art/${n}.png` : `art/small/${n}.png`), large = (n) => `art/${n}.png`;

function drawBar() {
    for (const [set, [words, all]] of Object.entries(SETS)) {
        const box = $(`[data-set="${set}"]`);
        box.hidden = set !== 'view' && (now.view !== 'battle' || (now.look === 'game' && !['look', 'map', 'size'].includes(set)) || (set === 'lock' && !now.some.has('lock')));
        box.innerHTML = (words ? `<span>${words}</span>` : '') + all.map(([id, name]) => { const on = set === 'some' ? now.some.has(id) : now[set] === id; return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-do="${set}" data-id="${id}">${name}</button>`; }).join('');
    }
}
function drawBattle() {
    const own = now.look === 'demonic';
    $('#screen').innerHTML = `<img alt="" src="${own ? `../maps/${now.map}.jpg` : `../../../extension/battle_tab_copy/maps/${now.map}.webp`}">` + (own ? D.stage(D.ORDER.filter((n) => D.ALWAYS.includes(n) || now.some.has(n)), how(), small) : '');
    $('#battle').className = now.size === 'real' ? 'real' : '';
}

// ---------- every part ----------
const OLD = ['yes', 'Goes in as today'], NEW = ['try', 'Needs a test in a battle first'];
// a piece of the screen, drawn large: the parts, their state, the piece (x, y, wide, high), how many times its size
const piece = (what, box, zoom, more = {}) => D.stage(what, how({ buttons: 'ready', drive: false, points: false, ...more }), large).replace(/viewBox="0 0 1920 1080" width="1920" height="1080"/, `viewBox="${box.join(' ')}" width="${box[2] * zoom}" height="${box[3] * zoom}"`);
const states = (what, box, zoom) => ['ready', 'rest', 'lit', 'block'].map((buttons) => piece([what], box, zoom, { buttons })).join('');
const line = (words, size) => { const all = D.runes(words, size); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${all.wide + 8} ${size + 8}" width="${all.wide + 8}" height="${size + 8}"><g stroke="${D.HEX.bone}">${all.inside}</g></svg>`; };
const mark = (lock) => piece(['lock'], [240, 240, 120, 120], 1.8, { lock, spot: [300, 300] });
const GROUPS = [
    ['Your tank', [
        ['Health and reload', 'A jaw with an eye at each end. Your health is the blood in the mouth, the reload is under it. The teeth leave the bars clear.', NEW, () => piece(['tank'], [756, 962, 408, 80], 2.6)],
        ['Active effects', 'Spiked studs. The ring still shows the time left: bone helps you, red harms you.', OLD, () => piece(['tank'], [900, 963, 120, 36], 4)],
        ['Overdrive', 'A horned ring that fills with fire. The eye is shut while it charges and opens when it is full.', NEW, () => piece(['drive'], [62, 916, 104, 130], 2.6) + piece(['drive'], [62, 916, 104, 130], 2.6, { drive: true })],
    ]],
    ['Buttons', [
        ['Supplies', 'Hide with four claws round a dark hole. Every sign keeps its own colour. From the top: ready, resting, pressed, and blocked by a chain.', OLD, () => states('supplies', [1550, 942, 306, 106], 1.9)],
        ['Key signs', 'A piece of bone with your own key on it. Faint while the button rests, as in the game.', NEW, () => piece(['supplies'], [1562, 942, 282, 34], 2.4) + piece(['drive'], [74, 918, 80, 32], 2.4, { drive: true })],
        ['Left row', 'Bolted iron with three teeth. The two device signs keep the shape of the device you wear. The same four states.', OLD, () => states('left', [156, 942, 256, 106], 1.9)],
    ]],
    ['Score and radar', [
        ['Score and clock', 'A horned skull holds the time. Blue and red stay the colours of the sides, or the two you picked.', NEW, () => piece(['score'], [690, 0, 542, 94], 2, { points: true })],
        ['Radar', 'Four hands hold the glass. The glass is never red, so an enemy is seen at once. Tanks are horned heads, you are a bone tip.', NEW, () => piece(['radar'], [16, 92, 166, 166], 2.4)],
        ['Kill log', 'The weapon signs stay the ones you know, in hot bone.', OLD, () => piece(['log'], [1640, 210, 248, 100], 1.9)],
    ]],
    ['Corners', [
        ['Rank, name and XP', 'The rank keeps its own picture, in a frame of hide. The XP bar is a trough of fire.', OLD, () => piece(['rank'], [0, 2, 318, 92], 2)],
        ['F11, P, TAB, FPS and ping', 'Iron with the three burning vents. FPS and ping numbers keep the game\'s colours.', OLD, () => piece(['corner'], [1806, 6, 110, 182], 2)],
    ]],
    ['Chat and messages', [
        ['Chat', 'The names and words keep the game\'s letters, so Russian works and it reads fast.', OLD, () => piece(['chat'], [0, 560, 670, 230], 1.4)],
        ['Battle message', 'Iron with a horn at each end. The colour still says whose news it is.', OLD, () => piece(['news'], [724, 94, 472, 58], 1.8)],
        ['Battle fund', 'Only in pro battles with a fund.', NEW, () => piece(['fund'], [1716, 884, 156, 50], 2.4)],
    ]],
    ['Now and then', [
        ['Lock marks', 'Striker and Scorpion: talons. Gauss: the eye. Juggernaut: the jaws. The middle stays open, so you see the enemy.', OLD, () => ['striker', 'gauss', 'terminator'].map(mark).join('')],
        ['Target warning', 'A horned head on fire with the sign of the turret that aims at you.', OLD, () => piece(['alert'], [794, 802, 332, 84], 2)],
        ['Magnum', 'Angle on the left, power on the right, in three straight pieces like the runes.', OLD, () => piece(['magnum'], [740, 478, 440, 72], 1.6)],
        ['Self-destruct', 'Two rows of teeth close from the top and the bottom. They run along the edge as the stripes do now.', OLD, () => piece(['destroy'], [0, 0, 640, 108], 1.2)],
        ['Signs over the map', 'Base, flag and ball on a horned shield in the side\'s colour.', OLD, () => [[464, 325], [634, 295], [554, 415], [1324, 415], [1224, 325], [1414, 325]].map(([x, y]) => piece(['signs'], [x, y, 52, 54], 2)).join('')],
    ]],
    ['Letters', [
        ['Rune figures', 'For the clock, the scores, the percent, the keys and the numbers under the buttons. Names and chat keep the game\'s letters.', NEW, () => line('0123456789', 44) + line('12:04 70% 63K', 44) + line('ABCDEFGH', 44)],
    ]],
];
function drawParts() {
    const chip = ([kind, words]) => `<span class="chip ${kind}">${words}</span>`;
    $('#parts').innerHTML = `<p class="lead">${chip(OLD)} means we already repaint this very part, or give it another shape or place, and that works in your battles. The new drawing itself has not been in a battle yet. ${chip(NEW)} means the way is new: one battle shows if it works and what it costs.</p>` +
        GROUPS.map(([group, all]) => `<h2>${group}</h2><div class="cards">${all.map(([name, words, state, draw]) => `<div class="card"><div class="show">${draw()}</div><div class="say"><b>${name}</b><p>${words}</p>${chip(state)}</div></div>`).join('')}</div>`).join('');
}

// ---------- what it comes from ----------
const FROM = [
    ['hide', 'Dark leather hide', 'Isida, and the body of every one of them', 'Frames of the supplies, the bars, the radar and the chat box'],
    ['iron', 'Bolted iron plates', 'Shaft', 'The left buttons, F11, P and TAB, the score, the messages'],
    ['runes', 'Runes cut into the iron, on fire', 'Shaft', 'The radar\'s four plates, the overdrive, the shape of the numbers'],
    ['teeth', 'Rows of teeth', 'Isida', 'Your two bars, the score, the clock, the self-destruct'],
    ['eye', 'The burning eye with a black slit', 'Viking', 'The full overdrive, both ends of your bars, the Gauss mark'],
    ['hand', 'A bone hand that grips', 'Ricochet', 'The four hands on the radar, the claws on every frame'],
    ['horn', 'Ribbed horns', 'Viking', 'The clock, the overdrive, the target warning, the map signs'],
    ['vents', 'Three burning vents', 'Isida and Hunter', 'F11, P and TAB'],
    ['chain', 'Chains', 'Isida', 'A blocked button'],
];
const COLOURS = [['#212217', 'Hide'], ['#37352e', 'Hide in the light'], ['#8c7a67', 'Bone in the shade'], ['#beaa90', 'Bone'], ['#390d0d', 'Dark blood'], ['#a0100c', 'Glow round the fire'], ['#e11803', 'Fire, its edge'], ['#f76e02', 'Fire'], ['#fd9000', 'Fire, its middle']];
function drawSkins() {
    $('#skins').innerHTML = `<h2>What every Demonic skin has</h2><p class="lead">Looked at: Hammer, Viking, Firebird, Wasp, Vulcan, Hunter, Shaft, Isida and Ricochet, in the game's own pictures. Nothing is cut out of them: all drawings of the theme are new.</p><div class="from">` +
        FROM.map(([pic, name, skin, used]) => `<div class="card"><img alt="${name}" src="skins/${pic}.jpg"><div class="say"><b>${name}</b><p>Seen on: ${skin}.</p><p>Used for: ${used}.</p></div></div>`).join('') +
        `</div><h2>The colours</h2><p class="lead">Measured on the paint of Hammer, Viking, Firebird, Wasp, Vulcan and Hunter. The theme is drawn a little lighter, so it reads on a dark map.</p><div class="colours">${COLOURS.map(([hex, name]) => `<div><i style="background:${hex}"></i>${name}<br>${hex}</div>`).join('')}</div>`;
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
