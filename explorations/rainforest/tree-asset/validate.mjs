import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const bytes = await readFile(
  new URL(
    "../../../assets/explorations/rainforest/runtime/models/dream-tree.glb",
    import.meta.url,
  ),
);
assert.equal(bytes.toString("ascii", 0, 4), "glTF");
assert.equal(bytes.readUInt32LE(4), 2);
assert.equal(bytes.readUInt32LE(8), bytes.length);
const jsonLength = bytes.readUInt32LE(12);
const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength));
const binStart = 28 + jsonLength;
assert.equal(gltf.asset.version, "2.0");
assert.equal(gltf.images?.length ?? 0, 0);
assert.equal(gltf.textures?.length ?? 0, 0);
assert.equal(gltf.animations?.length ?? 0, 0);
function values(index) {
  const a = gltf.accessors[index],
    v = gltf.bufferViews[a.bufferView];
  const start = binStart + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const n = a.count * { VEC3: 3, SCALAR: 1 }[a.type];
  return Array.from({ length: n }, (_, i) =>
    a.componentType === 5126
      ? bytes.readFloatLE(start + i * 4)
      : bytes.readUInt32LE(start + i * 4),
  );
}
let triangles = 0,
  vertices = 0,
  degenerate = 0,
  minimumY = Infinity,
  normalError = 0;
const bounds = {
  min: [Infinity, Infinity, Infinity],
  max: [-Infinity, -Infinity, -Infinity],
};
for (const mesh of gltf.meshes)
  for (const primitive of mesh.primitives) {
    const p = values(primitive.attributes.POSITION),
      n = values(primitive.attributes.NORMAL),
      ids = values(primitive.indices);
    vertices += p.length / 3;
    triangles += ids.length / 3;
    assert(p.every(Number.isFinite));
    assert(n.every(Number.isFinite));
    assert(ids.every((i) => Number.isInteger(i) && i >= 0 && i < p.length / 3));
    assert.equal(p.length, n.length);
    assert.equal(ids.length % 3, 0);
    for (let i = 0; i < p.length; i += 3) {
      minimumY = Math.min(minimumY, p[i + 1]);
      normalError = Math.max(
        normalError,
        Math.abs(Math.hypot(...n.slice(i, i + 3)) - 1),
      );
      for (let k = 0; k < 3; k++) {
        bounds.min[k] = Math.min(bounds.min[k], p[i + k]);
        bounds.max[k] = Math.max(bounds.max[k], p[i + k]);
      }
    }
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i] * 3,
        b = ids[i + 1] * 3,
        c = ids[i + 2] * 3;
      const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]],
        v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      const cross = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      if (Math.hypot(...cross) < 1e-10) degenerate++;
    }
  }
const trunkPrimitive = gltf.meshes.find((m) => m.name.startsWith("01_"))
  .primitives[0];
const trunkPositions = values(trunkPrimitive.attributes.POSITION),
  trunkIndices = values(trunkPrimitive.indices);
const unique = new Map(),
  welded = [];
for (let i = 0; i < trunkPositions.length; i += 3) {
  const key = trunkPositions
    .slice(i, i + 3)
    .map((n) => n.toFixed(5))
    .join(",");
  if (!unique.has(key)) unique.set(key, unique.size);
  welded.push(unique.get(key));
}
const parent = Array.from({ length: unique.size }, (_, i) => i);
const root = (i) => {
  while (parent[i] !== i) {
    parent[i] = parent[parent[i]];
    i = parent[i];
  }
  return i;
};
for (let i = 0; i < trunkIndices.length; i += 3) {
  const a = root(welded[trunkIndices[i]]);
  parent[root(welded[trunkIndices[i + 1]])] = a;
  parent[root(welded[trunkIndices[i + 2]])] = a;
}
const woodyComponents = new Set(parent.map((_, i) => root(i))).size;
assert.equal(
  woodyComponents,
  1,
  "The fused trunk/roots/primary branches must form one component",
);
assert(minimumY >= -1e-5);
assert(normalError < 0.002, `Normal error ${normalError}`);
assert.equal(degenerate, 0);
assert(gltf.meshes.every((m) => m.name));
assert(gltf.materials.every((m) => m.name));
const report = {
  format: "glTF 2.0 / GLB",
  meshes: gltf.meshes.length,
  materials: gltf.materials.length,
  vertices,
  triangles,
  degenerateTriangles: degenerate,
  woodyConnectedComponents: woodyComponents,
  maximumNormalError: normalError,
  images: 0,
  textures: 0,
  bytes: bytes.length,
  bounds,
};
await writeFile(
  new URL("./validation.json", import.meta.url),
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report, null, 2));
