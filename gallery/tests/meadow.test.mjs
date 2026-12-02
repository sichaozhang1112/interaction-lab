import assert from "node:assert/strict";
import { after, test } from "node:test";
import * as THREE from "three";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());
const { addMeadowLandscape } = await vite.ssrLoadModule(
  "/src/meadow-landscape.ts",
);
const { createArthropod, createButterflyMesh } = await vite.ssrLoadModule(
  "/src/arthropod-models.ts",
);

test("the meadow has solid scenery and butterflies can land on the modeled blossoms", () => {
  const scene = new THREE.Scene();
  const perches = addMeadowLandscape(scene);
  scene.updateMatrixWorld(true);
  for (const name of [
    "Meadow terrain",
    "Daisies",
    "Cosmos",
    "Meadow grasses",
    "Broadleaf woodland",
    "Poplar woodland",
    "Farmhouses",
    "Cumulus bank 1",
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
      assert.equal(part.material.map, null, name + " is built from geometry");
    });
    assert.ok(models > 0, name);
  }
  assert.ok(
    perches.length >= 18,
    "the flock has a choice of real landing sites",
  );
  const flowers = [
    scene.getObjectByName("Daisies"),
    scene.getObjectByName("Cosmos"),
  ];
  const ray = new THREE.Raycaster(
    undefined,
    new THREE.Vector3(0, -1, 0),
    0,
    0.07,
  );
  for (const perch of perches) {
    ray.ray.origin.fromArray(perch).y += 0.04;
    const [hit] = ray.intersectObjects(flowers);
    assert.ok(
      hit && Math.abs(hit.point.y - perch[1]) < 0.025,
      "the resting point touches a flower",
    );
  }
});

test("single and flock butterflies keep animated wing pigment out of the reflective body material", () => {
  for (const detail of ["animated", "flock"]) {
    const source = createArthropod("butterfly", 0, "morpho", "clavata", detail);
    const shell = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
    const body = createButterflyMesh(source, shell);
    const wings = body.getObjectByName("Butterfly wings");
    assert.equal(body.material, shell);
    assert.ok(
      wings.material.isMeshBasicMaterial && wings.material.vertexColors,
    );
    assert.equal(wings.material.envMap, null);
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
