// Run with Playwright and pngjs available on NODE_PATH; preview server must be running.
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const assert = require("node:assert/strict");
const path = require("node:path");
const os = require("node:os");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [],
      imageRequests = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.resourceType() === "image") imageRequests.push(r.url());
    });
    await page.goto(
      process.env.TREE_URL || "http://127.0.0.1:5187/cyanotype.html",
    );
    await page.waitForFunction(() => window.treeStudy?.snapshot().visible > 0);
    const snapshot = () => page.evaluate(() => window.treeStudy.snapshot());
    const canvas = page.locator("canvas");
    const pixels = async () => PNG.sync.read(await canvas.screenshot()).data;
    const difference = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 8) n++;
      return n;
    };
    const mature = await snapshot();
    assert.equal(mature.branches, 5541);
    assert.equal(mature.meshes, 1);
    assert(mature.textures > 0, "postprocessing render targets allocated");
    assert(mature.cyanotype && mature.halftone);
    assert(mature.drawCalls <= 2);
    assert(mature.paused);
    assert.deepEqual(imageRequests, []);
    const print = await pixels();
    await page.screenshot({
      path: path.join(os.tmpdir(), "cyanotype-v2-desktop.png"),
    });
    assert(print.filter((v, i) => i % 4 === 0 && v > 100).length > 5000);
    await page.locator("#settings").click();
    await page.locator("#halftone-filter").uncheck();
    await page.waitForTimeout(100);
    const blue = await pixels();
    assert(
      difference(print, blue) > 5000,
      "halftone changes the printed surface",
    );
    await page.locator("#cyanotype-filter").uncheck();
    await page.waitForTimeout(100);
    const clay = await pixels();
    assert(
      difference(blue, clay) > 5000,
      "cyanotype changes the scene palette",
    );
    await page.locator("#relief").evaluate((e) => {
      e.value = "0";
      e.dispatchEvent(new Event("input"));
    });
    await page.waitForTimeout(100);
    assert(
      difference(clay, await pixels()) > 1000,
      "geometric bark relief changes the surface",
    );
    await page.locator("#relief").evaluate((e) => {
      e.value = "100";
      e.dispatchEvent(new Event("input"));
    });
    await page.locator("#wireframe").check();
    await page.waitForTimeout(100);
    assert(difference(clay, await pixels()) > 5000);
    await page.locator("#wireframe").uncheck();
    await page.locator("#cyanotype-filter").check();
    await page.locator("#halftone-filter").check();
    await page.locator("#dot-size").fill("9");
    await page.waitForTimeout(100);
    assert(
      difference(print, await pixels()) > 5000,
      "dot size changes print screen",
    );
    await page.locator("#dot-size").fill("5");
    await page.locator("#settings").click();
    async function scrub(value) {
      await page.locator("#growth").evaluate((e, v) => {
        e.value = String(v);
        e.dispatchEvent(new Event("input"));
      }, value);
      await page.waitForTimeout(150);
      return snapshot();
    }
    const early = await scrub(20),
      middle = await scrub(60);
    assert(early.visible < middle.visible && middle.visible < mature.visible);
    await page.locator("#replay").click();
    await page.waitForTimeout(250);
    const a = await snapshot();
    await page.waitForTimeout(250);
    assert((await snapshot()).time > a.time);
    await page.locator("#pause").click();
    const frozen = await snapshot();
    await page.waitForTimeout(250);
    assert.equal((await snapshot()).time, frozen.time);
    await scrub(100);
    await page.mouse.move(700, 400);
    await page.mouse.down();
    await page.mouse.move(1300, 750);
    await page.mouse.up();
    await page.waitForTimeout(600);
    const camera = (await snapshot()).camera;
    assert(Math.abs(camera[0] - mature.camera[0]) > 5, "camera freely orbits");
    await page.screenshot({ path: path.join(os.tmpdir(), "tree-orbit.png") });
    await page.locator("#reset").click();
    await page.waitForTimeout(700);
    assert(Math.abs((await snapshot()).camera[0] - mature.camera[0]) < 0.1);
    await page.locator("#zoom-in").click();
    await page.locator("#zoom-in").click();
    assert((await snapshot()).distance < mature.distance * 0.7);
    await page.screenshot({ path: path.join(os.tmpdir(), "tree-close.png") });
    await page.locator("#reset").click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator("#reset").click();
    await page.waitForTimeout(300);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.screenshot({
      path: path.join(os.tmpdir(), "cyanotype-v2-mobile.png"),
    });
    assert(
      (await pixels()).filter((v, i) => i % 4 === 0 && v > 100).length > 2000,
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await page.waitForFunction(() => window.treeStudy?.snapshot().visible > 0);
    assert((await snapshot()).paused);
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        mature,
        early: early.visible,
        middle: middle.visible,
        errors,
      }),
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
