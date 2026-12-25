"""Contact sheet of everything in ../out on cream and on navy, plus small-size checks of the slots."""
import glob, os, sys
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'out')
SLOTS = ['morning', 'breakfast', 'lunch', 'dinner']


def cover(im, w, h):
    k = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def small_check(path):
    """Slots as the app shows them: 300 px wide, 7:8 phone crop, 44 px thumbnail."""
    sheet = Image.new('RGB', (4 * 320 + 20, 150 + 320 + 70), '#f7f5ea')
    for i, n in enumerate(SLOTS):
        f = os.path.join(OUT, n + '.webp')
        if not os.path.exists(f):
            continue
        im = Image.open(f).convert('RGB')
        sheet.paste(cover(im, 300, 143), (20 + i * 320, 10))
        sheet.paste(cover(im, 245, 280), (20 + i * 320, 170))
        sheet.paste(cover(im, 44, 44), (20 + i * 320, 470))
    sheet.save(path)


def contact(path):
    files = sorted(glob.glob(os.path.join(OUT, '*.webp')), key=lambda f: (os.path.basename(f)[:-5] not in SLOTS, f))
    cw, ch, cols = 360, 270, 4
    rows = (len(files) + cols - 1) // cols
    half = rows * (ch + 28) + 16
    sheet = Image.new('RGB', (cols * (cw + 16) + 16, half * 2), '#f7f5ea')
    d = ImageDraw.Draw(sheet)
    d.rectangle([0, half, sheet.width, half * 2], fill='#0b1030')
    for band, ink in ((0, '#14302b'), (1, '#e8ecff')):
        for i, f in enumerate(files):
            im = Image.open(f).convert('RGBA')
            im.thumbnail((cw, ch), Image.LANCZOS)
            x, y = 16 + (i % cols) * (cw + 16), band * half + 16 + (i // cols) * (ch + 28)
            sheet.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2), im)
            d.text((x, y + ch + 6), f'{os.path.basename(f)}  {os.path.getsize(f) / 1000:.1f} kB', fill=ink)
    sheet.save(path)


if __name__ == '__main__':
    small_check(os.path.join(HERE, 'drafts', 'small.png'))
    contact(os.path.join(HERE, '..', 'sheet.png'))
