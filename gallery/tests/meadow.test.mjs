import assert from "node:assert/strict";
import { after, test } from "node:test";
import * as THREE from "three";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const { addMeadowLandscape, createMeadowCamera, meadowFlightZ } =
  await vite.ssrLoadModule("/src/meadow-landscape.ts");
const { createArthropod, createButterflyMesh } = await vite.ssrLoadModule(
  "/src/arthropod-models.ts",
);
const { createModelMaterial } = await vite.ssrLoadModule("/src/print-stage.ts");
const { PrintedSky } = await vite.ssrLoadModule("/src/printed-sky.ts");
const { setupTranslucency } = await vite.ssrLoadModule(
  "/src/model-translucency.ts",
);
const { createFlock, stepFlock } = await vite.ssrLoadModule(
  "/src/butterfly-motion.ts",
);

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
