# VISUAL DIRECTION — "Premium High-Detail Illustrative Pixel Art"

## Palette (locked)
| Role | Color |
|---|---|
| Warm Cream | `#f6e7d3` / deep `#e8d3b4` |
| Peach Pink | `#f7c8b4` / deep `#eba98f` |
| Dusty Rose | `#c98b8b` / deep `#a76b6b` |
| Soft Lavender | `#b9a7d6` / deep `#9682bd` |
| Cocoa Brown | `#6b4a3a` / deep `#4a3229` |
| Honey Gold | `#e8b85c` / deep `#c9963c` |
| Muted Teal | `#6fa8a0` / deep `#4f8a82` |
| Warm Beige | `#e3cba8` / deep `#cbb08a` |
| Outline (all sprites) | `#2b1d26` |
| Paper white / shadow | `#fff8ee` / `rgba(43,29,38,0.18)` |

Rules: soft warm light from the window (left), consistent drop shadows (down-right, 1px dark + alpha), materials distinguished by shading pattern (wood = grain streaks, glass = highlight streak + transparency, metal = 2-tone rim, fabric = stitch dots, powder = dithered grain, liquid = glossy cap + meniscus line).

## Resolution & scaling
- Internal 480×270 (16:9), integer upscale only, `image-rendering: pixelated`, `ctx.imageSmoothingEnabled=false`.
- UI text: custom 3×5 bitmap font (crisp at any integer scale), headings drawn double-scale.

## Scene composition (shop, side view)
- 3 depth planes: back wall (window, mirror, shelves, posters) → mid plane (furniture, characters) → floor foreground (rug, plants, subtle vignette).
- Door bell, swinging door + light shaft, curtain sway, flickering bulbs, swaying plant — environment always alive.
- Shelf bottles are **real inventory**: rendered from owned product SKUs (unique sprites).

## Characters
- Cats: 2.5-head cute proportions, big expressive eyes (iris gradient + 2px highlights), muzzle wedge, whiskers 3/side, patterns via seeded blobs (tabby stripes, tuxedo mask, calico patches, pointed ears/tail/paws).
- Poses/anims: idle bob, blink cycle, tail swish, ear twitch, walk (leg swing + body bob), sit, present, react (happy/surprised/sad variants), artist arm with tool.
- No sprite distortion during animation (integer pixel offsets only).

## Makeup face (craft view)
- 150×170 face canvas, 1:1 pixels; mirror frame around it; zone guides drawn as dashed teal overlays (toggleable).
- Makeup rendering: alpha-quantized dabs + Bayer 4×4 dithering at coverage edges; powder = crisp 1px grain specks; gloss = 2px specular pixels; never blurry smears.

## UI
- Wood/cream panels with 2px cocoa outline + 1px honey-gold inner line, notched corners, soft shadow; dusty-rose selection states; teal accents; buttons have pressed offset (1px) + sfx.
- Layout discipline: face never occluded; management panels are modal, one at a time.