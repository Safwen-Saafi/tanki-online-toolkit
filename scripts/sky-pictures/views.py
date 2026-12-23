# Draws the first views of the Containers screen on the graphics card and packs them (started by make.mjs, which gives it what views.mjs
# took from the extension's own room). It reads the skies' and the planet's pictures, so it runs after draw.py.
import io, json, re, sys
from concurrent.futures import ThreadPoolExecutor
import moderngl
import numpy as np
from PIL import Image

order = json.load(open(sys.argv[1], encoding='utf8'))
W, H = order['wide'], order['high']
QUALITY = 85
# what three.js puts in front of a shader, as far as these need it
VERTEX = '#version 330 core\n#define varying out\n#define attribute in\nuniform mat4 projectionMatrix, viewMatrix, modelMatrix;\n'
FRAGMENT = '#version 330 core\n#define varying in\n#define gl_FragColor pc_fragColor\n#define textureCube texture\n#define texture2D texture\nout vec4 pc_fragColor;\n'
# three.js's blending numbers: 2 adds the light, 5 lays over by light already dimmed, else the usual one
BLENDS = {2: (moderngl.SRC_ALPHA, moderngl.ONE), 5: (moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA)}
USUAL = (moderngl.SRC_ALPHA, moderngl.ONE_MINUS_SRC_ALPHA, moderngl.ONE, moderngl.ONE_MINUS_SRC_ALPHA)
floats = lambda values: np.array(values, np.float32).tobytes()

gl = moderngl.create_standalone_context()
target = gl.framebuffer([gl.texture((W, H), 4)])
programs, pictures = {}, {}

def program(part, attributes):
    texts = (part['vertexShader'], part['fragmentShader'])
    if texts not in programs:
        # three.js names these itself; a shader's own ones it names too
        own = ''.join(f"in {'float' if one['size'] == 1 else 'vec' + str(one['size'])} {name};\n" for name, one in attributes.items() if name in ('position', 'normal', 'uv'))
        vertex, fragment = (re.sub(r'#include <\w+>', '', text) for text in texts)
        programs[texts] = gl.program(vertex_shader=VERTEX + own + vertex, fragment_shader=FRAGMENT + fragment)
    return programs[texts]

def picture(files):
    key = tuple(files)
    if key not in pictures:
        sides = [np.asarray(Image.open(f"{order['folder']}/{name}").convert('RGBA')) for name in files]
        size = (sides[0].shape[1], sides[0].shape[0])
        made = gl.texture(size, 4, sides[0].tobytes()) if len(sides) == 1 else gl.texture_cube(size, 4, b''.join(side.tobytes() for side in sides))
        made.filter = (gl.LINEAR, gl.LINEAR)
        if len(sides) == 1:
            made.repeat_x = made.repeat_y = False
        pictures[key] = made
    return pictures[key]

def draw(view):
    target.use()
    target.clear(0, 0, 0, 1)
    for part in view['parts']:
        shape = order['shapes'][part['shape']]
        made = program(part, shape['attributes'])
        places = 0
        for name, value in part['values'].items():
            if name not in made or value is None:
                continue
            if isinstance(value, dict):
                if None in value['files']:
                    continue
                picture(value['files']).use(places)
                made[name].value = places
                places += 1
            else:
                made[name].write(floats(value))
        gl.enable_only((gl.BLEND if part['transparent'] else gl.NOTHING) | gl.PROGRAM_POINT_SIZE)
        gl.blend_func = BLENDS.get(part['blending'], USUAL)
        buffers = [(gl.buffer(floats(one['list'])), f"{one['size']}f", name) for name, one in shape['attributes'].items() if name in made]
        corners = [gl.buffer(np.array(shape['corners'], 'u4').tobytes())] if shape['corners'] else []
        gl.vertex_array(made, buffers, *corners).render(gl.POINTS if part['points'] else gl.TRIANGLES)
    if gl.error != 'GL_NO_ERROR':
        raise SystemExit(f"{view['file']} could not be drawn")
    return view['file'], np.frombuffer(target.read(components=3), np.uint8).reshape(H, W, 3)[::-1].copy()

def pack(one):
    name, view = one
    out = io.BytesIO()
    Image.fromarray(view).save(out, 'WEBP', quality=QUALITY, method=6)
    return name, out.getvalue()

with ThreadPoolExecutor(6) as pool:
    files = list(pool.map(pack, map(draw, order['views'])))
for name, data in files:
    open(f"{order['folder']}/{name}", 'wb').write(data)
print(f'{len(files)} first views, {sum(len(data) for _, data in files) / 1048576:.2f} MB')
