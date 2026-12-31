# Makes every picture of the Steampunk theme from the sculpted parts: python compose.py <outlines> <art folder> <shipped set> [names...]
# art/<name>.png has 4 pixels for each of the game's, art/small/<name>.png 2; the shipped set has the names and sizes of the other themes'.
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
def rect(x, y, w, h, r): qx, qy = abs(x) - w + r, abs(y) - h + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def grey(o, keep, dark): l = (o[..., :3] * (.3, .59, .11)).sum(-1, keepdims=True); o = o.copy(); o[..., :3] = (l + (o[..., :3] - l) * keep) * dark; return o
def screen(o, light): o = o.copy(); a = o[..., 3:4]; o[..., :3] = a - (a - o[..., :3]) * (1 - np.clip(light, 0, 1)); return o
def flat(name): a = np.asarray(Image.open(os.path.join(OUTL, name + '.png')).convert('RGBA')).astype('f4') / 255; a[..., :3] *= a[..., 3:4]; return a

SUPPLIES = ['repair', 'armour', 'damage', 'speed', 'mine', 'gold']; LEFT = ['nuclear', 'grenade', 'turret', 'hull', 'emoji', 'flag', 'ball']
def shell(name): return ('supply', f'#define SEED {SUPPLIES.index(name)}.\n') if name in SUPPLIES else ('left', '')
def sign(name, side=None, mid=22., box=44, **more): return sculpted('sign', w=box, h=box, tint=TINT[name], pic='sign-' + name, defines=f'#define SIDE {side or (21. if name == "nuclear" else 20.)}\n#define MID {mid}\n', **more)
def button(name, state): # the hole, the light in it, the sign, the rim
    part, seed = shell(name); whole, front = sculpted(part, defines=seed), sculpted(part, defines=seed + '#define NOPIT\n'); x, y = grid(44, 44); tint = np.asarray(TINT[name]); shine = tint if tint.max() - tint.min() > .22 else np.asarray([1., .90, .70]); d = rect(x - 22, y - 22, 13.7, 13.7, 2.6); r = np.hypot(x - 22, y - 22); inside = np.clip(.5 - d * 3, 0, 1); s = sign(name); o = whole
    if state == 'lit': # the lamp behind the glass is full on, the sign dark in front of it
        hot = np.clip(1.25 - (r / 17) ** 1.4, .25, 1.2)[..., None]; c = np.clip(shine * hot + np.clip(hot - .75, 0, 1) * .55 * (.4 + .6 * shine), 0, 1); o = over(o, np.concatenate([c * inside[..., None], inside[..., None]], -1))
        a = np.clip((s[..., 3:4] - .55) * 3, 0, 1); o = over(o, np.concatenate([np.asarray([.10, .05, .03]) * a, a], -1)); o = over(o, front); return screen(o, (np.exp(-np.clip(d, 0, 99) / 3.4) * (1 - inside))[..., None] * shine * .55)
    if state == 'ready': o = over(o, paint(shine, inside * np.clip(.34 * np.exp(-(r / 10.5) ** 2), 0, 1))); return screen(over(over(o, s), front), (np.exp(-np.clip(d, 0, 99) / 2.4) * (1 - inside) * .12)[..., None] * shine)
    dim = grey(s, .45, .60)
    if state == 'rest': return grey(over(over(o, dim), front), .62, .70)
    g = sculpted('grille'); g[..., :3] *= .50; o = over(o, g); a = np.clip((s[..., 3:4] - .5) * 2.5, 0, 1); return over(over(o, np.concatenate([np.minimum(tint * .85 + .10, 1) * a, a], -1) * .96), front) # the roll shutter is down, the sign painted on it
def drive_new(kind, ready): # gauge is the theme's own (the owner's pick, 2026-12-31), the others stay on the page only; dark while it charges, so the percent reads
    o = sculpted('drive-' + kind, awake=1. if ready else 0., tint=(.86, .10, .03)); x, y = grid(88, 88); r = np.hypot(x - 44, y - 44)
    if kind == 'gauge' and ready: o[..., :3] = np.clip(o[..., :3] * (1 + np.clip((31 - r) / 3, 0, 1)[..., None] * (.17, .10, -.10)), 0, o[..., 3:4])
    if kind == 'bulb': # its glass: bright at the edge, a window mirrored in it, warm inside when it burns
        u, v = x - 44, y - 40; a, b = np.hypot(u, v) - 15.4, np.hypot(np.maximum(abs(u) - 6.4, 0), np.maximum(abs(v - 10) - 9, 0)); h = np.maximum(6 - abs(a - b), 0) / 6; d = np.minimum(a, b) - h * h * 1.5; inside = np.clip(.5 - d * 3, 0, 1) * (v < 19); deep = np.maximum(-d, 0)
        if ready: o = screen(o, (inside * np.exp(-np.hypot(u, v + 1) / 11) * .55)[..., None] * (1., .62, .16))
        shine = np.exp(-deep / 1.1) * .62 + np.exp(-deep / 4) * .12 + np.exp(-((np.hypot(u + 1, v + 1) - 11.2) / 1.5) ** 2) * np.clip(-(u * .7 + v) / 9 - .3, 0, 1) * .55; o = over(o, paint((1., .95, .84), np.clip(shine, 0, 1) * inside))
    if not ready: k = np.clip((32.2 - r) / 1.5, 0, 1); o[..., :3] = grey(o, 1 - .5 * k[..., None], 1.)[..., :3] * (1 - k * (.52 + .22 * np.exp(-(r / 17) ** 4)))[..., None]
    return o
def drive_wheels(ready): # the first one, not chosen: the furnace is dark while it charges, full, the fire burns behind the wheels
    o = sculpted('drive', awake=1. if ready else 0.); x, y = grid(88, 88); r = np.hypot(x - 44, y - 44)
    if not ready: k = np.clip((32.6 - r) / 1.5, 0, 1); o[..., :3] *= (1 - k * (.50 + .28 * np.exp(-(r / 19) ** 4)))[..., None]
    return o
def radar(own): # neutral dark glass, so both sides read; its lines are pale
    x, y = grid(150, 150); dx, dy = x - 75, y - 75; r = np.hypot(dx, dy); inside = np.clip((71.8 - r) * 2, 0, 1); a = .55 + .30 * np.clip(r / 71, 0, 1) ** 2; o = paint((.056, .050, .044), a * inside); cream = (.93, .87, .72)
    line = lambda R, w: np.clip(1 - abs(r - R) * w, 0, 1); o = over(o, paint(cream, np.maximum(line(50, 1.6), line(25, 1.6)) * .30 * inside)); t = np.minimum(abs(dx), abs(dy)); o = over(o, paint(cream, np.clip(1 - t * 1.6, 0, 1) * (r > 6) * .16 * inside))
    ang = np.degrees(np.arctan2(dx, -dy)) % 360
    for step, wide, from_ in ((6, .42, 68.2), (30, .75, 64.6)): off = np.radians(abs((ang + step / 2) % step - step / 2)) * r; o = over(o, paint(cream, np.clip((wide - off) * 2 + .5, 0, 1) * np.clip((r - from_) * 2, 0, 1) * np.clip((70.6 - r) * 2, 0, 1) * .62))
    glare = np.clip(1 - abs(np.hypot(dx + 18, dy + 34) - 74) / 26, 0, 1) * (dy < -14) * np.clip((-14 - dy) / 24, 0, 1); o = over(o, paint((1, 1, 1), glare * .075 * inside)); o = over(o, sculpted('radar'))
    if own: m = sculpted('me', fine=4); o[256:256 + m.shape[0], 268:268 + m.shape[1]] = over(o[256:256 + m.shape[0], 268:268 + m.shape[1]], m)
    return o
def rank_plate(): o = np.zeros((336, 1248, 4), 'f4'); b = sculpted('xp'); y, x = 123, 362; w = min(b.shape[1], 1248 - x); o[y:y + b.shape[0], x:x + w] = b[:, :w]; a = sculpted('rank'); o[:a.shape[0], :a.shape[1]] = over(o[:a.shape[0], :a.shape[1]], a); return o
def alert(): return sculpted('alert', tint=(.80, .03, .02), glow=.22)
def lock(kind): return sculpted('lock-' + kind)
def stud(letter=None, colour=None): # a point: neutral, the side's colour is in its letter and its ring
    o = sculpted('stud', w=24, h=24, fine=4, defines='#define MIDDLE 12.\n#define RING 10.7\n#define TUBE 1.05\n')
    if letter: m = flat('letter-' + letter); a = m[..., 3]; o = over(o, paint((.04, .025, .015), np.clip(gaussian_filter(a, 2.2) * 1.6, 0, 1) * .8)); o = over(o, paint(colour, a))
    return o
ALLY, ENEMY = (.2, .733, 1.), (1., .4, .4)
bar = lambda bare: sculpted('score', w=99, h=24, fine=4, defines='#define HALFX 49.5\n' + ('#define BARE\n' if bare else ''))
ALL = {f'{n}-{s}': (lambda n=n, s=s: button(n, s)) for n in SUPPLIES + LEFT for s in ('ready', 'rest', 'lit', 'block')}
ALL |= {'key': lambda: sculpted('key', fine=4), 'key-wide': lambda: sculpted('key', w=68, h=24, defines='#define HALF 32.\n'), 'drive-charge': lambda: drive_new('gauge', False), 'drive-ready': lambda: drive_new('gauge', True), 'drive-wheels-charge': lambda: drive_wheels(False), 'drive-wheels-ready': lambda: drive_wheels(True), 'radar': lambda: radar(False), 'game-radar': lambda: radar(True), 'me': lambda: sculpted('me', fine=4),
    'score-box': lambda: sculpted('score', fine=4), 'score-bar': lambda: bar(False), 'score-teeth': lambda: bar(True), 'clock': lambda: sculpted('clock'), 'jaw': lambda: sculpted('jaw'), 'ship-rank': lambda: sculpted('rank'), 'ship-xp': lambda: sculpted('xp'), 'rank-plate': rank_plate, 'top-button': lambda: sculpted('top-button'), 'news': lambda: sculpted('news'), 'chat-box': lambda: sculpted('chat-box'), 'chat-box-wide': lambda: sculpted('chat-box', w=804, h=92), 'fund': lambda: sculpted('fund'), 'game-fund': lambda: sculpted('fund'),
    'lock-striker': lambda: lock('striker'), 'lock-gauss': lambda: lock('gauss'), 'lock-terminator': lambda: lock('terminator'), 'alert': alert, 'destroy-teeth': lambda: sculpted('teeth', pad=16)}
ALL |= {f'drive-{k}-{s}': (lambda k=k, s=s: drive_new(k, s == 'ready')) for k in ('mask', 'bulb', 'bull', 'owl', 'skull', 'kraken', 'diver', 'furnace', 'train') for s in ('charge', 'ready')}
ALL |= {n: (lambda n=n: flat(n)) for n in ('game-mark', 'game-mark-above', 'game-mark-below', 'game-mark-dead', 'tank-ally', 'tank-enemy')}
ALL |= {f'point-{l}-{s}': (lambda l=l, c=c: stud(l, c)) for s, c in (('ally', ALLY), ('enemy', ENEMY)) for l in 'ABCD'}; ALL['point-D-free'] = lambda: stud('D', (.95, .90, .78))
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
    'teeth': lambda: S.halve(S.halve(sculpted('teeth', pad=16))), 'points': lambda: cells(9, 1, 48, [(0, 0, S.halve(stud()))] + [(i + 1, 0, S.halve(flat('letter-' + l))) for i, l in enumerate('ABCDEFGH')]),
    'flag': lambda: (lambda a: over(paint((.09, .05, .02), np.clip(gaussian_filter(a[..., 3], 1.) * 1.7, 0, 1) * .7), a))(white('sign-flag', 48, 0)), 'horn': lambda: sculpted('horn', fine=4),
    **{n: (lambda a=a: S.halve(ALL[a]())) for n, a in {'lock-striker': 'lock-striker', 'lock-gauss': 'lock-gauss', 'lock-terminator': 'lock-terminator', 'alert': 'alert', 'rank': 'ship-rank', 'xp': 'ship-xp', 'top-button': 'top-button', 'news': 'news', 'chat-box': 'chat-box', 'chat-box-wide': 'chat-box-wide'}.items()}}
t0 = time.time()
for n, make in ALL.items():
    if not ONLY or any(re.fullmatch(p, n) for p in ONLY): S.save(ART, n, make())
for n, make in SETS.items():
    if not ONLY or any(re.fullmatch(p, 'set/' + n) for p in ONLY): S.image(make()).save(os.path.join(SHIP, n + '.png'))
print(' '.join(ONLY)[:60], round(time.time() - t0, 1), 's')
