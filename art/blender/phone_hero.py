"""hero-day-phone and hero-night-phone: the part of the Dashboard land that a phone shows.

    v/bin/python phone_hero.py       after hero.py day and hero.py night

It only cuts and shrinks the two masters, so that a phone loads half as much.
"""
from PIL import Image

from kit import *

W, H = 1000, 345
# The same part of the wide picture as the app's object-position, 65% from the left.
for when, limit_kb in (('day', 28), ('night', 24)):
    img = Image.open(os.path.join(MASTERS, f'hero-{when}.png')).convert('RGBA')
    width = round(img.height * W / H)
    left = round((img.width - width) * .65)
    part = img.crop((left, 0, left + width, img.height)).resize((W, H), Image.LANCZOS)
    size, q = encode(part, os.path.join(OUT, f'hero-{when}-phone.webp'), limit_kb)
    print(f'hero-{when}-phone: {size / 1000:.1f} kB at q{q}')
