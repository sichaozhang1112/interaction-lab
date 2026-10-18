import * as THREE from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { SimplifyModifier } from "three/addons/modifiers/SimplifyModifier.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import { mkdir, writeFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { woodPaths, crowns } from "./skeleton.mjs";
import { writeGLB } from "./write-glb.mjs";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7183;
const random = (a, b) => {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
};
const out = fileURLToPath(
  new URL(
    "../../../assets/explorations/rainforest/runtime/models/",
    import.meta.url,
  ),
);
await mkdir(out, { recursive: true });
const material = new THREE.MeshStandardMaterial({
  color: "#dfdfdd",
  roughness: 1,
  metalness: 0,
});
material.name = "chalk-cool-white";
const leafMaterial = new THREE.MeshStandardMaterial({
  color: "#e8e8e6",
  roughness: 1,
  metalness: 0,
  side: THREE.DoubleSide,
});
leafMaterial.name = "leaf-matte-ivory";
const tree = new THREE.Group();
tree.name = "DreamTree_YUp_Meters";
const leafParts = [],
  twigParts = [];
const sampleGroups = [];
function sampledPath(points, steps = 72) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => V(...p)),
    false,
    "centripetal",
  );
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps,
      f = t * (points.length - 1),
      j = Math.min(points.length - 2, Math.floor(f));
    return {
      p: curve.getPoint(t),
      r: THREE.MathUtils.lerp(points[j][3], points[j + 1][3], f - j),
    };
  });
}
function taperedTube(path, radial = 7) {
  const points = [],
    indices = [];
  for (let i = 0; i < path.length; i++) {
    const t = i / (path.length - 1),
      p = path[i].p;
    const dir = path[Math.min(i + 1, path.length - 1)].p
      .clone()
      .sub(path[Math.max(0, i - 1)].p)
      .normalize();
    const axis = Math.abs(dir.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0);
    const u = axis.cross(dir).normalize(),
      v = dir.clone().cross(u).normalize();
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2 + t * 0.4;
      const q = p
        .clone()
        .addScaledVector(u, Math.cos(a) * path[i].r)
        .addScaledVector(v, Math.sin(a) * path[i].r);
      points.push(q.x, q.y, q.z);
      if (i < path.length - 1) {
        const a0 = i * radial + j,
          b = i * radial + ((j + 1) % radial),
          c = a0 + radial,
          d = b + radial;
        indices.push(a0, c, b, b, c, d);
      }
    }
  }
  // Closed caps.
  for (const end of [0, path.length - 1]) {
    const p = path[end].p,
      center = points.length / 3;
    points.push(p.x, p.y, p.z);
    for (let j = 0; j < radial; j++) {
      const a = end * radial + j,
        b = end * radial + ((j + 1) % radial);
      indices.push(...(end === 0 ? [center, a, b] : [center, b, a]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  for (let i = 0; i < indices.length; i += 3)
    [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
for (const branch of woodPaths) {
  const samples = [];
  sampleGroups.push(samples);
  const path = sampledPath(
    branch.points,
    Math.max(32, branch.points.length * 12),
  );
  for (let i = 0; i < path.length - 1; i++)
    samples.push({
      a: path[i].p,
      b: path[i + 1].p,
      r0: path[i].r,
      r1: path[i + 1].r,
      yscale: 1,
    });
  const start = path.findIndex((p) => p.r < 0.13);
  if (start >= 0)
    twigParts.push(taperedTube(path.slice(Math.max(0, start - 3)), 8));
}
// Buttress roots merge into the trunk. Taller cross-sections form fins rather
// than a ring of round tubes; all roots finish exactly on the ground plane.
for (let j = 0; j < 7; j++) {
  const samples = [];
  sampleGroups.push(samples);
  const a = (j / 7) * Math.PI * 2 + 0.18,
    reach = [2.6, 2.2, 1.85, 2.5, 2.0, 2.45, 2.15][j];
  const c = Math.cos(a),
    s = Math.sin(a);
  const path = sampledPath(
    [
      [c * 0.13, 0.74, s * 0.13, 0.26],
      [c * 0.48, 0.45, s * 0.48, 0.21],
      [c * reach * 0.55, 0.14, s * reach * 0.55, 0.12],
      [c * reach, 0.015, s * reach, 0.018],
    ],
    40,
  );
  for (let i = 0; i < path.length - 1; i++)
    samples.push({
      a: path[i].p,
      b: path[i + 1].p,
      r0: path[i].r,
      r1: path[i + 1].r,
      yscale: 1.75,
    });
}
console.log("Meshing fused trunk, branches and buttresses…");
const resolution = 150,
  bounds = { min: V(-4.4, -0.3, -2.1), size: V(8.8, 11.5, 4.5) };
const mc = new MarchingCubes(resolution, material, false, false, 160000);
mc.isolation = 0;
mc.field.fill(-1);
const step = bounds.size.clone().divideScalar(resolution),
  n = resolution;
// Local capsule rasterization avoids evaluating every branch at every voxel.
for (const group of sampleGroups) {
  const localField = new Float32Array(n * n * n);
  localField.fill(-1);
  for (const seg of group) {
    const pad = Math.max(seg.r0, seg.r1) * seg.yscale + 0.18;
    const min = seg.a
      .clone()
      .min(seg.b)
      .addScalar(-pad)
      .sub(bounds.min)
      .divide(step);
    const max = seg.a
      .clone()
      .max(seg.b)
      .addScalar(pad)
      .sub(bounds.min)
      .divide(step);
    const aa = seg.a.clone();
    aa.y /= seg.yscale;
    const bb = seg.b.clone();
    bb.y /= seg.yscale;
    const ab = bb.clone().sub(aa),
      denom = ab.lengthSq();
    for (
      let z = Math.max(1, Math.floor(min.z));
      z <= Math.min(n - 2, Math.ceil(max.z));
      z++
    )
      for (
        let y = Math.max(1, Math.floor(min.y));
        y <= Math.min(n - 2, Math.ceil(max.y));
        y++
      )
        for (
          let x = Math.max(1, Math.floor(min.x));
          x <= Math.min(n - 2, Math.ceil(max.x));
          x++
        ) {
          const wx = bounds.min.x + x * step.x,
            wy = bounds.min.y + y * step.y,
            wz = bounds.min.z + z * step.z;
          const dx = wx - aa.x,
            dy = wy / seg.yscale - aa.y,
            dz = wz - aa.z;
          const t = Math.max(
            0,
            Math.min(1, (dx * ab.x + dy * ab.y + dz * ab.z) / denom),
          );
          const vx = dx - ab.x * t,
            vy = dy - ab.y * t,
            vz = dz - ab.z * t;
          const r = THREE.MathUtils.lerp(seg.r0, seg.r1, t);
          const angle = Math.atan2(vz, vx);
          const flute =
            1 +
            0.065 * Math.cos(angle * 3 + wy * 0.72) +
            0.03 * Math.sin(angle * 5 - wy * 0.8);
          const value = Math.min(r * flute - Math.hypot(vx, vy, vz), wy);
          const index = x + y * n + z * n * n;
          localField[index] = Math.max(localField[index], value);
        }
  }
  for (let i = 0; i < localField.length; i++) {
    const a = mc.field[i],
      b = localField[i],
      k = 0.085;
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    mc.field[i] = Math.max(a, b) + h * h * k * 0.25;
  }
}
for (let z = 0; z < n; z++)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = x + y * n + z * n * n;
      mc.field[i] = Math.min(mc.field[i], bounds.min.y + y * step.y);
    }
mc.update();
let body = new THREE.BufferGeometry();
const positions = new Float32Array(mc.positionArray.slice(0, mc.count * 3));
for (let i = 0; i < positions.length; i += 3) {
  positions[i] = (positions[i] + 1) * 0.5 * bounds.size.x + bounds.min.x;
  positions[i + 1] = Math.max(
    0,
    (positions[i + 1] + 1) * 0.5 * bounds.size.y + bounds.min.y,
  );
  positions[i + 2] =
    (positions[i + 2] + 1) * 0.5 * bounds.size.z + bounds.min.z;
}
body.setAttribute("position", new THREE.BufferAttribute(positions, 3));
body = mergeVertices(body, 0.00005);
body.computeVertexNormals();
const count = body.attributes.position.count;
console.log(
  `Fused surface: ${count} vertices. Reducing for restrained facets…`,
);
body = new SimplifyModifier().modify(body, Math.floor(count * 0.63));
// Sub-voxel twig tips can form tiny detached islands. The explicit tapered
// twig meshes already cover those tips; retain only the connected woody core.
{
  const p = body.attributes.position,
    indices = Array.from(body.index.array),
    parent = Array.from({ length: p.count }, (_, i) => i);
  const root = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = root(indices[i]);
    parent[root(indices[i + 1])] = a;
    parent[root(indices[i + 2])] = a;
  }
  const counts = new Map();
  for (let i = 0; i < p.count; i++) {
    const r = root(i);
    counts.set(r, (counts.get(r) || 0) + 1);
  }
  const largest = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  const kept = [];
  for (let i = 0; i < indices.length; i += 3)
    if (root(indices[i]) === largest) kept.push(...indices.slice(i, i + 3));
  body.setIndex(kept);
}
body.computeVertexNormals();
// Partial hardening creates gentle planar changes without completely flat shading.
const non = body.toNonIndexed(),
  normals = non.attributes.normal,
  p = non.attributes.position;
for (let i = 0; i < p.count; i += 3) {
  const a = V(p.getX(i), p.getY(i), p.getZ(i)),
    b = V(p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)),
    c = V(p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
  const face = b.sub(a).cross(c.sub(a)).normalize();
  for (let j = 0; j < 3; j++) {
    const old = V(
      normals.getX(i + j),
      normals.getY(i + j),
      normals.getZ(i + j),
    );
    old.lerp(face, 0.42).normalize();
    normals.setXYZ(i + j, old.x, old.y, old.z);
  }
}
body.dispose();
body = non;
const trunk = new THREE.Mesh(body, material);
trunk.name = "01_ContinuousTrunk_Buttresses_BranchUnions";
tree.add(trunk);
mc.geometry.dispose();

function makeLeaf(length, width, variant) {
  // Pointed lobed leaves: a folded polygon with a central ridge and a closed rim.
  const outline =
    variant === 0
      ? [
          [0, 0],
          [-0.22, 0.18],
          [-0.47, 0.35],
          [-0.32, 0.55],
          [-0.19, 0.69],
          [0, 1],
          [0.2, 0.67],
          [0.42, 0.51],
          [0.45, 0.3],
          [0.19, 0.16],
        ]
      : [
          [0, 0],
          [-0.22, 0.2],
          [-0.4, 0.28],
          [-0.48, 0.48],
          [-0.22, 0.69],
          [0, 1],
          [0.22, 0.71],
          [0.45, 0.52],
          [0.32, 0.31],
          [0.21, 0.18],
        ];
  const positions = [],
    indices = [],
    N = outline.length;
  for (let layer = 0; layer < 2; layer++) {
    positions.push(0, length * 0.48, length * 0.055 - layer * 0.004);
    for (const [x, t] of outline)
      positions.push(
        x * width,
        t * length,
        length * (0.055 * Math.sin(t * Math.PI) - 0.1 * t * t) -
          Math.abs(x) * length * 0.08 -
          layer * 0.004,
      );
    const base = layer * (N + 1);
    for (let j = 0; j < N; j++) {
      const a = base + 1 + j,
        b = base + 1 + ((j + 1) % N);
      indices.push(...(layer === 0 ? [base, a, b] : [base, b, a]));
    }
  }
  for (let j = 0; j < N; j++) {
    const a = 1 + j,
      b = 1 + ((j + 1) % N),
      c = a + N + 1,
      d = b + N + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  for (let i = 0; i < indices.length; i += 3)
    [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
const shapeA = makeLeaf(1, 1, 0),
  shapeB = makeLeaf(1, 1, 1);
let leafCount = 0;
for (const [name, cx, cy, cz, rx, rz, density] of crowns) {
  const center = V(cx, cy, cz);
  // Connect orphan canopy satellites back to the closest authored branch tip.
  let anchor = V(...woodPaths[0].points.at(-1)),
    nearest = Infinity;
  for (const branch of woodPaths) {
    const tip = V(...branch.points.at(-1));
    const d = tip.distanceTo(center);
    if (d < nearest) {
      nearest = d;
      anchor = tip;
    }
  }
  if (nearest > 0.08)
    twigParts.push(
      taperedTube(
        sampledPath(
          [
            [...anchor.toArray(), 0.025],
            [
              ...anchor
                .clone()
                .lerp(center, 0.5)
                .add(V(0, 0.1, 0))
                .toArray(),
              0.018,
            ],
            [...center.toArray(), 0.006],
          ],
          10,
        ),
        6,
      ),
    );
  const crownLeaves = [];
  for (let j = 0; j < density; j++) {
    const a = j * 2.399963 + random(-0.18, 0.18),
      r = Math.sqrt((j + 0.5) / density);
    const point = center
      .clone()
      .add(
        V(
          Math.cos(a) * rx * r,
          0.36 * (1 - r * r) - 0.2 * r + random(-0.23, 0.16),
          Math.sin(a) * rz * r,
        ),
      );
    const branchPoint = center
      .clone()
      .lerp(point, 0.66)
      .add(V(0, 0.02, 0));
    const length = random(0.5, 0.76) * (r > 0.7 ? 1.07 : 0.95),
      width = length * random(0.78, 1.02);
    const dir = V(
      Math.cos(a) * (0.3 + r * 0.5),
      -0.24 - r * 0.8,
      Math.sin(a) * (0.3 + r * 0.5),
    ).normalize();
    const normal = V(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
    const right = dir.clone().cross(normal).normalize();
    const corrected = right.clone().cross(dir).normalize();
    const basis = new THREE.Matrix4().makeBasis(right, dir, corrected);
    const matrix = new THREE.Matrix4().compose(
      point,
      new THREE.Quaternion().setFromRotationMatrix(basis),
      V(width, length, length),
    );
    const leaf = (j % 3 ? shapeA : shapeB).clone().applyMatrix4(matrix);
    crownLeaves.push(leaf);
    leafCount++;
    const twig = sampledPath(
      [
        [...center.toArray(), 0.012],
        [...branchPoint.toArray(), 0.008],
        [...point.toArray(), 0.003],
      ],
      6,
    );
    twigParts.push(taperedTube(twig, 5));
  }
  const crownMesh = new THREE.Mesh(mergeGeometries(crownLeaves), leafMaterial);
  crownMesh.name = `Crown_${name}`;
  tree.add(crownMesh);
  crownLeaves.forEach((g) => g.dispose());
}
const twigs = new THREE.Mesh(mergeGeometries(twigParts), material);
twigs.name = "02_TaperedTwigs_Petioles";
tree.add(twigs);
twigParts.forEach((g) => g.dispose());
// Eliminate collapsed triangles at capped tips and the clipped root plane.
// Compact the buffers as well, so unused vertices do not survive the export.
tree.traverse((object) => {
  if (!object.isMesh) return;
  const g = object.geometry,
    p = g.attributes.position,
    n = g.attributes.normal;
  const indices = g.index
    ? Array.from(g.index.array)
    : Array.from({ length: p.count }, (_, i) => i);
  const positions = [],
    normals = [],
    result = [],
    remap = new Map();
  for (let i = 0; i < indices.length; i += 3) {
    const ids = indices.slice(i, i + 3),
      a = V(p.getX(ids[0]), p.getY(ids[0]), p.getZ(ids[0])),
      b = V(p.getX(ids[1]), p.getY(ids[1]), p.getZ(ids[1])),
      c = V(p.getX(ids[2]), p.getY(ids[2]), p.getZ(ids[2]));
    if (b.sub(a).cross(c.sub(a)).length() < 1e-10) continue;
    for (const old of ids) {
      if (!remap.has(old)) {
        remap.set(old, positions.length / 3);
        positions.push(p.getX(old), p.getY(old), p.getZ(old));
        normals.push(n.getX(old), n.getY(old), n.getZ(old));
      }
      result.push(remap.get(old));
    }
  }
  const clean = new THREE.BufferGeometry();
  clean.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  clean.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  clean.setIndex(result);
  object.geometry = clean;
  g.dispose();
});
tree.updateMatrixWorld(true);
const stats = {
  units: "meters",
  upAxis: "Y",
  leafCount,
  meshes: 0,
  vertices: 0,
  triangles: 0,
};
const box = new THREE.Box3().setFromObject(tree);
stats.bounds = {
  min: box.min.toArray(),
  max: box.max.toArray(),
  size: box.getSize(new THREE.Vector3()).toArray(),
};
tree.traverse((obj) => {
  if (!obj.isMesh) return;
  stats.meshes++;
  const p = obj.geometry.attributes.position;
  stats.vertices += p.count;
  stats.triangles += (obj.geometry.index?.count ?? p.count) / 3;
  for (const n of p.array)
    if (!Number.isFinite(n)) throw Error("Nonfinite geometry");
});
await writeGLB(tree, `${out}dream-tree.glb`);
stats.bytes = (await stat(`${out}dream-tree.glb`)).size;
await writeFile(
  new URL("./stats.json", import.meta.url),
  JSON.stringify(stats, null, 2) + "\n",
);
console.log(JSON.stringify(stats, null, 2));
