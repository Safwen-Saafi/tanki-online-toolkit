// The warning's idea page. All drawings are in squares of 144, the size of the game's picture; in a battle it is 72 wide.
const THEMES = { demonic: ['Demonic', 67.5, 29, 121], ice: ['Ice', 66.5, 29, 117], retrofuture: ['Retrofuture', 67, 32, 118], xt: ['XT', 68, 31, 105], dark: ['Dark', 68, 31, 105], steampunk: ['Steampunk', 74, 36, 112], gt: ['GT', 74, 36, 113], vt: ['VT', 74, 36, 112], legacy: ['Legacy', 73.5, 35, 112] };
const PHOTOS = { snow: ['Snow', 700, 330], sunny: ['Sunny', 700, 330], night: ['Night', 700, 330], city: ['City', 700, 330] };
const [AIM, LOCKED, REST] = [3600, 1800, 900];
// the game gives the lock's progress in small steps
const STEPS = 10;
const load = (src) => Object.assign(new Image(), { src });
const sheets = Object.fromEntries(Object.keys(THEMES).map((name) => [name, load(`art/${name}.png`)]));
const photos = Object.fromEntries(Object.keys(PHOTOS).map((name) => [name, load(`../../../extension/hud_editor/${name}.webp`)]));
const signs = load('art/signs.png');
const [DARK, PLAIN, LIT, LINE, HOT, FACE_DARK, FACE_HOT] = [0, 1, 2, 3, 4, 5, 6];

const cell = (on, theme, n, share = 1) => { on.globalAlpha = share; on.drawImage(sheets[theme], n * 144, 0, 144, 144, 0, 0, 144, 144); on.globalAlpha = 1; };
const inside = (on, path, draw) => { on.save(); on.beginPath(); path(); on.clip(); draw(); on.restore(); };
const sign = (on, theme, k) => on.drawImage(signs, k * 144, 0, 144, 144, 0, Math.round(THEMES[theme][1] - 72), 144, 144);
const blinks = (at) => Math.floor(at.time / 100) % 2 === 0;
const step = (far) => Math.ceil(far * STEPS) / STEPS;

// `at`: far (how close, 0 to 1), locked, time, beep (how long ago the last one was)
const IDEAS = {
    beat: ['Beats with the beep', 'Only the red part lights up at every beep of the game, the frame stands still. The closer the lock, the faster it beats, until it blinks all the time.', 'Closest to the game: eye and ear get the same thing.', (on, theme, k, at) => {
        cell(on, theme, (at.locked ? blinks(at) : at.beep < Math.min(90, at.period / 2)) ? FACE_HOT : FACE_DARK);
        sign(on, theme, k);
    }],
    fill: ['Fills up', 'The red fills from the bottom to the top. Full means locked, then it blinks.', 'You see at one look how much time is left.', (on, theme, k, at) => {
        const [, , top, end] = THEMES[theme], level = end - (end - top) * step(at.far);
        cell(on, theme, at.locked && !blinks(at) ? PLAIN : DARK);
        if (!at.locked || blinks(at)) {
            inside(on, () => on.rect(0, level, 144, 144 - level), () => cell(on, theme, LIT));
            if (!at.locked) inside(on, () => on.rect(0, level, 144, 3), () => cell(on, theme, HOT));
        }
        sign(on, theme, k);
    }],
    line: ['The line closes', 'A bright line runs round the red like a clock. When it is closed, the lock is complete.', 'Exact and clean, but a thin line is small in a fight.', (on, theme, k, at) => {
        cell(on, theme, at.locked && blinks(at) ? LIT : PLAIN);
        cell(on, theme, LINE, 0.2);
        const [, middle] = THEMES[theme], far = at.locked ? 1 : step(at.far);
        if (!at.locked || blinks(at)) inside(on, () => { on.moveTo(72, middle); on.arc(72, middle, 120, -Math.PI / 2, -Math.PI / 2 + far * 2 * Math.PI); on.closePath(); }, () => cell(on, theme, LINE));
        sign(on, theme, k);
    }],
    heat: ['Heats up', 'The red goes from dark to hot as the lock gets closer.', 'Calm and simple, but it is harder to say how far it is.', (on, theme, k, at) => {
        const far = step(at.far) * 2;
        cell(on, theme, at.locked && !blinks(at) ? PLAIN : DARK);
        if (!at.locked) { cell(on, theme, PLAIN, Math.min(1, far)); if (far > 1) cell(on, theme, LIT, far - 1); }
        else if (blinks(at)) cell(on, theme, LIT);
        sign(on, theme, k);
    }],
    grow: ['Comes closer', 'The warning starts small and grows until it has its full size.', 'You notice it well, but a small one is hard to read at first.', (on, theme, k, at) => {
        const size = at.locked ? 1 : 0.5 + 0.5 * step(at.far);
        on.save(); on.translate(72, 72); on.scale(size, size); on.translate(-72, -72);
        cell(on, theme, at.locked && blinks(at) ? LIT : PLAIN); sign(on, theme, k);
        on.restore();
    }],
    now: ['What our themes did before', 'Bright and still while he aims, then it blinks when the lock is complete.', 'The same information as the game gives, no more.', (on, theme, k, at) => {
        cell(on, theme, at.locked && !blinks(at) ? PLAIN : LIT); sign(on, theme, k);
    }],
    game: ["The game's own (no theme)", 'The frame is there the whole time and never gets stronger. It only blinks when the lock is complete.', 'Only the beeps get faster on the way.', (on, theme, k, at) => {
        const triangle = () => { on.beginPath(); on.moveTo(72, 18); on.lineTo(125, 109); on.lineTo(19, 109); on.closePath(); };
        on.lineJoin = 'round'; on.strokeStyle = on.fillStyle = '#ff3233';
        if (!at.locked || blinks(at)) { on.globalAlpha = 0.5; triangle(); on.lineWidth = 36; on.stroke(); on.globalAlpha = 1; }
        triangle(); on.lineWidth = 11; on.stroke(); on.fill();
        on.drawImage(signs, k * 144, 0, 144, 144, 0, k === 2 ? 4 : 1, 144, 144);
    }],
};
const PICK = 'beat';

const now = { theme: 'legacy', photo: 'snow', idea: PICK, playing: true, clock: 0, beep: 0 };
const $ = (id) => document.getElementById(id);
const make = (tag, words, into) => { const one = document.createElement(tag); one.textContent = words; into?.append(one); return one; };
const canvas = (w, h, into) => { const one = make('canvas', '', into), dense = window.devicePixelRatio || 1; one.width = w * dense; one.height = h * dense; one.style.width = `${w}px`; one.style.height = `${h}px`; const on = one.getContext('2d'); on.imageSmoothingQuality = 'high'; return (draw) => { on.setTransform(dense, 0, 0, dense, 0, 0); on.clearRect(0, 0, w, h); draw(on); }; };

const drawings = [];
for (const [id, [name, line, note]] of Object.entries(IDEAS)) {
    const card = make('div', '', $('cards')); card.className = 'card'; card.tabIndex = 0; card.role = 'button'; card.dataset.idea = id;
    const big = canvas(190, 190, card), words = make('div', '', card), head = make('b', name, words);
    if (id === PICK) { head.append(' '); make('i', 'your pick', head); }
    make('span', line, words); make('small', note, words);
    const real = canvas(200, 96, words); words.lastChild.style.marginTop = '10px';
    drawings.push([big, 190, 190, 160, () => id, null], [real, 200, 96, 72, () => id, null]);
    card.onclick = () => { now.idea = id; show(); };
    card.onkeydown = ({ key }) => { if (key === 'Enter') card.click(); };
}
for (const [theme, [name]] of Object.entries(THEMES)) {
    const one = make('div', '', $('all'));
    drawings.push([canvas(120, 104, one), 120, 104, 72, () => now.idea, theme]); make('span', name, one);
}
const chips = (into, list, what) => Object.entries(list).forEach(([id, [name]]) => { const one = make('button', name, $(into)); one.dataset[what] = id; one.onclick = () => { now[what] = id; show(); }; });
chips('themes', THEMES, 'theme'); chips('photos', PHOTOS, 'photo');
$('play').onclick = () => { now.playing = !now.playing; show(); };
$('far').oninput = () => { now.playing = false; now.clock = (Number($('far').value) / 100) * AIM; show(); };
function show() {
    for (const what of ['theme', 'photo', 'idea']) for (const one of document.querySelectorAll(`[data-${what}]`)) one.setAttribute('aria-pressed', String(one.dataset[what] === now[what]));
    $('play').textContent = now.playing ? 'Pause' : 'Play';
    $('title').textContent = `${IDEAS[now.idea][0]}: all nine themes, in the real size`;
}

let last = performance.now(), turn = 0;
function frame(time) {
    const passed = Math.min(100, time - last); last = time;
    if (now.playing) now.clock += passed;
    if (now.clock > AIM + LOCKED + REST) { now.clock = 0; turn = (turn + 1) % 4; }
    const far = Math.min(1, now.clock / AIM), locked = now.clock >= AIM, there = now.clock <= AIM + LOCKED;
    // (how fast the beeps are is told by the game's server: from slow to fast, these two numbers are guesses)
    now.beep += passed;
    const period = 800 + (150 - 800) * far;
    if (now.beep > period) now.beep = 0;
    const at = { far, locked, time, beep: now.beep, period };
    for (const [draw, w, h, side, idea, own] of drawings) draw((on) => {
        const theme = own ?? now.theme, [, x, y] = PHOTOS[now.photo];
        on.drawImage(photos[now.photo], x + (own === null ? 0 : Object.keys(THEMES).indexOf(own) * 60), y, w, h, 0, 0, w, h);
        if (!there) return;
        on.translate((w - side) / 2, (h - side) / 2); on.scale(side / 144, side / 144);
        IDEAS[idea()][3](on, theme, turn, at);
    });
    $('beep').classList.toggle('on', there && now.beep < 90);
    if (now.playing) $('far').value = String(far * 100);
    $('says').textContent = !there ? 'nobody aims' : locked ? 'LOCK COMPLETE' : `he aims: ${Math.round(far * 100)}%`;
    requestAnimationFrame(frame);
}
show();
Promise.all([...Object.values(sheets), ...Object.values(photos), signs].map((one) => one.decode())).then(() => requestAnimationFrame(frame));
