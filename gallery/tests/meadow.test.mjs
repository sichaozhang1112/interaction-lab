import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import * as THREE from "three";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const {
  addMeadowLandscape,
  createMeadowCamera,
  frameMeadowCamera,
  meadowFlightZ,
} = await vite.ssrLoadModule("/src/meadow-landscape.ts");
const { createArthropod, createButterflyMesh } = await vite.ssrLoadModule(
  "/src/arthropod-models.ts",
);
const { createModelMaterial } = await vite.ssrLoadModule("/src/print-stage.ts");
const { PrintedSky } = await vite.ssrLoadModule("/src/printed-sky.ts");
const { setupTranslucency } = await vite.ssrLoadModule(
  "/src/model-translucency.ts",
);
const {
  beginBehavior,
  createFlock,
  createMeadowFlock,
  createMeadowFlockParameters,
  meadowButterflyCount,
  meadowFlockParameters,
  scatterFlock,
  stepFlock,
  wingAngle,
} = await vite.ssrLoadModule("/src/butterfly-motion.ts");
const { butterflies } = await vite.ssrLoadModule("/src/butterfly-species.ts");
const { ButterflyDeformation } = await vite.ssrLoadModule(
  "/src/butterfly-deformation.ts",
);
const {
  applyPrintPreset,
  asciiGlyphRamp,
  capturePrintPreset,
  cyanotypePrintPreset,
  defaultAsciiCellSize,
  meadowEffectModes,
  parseEffectMode,
  webcoreFragmentShader,
} = await vite.ssrLoadModule("/src/meadow-effects.ts");

test("the thinner flower field has natural pigments, one distant farmhouse and reachable blossoms", () => {
  const scene = new THREE.Scene();
  const { restingPoints: perches } = addMeadowLandscape(scene);
  scene.updateMatrixWorld(true);
  const counts = new Map();
  const specimen = createModelMaterial();
  const skyStudy = new PrintedSky();
  for (const name of [
    "Meadow terrain",
    "Daisies",
    "Cosmos",
    "Meadow grasses",
    "Grass seedheads",
    "Distant hedgerows",
    "Broadleaf woodland",
    "Poplar woodland",
    "Farmhouse",
    "Cumulus banks",
    "Sky dome",
  ]) {
    const group = scene.getObjectByName(name);
    assert.ok(group, name);
    let models = 0;
    group.traverse((part) => {
      if (!part.isMesh) return;
      models += part.count ?? 1;
      part.geometry.computeBoundingBox();
      const size = part.geometry.boundingBox.getSize(new THREE.Vector3());
      assert.ok(Math.min(size.x, size.y, size.z) > 0, name + " has depth");
      assert.ok(!part.material.map, name + " is built from geometry");
      if (name === "Sky dome") {
        assert.equal(
          part.material.fragmentShader,
          skyStudy.mesh.material.fragmentShader,
        );
      } else {
        assert.ok(
          part.material.isMeshPhysicalMaterial,
          name + " uses the gallery shell",
        );
        for (const property of [
          "roughness",
          "transmission",
          "thickness",
          "ior",
          "clearcoat",
          "clearcoatRoughness",
        ]) {
          assert.equal(
            part.material[property],
            specimen[property],
            name + " shares the specimen material",
          );
        }
        assert.ok(part.material.color.equals(specimen.color));
        assert.ok(
          part.material.attenuationColor.equals(specimen.attenuationColor),
        );
      }
      if (name !== "Cumulus banks" && name !== "Sky dome") {
        const colors = part.geometry.getAttribute("color");
        assert.ok(
          colors.array.some(
            (r, i) =>
              i % 3 === 0 &&
              Math.abs(r - colors.array[i + 1]) +
                Math.abs(r - colors.array[i + 2]) >
                0.03,
          ),
          name + " has color in the model itself",
        );
      }
    });
    assert.ok(models > 0, name);
    counts.set(name, models);
  }
  assert.equal(counts.get("Daisies") + counts.get("Cosmos"), 1800);
  const house = scene.getObjectByName("Farmhouse");
  assert.equal(counts.get("Farmhouse"), 1);
  assert.ok(
    house.position.x < 0 && house.position.z < -35,
    "the only house is on the far left of the view",
  );
  const roofRay = new THREE.Raycaster(undefined, new THREE.Vector3(0, -1, 0));
  const housePigment = house.geometry.getAttribute("color");
  for (const x of [-0.75, 0, 0.75]) {
    house.localToWorld(roofRay.ray.origin.set(x, 3, 1));
    const [tile] = roofRay.intersectObject(house);
    assert.ok(tile, "the ray reaches the roof");
    const { r, g, b } = new THREE.Color().fromBufferAttribute(
      housePigment,
      tile.face.a,
    );
    assert.ok(
      r > 2 * g && r > 2 * b,
      "both pitches and the ridge carry red pigment",
    );
  }
  assert.ok(
    perches.length >= 18,
    "the flock has a choice of real landing sites",
  );
  const flowers = [
    scene.getObjectByName("Daisies"),
    scene.getObjectByName("Cosmos"),
  ];
  const palette = new Set();
  for (const group of flowers) {
    for (const batch of group.children) {
      const petalMask = batch.geometry.getAttribute("petalTint").array;
      assert.ok(
        petalMask.includes(0) && petalMask.includes(1),
        "only petals receive the blossom pigment",
      );
      const color = new THREE.Color();
      for (let i = 0; i < batch.count; i++) {
        batch.getColorAt(i, color);
        palette.add(color.getHex());
      }
    }
  }
  assert.equal(palette.size, 7);
  const ray = new THREE.Raycaster(
    undefined,
    new THREE.Vector3(0, -1, 0),
    0,
    0.07,
  );
  for (const perch of perches) {
    assert.ok(
      Math.abs(perch[2] - meadowFlightZ) < 8.5,
      "landing sites are in the middle distance",
    );
    ray.ray.origin.fromArray(perch).y += 0.04;
    const [hit] = ray.intersectObjects(flowers);
    assert.ok(
      hit && Math.abs(hit.point.y - perch[1]) < 0.025,
      "the resting point touches a flower",
    );
  }
});

test("the fixed view frames an unobstructed farmhouse beneath the descending tree line", () => {
  const scene = new THREE.Scene();
  addMeadowLandscape(scene);
  const camera = createMeadowCamera();
  camera.updateMatrixWorld();
  scene.updateMatrixWorld(true);
  function frame(point) {
    point.project(camera);
    return new THREE.Vector2((point.x + 1) / 2, (1 - point.y) / 2);
  }

  const house = scene.getObjectByName("Farmhouse");
  const vertices = house.geometry.getAttribute("position");
  const footprint = new THREE.Box2();
  for (let i = 0; i < vertices.count; i++) {
    const point = new THREE.Vector3().fromBufferAttribute(vertices, i);
    footprint.expandByPoint(frame(house.localToWorld(point)));
  }
  const center = footprint.getCenter(new THREE.Vector2());
  const size = footprint.getSize(new THREE.Vector2());
  assert.ok(
    Math.abs(center.x - 0.31) < 0.02 && Math.abs(center.y - 0.625) < 0.02,
  );
  assert.ok(
    size.x > 0.05 && size.x < 0.071 && size.y > 0.033 && size.y < 0.054,
    "the farmhouse reads as a small, low building on the horizon",
  );
  for (const window of [
    new THREE.Vector3(-0.66, 0.91, 2.15),
    new THREE.Vector3(1.34, 0.92, 0),
  ]) {
    const direction = house.localToWorld(window).sub(camera.position);
    const ray = new THREE.Raycaster(
      camera.position,
      direction.clone().normalize(),
      0,
      direction.length() + 0.15,
    );
    assert.equal(
      ray.intersectObjects(scene.children)[0]?.object,
      house,
      "foreground blossoms and trees leave the farmhouse windows visible",
    );
  }

  const matrix = new THREE.Matrix4();
  const nearFlowers = [false, false];
  for (const name of ["Daisies", "Cosmos"]) {
    for (const batch of scene.getObjectByName(name).children) {
      const geo = batch.geometry;
      const petal = new THREE.Vector3().fromBufferAttribute(
        geo.getAttribute("position"),
        geo.getAttribute("petalTint").array.indexOf(1),
      );
      for (let i = 0; i < batch.count; i++) {
        batch.getMatrixAt(i, matrix);
        const point = petal
          .clone()
          .applyMatrix4(matrix)
          .applyMatrix4(batch.matrixWorld);
        if (
          point.z < 9 ||
          new THREE.Vector3().setFromMatrixScale(matrix).x < 0.95
        )
          continue;
        const p = frame(point);
        if (p.y < 0.75 || p.y > 0.96) continue;
        if (p.x > 0 && p.x < 0.13) nearFlowers[0] = true;
        if (p.x > 0.85 && p.x < 1) nearFlowers[1] = true;
      }
    }
  }
  assert.ok(
    nearFlowers.every(Boolean),
    "large near blossoms frame both lower edges",
  );
  let left = 1,
    right = 1;
  for (const name of ["Broadleaf woodland", "Poplar woodland"]) {
    for (const batch of scene.getObjectByName(name).children) {
      batch.geometry.computeBoundingBox();
      const top = batch.geometry.boundingBox.max.y;
      for (let i = 0; i < batch.count; i++) {
        batch.getMatrixAt(i, matrix);
        const p = frame(
          new THREE.Vector3(0, top, 0)
            .applyMatrix4(matrix)
            .applyMatrix4(batch.matrixWorld),
        );
        if (p.x >= 0 && p.x < 0.2) left = Math.min(left, p.y);
        if (p.x >= 0.55 && p.x <= 1) right = Math.min(right, p.y);
      }
    }
  }
  assert.ok(
    left > 0.43 &&
      left < 0.5 &&
      right > 0.55 &&
      right < 0.63 &&
      right - left > 0.1,
    "tall crowns frame the left edge while the distant right hedgerows leave open sky",
  );
});

test("wind sways blossoms while a resting butterfly stays on its flower", () => {
  const scene = new THREE.Scene();
  const field = addMeadowLandscape(scene);
  const sites = field.restingPoints;
  const initial = sites.map((p) => [...p]);
  const agent = createFlock(1, sites);
  agent[0].duration = 5;
  const time =
    scene.getObjectByName("Cosmos").children[0].geometry.userData.windTime;
  assert.equal(
    scene.getObjectByName("Meadow grasses").children[0].geometry.userData
      .windTime,
    time,
  );
  const house = scene.getObjectByName("Farmhouse");
  const fixedHouse = house.position.clone();
  field.update(2);
  assert.equal(time.value, 2);
  assert.ok(sites.some((p, i) => Math.abs(p[0] - initial[i][0]) > 0.05));
  stepFlock(agent, sites, 1 / 60);
  assert.deepEqual(agent[0].position, sites[agent[0].target]);
  assert.ok(house.position.equals(fixedHouse));
  field.update(0);
  assert.deepEqual(sites, initial);

  const flock = createFlock(18, sites);
  let flights = 0,
    flightZ = 0;
  for (let frame = 0; frame < 3600; frame++) {
    field.update(frame / 60);
    stepFlock(flock, sites, 1 / 60);
    for (const butterfly of flock) {
      if (butterfly.state === "flying") {
        flights++;
        flightZ += butterfly.position[2];
      }
    }
  }
  assert.ok(
    flights > 0 && flightZ / flights < -12,
    "the flock keeps flying over the distant flowers after takeoff",
  );
});

test("meadow clouds approach the fixed lens, grow in perspective and recycle only after dissolving", () => {
  const scene = new THREE.Scene();
  const meadow = addMeadowLandscape(scene);
  const camera = createMeadowCamera();
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(
    camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse),
  );
  const banks = scene.getObjectByName("Cumulus banks").children;
  const clock = banks[0].geometry.userData.cloudTime;
  function sample() {
    return banks.map((bank) => {
      bank.updateWorldMatrix(true, false);
      return {
        position: bank.position.clone(),
        density: bank.material.userData.cloudDensity.value,
        inFrame: bank.visible && view.intersectsObject(bank),
      };
    });
  }
  function projectedWidth(bank) {
    bank.updateWorldMatrix(true, false);
    const project = (x) =>
      new THREE.Vector3(x, 0, 0).applyMatrix4(bank.matrixWorld).project(camera)
        .x;
    return Math.abs(project(0.5) - project(-0.5));
  }
  const initial = sample();
  const index = initial.findIndex((bank) => bank.inFrame && bank.density === 1);
  assert.ok(index >= 0);
  const width = projectedWidth(banks[index]);
  meadow.update(4);
  const distance = banks[index].position.z - initial[index].position.z;
  assert.ok(
    distance > 0 && distance < 2.4,
    "a cloud covers a short forward distance in four seconds",
  );
  assert.ok(
    projectedWidth(banks[index]) > width,
    "perspective makes the approaching cloud larger",
  );

  let previous = initial;
  const recycled = new Set();
  let condensing = false,
    dissolving = false;
  for (let second = 4; second <= 720; second += 4) {
    meadow.update(second);
    const current = sample();
    assert.equal(clock.value, second);
    assert.ok(
      current.some((bank) => bank.inFrame && bank.density > 0.2),
      "incoming layers keep the sky populated",
    );
    current.forEach((bank, i) => {
      assert.equal(
        bank.position.x,
        initial[i].position.x,
        "the bank holds its crosswind position",
      );
      assert.equal(
        bank.position.y,
        initial[i].position.y,
        "the bank travels at cloud height",
      );
      const advance = bank.position.z - previous[i].position.z;
      if (advance < 0) {
        assert.equal(previous[i].density, 0);
        assert.equal(
          bank.density,
          0,
          "the recycled cloud starts clear at the far end",
        );
        recycled.add(i);
      } else {
        assert.ok(
          Math.abs(advance - distance) < 1e-8,
          "the wind carries each bank steadily toward the camera",
        );
      }
      const gain = bank.density - previous[i].density;
      assert.ok(
        Math.abs(gain) < 0.12,
        "the bank fades smoothly during formation and dissipation",
      );
      if (gain > 0) condensing = true;
      if (gain < 0) dissolving = true;
    });
    previous = current;
  }
  assert.equal(recycled.size, banks.length);
  assert.ok(condensing && dissolving);
  meadow.update(0);
  assert.equal(clock.value, 0);
  assert.deepEqual(sample(), initial, "the opening sky is reproducible");
});

test("flock and specimen wings carry the same matte pigment on their animated geometry", () => {
  for (const detail of ["animated", "flock"]) {
    const source = createArthropod("butterfly", 0, "morpho", "clavata", detail);
    const shell = createModelMaterial();
    const body = createButterflyMesh(source, shell);
    const wings = body.getObjectByName("Butterfly wings");
    assert.equal(body.material, shell);
    assert.ok(
      wings.material.isMeshBasicMaterial && wings.material.vertexColors,
    );
    assert.equal(wings.material.color.getHex(), 0x818181);
    assert.equal(
      wings.geometry.attributes.position,
      source.attributes.position,
    );
    assert.equal(wings.geometry.attributes.color, source.attributes.color);
    const side = source.getAttribute("wingSide");
    assert.ok(wings.geometry.index.array.every((i) => side.getX(i) !== 0));
    assert.ok(body.geometry.index.array.every((i) => side.getX(i) === 0));
    assert.equal(
      wings.geometry.index.count + body.geometry.index.count,
      side.count,
    );
  }
});

test("instanced plants register their two shells and their pigment at the same world positions", () => {
  const scene = new THREE.Scene();
  const plants = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    createModelMaterial(),
    2,
  );
  plants.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-8, 1, 3));
  plants.setMatrixAt(1, new THREE.Matrix4().makeTranslation(9, 2, -3));
  plants.position.set(4, 0, -12);
  plants.scale.setScalar(1.4);
  scene.add(plants);

  const uniforms = Object.fromEntries(
    [
      "surfaceMask",
      "surfaceAware",
      "surfaceCoverage",
      "surfaceFollow",
      "pigmentMap",
      "pigmentStrength",
      "behindMask",
      "behindPigment",
    ].map((key) => [key, { value: 0 }]),
  );
  uniforms.pigmentStrength.value = 0.52;
  const print = {
    surfaceOpacity: new THREE.Uniform(0.4),
    halftone: { enabled: true, uniforms },
    projectionOutput: { uniforms: { landscapeDepth: { value: null } } },
    cyanotype: { uniforms: { usePigmentValues: { value: false } } },
  };
  const draw = setupTranslucency([{ mesh: plants }], print);
  let target;
  const passes = [];
  const camera = new THREE.PerspectiveCamera();
  draw(
    {
      getDrawingBufferSize: (size) => size.set(640, 360),
      getRenderTarget: () => null,
      setRenderTarget: (next) => {
        target = next;
      },
      render(maskScene) {
        maskScene.updateMatrixWorld(true);
        const mask = maskScene.children[0];
        assert.equal(
          mask.material.uniforms.shellSurface,
          print.surfaceOpacity,
          "translucency adjustments must also affect the deposited pigments",
        );
        assert.equal(mask.instanceMatrix, plants.instanceMatrix);
        assert.equal(mask.count, plants.count);
        assert.ok(mask.matrixWorld.equals(plants.matrixWorld));
        const behind = passes.length !== 0;
        assert.equal(
          uniforms[behind ? "behindMask" : "surfaceMask"].value,
          target.textures[0],
        );
        assert.equal(
          uniforms[behind ? "behindPigment" : "pigmentMap"].value,
          target.textures[1],
        );
        assert.equal(mask.material.uniforms.peel.value, behind);
        assert.equal(
          mask.material.uniforms.peelFront.value,
          behind ? passes[0].depthTexture : null,
        );
        passes.push(target);
        assert.ok(
          target.depthTexture,
          "hidden flowers must not repeatedly expose the same paper",
        );
      },
    },
    camera,
  );
  assert.equal(
    passes.length,
    2,
    "an overlapping plant has a second visible pigment layer",
  );
  assert.notEqual(passes[0].depthTexture, passes[1].depthTexture);
  const rear = scene.children.find(
    (part) => part.material.side === THREE.BackSide,
  );
  assert.equal(rear.instanceMatrix, plants.instanceMatrix);
  scene.updateMatrixWorld(true);
  assert.ok(
    rear.matrixWorld.equals(plants.matrixWorld),
    "shrinking shells must not move the plants toward the batch origin",
  );
  assert.equal(
    print.projectionOutput.uniforms.landscapeDepth.value,
    passes[0].depthTexture,
    "the lens focuses using the same foreground surfaces as the pigment pass",
  );
  assert.equal(target, null);
});

test("world-space meadow butterfly swarm does not shrink its inner shell toward the world origin", async () => {
  const meadowSource = await readFile(
    new URL("../src/meadow.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    meadowSource,
    /stage\.start\(\s*swarm,[\s\S]*?,\s*(?:\/\/[^\n]*\n\s*)?false,\s*merged,\s*\)/,
    "meadow disables inner-shell shrinking for world-space merged butterfly geometry",
  );

  const scene = new THREE.Scene();
  const source = createArthropod("butterfly", 0, "morpho", "clavata", "flock");
  const swarm = createButterflyMesh(source, createModelMaterial());
  scene.add(swarm);

  const uniforms = Object.fromEntries(
    [
      "surfaceMask",
      "surfaceAware",
      "surfaceCoverage",
      "surfaceFollow",
      "pigmentMap",
      "pigmentStrength",
      "behindMask",
      "behindPigment",
    ].map((key) => [key, { value: 0 }]),
  );
  const print = {
    surfaceOpacity: new THREE.Uniform(1),
    halftone: { enabled: false, uniforms },
    projectionOutput: { uniforms: { landscapeDepth: { value: null } } },
    cyanotype: { uniforms: { usePigmentValues: { value: false } } },
  };
  const draw = setupTranslucency(
    [{ mesh: swarm, shrinkInner: false, surfaceGeometry: source }],
    print,
  );
  draw(
    {
      getDrawingBufferSize: (size) => size.set(640, 360),
      getRenderTarget: () => null,
      setRenderTarget: () => {},
      render: () => {},
    },
    new THREE.PerspectiveCamera(),
  );
  const rear = scene.children.find(
    (part) => part !== swarm && part.material?.side === THREE.BackSide,
  );
  assert.ok(rear, "swarm registers a BackSide translucency shell");
  scene.updateMatrixWorld(true);
  assert.ok(
    rear.matrixWorld.equals(swarm.matrixWorld),
    "world-space butterflies keep their rear shell aligned with each body instead of shifting toward (0,0,0)",
  );
});

test("the meadow hosts 36 diverse vivid butterflies with distinct silhouettes", () => {
  const scene = new THREE.Scene();
  const { restingPoints } = addMeadowLandscape(scene);
  assert.ok(
    restingPoints.length >= meadowButterflyCount,
    "the flower field offers at least 36 exposed landing sites",
  );
  assert.equal(meadowButterflyCount, 36);
  const flock = createMeadowFlock(restingPoints);
  assert.equal(flock.length, 36);
  assert.ok(
    flock.filter((a) => a.state === "flying").length >= 24,
    "most of the 36 butterflies start in active flight",
  );
  assert.ok(
    butterflies.length >= 12,
    "at least twelve distinct butterfly species populate the flock",
  );

  const spans = new Set();
  const tails = [];
  let vividCount = 0;
  for (const species of butterflies) {
    const geometry = createArthropod(
      "butterfly",
      0,
      species.id,
      "clavata",
      "flock",
    );
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const size = box.getSize(new THREE.Vector3());
    assert.ok(size.x > 3 && size.y > 2, species.id + " has full wing span");
    spans.add(Math.round(size.x * 10));
    if (box.min.y < -1.9) tails.push(species.id);
    const colors = geometry.getAttribute("color").array;
    let peakChroma = 0;
    for (let i = 0; i < colors.length; i += 3) {
      const mx = Math.max(colors[i], colors[i + 1], colors[i + 2]);
      const mn = Math.min(colors[i], colors[i + 1], colors[i + 2]);
      peakChroma = Math.max(peakChroma, mx - mn);
    }
    if (peakChroma > 0.7) vividCount++;
  }
  assert.ok(
    spans.size >= 6,
    "butterfly species span a wide variety of silhouettes and proportions",
  );
  assert.ok(
    tails.includes("swallowtail") && tails.includes("ulysses"),
    "tailed flock models preserve their hindwing tails",
  );
  assert.ok(
    vividCount >= 10,
    "most butterfly models carry vivid, high-chroma wing markings",
  );

  const template = createArthropod(
    "butterfly",
    0,
    "ulysses",
    "clavata",
    "flock",
  );
  const cloned = template.clone();
  const direct = new ButterflyDeformation(template);
  const inplace = new ButterflyDeformation(cloned);
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(3, 2, -18),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.1, 0.7, 0.2)),
    new THREE.Vector3(0.22, 0.22, 0.22),
  );
  inplace.apply(34, matrix);
  const outP = new Float32Array(direct.vertexCount * 3);
  const outN = new Float32Array(direct.vertexCount * 3);
  direct.applyInto(34, matrix, outP, outN, 0);
  assert.deepEqual(outP, cloned.getAttribute("position").array);
  assert.deepEqual(outN, cloned.getAttribute("normal").array);
});

test("boids rules govern separation, alignment and cohesion across the 36-butterfly flock", () => {
  const anchor = [[0, 0, -20]];
  const openBounds = {
    minX: -50,
    maxX: 50,
    minY: 1,
    maxY: 10,
    minZ: -60,
    maxZ: 20,
  };

  // Separation: two closely spaced flying butterflies steer apart.
  const pair = createFlock(2, anchor);
  for (const b of pair) {
    beginBehavior(b, "flying");
    b.duration = 20;
    b.flightHeight = 4;
  }
  pair[0].position = [-0.45, 4, -20];
  pair[1].position = [0.45, 4, -20];
  pair[0].velocity = [0, 0, -1.6];
  pair[1].velocity = [0, 0, -1.6];
  const sepBefore = Math.abs(pair[1].position[0] - pair[0].position[0]);
  for (let i = 0; i < 30; i++) {
    stepFlock(pair, anchor, 1 / 60, {
      speed: 1,
      minSpeed: 1,
      maxSpeed: 3,
      separation: 2.5,
      alignment: 0,
      cohesion: 0,
      neighborRadius: 6,
      separationRadius: 2.5,
      bounds: openBounds,
    });
  }
  const sepAfter = Math.abs(pair[1].position[0] - pair[0].position[0]);
  assert.ok(sepAfter > sepBefore + 0.5, "close neighbours separate");

  // Alignment: a butterfly surrounded by eastward neighbours turns toward +X.
  const aligned = createFlock(4, anchor);
  for (const b of aligned) {
    beginBehavior(b, "flying");
    b.duration = 20;
    b.flightHeight = 4;
  }
  aligned[0].position = [0, 4, -20];
  aligned[0].velocity = [0, 0, -1.6];
  aligned[1].position = [0, 4, -23.5];
  aligned[2].position = [0, 4, -16.5];
  aligned[3].position = [3.5, 4, -20];
  for (let k = 1; k < 4; k++) aligned[k].velocity = [1.8, 0, 0];
  for (let i = 0; i < 35; i++) {
    stepFlock(aligned, anchor, 1 / 60, {
      speed: 1,
      minSpeed: 1,
      maxSpeed: 3,
      separation: 0,
      alignment: 2.0,
      cohesion: 0,
      neighborRadius: 8,
      separationRadius: 1,
      bounds: openBounds,
    });
  }
  assert.ok(
    aligned[0].velocity[0] > 0.9,
    "alignment turns a butterfly toward its neighbours' heading",
  );

  // Cohesion: a butterfly outside a cluster steers toward the cluster center.
  const grouped = createFlock(4, anchor);
  for (const b of grouped) {
    beginBehavior(b, "flying");
    b.duration = 20;
    b.flightHeight = 4;
  }
  grouped[0].position = [-5, 4, -20];
  grouped[0].velocity = [0, 0, -1.6];
  grouped[1].position = [0, 4, -21];
  grouped[2].position = [0, 4, -19];
  grouped[3].position = [1, 4, -20];
  for (let k = 1; k < 4; k++) grouped[k].velocity = [0, 0, -1.6];
  for (let i = 0; i < 35; i++) {
    stepFlock(grouped, anchor, 1 / 60, {
      speed: 1,
      minSpeed: 1,
      maxSpeed: 3,
      separation: 0,
      alignment: 0,
      cohesion: 2.0,
      neighborRadius: 9,
      separationRadius: 1,
      bounds: openBounds,
    });
  }
  assert.ok(
    grouped[0].velocity[0] > 0.5 && grouped[0].position[0] > -4.8,
    "cohesion draws an outer butterfly toward its group",
  );

  // Full 36-butterfly meadow simulation stays framed and actively flocking.
  const scene = new THREE.Scene();
  const field = addMeadowLandscape(scene);
  const camera = createMeadowCamera();
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const flock = createMeadowFlock(field.restingPoints);
  let visibleSamples = 0;
  let totalSamples = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let minNdcX = Infinity;
  let maxNdcX = -Infinity;
  const floorY = Math.max(0.85, meadowFlockParameters.bounds.minY - 0.25);
  for (let frame = 0; frame < 600; frame++) {
    field.update(frame / 60);
    stepFlock(flock, field.restingPoints, 1 / 60, meadowFlockParameters);
    if (frame % 60 === 0) {
      for (const b of flock) {
        if (b.state !== "flying") continue;
        const speed = Math.hypot(...b.velocity);
        // The floor damps the downward component to 30% on the contact frame.
        const atFloor = b.position[1] === floorY;
        if (atFloor)
          assert.ok(
            b.velocity[1] >= 0,
            "a floor contact turns the butterfly upward",
          );
        const minSpeed =
          meadowFlockParameters.minSpeed * meadowFlockParameters.speed;
        assert.ok(
          speed >= (atFloor ? 0.3 * minSpeed : minSpeed) - 0.05 &&
            speed <=
              meadowFlockParameters.maxSpeed * meadowFlockParameters.speed +
                0.05,
          "cruising boids respect speed bounds, including damping on floor contact",
        );
        minX = Math.min(minX, b.position[0]);
        maxX = Math.max(maxX, b.position[0]);
        minZ = Math.min(minZ, b.position[2]);
        maxZ = Math.max(maxZ, b.position[2]);
        const projected = new THREE.Vector3(...b.position).project(camera);
        minNdcX = Math.min(minNdcX, projected.x);
        maxNdcX = Math.max(maxNdcX, projected.x);
        if (Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1)
          visibleSamples++;
        totalSamples++;
      }
    }
  }
  assert.ok(
    totalSamples > 0 && visibleSamples / totalSamples > 0.95,
    "the 36-butterfly flock stays gracefully inside the meadow frame",
  );
  assert.ok(
    maxX - minX > 45 && maxNdcX - minNdcX > 1.35,
    "the flock disperses broadly from left to right across the frame",
  );
  assert.ok(
    maxZ - minZ > 32 && maxZ > -8 && minZ < -38,
    "the flock disperses deeply from near foreground to far meadow",
  );
});

test("clicking a spot startles surrounding perched and flying butterflies to flee away", () => {
  const scene = new THREE.Scene();
  const field = addMeadowLandscape(scene);
  const camera = createMeadowCamera();
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const flock = createMeadowFlock(field.restingPoints);
  // Place one resting butterfly and one flying butterfly near the click target, and one far away.
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(0, -0.08), camera);
  const { origin, direction } = raycaster.ray;
  const clickPoint = origin.clone().addScaledVector(direction, 38);

  flock[0].state = "waiting";
  flock[0].duration = 10;
  flock[0].age = 0;
  flock[0].position = [
    clickPoint.x + 1.1,
    Math.max(0.2, clickPoint.y - 0.8),
    clickPoint.z,
  ];

  beginBehavior(flock[1], "flying");
  flock[1].position = [clickPoint.x - 1.4, clickPoint.y + 0.6, clickPoint.z];
  flock[1].velocity = [1.5, 0, 0];

  flock[2].state = "waiting";
  flock[2].duration = 10;
  flock[2].age = 0;
  flock[2].position = [clickPoint.x + 16, 0.2, clickPoint.z];

  const rayDist = (pos) =>
    new THREE.Vector3(...pos).sub(origin).cross(direction).length();
  const before = flock.map((b) => rayDist(b.position));
  const speedBeforeClick = Math.hypot(...flock[1].velocity);
  const startled = scatterFlock(
    flock,
    [origin.x, origin.y, origin.z],
    [direction.x, direction.y, direction.z],
  );
  assert.ok(startled >= 2, "nearby butterflies are startled by the click");
  assert.equal(
    flock[0].state,
    "flying",
    "a perched butterfly near the click immediately takes flight",
  );
  assert.equal(
    flock[2].state,
    "waiting",
    "a distant perched butterfly stays undisturbed",
  );
  assert.ok((flock[0].fleeTime ?? 0) > 1 && (flock[1].fleeTime ?? 0) > 1);
  assert.ok(
    Math.hypot(...flock[1].velocity) > 2 * speedBeforeClick,
    "startled butterflies accelerate into an escape burst",
  );
  const startledIds = flock
    .map((b, i) => ((b.fleeTime ?? 0) > 0 ? i : -1))
    .filter((i) => i >= 0);

  for (let frame = 0; frame < 45; frame++) {
    stepFlock(flock, field.restingPoints, 1 / 60, meadowFlockParameters);
  }
  for (const i of startledIds) {
    assert.ok(
      rayDist(flock[i].position) > before[i] + 0.5,
      "every startled butterfly moves away from the clicked ray",
    );
  }
  assert.ok(
    Number.isFinite(wingAngle(flock[0], 0.75)),
    "wing angle remains valid during fleeing flight",
  );

  // After the flee timer expires, startled butterflies settle back into normal boids cruise speeds.
  for (let frame = 0; frame < 180; frame++) {
    stepFlock(flock, field.restingPoints, 1 / 60, meadowFlockParameters);
  }
  assert.equal(flock[0].fleeTime, 0);
  assert.ok(
    Math.hypot(...flock[0].velocity) <=
      meadowFlockParameters.maxSpeed * meadowFlockParameters.speed + 0.05,
  );
});

test("meadow controls expose live boids sliders whose adjustments steer the flock", async () => {
  const html = await readFile(
    new URL("../cyanotype-meadow.html", import.meta.url),
    "utf8",
  );
  assert.match(html, /id="flock-toggle"[\s\S]*aria-controls="flock-control"/);
  assert.match(html, /id="flock-control"/);

  const settings = createMeadowFlockParameters();
  assert.notEqual(settings, meadowFlockParameters);
  assert.notEqual(settings.bounds, meadowFlockParameters.bounds);

  const expected = [
    ["flockSpeed", settings.speed, 2.5],
    ["flockSeparation", settings.separation, 5],
    ["flockAlignment", settings.alignment, 0],
    ["flockCohesion", settings.cohesion, 3],
    ["flockNeighborRadius", settings.neighborRadius, 20],
    ["flockSeparationRadius", settings.separationRadius, 10],
  ];
  for (const [name, initial, selected] of expected) {
    assert.equal(initial, selected, `${name} uses the chosen meadow preset`);
    const tag = html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`, "s"));
    assert.ok(tag, `${name} input exists in cyanotype-meadow.html`);
    const min = Number(tag[0].match(/min="([^"]+)"/)?.[1]);
    const max = Number(tag[0].match(/max="([^"]+)"/)?.[1]);
    assert.ok(
      initial >= min && initial <= max,
      `${name} initial value ${initial} fits within [${min}, ${max}]`,
    );
  }

  // Mutating the live settings instance must not change the exported defaults.
  const originalSpeed = settings.speed;
  settings.speed = 2.1;
  assert.equal(meadowFlockParameters.speed, originalSpeed);

  // Increasing speed accelerates cruising butterflies immediately.
  const anchor = [[0, 0, -20]];
  const pair = createFlock(2, anchor);
  for (const b of pair) {
    beginBehavior(b, "flying");
    b.duration = 20;
    b.flightHeight = 3.2;
  }
  pair[0].position = [-1.4, 3.2, -20];
  pair[1].position = [1.4, 3.2, -20];
  pair[0].velocity = [0, 0, -1.5];
  pair[1].velocity = [0, 0, -1.5];

  // Separation must remain effective even when separationRadius exceeds neighborRadius.
  settings.neighborRadius = 1.5;
  settings.separationRadius = 4.5;
  settings.separation = 3.5;
  settings.alignment = 0;
  settings.cohesion = 0;
  const distBefore = Math.abs(pair[1].position[0] - pair[0].position[0]);
  for (let frame = 0; frame < 30; frame++) {
    stepFlock(pair, anchor, 1 / 60, settings);
  }
  const distAfter = Math.abs(pair[1].position[0] - pair[0].position[0]);
  assert.ok(
    distAfter > distBefore + 0.4,
    "separation radius acts independently of neighbor radius",
  );
  assert.ok(
    Math.hypot(...pair[0].velocity) >=
      settings.minSpeed * settings.speed - 0.05,
    "increased flight speed raises butterfly cruising speed",
  );
});

test("meadow fills the full viewport and stays framed across wide and portrait screens", async () => {
  const artworkCss = await readFile(
    new URL("../src/artwork.css", import.meta.url),
    "utf8",
  );
  const controlsCss = await readFile(
    new URL("../src/meadow-controls.css", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(
    artworkCss,
    /\[data-work="meadow"\]\s+\.stage/,
    "meadow inherits the full-viewport .stage box used by woodland and summer pond",
  );
  assert.doesNotMatch(
    controlsCss,
    /\[data-work="meadow"\]\s+\.stage/,
    "opening meadow controls does not shrink or collapse the full-viewport stage",
  );

  const scene = new THREE.Scene();
  addMeadowLandscape(scene);
  scene.updateMatrixWorld(true);
  const house = scene.getObjectByName("Farmhouse");
  const terrain = scene.getObjectByName("Meadow terrain");
  const camera = createMeadowCamera();
  const ray = new THREE.Raycaster();

  for (const aspect of [
    32 / 9,
    21 / 9,
    16 / 9,
    16 / 10,
    4 / 3,
    1,
    3 / 4,
    9 / 16,
    390 / 844,
  ]) {
    frameMeadowCamera(camera, aspect);
    const center = house.position
      .clone()
      .add(new THREE.Vector3(0, 1.1, 0))
      .project(camera);
    const screenX = (center.x + 1) / 2;
    const screenY = (1 - center.y) / 2;
    assert.ok(
      screenX > 0.18 && screenX < 0.45 && screenY > 0.5 && screenY < 0.82,
      `farmhouse remains balanced in frame at aspect ${aspect.toFixed(2)}`,
    );
    for (const ndcX of [-1, 1]) {
      ray.setFromCamera(new THREE.Vector2(ndcX, -1), camera);
      const hit = ray.intersectObject(terrain, false)[0];
      assert.ok(
        hit,
        `bottom corner hits meadow terrain at aspect ${aspect.toFixed(2)}`,
      );
      const depth = camera.position.z - hit.point.z;
      assert.ok(
        depth >= 4.2,
        `foreground stays inside the planted flower bed at aspect ${aspect.toFixed(2)}`,
      );
      assert.ok(
        Math.abs(hit.point.x / depth) <= 0.72,
        `horizontal edges stay inside the planted grass field at aspect ${aspect.toFixed(2)}`,
      );
    }
  }
});

test("meadow exposes BSOD, dense light-ground ASCII and cyanotype modes with clean preset round-trip", async () => {
  const html = await readFile(
    new URL("../cyanotype-meadow.html", import.meta.url),
    "utf8",
  );
  assert.match(html, /id="effect-bar"/);
  assert.match(
    html,
    /id="effects-toggle"[\s\S]*aria-controls="effects-control"/,
  );
  assert.doesNotMatch(
    html,
    /data-effect="melt"/,
    "melt mode has been removed from the switcher",
  );
  assert.doesNotMatch(
    html,
    /data-effect="dome"/,
    "sky dome mode has been removed from the switcher",
  );
  for (const mode of meadowEffectModes) {
    assert.match(
      html,
      new RegExp(`data-effect="${mode.id}"`),
      `effect switcher exposes ${mode.id}`,
    );
    assert.equal(parseEffectMode(mode.id.toUpperCase()), mode.id);
  }
  assert.equal(parseEffectMode("melt"), null);
  assert.equal(parseEffectMode("dome"), null);
  assert.equal(parseEffectMode("unknown"), null);
  assert.equal(parseEffectMode(null), null);
  assert.ok(
    defaultAsciiCellSize <= 7,
    "ASCII mode uses a dense character grid by default",
  );
  assert.ok(
    asciiGlyphRamp.length >= 12 && asciiGlyphRamp[0] === " ",
    "ASCII ramp begins with blank space for dark cells and covers multiple tonal steps",
  );

  // Verify shader covers text-free BSOD dither and dense light-ground ASCII without removed modes.
  assert.match(webcoreFragmentShader, /sampleSkyMasks/);
  assert.match(webcoreFragmentShader, /renderBsod/);
  assert.match(webcoreFragmentShader, /renderAscii/);
  assert.match(webcoreFragmentShader, /paperBg/);
  assert.match(webcoreFragmentShader, /asciiMap/);
  assert.doesNotMatch(webcoreFragmentShader, /renderSkyDome/);
  assert.doesNotMatch(webcoreFragmentShader, /bsodMap/);
  assert.doesNotMatch(webcoreFragmentShader, /domeMap/);

  // Applying cyanotype and restoring the captured daylight snapshot must leave no residual drift.
  const mockStage = {
    print: {
      naturalSky: { value: true },
      cyanotypeTone: { value: 0.36 },
      paperTextureStrength: { value: 0 },
      backgroundRatio: { value: 0.68 },
      surfaceOpacity: { value: 1 },
      halftone: {
        uniforms: {
          screenEnabled: { value: false },
          dotSize: { value: 3 },
          toneStrength: { value: 1.45 },
          colorOffset: { value: 0.52 },
          pigmentStrength: { value: 0.92 },
        },
      },
      projectionOutput: {
        uniforms: {
          filmGradeStrength: { value: 0.66 },
          saturation: { value: 1.61 },
          filmWarmth: { value: 0.09 },
          filmContrast: { value: 0.22 },
          filmGrainStrength: { value: 0.47 },
        },
      },
      highlightGlow: { strength: 0.44 },
    },
  };
  const daylight = capturePrintPreset(mockStage);
  applyPrintPreset(mockStage, cyanotypePrintPreset);
  assert.equal(mockStage.print.naturalSky.value, false);
  assert.equal(mockStage.print.cyanotypeTone.value, 1);
  assert.equal(mockStage.print.halftone.uniforms.screenEnabled.value, true);
  assert.equal(mockStage.print.halftone.uniforms.pigmentStrength.value, 0);

  applyPrintPreset(mockStage, daylight);
  assert.deepEqual(capturePrintPreset(mockStage), daylight);
});
