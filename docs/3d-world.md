# The 3D world

Source: `src/world/`. three.js (npm), loaded lazily by `src/main.js` after the page is idle, so it never blocks the first paint (about 200 KB gzipped, as its own chunk).

## Files

| File | Job |
| --- | --- |
| `layout.js` | **The world as data**: 10 zones (one per home section, same order), each with its tiles, objects, stop tile, camera framing (`cam`), and per object a click `action` and hover `tip`. Change the world here. |
| `model.js` | Turns the layout into tiles, blocked cells, road paths and routes (Dijkstra on a heap, cached). No three.js; the blueprint uses it too. |
| `theme.js` | Reads colours and fonts from the CSS tokens, so the palette in `design/tokens.css` drives the 3D. |
| `kit.js` | Rounded slabs, a material/geometry/texture cache, canvas text, blob shadows |
| `objects.js` | One builder per object `kind` (wall, board, pad, card, stopwatch, numeral, book, pedestal, cube, flag, ...) |
| `character.js` | The character: a glass shell that rolls around an upright core. Gaze, blinks, moods (happy, sad, surprised), squash and stretch, hop, spin, head shake. |
| `camera.js` | Per-zone framing blended along the road on critically damped springs; hero intro pull-back; footer recap |
| `interaction.js` | Raycast hover and tap, tooltip, tile marker, keyboard drive mode |
| `world3d.js` | Puts it together: scene, movement (road plus detours), effects (`fx.*`), on-demand render loop |

## How input flows

```
scroll ─► src/site/home.js progressAt() ─► world.setProgress()  (ball rolls the road; camera blends zone framings)

tap in 3D ─► interaction.pick() ─► world.onPick ─► home.js onPick
                                                   ├─ object in this zone → run its layout `action`
                                                   ├─ object/tile in another zone → scroll to that section
                                                   ├─ free tile in this zone → ball rolls there
                                                   └─ the ball → spin + hop

HTML control (data-action) ─┐
3D object action ───────────┼─► the same action table in home.js ─► HTML state + world.detour()/fx.*
keyboard drive (Enter) ─────┘
```

Every action works without 3D: the HTML updates, and the world only adds the choreography. When the visitor scrolls away mid-move, the ball retraces its steps to the road, then carries on.

## Phones (under 900 px wide)

- **Stage model:** the world is a stage in the free gap above or below the zone's panel. `setAnchor()` in `src/site/home.js` keeps the character centred in the biggest gap as the panel scrolls, so it never hides behind text.
- **Holds:** the character stays at a zone from when the panel's top reaches about 72% of the screen until the panel has been read through (its bottom at 50%). The space between panels (`.zone` padding in the phone block of `site.css`) is the journey.
- **Hero:** compact, with the stage below it.
- **Taps:**
  - A tap that hits only floor searches a 16–30 px ring for an object.
  - A tap briefly glows the object and shows its label (touch has no hover). Tapping a tile flashes its marker.
- **Steady layout:** the address bar showing or hiding (a height-only resize) doesn't re-plan the page; a steady viewport height is used.
- **Camera and rendering:**
  - The camera is slightly closer (`baseVw` 8.8 under 500 px).
  - Pixel ratio is capped at 1.5.
  - Idle animation runs at about 20 fps on touch devices.

## Behaviour rules

- **Rendering:** full rate while anything moves; about 30 fps for idle life (bob, orbit ring, flag); stops when the tab is hidden.
- **Pixel ratio:** at most 1.5 on phones and 2 elsewhere, stepping down to 1 if frames run slow.
- **Timing:** timelines (intro, tweens, camera) run on wall-clock time, so slow devices don't stretch them. Movement is capped per frame.
- **Reduced motion:** the ball and camera jump, the intro is skipped, there's no idle life, and the loop sleeps when nothing changes.
- **No WebGL** (or a lost context, or `?no3d`): the canvas hides and the page becomes a compact, readable site.
- **Drive mode:** after clicking in the world, arrow keys move the ball one tile and Enter uses the object beside it. Esc, or a click on the page, ends it.
- **Brand colour rule:** gold marks only the trick (CTA pad, trick card, "the trick" tag), the flag, and the character's eyes and ring.

## Tuning quick reference

- **Ball look:** `character.js`. The radius is `R`; the shell's opacity and tint are on `glass`.
- **Zoom and angle per zone:** `cam` in `layout.js`. Base widths per breakpoint are in `camera.js` `resize()`.
- **Spring stiffness:** `omega` values in `camera.js`.
- **Roll speed:** `step()` in `world3d.js`; road speed is `max(8, gap / 1.4)` tiles/s, detours 4.5 tiles/s.
- **Lights:** top of `world3d.js`.
- **Debug:** in dev, `window.__opsWorld` exposes the world (`.debug.scene`, `.debug.character`, `.debug.camera`).

## Ideas not done yet

- A modelled character: Spline or Blender, exported as compressed glTF.
- Named imports from three for a smaller chunk.
- Shadow-casting light.
- A swipeable row of tags under the world on phones.
- Sounds (off by default).

## Tiles

The ground tiles are thin glossy slabs: a `MeshPhysicalMaterial` with a small shader patch (`tileMat` and `glass` in `src/world/world3d.js`).
- **Top face:** a soft round cloud of colour in the middle, paling toward the edge, with a fine light line on the edge and a gloss streak. It's painted after lighting, so the colours show exactly as set.
- **Sides:** white with a faint colour shimmer.

**Colours** (in `src/styles/site.css`):
- `--om-world-tile`: zone tiles (light blue)
- `--om-world-road`: bridges between zones (aqua); bridge tiles blend from the zone colour over about 3 tiles
- `--om-world-under-ball`: the tile under the ball. It is weighted by distance from the ball, so it moves smoothly as the ball rolls (`lightUnderBall`).

**Shape and finish** (`glass` uniforms):
- `uPale`: how much paler the edge is
- `uEdge`: the edge line
- `uShimmer`: the side shimmer
- `uGloss`: the gloss streak
- `TH`: slab thickness
