# Pimp My Gun — Web

A modern, **Flash-free** rebuild of the classic *Pimp My Gun* firearm-design toy — a
drag-and-drop editor for assembling and customizing stylized 2D guns, running entirely
in the browser with no Adobe Flash or plugins.

![Pimp My Gun — Web](docs/screenshot.png)

## About

The original *Pimp My Gun* was an Adobe Flash application, which no longer runs now that
Flash has been discontinued. This is a ground-up rebuild as a modern, plugin-free web
app: it ships with the full gun-parts library and a fresh editor written in
**TypeScript** on top of **[Fabric.js](http://fabricjs.com/)** and bundled with
**[Vite](https://vitejs.dev/)**. No Flash, no plugins — it just runs in the browser.

## Features

- **894 parts** across **18 categories** (receivers, barrels, handguards & rails,
  optics & sights, stocks, magazines, muzzle devices, grips, bipods, grenade launchers,
  ammunition, complete-gun presets, and more)
- Drag-and-drop or click to place parts; move, rotate, scale, and flip
- Layering — bring to front / forward / backward / to back
- Recolor (tint) with adjustable color and strength
- Duplicate, delete, and multi-select
- Undo / redo, with automatic autosave to your browser
- Save & open builds as `.pmg.json`
- Export to PNG at 1× / 2× / 4× (optional transparent background)
- Import your own parts (PNG/SVG) — stored locally in your browser
- Zoom / fit and keyboard shortcuts

## Getting started

Requires **Node.js 18+**.

```bash
npm install
npm run dev        # http://localhost:5173
```

Build and preview a production bundle:

```bash
npm run build      # outputs a static site to dist/
npm run preview
```

## Usage

- Pick a category in the left panel, then **click or drag** a part onto the canvas.
- **Drag** to move · **corner handles** scale · **top handle** rotates.
- Use the toolbar to layer, flip, duplicate, or delete the current selection.
- **Recolor** tints the selected part; **Import Part** adds your own image.
- **Save / Open** store builds as `.pmg.json`; **Export** downloads a PNG.

Shortcuts: `Ctrl/Cmd+Z` undo · `Ctrl/Cmd+Y` (or `Shift+Ctrl/Cmd+Z`) redo ·
`Ctrl/Cmd+D` duplicate · `Ctrl/Cmd+A` select all · `Delete` remove.

## Deployment

The app is a static site with relative asset paths, so it works on any static host.

- **GitHub Pages:** build, then publish the contents of `dist/`. The Vite `base` is
  already set to `"./"`, so it works from a project subpath
  (e.g. `username.github.io/repo/`).
- **Any static server:** serve the `dist/` folder.

> The app fetches its part manifest and images at runtime, so it must be served over
> **http(s)** — opening `index.html` directly from `file://` will not work.

## Project structure

```
index.html            App shell
src/                  TypeScript source (editor, palette, IO, custom parts, ...)
public/parts/         Gun-part images + manifest.json
```

## Tech stack

- [Vite](https://vitejs.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Fabric.js](http://fabricjs.com/) for the canvas / scene graph

## Known limitations

- Parts are raster images, so recolor is a **best-effort tint** that works best on
  lighter parts.
- A few parts may sit in an approximate category.
- Grouping is transient (multi-select only) — groups are not persisted in saved builds.

## Credits & legal

*Pimp My Gun* was created by its original author(s) as a community Flash application.
**All gun-part artwork is the property of the original creator(s).** This project is an
unofficial, non-commercial **preservation / fan rebuild** and is **not affiliated with
or endorsed by** the original authors. The original `.swf` and Flash projector are
**not** included in this repository.

If you are a rights holder and would like changes, please open an issue.

## License

The **source code** in this repository is released under the [MIT License](LICENSE).
This license covers the code **only** — it does **not** cover the gun-part
artwork in `public/parts/`, which remains the property of the original
*Pimp My Gun* author(s).
