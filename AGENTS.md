# Agent Guide

## Project Status and Ownership

- Everything currently belongs to early exploration, not a production game or finished asset library.
- Active stack: TypeScript, Three.js and Vite in `explorations/rainforest/`.
- Python / Pyxel is archived under `archive/pyxel/`. Do not treat its commands or conventions as the active application workflow.
- Preserve existing uncommitted work. Keep changes scoped to the requested task.

## Repository Layout

- `docs/index.html`: document index. Group documents by type under `docs/art/`, `docs/design/`, `docs/technical/`, and `docs/prototypes/`. `docs/styles/` contains shared document CSS. Update relative links when adding or moving documents.
- Art documents and all other `docs/` pages must share `editorial.css` and its `paper-surface.css` layer for paper edges, ink texture and typography. Update this shared layer rather than adding separate visual themes per document.
- `explorations/`: runnable experiments and their source code, build configuration and tests.
- `assets/explorations/`: reference images, generated artwork, models, screenshots and provenance records. Classify by exploration direction: `art-references`, `cyanotype`, `tree-generation`, `rainforest`, `low-poly-models`, or `early-concepts`.
- `assets/explorations/rainforest/runtime/`: Vite public assets. `publicDir` points here; do not create duplicate assets inside the application or docs. Preserve runtime URLs such as `/models/` and `/cyanotype/`.
- `scripts/`: shared asset-generation utilities. Export generated models into the corresponding exploration asset directory.
- `archive/pyxel/`: historical implementation; leave unchanged unless explicitly requested.

## Shared Model Effects

- Every cyanotype model or scene page must use `CyanotypeControls`, `TreePrint`, and the shared `cyanotype-parameters` state for picture effects. Keep material and geometry controls model-specific; do not create a separate copy of picture settings. Use `tree: false` for models without trees.

- All cyanotype model pages and scenes share material, translucency and lighting parameters through the model material, model translucency and model lighting modules. Translucency belongs inside Material. Initialize from the recorded object settings; geometry controls remain model-specific.

## Development and Verification

Run these commands from `explorations/rainforest/`, not the repository root:

```bash
npm ci
npm run dev -- --host 127.0.0.1 --port 5189
npm run build
npx esbuild tests/growing-tree.test.ts --bundle --platform=node --format=esm --outfile=/tmp/interaction-lab-growing-tree-test.mjs
node /tmp/interaction-lab-growing-tree-test.mjs
TREE_URL=http://127.0.0.1:5189/cyanotype.html node tests/cyanotype-browser.cjs
```

- Build runs TypeScript checks and Vite compilation. Geometry tests cover generation and growth; browser tests exercise the actual scene.
- Browser tests require Playwright, pngjs and Chrome, which are not currently declared project dependencies. Use an available tool runtime through `NODE_PATH` or explain the missing prerequisite; do not claim unrun tests passed.
- The browser test's fallback URL is still port 5187. Always set `TREE_URL` to the actual running server, preferably 5189. If occupied, choose another port and report its URL.
- Run `npx prettier --check <changed-files>` with the project's installation. Avoid broad format commands that modify unrelated files.
- For visual changes, inspect actual desktop browser screenshots and test interactions, not just compilation. The user requests desktop-only verification; do not run mobile checks unless asked.
- For file moves, check local links, image loading, cross-page anchors, runtime resource requests, build inputs and export paths. Keep historical source attribution intact.
- Do not commit `node_modules/`, `dist/`, temporary screenshots or local tool caches. Deliberate review screenshots belong in the appropriate exploration asset category.
- Do not run archived Python checks as a substitute for validating the current TypeScript application.

## Chat Naming

- Use concise lowercase kebab-case chat titles once the topic is clear, unless the user specifies a title.
