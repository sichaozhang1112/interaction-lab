import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { wingShape, wingColor, type ButterflyId } from "./butterfly-species";

import { buildSpider, type SpiderId } from "./spider-species";

export type Species = "butterfly" | "spider";
/** Source-based proportion studies; all markings are geometry or vertex color. */
export function createArthropod(
  kind: Species,
  pose: number,
  butterfly: ButterflyId = "morpho",
  spider: SpiderId = "clavata",
  detail: "full" | "animated" | "flock" | "body" = "full",
) {
  const parts: THREE.BufferGeometry[] = [];
  let wingSide = 0;
  let legTag: [number, number] | null = null;
  const coarse = detail === "flock";
  function tagWing(g: THREE.BufferGeometry) {
    const count = g.getAttribute("position").count;
    g.setAttribute(
      "wingSide",
      new THREE.Float32BufferAttribute(
        new Float32Array(count).fill(wingSide),
        1,
      ),
    );
    const legs = new Float32Array(count * 3);
    if (legTag) {
      const [side, pair] = legTag;
      const uv = g.getAttribute("uv");
      for (let i = 0; i < count; i++) {
        legs[i * 3] = side;
        legs[i * 3 + 1] = pair;
        legs[i * 3 + 2] = uv ? uv.getX(i) : 0;
      }
    }
    g.setAttribute("legData", new THREE.Float32BufferAttribute(legs, 3));
  }
  function add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
    const mesh = g.index ? g.toNonIndexed() : g;
    if (mesh !== g) g.dispose();
    const c = new THREE.Color(color),
      colors = [];
    for (let i = 0; i < mesh.getAttribute("position").count; i++)
      colors.push(c.r, c.g, c.b);
    mesh.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    tagWing(mesh);
    mesh.deleteAttribute("uv");
    parts.push(mesh);
    return mesh;
  }
  function oval(
    p: number[],
    scale: number[],
    color: THREE.ColorRepresentation,
  ) {
    const g = new THREE.SphereGeometry(1, coarse ? 6 : 40, coarse ? 4 : 28);
    g.scale(scale[0], scale[1], scale[2]);
    g.translate(p[0], p[1], p[2]);
    return add(g, color);
  }
  function tube(
    points: THREE.Vector3[],
    radius: number,
    color: THREE.ColorRepresentation,
  ) {
    return add(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points),
        coarse ? 4 : 32,
        radius,
        coarse ? 3 : 7,
        false,
      ),
      color,
    );
  }
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  if (kind === "butterfly") {
    const angle = THREE.MathUtils.degToRad(pose);
    const wingPoint = (x: number, y: number, side: number) =>
      v(
        side * x * Math.cos(angle),
        y,
        Math.sin(angle) * x + 0.1 * Math.sin(x * 1.5),
      );
    // Separate fore/hind wings meet at the thorax, with species-specific outlines.
    for (const side of [-1, 1])
      for (const fore of [false, true]) {
        wingSide = side;
        const rawOutline = wingShape(butterfly, fore);
        const stride =
          detail === "full"
            ? 1
            : coarse
              ? Math.max(1, Math.round(rawOutline.length / 20))
              : 4;
        const outline: { point: THREE.Vector2; index: number }[] = [];
        for (let i = 0; i < rawOutline.length; i += stride) {
          outline.push({ point: rawOutline[i], index: i });
        }
        const center = fore ? v(0.86, 0.63, 0) : v(0.79, -0.57, 0);
        const positions: number[] = [],
          colors: number[] = [],
          indices: number[] = [];
        const rings = coarse ? 4 : detail === "animated" ? 10 : 32,
          n = outline.length;
        for (let r = 0; r <= rings; r++)
          for (let j = 0; j < n; j++) {
            const t = r / rings,
              entry = outline[j],
              p = entry.point;
            const x = THREE.MathUtils.lerp(center.x, p.x, t),
              y = THREE.MathUtils.lerp(center.y, p.y, t);
            const q = wingPoint(x, y, side);
            positions.push(q.x, q.y, q.z);
            const c = wingColor(butterfly, fore, x, y, t, entry.index);
            colors.push(c.r, c.g, c.b);
            if (r < rings) {
              const a = r * n + j,
                b = r * n + ((j + 1) % n);
              indices.push(a, b, a + n, b, b + n, a + n);
            }
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute(
          "position",
          new THREE.Float32BufferAttribute(positions, 3),
        );
        g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
        g.setIndex(indices);
        g.computeVertexNormals();
        const front = g.toNonIndexed();
        tagWing(front);
        parts.push(front);
        g.dispose();
        const rear = front.clone();
        const rp = rear.getAttribute("position");
        for (let i = 0; i < rp.count; i += 3) {
          for (const attr of ["position", "normal", "color"]) {
            const a = rear.getAttribute(attr);
            for (let k = 0; k < 3; k++) {
              const t = a.array[i * 3 + k];
              a.array[i * 3 + k] = a.array[(i + 2) * 3 + k];
              a.array[(i + 2) * 3 + k] = t;
            }
          }
        }
        rear.translate(0, 0, -0.018);
        rear.computeVertexNormals();
        parts.push(rear);
        if (!coarse) {
          for (let j = 8; j < n - 4; j += 11) {
            const p = outline[j].point;
            tube(
              [
                wingPoint(0.15, fore ? 0.3 : 0.05, side),
                wingPoint(
                  (p.x + 0.15) * 0.53,
                  (p.y + (fore ? 0.3 : 0.05)) * 0.53,
                  side,
                ),
                wingPoint(p.x * 0.96, p.y * 0.96, side),
              ],
              butterfly === "monarch"
                ? 0.022
                : butterfly === "white"
                  ? 0.004
                  : 0.009,
              butterfly === "white" ? 0xc8c9ad : 0x174568,
            );
          }
        }
      }
    wingSide = 0;
    oval([0, -0.45, 0.09], [0.13, 0.72, 0.13], 0x18222a);
    oval([0, 0.32, 0.1], [0.2, 0.31, 0.19], 0x253136);
    oval([0, 0.64, 0.1], [0.14, 0.15, 0.13], 0x172027);
    for (const side of [-1, 1]) {
      tube(
        [
          v(side * 0.07, 0.72, 0.13),
          v(side * 0.22, 1.12, 0.17),
          v(side * 0.37, 1.37, 0.18),
        ],
        0.016,
        0x16232a,
      );
      oval([side * 0.37, 1.37, 0.18], [0.035, 0.065, 0.03], 0x17242b);
      // Fold each leg back toward the ventral midline, close to the body.
      for (let i = 0; i < 3; i++) {
        legTag = [side, i];
        tube(
          [
            v(side * 0.1, 0.3 - i * 0.17, 0),
            v(side * 0.19, 0.02 - i * 0.18, -0.12),
            v(side * 0.1, 0.17 - i * 0.18, -0.17),
            v(side * 0.055, 0.1 - i * 0.18, -0.15),
          ],
          0.012,
          0x202b31,
        );
      }
      legTag = null;
    }
  } else {
    buildSpider(spider, pose, { oval, tube, add }, detail !== "body");
  }
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/** Both materials share the animated positions and the original wing markings. */
export function createButterflyMesh(
  geometry: THREE.BufferGeometry,
  bodyMaterial: THREE.MeshPhysicalMaterial,
) {
  const body = new THREE.BufferGeometry();
  const wings = new THREE.BufferGeometry();
  setButterflyGeometry(geometry, body, wings);
  const butterfly = new THREE.Mesh(body, bodyMaterial);
  const wingMesh = new THREE.Mesh(
    wings,
    new THREE.MeshBasicMaterial({
      color: 0x818181,
      vertexColors: true,
    }),
  );
  wingMesh.name = "Butterfly wings";
  butterfly.add(wingMesh);
  // In the meadow the shared vertices move between flowers in world space.
  butterfly.frustumCulled = wingMesh.frustumCulled = false;
  return butterfly;
}

// The visible wings and body share the same animated attributes as the print mask.
export function setButterflyGeometry(
  geometry: THREE.BufferGeometry,
  body: THREE.BufferGeometry,
  wings: THREE.BufferGeometry,
) {
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    body.setAttribute(name, attribute);
    wings.setAttribute(name, attribute);
  }
  const wingSide = geometry.getAttribute("wingSide");
  const bodyIndices: number[] = [];
  const wingIndices: number[] = [];
  // Each non-indexed triangle belongs entirely to a wing (including veins) or the body.
  for (let i = 0; i < wingSide.count; i++) {
    (wingSide.getX(i) === 0 ? bodyIndices : wingIndices).push(i);
  }
  body.setIndex(bodyIndices);
  wings.setIndex(wingIndices);
}
