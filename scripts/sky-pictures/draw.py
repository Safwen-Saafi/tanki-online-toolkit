# Draws the skies and the first planet on the graphics card and packs them (started by make.mjs, which gives it the shader texts, the planet's
# numbers and the six cameras).
import io, json, sys
from concurrent.futures import ThreadPoolExecutor
import moderngl
import numpy as np
from PIL import Image

order = json.load(open(sys.argv[1], encoding='utf8'))
SIZE = order['size']
PLANET_QUALITY = 92
# what three.js puts in front of a shader, as far as these need it
VERTEX = '#version 330 core\n#define varying out\nin vec3 position; uniform mat4 projectionMatrix; uniform mat4 viewMatrix;\n' + order['vertex']
FRAGMENT = '#version 330 core\n#define varying in\n#define gl_FragColor pc_fragColor\nout vec4 pc_fragColor;\n'
floats = lambda values: np.array(values, np.float32).tobytes()

def draw():
    gl = moderngl.create_standalone_context()
    print('drawn on', gl.info['GL_RENDERER'])
    target = gl.framebuffer([gl.texture((SIZE, SIZE), 4)])
    places, corners = gl.buffer(floats(order['places'])), gl.buffer(np.array(order['corners'], 'u4').tobytes())
    for name, text in order['skies'].items():
        program = gl.program(vertex_shader=VERTEX, fragment_shader=FRAGMENT + text)
        shape = gl.vertex_array(program, [(places, '3f', 'position')], corners)
        for i, side in enumerate(order['sides']):
            program['projectionMatrix'].write(floats(side['projection']))
            program['viewMatrix'].write(floats(side['view']))
            target.use()
            target.clear()
            shape.render()
            # the first row is the lowest one, as the browser hands a picture to the graphics card without turning it
            yield f'sky-{name}-{i}.webp', np.frombuffer(target.read(components=4), np.uint8).reshape(SIZE, SIZE, 4)

    # the planet, seen straight on: a flat sheet over the whole picture
    sheet = gl.buffer(floats([-1, -1, 3, -1, -1, 3]))
    for kind, planet in order['planets'].items():
        program = gl.program(vertex_shader='#version 330 core\nin vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }', fragment_shader=FRAGMENT + planet['fragment'].replace('varying vec3 vp;', ''))
        for name, value in {'tune': planet['tune'], 'fire': planet['fire'], 'time': [0], 'size': [SIZE]}.items():
            if name in program:
                program[name].write(floats(value))
        target.use()
        target.clear()
        gl.vertex_array(program, [(sheet, '2f', 'at')]).render()
        yield f'planet-{kind}.webp', np.frombuffer(target.read(components=4), np.uint8).reshape(SIZE, SIZE, 4)

def pack(one):
    name, side = one
    out = io.BytesIO()
    if name.startswith('planet'):
        # shown for a moment only: packed small, its light kept where it hides nothing (exact)
        Image.fromarray(side, 'RGBA').save(out, 'WEBP', quality=PLANET_QUALITY, alpha_quality=100, exact=True, method=6)
        return name, out.getvalue()
    # exact: the colours under a clear point stay too, as the fourth channel is dust, not how clear it is
    Image.fromarray(side, 'RGBA').save(out, 'WEBP', lossless=True, exact=True, quality=100, method=5)
    if not np.array_equal(np.asarray(Image.open(out).convert('RGBA')), side):
        raise SystemExit(f'{name} does not read back as it was drawn')
    return name, out.getvalue()

with ThreadPoolExecutor(6) as pool:
    files = list(pool.map(pack, list(draw())))
for name, data in files:
    open(f"{order['folder']}/{name}", 'wb').write(data)
print(f'{len(files)} pictures, {sum(len(data) for _, data in files) / 1048576:.2f} MB; the skies read back exactly as they were drawn')
