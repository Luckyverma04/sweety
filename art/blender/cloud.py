"""The cloud of the Dashboard and Login sky: one soft cloud on a clear ground, for day and night.

    v/bin/python cloud.py day|night [--draft]

The app places it 3 times at different sizes, so it is rendered once and stays small.
"""
from PIL import Image, ImageFilter

from kit import *

WHEN = 'night' if 'night' in sys.argv else 'day'
W, H = 480, 220


def C(day, night):
    return night if WHEN == 'night' else day


reset(7)
sky([(-1, C('#bfd3e8', '#26336e')), (1, C('#eef4fb', '#3b4a8c'))], ambient=C('#c4d6ec', '#4a5ca6'),
    ambient_power=C(.85, .8))
white = mat(C('#fffaf0', '#b7c4ee'), .95, emit=C(.08, .12), haze=False)
# two clouds that overlap make one that is longer and less round
cloud((-.35, 0, 0), 1.0, white)
cloud((.75, .2, -.08), .72, white)
sun((-.6, -.5, .65), C(2.4, 1.7), C('#ffe6bd', '#c4dcff'), 25)
camera((.12, -8, .1), (.12, 0, .06), lens=88)


def soften(img):
    """A cloud has no hard edge: blur the edge of the cut-out, and let the base melt away."""
    # drawn in first, so that the blur does not reach the black around the cut-out
    cut = img.getchannel('A').filter(ImageFilter.MinFilter(7))
    alpha = np.asarray(cut.filter(ImageFilter.GaussianBlur(W * .007)), 'f')
    y = np.linspace(0, 1, img.height)[:, None]
    alpha = alpha * (1 - .55 * np.clip((y - .5) / .3, 0, 1)) * C(.94, .7)
    img.putalpha(Image.fromarray(alpha.astype('uint8')))
    return img


name = 'cloud' + ('-night' if WHEN == 'night' else '')
shoot(name, W, H, 200, samples=48, transparent=True, bloom=0)
if not DRAFT:
    img = soften(Image.open(os.path.join(MASTERS, name + '.png')).convert('RGBA'))
    size, q = encode(img, os.path.join(OUT, name + '.webp'), 9)
    print(f'{name}: {size / 1000:.1f} kB at q{q}')
