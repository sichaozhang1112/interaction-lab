import * as THREE from "three";

export interface CloudShape {
  fullness: number;
  billow: number;
  spread: number;
}

export const defaultCloudShape: CloudShape = {
  fullness: 60,
  billow: 65,
  spread: 50,
};

interface Lobe {
  center: THREE.Vector3;
  radius: THREE.Vector3;
  weight: number;
}

const corners = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
];
// All cubes use the same diagonal, so neighboring cells share their edge cuts.
const tetrahedra = [
  [0, 5, 1, 6],
  [0, 1, 2, 6],
  [0, 2, 3, 6],
  [0, 3, 7, 6],
  [0, 7, 4, 6],
  [0, 4, 5, 6],
];
const edges = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
];

/** A connected cumulus study: overlapping density lobes produce one smooth surface. */
export function createCloudGeometry(
  shape: CloudShape = defaultCloudShape,
): THREE.BufferGeometry {
  if (![shape.fullness, shape.billow, shape.spread].every(Number.isFinite))
    throw new RangeError("Cloud shape parameters must be finite numbers");
  const fullness = THREE.MathUtils.clamp(shape.fullness, 0, 100) / 100;
  const billow = THREE.MathUtils.clamp(shape.billow, 0, 100) / 100;
  const spread = THREE.MathUtils.clamp(shape.spread, 0, 100) / 100;
  const lobes: Lobe[] = [];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.83;
    lobes.push({
      center: new THREE.Vector3(
        x,
        -0.55 + Math.sin(i * 2.7) * 0.13,
        Math.sin(i * 1.9) * 0.33,
      ),
      radius: new THREE.Vector3(1.2, 0.62 + fullness * 0.3, 0.95),
      weight: 0.9,
    });
  }
  for (let i = 0; i < 6; i++) {
    const size = 0.72 + 0.35 * (0.5 + 0.5 * Math.sin(i * 3.1));
    lobes.push({
      center: new THREE.Vector3(
        (i - 2.5) * 0.84,
        -0.12 + billow * (0.35 + Math.sin(i * 1.47) * 0.48),
        Math.cos(i * 2.3) * 0.48,
      ),
      radius: new THREE.Vector3(size, size * (0.55 + billow * 0.7), size * 0.9),
      weight: 0.72 + fullness * 0.45,
    });
  }
  const stretch = 0.78 + spread * 0.7;
  const vertical = 1.15 - spread * 0.25;
  const iso = 0.68;
  function sample(p: THREE.Vector3, gradient?: THREE.Vector3): number {
    gradient?.set(0, 0, 0);
    let density = 0;
    for (const lobe of lobes) {
      const x = (p.x / stretch - lobe.center.x) / lobe.radius.x;
      const y = (p.y / vertical - lobe.center.y) / lobe.radius.y;
      const z = (p.z - lobe.center.z) / lobe.radius.z;
      const d = lobe.weight * Math.exp(-(x * x + y * y + z * z) * 1.9);
      density += d;
      if (gradient) {
        gradient.x -= (d * 3.8 * x) / (lobe.radius.x * stretch);
        gradient.y -= (d * 3.8 * y) / (lobe.radius.y * vertical);
        gradient.z -= (d * 3.8 * z) / lobe.radius.z;
      }
    }
    return density;
  }
  const nx = 64,
    ny = 34,
    nz = 36;
  const min = new THREE.Vector3(-5.4, -2.4, -2.5);
  const step = new THREE.Vector3(10.8 / nx, 5.5 / ny, 5 / nz);
  const grid = new Float32Array((nx + 1) * (ny + 1) * (nz + 1));
  const index = (x: number, y: number, z: number): number =>
    (z * (ny + 1) + y) * (nx + 1) + x;
  const point = new THREE.Vector3();
  for (let z = 0; z <= nz; z++)
    for (let y = 0; y <= ny; y++)
      for (let x = 0; x <= nx; x++) {
        point.set(min.x + x * step.x, min.y + y * step.y, min.z + z * step.z);
        grid[index(x, y, z)] = sample(point);
      }
  const positions: number[] = [],
    normals: number[] = [],
    colors: number[] = [];
  const gradient = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const centroid = new THREE.Vector3();
  function triangle(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
  ): void {
    centroid
      .copy(a)
      .add(b)
      .add(c)
      .multiplyScalar(1 / 3);
    sample(centroid, gradient);
    faceNormal.subVectors(b, a).cross(cross.subVectors(c, a));
    if (faceNormal.lengthSq() < 1e-14) return;
    if (faceNormal.dot(gradient) > 0) [b, c] = [c, b];
    for (const vertex of [a, b, c]) {
      sample(vertex, gradient);
      gradient.negate().normalize();
      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(gradient.x, gradient.y, gradient.z);
      const shade =
        0.85 + 0.1 * THREE.MathUtils.clamp((vertex.y + 1.1) / 2.5, 0, 1);
      colors.push(shade, shade * 0.995, shade * 0.97);
    }
  }
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const values = corners.map(
          ([dx, dy, dz]) => grid[index(x + dx, y + dy, z + dz)],
        );
        if (values.every((v) => v < iso) || values.every((v) => v >= iso))
          continue;
        const vertices = corners.map(
          ([dx, dy, dz]) =>
            new THREE.Vector3(
              min.x + (x + dx) * step.x,
              min.y + (y + dy) * step.y,
              min.z + (z + dz) * step.z,
            ),
        );
        for (const tet of tetrahedra) {
          const cuts: THREE.Vector3[] = [];
          for (const [a, b] of edges) {
            const ai = tet[a],
              bi = tet[b];
            if (values[ai] >= iso === values[bi] >= iso) continue;
            cuts.push(
              vertices[ai]
                .clone()
                .lerp(
                  vertices[bi],
                  (iso - values[ai]) / (values[bi] - values[ai]),
                ),
            );
          }
          if (cuts.length === 3) triangle(cuts[0], cuts[1], cuts[2]);
          if (cuts.length === 4) {
            // Sort the convex section around its normal before choosing a diagonal.
            centroid.set(0, 0, 0);
            cuts.forEach((p) => centroid.add(p));
            centroid.multiplyScalar(0.25);
            sample(centroid, gradient);
            const axis = cuts[0].clone().sub(centroid).normalize();
            const side = gradient.clone().normalize().cross(axis);
            cuts.sort(
              (a, b) =>
                Math.atan2(
                  a.clone().sub(centroid).dot(side),
                  a.clone().sub(centroid).dot(axis),
                ) -
                Math.atan2(
                  b.clone().sub(centroid).dot(side),
                  b.clone().sub(centroid).dot(axis),
                ),
            );
            triangle(cuts[0], cuts[1], cuts[2]);
            triangle(cuts[0], cuts[2], cuts[3]);
          }
        }
      }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
