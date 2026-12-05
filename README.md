# Void Serpent

The pet snake of the Anomaly from my game *Anomalistics / Void Loop*, rebuilt as a small browser demo.

**Try it:** https://kapejkostudio.de/projects/void-serpent/

![pixel snake on a night sky](docs/preview.png)

## How it works

The snake is never animated frame by frame. The head walks along a path and the body is simply
the last *N* points the head visited (a "trail"). Every shape – coil, knot, cobra rise, heart – is
only a path for the head; the body follows by itself.

- **Forms** are curves: parametric functions (`Infinity Cross`, `Ouroboros Ring`), spirals and Catmull-Rom splines through hand-placed points.
- **Getting into a form:** a Bézier curve leads from the head to the start of the form. 34 candidate positions are tried, and the one whose path crosses the snake's own body the least wins.
- **Drawing:** a 288×216 pixel buffer. Each pixel remembers which spine point "owns" it, so strands that cross get the right over/under order and a dark shadow line.
- **Talking (F key):** in an interactive form the head and neck turn towards the player marker (the mouse).
- 10 colours only, one pixel-art style.

| File | What's inside |
| --- | --- |
| `index.html` | page and controls |
| `serpent.js` | everything else: forms, path planning, renderer, UI |

Plain JavaScript and Canvas, no libraries. Open `index.html` in a browser to run it.

MIT licence – Kacper Nowochodzki
