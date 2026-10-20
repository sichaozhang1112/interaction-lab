import assert from "node:assert/strict";
import * as THREE from "three";
import { createBranches, GrowingTree } from "../src/growing-tree";

const branches = createBranches();
assert.equal(branches.length, 5541);
assert.deepEqual(
  createBranches().map((b) => b.birth),
  branches.map((b) => b.birth),
);
branches.forEach((branch, index) => {
  if (branch.parent < 0) return;
  assert(branch.parent < index);
  const parent = branches[branch.parent];
  assert(branch.birth > parent.birth + parent.duration * branch.attachment);
  assert(
    branch.curve
      .getPointAt(0)
      .distanceTo(parent.curve.getPointAt(branch.attachment)) < 1e-8,
  );
});
const material = new THREE.MeshNormalMaterial();
const tree = new GrowingTree(material);
const trunk = tree.group.children[0] as THREE.Mesh<THREE.BufferGeometry>;
assert.equal(tree.group.children.length, 1);
assert(trunk.geometry.index!.array instanceof Uint32Array);
tree.update(5);
const early = Float32Array.from(trunk.geometry.attributes.position.array);
tree.update(15);
assert.notDeepEqual(trunk.geometry.attributes.position.array, early);
for (const time of [0, 10, 30, tree.endTime, 0, tree.endTime]) {
  tree.update(time);
  tree.group.children.forEach((child) => {
    const mesh = child as THREE.Mesh<THREE.BufferGeometry>;
    assert(
      Array.from(mesh.geometry.attributes.position.array).every(
        Number.isFinite,
      ),
    );
  });
  if (time === 0) assert.equal(tree.visibleBranches, 0);
  if (time === tree.endTime)
    assert.equal(tree.visibleBranches, branches.length);
}
const joins = trunk.geometry.getAttribute("joinVisibility");
assert(joins, "tree surfaces carry parent-junction visibility");
const joinValues = Array.from(joins.array);
assert(joinValues.every((v) => Number.isFinite(v) && v >= -1 && v <= 1));
assert(
  joinValues.some((v) => v < 0),
  "buried branch roots are hidden",
);
assert(
  joinValues.some((v) => v > 0 && v < 1),
  "emerging roots have a soft transition",
);
assert(
  joinValues.filter((v) => v === 1).length > joinValues.length * 0.7,
  "independent outer branches remain visible",
);
for (let i = 0; i < 421 * 97; i++)
  assert.equal(joins.getX(i), 1, "trunk is not indiscriminately hidden");
const positions = trunk.geometry.getAttribute("position");
const normals = trunk.geometry.getAttribute("normal");
const ring = 40,
  sides = 96,
  center = new THREE.Vector3();
for (let j = 0; j < sides; j++)
  center.add(
    new THREE.Vector3().fromBufferAttribute(positions, ring * (sides + 1) + j),
  );
center.divideScalar(sides);
for (let j = 0; j < sides; j++) {
  const index = ring * (sides + 1) + j;
  const radial = new THREE.Vector3()
    .fromBufferAttribute(positions, index)
    .sub(center);
  assert(
    radial.dot(new THREE.Vector3().fromBufferAttribute(normals, index)) > 0,
    "surface normals face outwards",
  );
}
const mature = Float32Array.from(positions.array);
tree.setRelief(0);
tree.update(tree.endTime);
assert.notDeepEqual(
  positions.array,
  mature,
  "bark relief must change real vertices",
);
tree.setRelief(1);
tree.update(0);
tree.update(tree.endTime);
assert.deepEqual(
  positions.array,
  mature,
  "rewind must restore identical mature geometry",
);
assert.notDeepEqual(
  createBranches(419).map((b) => b.birth),
  branches.map((b) => b.birth),
);
tree.dispose();
material.dispose();
console.log(
  "Growing tree: deterministic topology, attachment timing, geometry growth and rewind passed.",
);
