# Makes every picture of the Ice theme from the sculpted parts: python compose.py <outlines> <art folder> <shipped set> [names...]
# art/<name>.png has 4 pixels for each of the game's, art/small/<name>.png 2; the shipped set has the names and sizes of the Demonic one.
import sys, os, json, re, time, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
import sculpt as S
OUTL, ART, SHIP, *ONLY = sys.argv[1:]
for d in (ART, SHIP): os.makedirs(d, exist_ok=True)
TINT = {n: tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)) for n, c in json.load(open(os.path.join(OUTL, 'tints.json'))).items()}
_kept = {}
def sculpted(part, fine=None, w=None, h=None, **how):
    k = (part, w, h, fine, json.dumps(how, sort_keys=True, default=str))
    if 'pic' in how: how['pic'] = field(how['pic'])
    if k not in _kept:
        src = S.part(part); size = src.split('\n', 1)[0].replace('//', '').split(); _kept[k] = S.render(src, w or float(size[0]), h or float(size[1]), fine=fine or S.FINE, **how)
    return _kept[k].copy()
_field = {}
def field(name): # how far from the outline each place is, in the outline's own units (28 for the whole square)
    if name not in _field: a = np.asarray(Image.open(os.path.join(OUTL, name + '.png')).convert('RGBA'))[..., 3] > 127; _field[name] = ((edt(~a) - edt(a)) * 28 / a.shape[0]).astype('f4')
    return _field[name]
def over(under, top, solid=1.0): t = top * solid; return under * (1 - t[..., 3:4]) + t
def grid(w, h): y, x = np.mgrid[0:round(h * 4), 0:round(w * 4)]; return (x + .5) / 4, (y + .5) / 4
def paint(colour, a): return np.concatenate([np.asarray(colour, 'f4') * a[..., None], a[..., None]], -1).astype('f4')
def gem(x, y, b, c): x, y = abs(x), abs(y); return np.maximum(np.maximum(x - b, y - b), (x + y - 2 * b + c) * .7071)
def grey(o, keep, dark): l = (o[..., :3] * (.3, .59, .11)).sum(-1, keepdims=True); o = o.copy(); o[..., :3] = (l + (o[..., :3] - l) * keep) * dark; return o
def screen(o, light): o = o.copy(); a = o[..., 3:4]; o[..., :3] = a - (a - o[..., :3]) * (1 - np.clip(light, 0, 1)); return o
def flat(name): a = np.asarray(Image.open(os.path.join(OUTL, name + '.png')).convert('RGBA')).astype('f4') / 255; a[..., :3] *= a[..., 3:4]; return a
def noise(w, h, step, seed): r = np.random.default_rng(seed); n = np.asarray(Image.fromarray(r.random((int(h / step) + 3, int(w / step) + 3)).astype('f4')).resize((round(w * 4), round(h * 4)), Image.BICUBIC)); return n
def ferns(w, h, seed): return 1 - abs(2 * (noise(w, h, 6, seed) * .5 + noise(w, h, 2.6, seed + 1) * .3 + noise(w, h, 1.1, seed + 2) * .2) - 1)

SUPPLIES = ['repair', 'armour', 'damage', 'speed', 'mine', 'gold']; LEFT = ['nuclear', 'grenade', 'turret', 'hull', 'emoji', 'flag', 'ball']
def shell(name): return ('supply', f'#define SEED {SUPPLIES.index(name)}.\n') if name in SUPPLIES else ('left', '')
def sign(name, side=None, mid=22., box=44, **more): return sculpted('sign', w=box, h=box, tint=tuple(c * k for c, k in zip(TINT[name], (.80, .92, 1.) if min(TINT[name]) > .8 else (1, 1, 1))), pic='sign-' + name, defines=f'#define SIDE {side or (21. if name == "nuclear" else 20.5)}\n#define MID {mid}\n', **more)
def button(name, state):
    part, seed = shell(name); whole, front = sculpted(part, defines=seed), sculpted(part, defines=seed + '#define NOPIT\n'); x, y = grid(44, 44); tint = np.asarray(TINT[name]); shine = tint if tint.max() - tint.min() > .22 else np.asarray([.16, .52, .80]); d = gem(x - 22, y - 22, 13.8, 4.8); r = np.hypot(x - 22, y - 22); inside = np.clip(.5 - d * 3, 0, 1); s = sign(name); o = whole
    if state == 'lit':
        hot = np.clip(1.25 - (r / 17) ** 1.4, .25, 1.2)[..., None]; c = np.clip(tint * hot + np.clip(hot - .75, 0, 1) * .55 * (.4 + .6 * tint), 0, 1); f = np.concatenate([c * inside[..., None], inside[..., None]], -1); o = over(o, f)
        mark = s.copy(); a = np.clip((s[..., 3:4] - .55) * 3, 0, 1); mark = np.concatenate([np.asarray([.025, .07, .10]) * a, a], -1); o = over(o, mark); o = over(o, front); halo = (np.exp(-np.clip(d, 0, 99) / 3.4) * (1 - inside))[..., None] * shine; return screen(o, halo * .55)
    if state == 'ready': o = over(o, paint(shine, inside * np.clip(.42 * np.exp(-(r / 10.5) ** 2), 0, 1))); return screen(over(over(o, s), front), (np.exp(-np.clip(d, 0, 99) / 2.4) * (1 - inside) * .16)[..., None] * shine)
    dim = grey(s, .45, .60)
    if state == 'rest': return grey(over(over(o, dim), front), .62, .70)
    slab = sculpted('slab'); l = np.clip(slab[..., :3].mean(-1, keepdims=True) / np.maximum(slab[..., 3:4], .01), 0, 1); return over(over(over(o, grey(s, .8, .8)), slab * np.clip(.16 + .85 * np.clip(l - .55, 0, 1) * 2 + .5 * np.clip(.42 - l, 0, 1) * 2, 0, 1)), front)
def drive(ready): # the ring, the dark in it, the bear on it; asleep its eyes are shut
    x, y = grid(88, 88); r = np.hypot(x - 44, y - 44); o = over(sculpted('outer'), paint((.016, .030, .050), np.clip((33.4 - r) / 2, 0, 1) * .80)); w = sculpted('bear', awake=1. if ready else 0.)
    if not ready: w[..., :3] *= (.50 - .16 * np.exp(-(r / 17) ** 2))[..., None]
    return over(o, w)
def radar(own):
    x, y = grid(150, 150); r = np.hypot(x - 75, y - 75); inside = np.clip((69.5 - r) * 2, 0, 1); a = .54 + .30 * np.clip(r / 69, 0, 1) ** 2; g = np.zeros((600, 600, 4), 'f4'); g = over(g, paint((.052, .058, .068), a * inside))
    n = noise(150, 150, 1, 5); at = lambda u, v: n[(v * 9).astype(int) % 600, (u * 9).astype(int) % 600]; ang = np.arctan2(y - 75, x - 75) + 3.1416; f = 1 - abs(2 * (.6 * at(ang * 9.5, r * .22) + .4 * at(ang * 24, r * .5 + 7)) - 1); edge = np.clip((r - 50) / 18, 0, 1); fr = np.clip((f - (1.02 - .55 * edge)) * 5, 0, 1) * edge * .55 + np.clip((r - 63) / 6, 0, 1) * .16 * noise(150, 150, 2, 9); g = over(g, paint((.80, .90, .98), fr * inside))
    line = lambda R: np.clip(1 - abs(r - R) * 1.6, 0, 1) * .40; g = over(g, paint((.84, .89, .96), np.maximum(line(50), line(25)) * inside)); t = np.minimum(abs(x - 75), abs(y - 75)); g = over(g, paint((.84, .89, .96), np.clip(1 - t * 1.6, 0, 1) * (r > 55) * .42 * inside))
    o = over(g, sculpted('radar'))
    if own: m = sculpted('me', fine=4); o[256:256 + m.shape[0], 268:268 + m.shape[1]] = over(o[256:256 + m.shape[0], 268:268 + m.shape[1]], m)
    return o
def rank_plate(): o = np.zeros((336, 1248, 4), 'f4'); b = sculpted('xp'); y, x = 123, 362; w = min(b.shape[1], 1248 - x); o[y:y + b.shape[0], x:x + w] = b[:, :w]; a = sculpted('rank'); o[:a.shape[0], :a.shape[1]] = over(o[:a.shape[0], :a.shape[1]], a); return o
def alert(): return sculpted('alert', tint=(.84, .045, .035), glow=.22)
def lock(kind):
    o = sculpted('lock-' + kind)
    if kind == 'striker': x, y = grid(108, 108); o *= np.clip(np.minimum(np.minimum(x, 108 - x), np.minimum(y, 108 - y)) / 9 - .05, 0, 1)[..., None] ** .8
    return o
def stud(letter=None, colour=None):
    o = sculpted('stud', w=24, h=24, fine=4, defines='#define MIDDLE 12.\n#define RING 10.7\n#define TUBE 1.05\n')
    if letter: m = flat('letter-' + letter); a = m[..., 3]; o = over(o, paint((.01, .04, .07), np.clip(gaussian_filter(a, 2.2) * 1.6, 0, 1) * .8)); o = over(o, paint(colour, a))
    return o
ALLY, ENEMY = (.2, .733, 1.), (1., .4, .4)
bar = lambda bare: sculpted('score', w=99, h=24, fine=4, defines='#define HALFX 49.5\n' + ('#define BARE\n' if bare else ''))
ALL = {f'{n}-{s}': (lambda n=n, s=s: button(n, s)) for n in SUPPLIES + LEFT for s in ('ready', 'rest', 'lit', 'block')}
ALL |= {'key': lambda: sculpted('key', fine=4), 'key-wide': lambda: sculpted('key', w=68, h=24, defines='#define HALF 32.\n'), 'drive-charge': lambda: drive(False), 'drive-ready': lambda: drive(True), 'radar': lambda: radar(False), 'game-radar': lambda: radar(True), 'me': lambda: sculpted('me', fine=4),
    'score-box': lambda: sculpted('score', fine=4), 'score-bar': lambda: bar(False), 'score-teeth': lambda: bar(True), 'clock': lambda: sculpted('clock'), 'jaw': lambda: sculpted('beasts'), 'ship-rank': lambda: sculpted('rank'), 'ship-xp': lambda: sculpted('xp'), 'rank-plate': rank_plate, 'top-button': lambda: sculpted('top-button'), 'news': lambda: sculpted('news'), 'chat-box': lambda: sculpted('chat-box'), 'fund': lambda: sculpted('fund'), 'game-fund': lambda: sculpted('fund'),
    'lock-striker': lambda: lock('striker'), 'lock-gauss': lambda: lock('gauss'), 'lock-terminator': lambda: lock('terminator'), 'alert': alert, 'destroy-teeth': lambda: sculpted('teeth', pad=12)}
ALL |= {n: (lambda n=n: flat(n)) for n in ('game-mark', 'game-mark-above', 'game-mark-below', 'game-mark-dead', 'tank-ally', 'tank-enemy')}
ALL |= {f'point-{l}-{s}': (lambda l=l, c=c: stud(l, c)) for s, c in (('ally', ALLY), ('enemy', ENEMY)) for l in 'ABCD'}; ALL['point-D-free'] = lambda: stud('D', (.875, .914, .969))
# ---------- the shipped set ----------
def cells(cols, rows, side, put): o = np.zeros((rows * side, cols * side, 4), 'f4'); [o.__setitem__((slice(r * side, (r + 1) * side), slice(c * side, (c + 1) * side)), a) for c, r, a in put]; return o
def alone(name, box, side, rest=False): o = sign(name, float(side), box / 2, box, fine=4); return grey(o, .45, .60) if rest else o
def ship_buttons():
    put = []
    for c, n in enumerate(['repair', 'armour', 'damage', 'speed', 'mine', 'gold', 'grenade', 'flag', 'ball']):
        for r, s in enumerate(['ready', 'rest', 'block' if c < 6 else 'rest', 'lit']): put.append((c, r, S.halve(button(n, s))))
    return cells(10, 4, 88, put + [(9, 0, alone('nuclear', 22, 18.5)), (9, 1, alone('nuclear', 22, 18.5, True))])
white = lambda name, w, side: paint((1, 1, 1), np.asarray(Image.open(os.path.join(OUTL, name + '.png')).convert('RGBA').resize((w, w), Image.LANCZOS)).astype('f4')[..., 3] / 255)
SETS = {'buttons': ship_buttons, 'ground': lambda: S.halve(sculpted('left')), 'emoji': lambda: alone('emoji', 26, 21), 'effect': lambda: cells(2, 1, 64, [(0, 0, S.halve(sculpted('stud', fine=4))), (1, 0, S.halve(sculpted('stud', fine=4, defines='#define OVER\n')))]),
    'teeth': lambda: S.halve(S.halve(sculpted('teeth', pad=12))), 'points': lambda: cells(9, 1, 48, [(0, 0, S.halve(stud()))] + [(i + 1, 0, S.halve(flat('letter-' + l))) for i, l in enumerate('ABCDEFGH')]),
    'flag': lambda: (lambda a: over(paint((.02, .08, .12), np.clip(gaussian_filter(a[..., 3], 1.) * 1.7, 0, 1) * .7), a))(white('sign-flag', 48, 0)), 'marker': lambda: S.halve(sculpted('marker', fine=4)),
    **{n: (lambda a=a: S.halve(ALL[a]())) for n, a in {'lock-striker': 'lock-striker', 'lock-gauss': 'lock-gauss', 'lock-terminator': 'lock-terminator', 'alert': 'alert', 'rank': 'ship-rank', 'xp': 'ship-xp', 'top-button': 'top-button', 'news': 'news', 'chat-box': 'chat-box'}.items()}}
t0 = time.time()
for n, make in ALL.items():
    if not ONLY or any(re.fullmatch(p, n) for p in ONLY): S.save(ART, n, make())
for n, make in SETS.items():
    if not ONLY or any(re.fullmatch(p, 'set/' + n) for p in ONLY): S.image(make()).save(os.path.join(SHIP, n + '.png'))
print(' '.join(ONLY)[:60], round(time.time() - t0, 1), 's')
