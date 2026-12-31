# Sculpts the pictures of the Legacy theme on the graphics card: python sculpt.py <out folder> <part> [<part>...]   (parts/<part>.glsl, sizes in SIZES)
# <part>.png has 4 pixels for each of the game's, small/<part>.png 2.
import os, sys, time
os.environ.setdefault('SHIM_MCCOMPAT', '0x800000001')
import moderngl, numpy as np
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
FINE = int(os.environ.get('FINE', 3)); OUT = 4; TILE = 192
_ctx = None; PAINT = tuple(int(os.environ.get('PAINT', '4f5b27')[i:i + 2], 16) / 255 for i in (0, 2, 4)) # the old green
def ctx():
    global _ctx
    if _ctx is None: _ctx = moderngl.create_standalone_context(); print(_ctx.info['GL_RENDERER'])
    return _ctx
def blur(a, s): # a: h, w, c
    from math import ceil
    r = max(1, ceil(s * 3)); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum()
    for axis in (0, 1):
        pad = [(0, 0)] * 3; pad[axis] = (r, r); b = np.pad(a, pad, mode='constant'); c = np.cumsum(b, axis=axis) if False else None
        out = np.zeros_like(a); 
        for i, w in enumerate(k): out += w * (b[i:i + a.shape[0]] if axis == 0 else b[:, i:i + a.shape[1]])
        a = out
    return a
def render(source, w, h, awake=1.0, tint=(1, 1, 1), pad=0, defines='', glow=1.0, outline=(0.9, 0.55), pic=None, fine=FINE, wood=(.46, .33, .17)):
    c = ctx(); ppu = OUT * fine; W, H = round((w + 2 * pad) * ppu), round(h * ppu) # pad: a tile that goes on, its light and outline need what stands beside it
    lib = open(os.path.join(HERE, 'lib.glsl'), encoding='utf8').read().replace('#version 330', '#version 330\n' + ('#define SPILL\n' if 'vec3 spill(' in source else '') + defines)
    prog = c.program(vertex_shader='#version 330\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}', fragment_shader=lib + '\n' + source)
    def put(n, v):
        if n in prog: prog[n].value = v
    put('size', (w, h)); put('unit', 1 / ppu); put('awake', awake); put('tint', tint); put('paint', PAINT); put('wood', wood)
    if pic is not None: tex = c.texture(pic.shape[1::-1], 1, pic.astype('f4').tobytes(), dtype='f4'); tex.use(0); put('pic', 0)
    col = [c.texture((TILE, TILE), 4, dtype='f4') for _ in range(2)]; fbo = c.framebuffer(col); vao = c.vertex_array(prog, []); fbo.use()
    out = np.zeros((H, W, 4), 'f4'); lit = np.zeros((H, W, 4), 'f4')
    for y in range(0, H, TILE):
        for x in range(0, W, TILE):
            put('from', (x / ppu - pad, y / ppu)); vao.render(moderngl.TRIANGLES, vertices=3); c.finish()
            hh, ww = min(TILE, H - y), min(TILE, W - x)
            for tex_, to in zip(col, (out, lit)): to[y:y + hh, x:x + ww] = np.frombuffer(tex_.read(), 'f4').reshape(TILE, TILE, 4)[:hh, :ww]
    for o in (*col, fbo, vao, prog): o.release()
    down = lambda a, n: a[:a.shape[0] // n * n, :a.shape[1] // n * n].reshape(a.shape[0] // n, n, a.shape[1] // n, n, 4).mean((1, 3))
    out, lit = down(out, fine), down(lit, fine) # colours are already times their alpha
    if glow > 0 and lit.max() > 0:
        g = lit[..., :3]; g = (blur(g, 1.1 * OUT) * 0.9 + blur(g, 3.2 * OUT) * 1.5) * glow; a = out[..., 3:4]
        out[..., :3] = 1 - (1 - np.clip(out[..., :3], 0, 1)) * (1 - np.clip(g, 0, 1) * np.maximum(a, 0.55)); out[..., 3:4] = np.maximum(a, np.clip(g.max(-1, keepdims=True) * 0.6, 0, 1))
    if outline:
        s = np.clip(blur(out[..., 3:4], outline[0] * OUT * 0.8) * 1.8, 0, 1) * outline[1]; a = out[..., 3:4]; out[..., 3:4] = a + s * (1 - a) # black under it
    return np.clip(out if not pad else out[:, round(pad * OUT):-round(pad * OUT)], 0, 1)
def image(out):
    a = out[..., 3:4]; rgb = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0); return Image.fromarray((np.concatenate([np.clip(rgb, 0, 1), a], -1) * 255 + 0.5).astype('u1'), 'RGBA')
def halve(out): return out[:out.shape[0] // 2 * 2, :out.shape[1] // 2 * 2].reshape(out.shape[0] // 2, 2, out.shape[1] // 2, 2, 4).mean((1, 3))
def save(folder, name, out):
    os.makedirs(os.path.join(folder, 'small'), exist_ok=True); image(out).save(os.path.join(folder, name + '.png')); image(halve(out)).save(os.path.join(folder, 'small', name + '.png'))
def part(name): return open(os.path.join(HERE, 'parts', name + '.glsl'), encoding='utf8').read()
if __name__ == '__main__':
    out, *names = sys.argv[1:]
    for n in names:
        t = time.time(); src = part(n); w, h = map(float, src.split('\n', 1)[0].replace('//', '').split()[:2]); save(out, n, render(src, w, h)); print(n, round(time.time() - t, 1), 's')
