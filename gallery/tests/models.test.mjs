import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import * as THREE from "three";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
});
after(() => vite.close());

test("tree twigs and tip leaves share continuous hierarchical sway weights", async () => {
  const { GrowingTree, createTreeLeaves } = await vite.ssrLoadModule(
    "/src/growing-tree.ts",
  );
  const tree = new GrowingTree(new THREE.MeshBasicMaterial());
  const growthTime = tree.endTime * 0.808;
  tree.update(growthTime);

  assert.equal(tree.branchSwayAt(0, 1), 0, "trunk stays stationary");
  let twigCount = 0;
  for (let i = 1; i < tree.branches.length; i++) {
    const branch = tree.branches[i];
    const rootSway = tree.branchSwayAt(i, 0);
    const parentSway = tree.branchSwayAt(branch.parent, branch.attachment);
    assert.ok(
      Math.abs(rootSway - parentSway) < 1e-6,
      "child branch root matches parent sway weight at attachment",
    );
    if (branch.level >= 3) {
      twigCount++;
      assert.ok(
        tree.branchSwayAt(i, 1) > rootSway,
        "small twigs gain flexibility toward their tips",
      );
    }
  }
  assert.ok(twigCount > 1000);

  const leaves = createTreeLeaves(
    tree,
    growthTime,
    new THREE.MeshBasicMaterial(),
  );
  const sway = leaves.geometry.getAttribute("treeSway");
  assert.ok(sway.count > 10000, "leaves populate grown branch tips");
  let petioleCount = 0;
  let apexCount = 0;
  for (let i = 0; i < sway.count; i++) {
    if (sway.getY(i) === 0) {
      petioleCount++;
      assert.ok(sway.getX(i) > 0, "leaf petioles inherit twig sway");
    }
    if (sway.getY(i) > 0.9) apexCount++;
  }
  assert.ok(petioleCount > 1000 && apexCount === petioleCount);
});

test("butterfly legs articulate smoothly from anchored hip joints", async () => {
  const { createArthropod } = await vite.ssrLoadModule(
    "/src/arthropod-models.ts",
  );
  const { ButterflyDeformation } = await vite.ssrLoadModule(
    "/src/butterfly-deformation.ts",
  );
  const geometry = createArthropod(
    "butterfly",
    0,
    "morpho",
    "clavata",
    "animated",
  );
  const legData = geometry.getAttribute("legData");
  assert.ok(legData, "butterfly geometry carries legData attribute");

  const restPos = new Float32Array(geometry.getAttribute("position").array);
  const deform = new ButterflyDeformation(geometry);
  deform.apply(18, undefined, { time: 1.2, tuck: 0.8, flap: 0.3 });
  const posA = new Float32Array(geometry.getAttribute("position").array);
  deform.apply(18, undefined, { time: 2.4, tuck: 0.1, flap: 0.3 });
  const posB = new Float32Array(geometry.getAttribute("position").array);

  let hipChecked = 0;
  let maxTipDelta = 0;
  let maxMotionDelta = 0;
  for (let i = 0; i < legData.count; i++) {
    const side = legData.getX(i);
    if (side === 0) continue;
    const u = legData.getZ(i);
    const j = i * 3;
    const dRestA = Math.hypot(
      posA[j] - restPos[j],
      posA[j + 1] - restPos[j + 1],
      posA[j + 2] - restPos[j + 2],
    );
    const dAB = Math.hypot(
      posB[j] - posA[j],
      posB[j + 1] - posA[j + 1],
      posB[j + 2] - posA[j + 2],
    );
    if (u === 0) {
      hipChecked++;
      assert.ok(dRestA < 1e-6, "leg hip stays anchored to thorax");
    } else if (u > 0.8) {
      maxTipDelta = Math.max(maxTipDelta, dRestA);
      maxMotionDelta = Math.max(maxMotionDelta, dAB);
    }
  }
  assert.ok(hipChecked > 0, "hip vertices exist");
  assert.ok(
    maxTipDelta > 0.01 && maxTipDelta < 0.25,
    "leg tips flex subtly relative to rest pose",
  );
  assert.ok(maxMotionDelta > 0.01, "legs move naturally over time and state");

  // Sample one representative tip vertex per leg across time and verify asynchronous trajectories.
  const tipIndex = new Array(6).fill(-1);
  const tipMaxU = new Array(6).fill(-1);
  for (let i = 0; i < legData.count; i++) {
    const side = legData.getX(i);
    if (side === 0) continue;
    const slot = (side < 0 ? 0 : 3) + legData.getY(i);
    const u = legData.getZ(i);
    if (u > tipMaxU[slot]) {
      tipMaxU[slot] = u;
      tipIndex[slot] = i;
    }
  }
  const series = Array.from({ length: 6 }, () => []);
  for (let step = 0; step < 60; step++) {
    const t = step * 0.15;
    deform.apply(18, undefined, { time: t, tuck: 0.4, flap: t * 3 });
    const pos = geometry.getAttribute("position").array;
    for (let slot = 0; slot < 6; slot++) {
      const idx = tipIndex[slot] * 3;
      series[slot].push(pos[idx + 1] - restPos[idx + 1]);
    }
  }
  for (let a = 0; a < 6; a++) {
    for (let b = a + 1; b < 6; b++) {
      const meanA = series[a].reduce((s, v) => s + v, 0) / series[a].length;
      const meanB = series[b].reduce((s, v) => s + v, 0) / series[b].length;
      let cov = 0,
        varA = 0,
        varB = 0;
      for (let k = 0; k < series[a].length; k++) {
        const da = series[a][k] - meanA;
        const db = series[b][k] - meanB;
        cov += da * db;
        varA += da * da;
        varB += db * db;
      }
      const corr = cov / Math.sqrt(varA * varB);
      assert.ok(
        Math.abs(corr) < 0.55,
        `legs ${a} and ${b} move asynchronously (|r|=${Math.abs(corr).toFixed(2)})`,
      );
    }
  }
});

test("switching to any spider species keeps weaving in place with matched spinnerets", async () => {
  const { planOrb } = await vite.ssrLoadModule("/src/orb-construction.ts");
  const { createOrbWeaver } = await vite.ssrLoadModule("/src/orb-weaver.ts");
  const { spiders } = await vite.ssrLoadModule("/src/spider-species.ts");

  const plan = planOrb();
  const rig = createOrbWeaver(plan);
  const bodyGeometry = rig.body.geometry;
  const silk = rig.group.getObjectByName("Attached silk");
  const thread = rig.group.getObjectByName("Silk from spinnerets");

  let t = plan.trips[3].end + 0.5;
  rig.poseAt(t);
  let lastCount = silk.geometry.drawRange.count;
  assert.ok(lastCount > 0);

  for (const species of spiders) {
    rig.setSpecies(species.id);
    assert.equal(
      rig.body.geometry,
      bodyGeometry,
      "body geometry updates in place for all print passes",
    );
    t += 0.35;
    rig.poseAt(t);
    assert.ok(
      silk.geometry.drawRange.count >= lastCount,
      species.id + " preserves and continues weaving the web",
    );
    lastCount = silk.geometry.drawRange.count;
    assert.ok(
      rig.body.geometry.getAttribute("position").count > 100,
      species.id + " builds valid body geometry",
    );
    assert.ok(
      thread.geometry.attributes.position.count > 2,
      species.id + " keeps live spinneret thread geometry",
    );
  }
});

test("oscilloscope uses unified cyanotype background and translucent front casing", async () => {
  const deviceView = await readFile(
    new URL("../src/device-view.ts", import.meta.url),
    "utf8",
  );
  assert.ok(
    !deviceView.includes("cyanotypeTone"),
    "oscilloscope shares the same cyanotype background tone as other devices",
  );
  const oscSource = await readFile(
    new URL("../src/oscilloscope.ts", import.meta.url),
    "utf8",
  );
  assert.ok(
    oscSource.includes("const frontShell = acrylic(") &&
      oscSource.includes("frontShell.opacity"),
    "oscilloscope front bezel uses a more transparent acrylic casing",
  );
});
