# Sweety artwork

Original pictures made by code in Blender (no downloaded models, textures or
photos), so they are our own work. The app has its copies in `client/src/art`:
after a change, copy `out/*.webp` there.

## Make them again

    cd blender
    python3 -m venv v && v/bin/pip install bpy numpy pillow
    nice -n 10 v/bin/python morning.py --draft   # quick look, in drafts/
    nice -n 10 v/bin/python morning.py           # ../masters/*.png and ../out/*.webp

| Pictures | Script | Size, limit |
|---|---|---|
| morning, breakfast, lunch, dinner | `<name>.py` | 720x320, 25 kB |
| world-day, world-night (+ -phone) | `world.py day\|night wide\|phone` (or `sh render_worlds.sh`) | 2400x1350, 90 kB; 900x1600, 40 kB |
| hero-day, hero-night (transparent sky) | `hero.py day\|night` | 1720x500, 60 kB day, 45 kB night |
| hero-day-phone, hero-night-phone (cut from the two above) | `phone_hero.py` | 1000x345, 28 kB day, 24 kB night |
| cloud, cloud-night (transparent) | `cloud.py day\|night` | 480x220, 9 kB |
| login, register, verify, forgot, reset, readings, reports, settings, empty-dashboard, empty-report, not-found (transparent) | `<name>.py` | 960x720, 45 kB |

`kit.py` holds materials, geometry, plants, sky, rendering and WebP encoding;
`props.py` household objects; `scenery.py` moon, house, lantern, boat;
`stage.py` the floating islet, camera and light shared by the page pictures;
`sheet.py` draws `sheet.png`, the contact sheet.

Rendering uses two threads (set in `kit.shoot`). Kilobytes are 1000 bytes.
World pictures are rendered below full size and enlarged, which suits their
soft focus.
