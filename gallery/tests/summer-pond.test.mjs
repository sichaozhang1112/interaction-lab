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
const { addPondLandscape, createPondCamera } = await vite.ssrLoadModule(
  "/src/pond-landscape.ts",
);
const { createPondWater } = await vite.ssrLoadModule("/src/pond-water.ts");

test("the pond has tall marsh plants at the far waterline and a submerged bed", () => {
  const scene = new THREE.Scene();
  const { bed, clock } = addPondLandscape(scene);
  const { water } = createPondWater();
  scene.add(water);
  scene.updateMatrixWorld(true);
  for (const name of [
    "Farmhouse",
    "Farmhouse terrace",
    "Waterside alder",
    "Broadleaf trees",
    "Poplars",
    "Riparian copse",
    "Riparian poplars",
    "Bank thickets",
    "Hillside grass",
    "Bank seedheads",
    "Bank ferns",
    "Bank boulders",
    "Shore irises",
    "Bank clover",
    "Farmhouse fence",
    "Lakeside bench",
    "Stepping path",
    "Farmhouse yard",
    "Pond landing",
    "Moored rowboat",
    "Shore reeds",
    "Shallow gravel",
    "Cumulus",
  ]) {
    const model = scene.getObjectByName(name);
    assert.ok(model, name);
    const size = new THREE.Box3()
      .setFromObject(model)
      .getSize(new THREE.Vector3());
    assert.ok(Math.min(size.x, size.y, size.z) > 0, name + " occupies space");
  }
  for (const name of [
    "Waterside alder",
    "Broadleaf trees",
    "Poplars",
    "Riparian copse",
    "Riparian poplars",
  ]) {
    const tree = scene.getObjectByName(name);
    tree.traverse((part) => {
      if (part.isMesh) {
        assert.equal(
          part.geometry.userData.foliageMass,
          true,
          name + " uses the meadow woodlandTree geometry",
        );
      }
    });
  }
  const swayingNames = [
    "Waterside alder",
    "Broadleaf trees",
    "Poplars",
    "Riparian copse",
    "Riparian poplars",
    "Bank thickets",
    "Hillside grass",
    "Bank seedheads",
    "Bank ferns",
    "Shore irises",
    "Bank clover",
    "Shore reeds",
    "Arching reed leaves",
    "Far-bank reed plumes",
    "Far-bank cattails",
  ];
  for (const name of swayingNames) {
    const plant = scene.getObjectByName(name);
    plant.traverse((part) => {
      if (!part.isMesh) return;
      assert.equal(
        part.geometry.userData.windTime,
        clock,
        name + " geometry tracks the live wind clock",
      );
      assert.equal(
        part.material.userData.windTime,
        clock,
        name + " material shares the live wind clock",
      );
      assert.ok(
        part.material.userData.windStrength > 0,
        name + " has gentle positive wind sway",
      );
    });
  }
  assert.ok(
    scene.getObjectByName("Far-bank reed plumes").material.userData
      .windStrength <
      scene.getObjectByName("Shore reeds").material.userData.windStrength,
    "tall marsh stalks use gentler bend gain than low shore grass",
  );
  for (const name of [
    "Farmhouse",
    "Farmhouse terrace",
    "Lakeside bench",
    "Farmhouse fence",
  ]) {
    const solid = scene.getObjectByName(name);
    assert.equal(
      solid.material.userData.windTime,
      undefined,
      name + " stays rigid in the breeze",
    );
  }
  let furthestTreeZ = Infinity;
  for (const name of ["Broadleaf trees", "Poplars"]) {
    const box = new THREE.Box3().setFromObject(scene.getObjectByName(name));
    furthestTreeZ = Math.min(furthestTreeZ, box.min.z);
  }
  scene.traverse((part) => {
    if (part.name === "Cumulus") {
      assert.ok(
        part.position.z + part.scale.z < furthestTreeZ + 6,
        "cumulus clouds sit behind the hillside trees",
      );
    }
  });
  scene.traverse((part) => {
    assert.ok(
      !part.geometry?.hasAttribute("petalTint"),
      "meadow flower beds are absent from the pond",
    );
  });
  for (const name of ["Far-bank reed plumes", "Far-bank cattails"]) {
    const stand = scene.getObjectByName(name);
    assert.ok(stand?.isInstancedMesh && stand.count > 0, name);
    stand.geometry.computeBoundingBox();
    const groundRay = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const matrix = new THREE.Matrix4(),
      root = new THREE.Vector3(),
      tip = new THREE.Vector3();
    for (let i = 0; i < stand.count; i++) {
      stand.getMatrixAt(i, matrix);
      root.setFromMatrixPosition(matrix);
      tip.set(0, stand.geometry.boundingBox.max.y, 0).applyMatrix4(matrix);
      assert.ok(
        root.z < -12 && Math.abs(root.y - water.position.y) < 0.65,
        "the new stands occupy the shallow opposite bank",
      );
      if (i % 10 === 0) {
        groundRay.set(new THREE.Vector3(root.x, 8, root.z), down);
        const ground = groundRay.intersectObject(bed, false)[0].point.y;
        assert.ok(
          root.y <= ground && root.y > ground - 0.1,
          "stems meet the sloping mesh at their roots",
        );
      }
      assert.ok(
        tip.y - root.y > 1.4,
        "the upright stalks rise above the existing low grass",
      );
    }
  }
  const down = new THREE.Vector3(0, -1, 0);
  const castDown = (x, z) =>
    new THREE.Raycaster(new THREE.Vector3(x, 8, z), down).intersectObjects(
      [bed, water],
      false,
    )[0].object;
  assert.equal(
    castDown(0, 0),
    water,
    "the fish school swims over a submerged bed",
  );
  const house = scene.getObjectByName("Farmhouse");
  assert.equal(
    castDown(house.position.x, house.position.z),
    bed,
    "the farmhouse stands on dry land",
  );
  assert.equal(
    water.material.uniforms.tDiffuse.value,
    water.getRenderTarget().texture,
    "the reflection comes from the scene camera",
  );
  water.dispose();
});

test("the farmhouse facade is free of wall trellises and potted terrace plants, and the pond has no lily pads or water lilies", () => {
  const scene = new THREE.Scene();
  addPondLandscape(scene);
  scene.updateMatrixWorld(true);

  const terrace = scene.getObjectByName("Farmhouse terrace");
  const tPos = terrace.geometry.getAttribute("position");
  const tCol = terrace.geometry.getAttribute("color");
  const clayColors = [0xc26a47, 0xb15b3b, 0xca7450].map(
    (hex) => new THREE.Color(hex),
  );
  const removedPots = [
    [-2.08, -1.78],
    [-1.62, -1.44],
    [-2.1, -0.82],
    [-1.64, 0.66],
    [-2.12, 2.48],
    [-1.12, 2.52],
    [-0.14, 2.34],
    [0.92, 2.36],
  ];
  const color = new THREE.Color();
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i),
      y = tPos.getY(i),
      z = tPos.getZ(i);
    assert.ok(
      !(
        x > -1.45 &&
        x < -1.31 &&
        y > 0.78 &&
        y < 1.4 &&
        (Math.abs(z + 0.68) < 0.25 || Math.abs(z - 1.88) < 0.25)
      ),
      "no trellis or climbing ivy geometry remains on the front plaster wall",
    );
    color.fromBufferAttribute(tCol, i);
    for (const clay of clayColors) {
      assert.ok(
        Math.abs(color.r - clay.r) +
          Math.abs(color.g - clay.g) +
          Math.abs(color.b - clay.b) >
          0.02,
        "no terracotta potted plant clay vertices remain on the farmhouse terrace",
      );
    }
    if (y > 0.16 && y < 0.52) {
      for (const [px, pz] of removedPots) {
        assert.ok(
          Math.hypot(x - px, z - pz) > 0.1,
          `no potted shrub remains on the terrace at (${px}, ${pz})`,
        );
      }
    }
  }

  assert.equal(scene.getObjectByName("Lily pads"), undefined);
  assert.equal(scene.getObjectByName("Water lilies"), undefined);
});

test("the reference shoreline recedes from the left headland into the right reach", () => {
  const { bed } = addPondLandscape(new THREE.Scene());
  const camera = createPondCamera();
  const ray = new THREE.Raycaster();
  const shoreHeightAt = (u, v) => {
    ray.setFromCamera(new THREE.Vector2(2 * u - 1, 1 - 2 * v), camera);
    return ray.intersectObject(bed, false)[0]?.point.y;
  };
  // Top-origin waterline readings from the reference, with room for small natural undulations.
  for (const [u, v] of [
    [0.025, 0.356],
    [0.12, 0.341],
    [0.3, 0.314],
    [0.5, 0.299],
    [0.975, 0.29],
  ]) {
    assert.ok(
      shoreHeightAt(u, v - 0.012) > 0,
      "exposed bank above the reference edge at " + u,
    );
    assert.ok(
      shoreHeightAt(u, v + 0.012) < 0,
      "open water below the reference edge at " + u,
    );
  }
});

test("each fish entry ships its own textured specimen and identifies its original collection record", async () => {
  const { fishSpecies } = await vite.ssrLoadModule("/src/fish-models.ts");
  assert.ok(new Set(fishSpecies.map((s) => s.scientific)).size >= 3);
  for (const s of fishSpecies) {
    const glb = await readFile(
      new URL("../assets/fish/" + s.id + ".glb", import.meta.url),
    );
    assert.equal(glb.toString("ascii", 0, 4), "glTF");
    const doc = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
    assert.ok(
      doc.asset.extras.source.endsWith(s.source),
      s.name + " matches its source geometry",
    );
    assert.ok(
      doc.materials.some((m) => m.pbrMetallicRoughness.baseColorTexture),
      s.name + " retains its skin map",
    );
  }
});

test("the summer pond mixes all four fish species with distinct palette shaders while keeping plain specimens intact", async () => {
  const { fishSpecies, swimmingFish } = await vite.ssrLoadModule(
    "/src/fish-models.ts",
  );
  const template = new THREE.Group();
  template.add(
    new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial({ color: 0xffffff }),
    ),
  );
  const beat = new THREE.Uniform(0);
  const plain = swimmingFish(template, beat);
  const painted = swimmingFish(template, beat, {
    back: 0xf0e9dc,
    belly: 0xf7f2e7,
    patch: 0xd94726,
    patchStrength: 0.95,
  });
  const plainMat = plain.children[0].material;
  const paintedMat = painted.children[0].material;
  assert.notEqual(
    plainMat.customProgramCacheKey(),
    paintedMat.customProgramCacheKey(),
    "painted pond fish do not collide with the unpatched specimen shader cache",
  );
  const plainShader = {
    uniforms: {},
    vertexShader: "#include <beginnormal_vertex>\n#include <begin_vertex>",
    fragmentShader: "#include <map_fragment>",
  };
  plainMat.onBeforeCompile(plainShader);
  assert.equal(plainShader.fragmentShader, "#include <map_fragment>");

  const paintedShader = {
    uniforms: {},
    vertexShader: "#include <beginnormal_vertex>\n#include <begin_vertex>",
    fragmentShader: "#include <map_fragment>",
  };
  paintedMat.onBeforeCompile(paintedShader);
  assert.match(paintedShader.fragmentShader, /fishBack/);
  assert.equal(paintedShader.uniforms.patchStrength.value, 0.95);

  const pondSource = await readFile(
    new URL("../src/summer-pond.ts", import.meta.url),
    "utf8",
  );
  for (const species of fishSpecies) {
    assert.match(
      pondSource,
      new RegExp(`species:\\s*"${species.id}"`),
      `summer pond includes ${species.id}`,
    );
  }
  const backColors = [...pondSource.matchAll(/back:\s*(0x[0-9a-f]+)/gi)].map(
    (m) => m[1].toLowerCase(),
  );
  assert.equal(
    new Set(backColors).size,
    8,
    "all eight pond fish carry distinct dorsal colorings",
  );
});
