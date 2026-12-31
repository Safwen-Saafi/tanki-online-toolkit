# The pictures of the warning's idea page: python make.py (from the repo's root). For each theme seven squares of 144: the warning with its red
# dark, as it is, lit up, a line round its red, its red alone in a hot yellow, and with its red face alone dark and hot (the owner's pick); and the four turrets' signs, each with its middle in the middle.
from PIL import Image
import numpy as np
from scipy import ndimage as nd
HERE = 'prototypes/hud-editor/warning/'
for t in ('demonic', 'ice', 'retrofuture', 'xt', 'dark', 'steampunk', 'gt', 'vt', 'legacy'):
    a = np.asarray(Image.open(f'extension/hud_editor/{t}/alert.png').convert('RGBA')).astype(float)
    rgb, solid = a[..., :3], a[..., 3:]
    red = np.clip((rgb[..., 0] - rgb[..., 1:].max(-1) - 60) / 90, 0, 1)[..., None]
    dark = rgb * (1 - red) + rgb * (.30, .5, .5) * red
    lit = np.minimum(255, rgb * 1.12) * (1 - red) + np.minimum(255, rgb + (60, 50, 12)) * red
    parts, _ = nd.label((red[..., 0] > .5) & (solid[..., 0] > 200))
    face = nd.binary_fill_holes(parts == parts[72, 72])
    far = nd.distance_transform_edt(~face) - nd.distance_transform_edt(face)
    line = np.clip(3.4 - np.abs(far - 2.6), 0, 1)[..., None]
    sheet = [np.concatenate([x, solid], -1) for x in (dark, rgb, lit)] + [np.concatenate([np.ones_like(rgb) * (255, 214, 92), line * 255], -1)]
    sheet.append(np.concatenate([np.ones_like(rgb) * (255, 205, 96), (red[..., 0] * face)[..., None] * solid], -1))
    parts, _ = nd.label(red[..., 0] > 0)
    share = red * (parts == parts[72, 72])[..., None]
    sheet += [np.concatenate([rgb * (1 - share) + x * share, solid], -1) for x in (rgb * (.30, .5, .5), rgb + (60, 50, 12))]
    Image.fromarray(np.concatenate(sheet, 1).round().clip(0, 255).astype('uint8'), 'RGBA').save(f'{HERE}art/{t}.png')
    ys = np.where(face)[0]; print(f"{t}: [{ys.min()}, {ys.max() + 1}],")
s = np.asarray(Image.open('extension/hud_editor/alerts.webp').convert('RGBA'))[..., 3]
cells = []
for k, middle in ((1, 72.5), (2, 72.5), (3, 76), (4, 72.5)):
    c = np.roll(s[:, k * 144:(k + 1) * 144], round(72 - middle), 0); cells.append(np.dstack([np.full((144, 144, 3), 255, 'uint8'), c]))
Image.fromarray(np.concatenate(cells, 1).astype('uint8'), 'RGBA').save(f'{HERE}art/signs.png')
