# Interaction Lab

A Three.js gallery of cyanotype-printed 3D specimen studies and living interactive landscapes.

**Live gallery (GitHub Pages):** https://sichaozhang1112.github.io/interaction-lab/

## Works

The entry page (`gallery/index.html`) collects 7 interactive cyanotype specimen studies and 3 full-viewport scenes.

### Models

| Work | Entry | Highlights & Interactions |
| --- | --- | --- |
| Tree | `cyanotype.html` | Procedural growing tree study with hierarchical breeze sway; drag to orbit. |
| Butterfly | `cyanotype-butterfly.html` | 12 selectable butterfly species with wing deformation and articulated legs; drag to orbit. |
| Spider | `cyanotype-spider.html` | 6 selectable spider species weaving an orb web; replay construction, click silk strands to vibrate, drag to orbit. |
| Fish | `cyanotype-fish.html` | 4 scanned freshwater fish species with procedural swimming motion; drag to orbit. |
| Typewriter | `cyanotype-typewriter.html` | Interactive mechanical typewriter; drag to rotate, click keys or type on your keyboard. |
| Camcorder | `cyanotype-camera.html` | Interactive camcorder; drag to rotate, press camera controls or `P` power, `W`/`T` zoom, `R` record, `S` still, `Space` playback. |
| Oscilloscope | `cyanotype-oscilloscope.html` | X-Y Lissajous oscilloscope; drag to rotate, click controls or press `P` phase, `A` amplitude, `F` frequency pair, `R` reset. |

### Scenes

| Scene | Entry | Highlights & Interactions |
| --- | --- | --- |
| Butterfly Meadow | `cyanotype-meadow.html` | Full-viewport flower field with approaching cumulus banks and a 36-butterfly boids flock; click to scatter butterflies and open the top-right panel for live print, film, and flocking controls. |
| Woodland | `cyanotype-woodland.html` | Full-viewport woodland fork where an orb-weaver spins rotating motifs, wraps visiting butterflies, and eats silk parcels; click to scatter butterflies or pluck the web, and watch light travel along the silk when a parcel finishes being eaten. |
| Summer Pond | `cyanotype-summer-pond.html` | Full-viewport village pond with reflective ripples, swaying banks, and a mixed school of all 4 fish species in distinct colorings; tap the water to send ripples and scatter nearby fish. |

## Repository Structure

```text
.
├── .github/workflows/
│   ├── pages.yml       # Checks, tests, builds gallery/dist, and deploys to GitHub Pages
│   └── release.yml     # Validates vA.B.C tags against package.json and creates GitHub Releases
├── gallery/            # Vite + TypeScript + Three.js application (GitHub Pages entry)
│   ├── *.html          # Gallery index and individual work entry points
│   ├── src/            # Scene, model, shader, and control modules
│   ├── assets/         # Paper textures, previews, concept art, and .glb fish scans
│   ├── public/         # Static files copied into dist (including THIRD-PARTY.txt)
│   ├── scripts/        # Internal version bump helper
│   └── tests/          # Node built-in test runner checks
└── references/         # Visual figures and research notes
```

## Local Development

Requires Node.js 22+ (or any version supported by Vite 7).

```bash
npm --prefix gallery install
npm --prefix gallery run dev
```

Useful scripts:

```bash
npm --prefix gallery run test    # Run unit and repository checks
npm --prefix gallery run build   # Type-check and build static site into gallery/dist
npm --prefix gallery run check   # Verify Prettier formatting
npm --prefix gallery run format  # Auto-format files with Prettier
```

## GitHub Pages Deployment

The workflow in `.github/workflows/pages.yml` automatically deploys `gallery/dist` (with `gallery/index.html` as the site root) on every push to `main` and via manual `workflow_dispatch`. Vite is configured with `base: "./"` so all multi-page links and bundled assets work under the `/interaction-lab/` subpath.

## Internal Versioning & Releases

Versions follow `a.b.c`, starting at `0.0.1`, tracked in `gallery/package.json` (and `gallery/package-lock.json`) and published as Git release tags (`v0.0.1`, `v0.0.2`, ...):

| Segment | Increment Rule | Command |
| --- | --- | --- |
| `c + 1` (patch) | Small fixes, visual tweaks, refactors, docs | `npm --prefix gallery run version:patch` |
| `b + 1` (minor) | Adding a new model or scene (resets `c` to `0`) | `npm --prefix gallery run version:minor` |
| `a + 1` (major) | **Owner-defined only** — never bump without explicit owner approval | `npm --prefix gallery run version:major -- --owner-approved` |

Append `-- --dry-run` to preview the next version without writing files.

To publish a release tag after bumping:

```bash
git add gallery/package.json gallery/package-lock.json
git commit -m "Release v0.0.2"
git tag -a v0.0.2 -m "v0.0.2"
git push origin main v0.0.2
```

Pushing a `v*.*.*` tag triggers `.github/workflows/release.yml`, which verifies the tag matches `gallery/package.json`, runs formatting, tests, and the production build, and publishes a GitHub Release with generated notes.

## Conventions & Credits

- **Language:** Repository pages, sources, workflows, tests, and docs are kept strictly in English (enforced by `gallery/tests/repository-language.test.mjs`).
- **Third-party attributions:** See [`gallery/public/THIRD-PARTY.txt`](./gallery/public/THIRD-PARTY.txt) for tree generation adaptations (MIT) and freshwater fish 3D specimen scans (CC BY 4.0).
