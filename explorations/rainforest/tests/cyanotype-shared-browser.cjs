// Run with Playwright on NODE_PATH and the Vite preview running.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const os = require("node:os");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const origin = new URL(
      process.env.TREE_URL || "http://127.0.0.1:5189/cyanotype.html",
    ).origin;
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    });
    const model = await context.newPage();
    const scene = await context.newPage();
    const errors = [];
    for (const page of [model, scene]) {
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
    }
    const state = (page) =>
      page.evaluate(() =>
        (window.treeStudy || window.fixedTreeScene).snapshot(),
      );
    const waitValue = (page, key, value) =>
      page.waitForFunction(
        ({ key, value }) => {
          const actual = (window.treeStudy || window.fixedTreeScene).snapshot()
            .parameters[key];
          return typeof value === "number"
            ? Math.abs(actual - value) < 1e-8
            : actual === value;
        },
        { key, value },
      );
    await model.goto(`${origin}/cyanotype.html`);
    await scene.goto(`${origin}/cyanotype-scene.html?study=combined`);
    for (const page of [model, scene])
      await page.waitForFunction(
        () =>
          (window.treeStudy || window.fixedTreeScene)?.snapshot().visible > 0,
      );
    const defaults = (await state(model)).parameters;
    assert.deepEqual((await state(scene)).parameters, defaults);
    assert.equal(await model.title(), "树");
    assert.equal(await scene.title(), "树与云");
    await model.locator("#settings").click();
    await scene.locator("#scene-settings").click();
    const initialSceneCamera = (await state(scene)).camera;
    for (const [id, key, value] of [
      ["tone-strength", "toneStrength", 135],
      ["light-strength", "illumination", 95],
      ["color-offset", "colorOffset", 30],
      ["highlight-glow", "highlightGlow", 30],
      ["model-opacity", "modelOpacity", 70],
      ["dot-size", "dotSize", 7],
    ]) {
      await model.locator(`#${id}`).fill(String(value));
      await waitValue(scene, key, value);
      assert.equal(await scene.locator(`#${id}`).inputValue(), String(value));
    }
    const rendered = await state(scene);
    assert.equal(rendered.highlightGlow, 0.3);
    assert.equal(rendered.modelOpacity, 0.7);
    assert.equal(rendered.toneStrength, 1.35);
    assert.equal(rendered.colorOffset, 0.3);
    assert(Math.abs(rendered.illumination - 0.95) < 1e-8);
    await scene.locator("#tree-controls > summary").click();
    await model.locator("#tree-controls > summary").click();
    for (const [id, key, value] of [
      ["growth", "growth", 55],
      ["speed", "speed", 1.75],
      ["relief", "relief", 120],
    ]) {
      await scene.locator(`#${id}`).fill(String(value));
      await waitValue(model, key, value);
      assert.equal(await model.locator(`#${id}`).inputValue(), String(value));
    }
    assert((await state(model)).visible < 5541);
    assert.equal((await state(model)).visible, (await state(scene)).visible);
    await scene.locator("#wireframe").check();
    await waitValue(model, "wireframe", true);
    for (const [id, key] of [
      ["cyanotype-filter", "cyanotype"],
      ["halftone-filter", "halftone"],
    ]) {
      await model.locator(`#${id}`).uncheck();
      await waitValue(scene, key, false);
      assert.equal(await scene.locator(`#${id}`).isChecked(), false);
      await scene.locator(`#${id}`).check();
      await waitValue(model, key, true);
    }
    const saved = (await state(scene)).parameters;
    await model.reload();
    await model.waitForFunction(() => window.treeStudy?.snapshot().visible > 0);
    for (const [key, value] of Object.entries(saved))
      await waitValue(model, key, value);
    await model.locator("#freeze-view").click();
    await model.waitForFunction(
      () => window.fixedTreeScene?.snapshot().visible > 0,
    );
    for (const [key, value] of Object.entries(saved))
      await waitValue(model, key, value);
    // A stale URL snapshot must not override later shared edits on reload.
    await scene.locator("#highlight-glow").fill("45");
    await model.reload();
    await model.waitForFunction(
      () => window.fixedTreeScene?.snapshot().visible > 0,
    );
    await waitValue(model, "highlightGlow", 45);
    await scene.locator("#reset-scene").click();
    for (const [key, value] of Object.entries(defaults))
      await waitValue(model, key, value);
    assert.deepEqual((await state(scene)).camera, initialSceneCamera);
    assert(
      (await state(scene)).paused,
      "shared editing does not start cloud playback",
    );
    await scene.locator("#tree-motion").click();
    const before = (await state(scene)).treeTime;
    await model.locator("#scene-settings").click();
    await model.locator("#highlight-glow").fill("35");
    await waitValue(scene, "highlightGlow", 35);
    assert(
      !(await state(scene)).treePaused,
      "remote picture edits do not stop tree playback",
    );
    await scene.waitForFunction(
      (before) => window.fixedTreeScene.snapshot().treeTime > before + 0.15,
      before,
    );
    await scene.locator("#tree-motion").click();
    const finalGrowth = (await state(scene)).parameters.growth;
    await waitValue(model, "growth", finalGrowth);
    assert(
      (await state(model)).treePaused,
      "receiving growth does not start another playback loop",
    );
    await scene.locator("#reset-scene").click();
    await scene.locator("#tree-controls > summary").click();
    await scene.screenshot({
      path: path.join(os.tmpdir(), "cyanotype-shared-scene.png"),
    });
    await scene.setViewportSize({ width: 390, height: 844 });
    await scene.screenshot({
      path: path.join(os.tmpdir(), "cyanotype-shared-scene-mobile.png"),
    });
    await scene.getByRole("link", { name: "返回蓝晒主页" }).click();
    await scene
      .locator("img")
      .evaluateAll((images) =>
        Promise.all(images.map((image) => image.decode())),
      );
    const text = await scene.locator("body").textContent();
    assert(
      text.includes("美术探索") &&
        text.includes("01 / 场景") &&
        text.includes("蓝 / 白") &&
        text.includes("蓝晒 / 半调"),
    );
    assert(
      !text.includes("同一张") &&
        !text.includes("调整光照") &&
        !text.includes("固定视角 ·"),
    );
    assert.equal(await scene.locator(".plate-label").count(), 3);
    assert.equal(await scene.locator(".specimen-description").count(), 0);
    assert.equal(
      await scene
        .locator(
          'section[aria-labelledby="models"] a[href="cyanotype-paper.html"]',
        )
        .count(),
      1,
    );
    assert(
      await scene.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await scene.screenshot({
      path: path.join(os.tmpdir(), "cyanotype-restored-home-mobile.png"),
      fullPage: true,
    });
    await scene.setViewportSize({ width: 1440, height: 1000 });
    await scene.screenshot({
      path: path.join(os.tmpdir(), "cyanotype-restored-home.png"),
      fullPage: true,
    });
    await scene.evaluate(() =>
      localStorage.setItem(
        "cyanotype.parameters.v1",
        '{"highlightGlow":999,"growth":"bad","wireframe":"yes"}',
      ),
    );
    await model.reload();
    await model.waitForFunction(
      () => window.fixedTreeScene?.snapshot().visible > 0,
    );
    for (const [key, value] of Object.entries(defaults))
      await waitValue(model, key, value);
    assert.deepEqual(errors, []);
    console.log(
      "Shared parameters: all 12 controls, bidirectional live sync, rendering uniforms, reload, navigation, stale URL, reset, growth playback and validation passed. Decorative UI retained; requested descriptions removed. No browser errors.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
