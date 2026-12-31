// The idea page of the active supplies: draws the big view and the ten themes, and moves the time.
(() => {
const D = globalThis.SUPPLIES_DRAW, $ = (id) => document.getElementById(id), [X, Y, W, H] = D.VIEW;
const NAMES = { demonic: 'Demonic', ice: 'Ice', retrofuture: 'Retrofuture', xt: 'XT', dark: 'Dark', steampunk: 'Steampunk', gt: 'GT', vt: 'VT', legacy: 'Legacy', kitty: 'Tanki Kitty' };
const IDEAS = [
    ['now', 'Today', 'A thin ring. The used part is see-through, so the metal under it still looks like a ring.'],
    ['ring', 'A. Thick ring', 'Thick ring on black. Bright is what is left, black is used. The theme stays as the frame outside.', true],
    ['shade', 'B. Clock shade', 'The used part of the whole icon goes dark. No ring. Near the end the sign is hard to see.'],
    ['seconds', 'C. Thick ring and seconds', 'Idea A with the seconds left above it. Not tested in the real game yet, it may turn out impossible.'],
];
const is = { theme: 'ice', photo: 'sunny', turns: true, isSmall: false, time: 0, isPlaying: !matchMedia('(prefers-reduced-motion: reduce)').matches };
const BIG = [X + 86, Y + 4, 224, 70];
let shots = [];
const shot = (idea, theme, [x, y, w, h]) => {
    const box = document.createElement('div'), layer = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `${x} ${y} ${w} ${h}`); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('aria-hidden', 'true'); box.append(s); return s; };
    box.className = 'shot'; const still = layer(), moving = layer();
    still.innerHTML = D.ground(theme, is.photo) + D.row(idea, theme, D.MIDDLE, D.FOOT, 0, is); shots.push({ idea, theme, moving }); return box;
};
function build() {
    shots = [];
    $('big').replaceChildren(...IDEAS.map(([, name, says, isPick]) => { const head = document.createElement('div'); head.className = 'head'; head.innerHTML = `<b>${name}${isPick ? '<i>my pick</i>' : ''}</b><small>${says}</small>`; return head; }), ...IDEAS.map(([idea]) => shot(idea, is.theme, BIG)));
    $('real').replaceChildren(...D.THEMES.flatMap((theme) => { const name = document.createElement('div'); name.className = 'name'; name.textContent = NAMES[theme]; return [name, ...IDEAS.map(([idea]) => shot(idea, theme, D.VIEW))]; }));
    move();
}
function move() { const now = performance.now(); for (const { idea, theme, moving } of shots) moving.innerHTML = D.row(idea, theme, D.MIDDLE, D.FOOT, is.time, { ...is, isMoving: true, now }); }
const play = (on) => { is.isPlaying = on; $('play').textContent = on ? 'Pause' : 'Play'; };
function choices(id, key, list) {
    for (const [value, name] of list) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { is[key] = value; for (const o of $(id).querySelectorAll('button')) o.setAttribute('aria-pressed', String(o === b)); build(); }; b.setAttribute('aria-pressed', String(is[key] === value)); $(id).append(b); }
}
choices('themes', 'theme', D.THEMES.map((t) => [t, NAMES[t]]));
choices('photos', 'photo', [['sunny', 'Sunny'], ['snow', 'Snow'], ['city', 'City'], ['night', 'Night']]);
choices('turns', 'turns', [[true, 'On'], [false, 'Off']]);
choices('sizes', 'isSmall', [[false, 'A bit bigger'], [true, 'As today']]);
$('play').onclick = () => play(!is.isPlaying);
$('time').oninput = () => { play(false); is.time = $('time').value / 1000; move(); };
let last = 0, drawn = 0;
function tick(now) {
    const gone = Math.min(100, now - last); last = now;
    if (is.isPlaying) { is.time = (is.time + gone / 1000 / D.LONG) % 1; if (now - drawn > 60) { drawn = now; $('time').value = Math.round(is.time * 1000); move(); } }
    requestAnimationFrame(tick);
}
play(is.isPlaying); build(); requestAnimationFrame(tick);
})();
