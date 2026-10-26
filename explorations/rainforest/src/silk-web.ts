import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function silkBuilder() {
  let seed = 271828;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pieces: THREE.BufferGeometry[] = [];
  const strand = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius = 0.006,
    sag = 0,
  ) => {
    const middle = a.clone().lerp(b, 0.5);
    middle.y -= sag * a.distanceTo(b);
    const geometry = new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(a, middle, b),
      3,
      radius,
      3,
      false,
    );
    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(
        new Float32Array(geometry.attributes.position.count * 3).fill(1),
        3,
      ),
    );
    pieces.push(geometry);
  };
  const finish = () => {
    const geometry = mergeGeometries(pieces);
    pieces.forEach((piece) => piece.dispose());
    geometry.computeBoundingSphere();
    return geometry;
  };
  return { random, strand, finish };
}

// Original spatial study after Saraceno's suspended hybrid architectures:
// https://studiotomassaraceno.org/webs-of-at-tentsion/
// Saddle sheets pull from a central opening toward fixed perimeter anchors.
export function createSilkWeb(density: number, tension: number, depth: number) {
  const { random, strand, finish } = silkBuilder();
  const count = 80;
  const rows = Math.round(10 + density / 5);
  const sheets: THREE.Vector3[][][] = [];
  const pull = tension / 100;
  for (let layer = 0; layer < 3; layer++) {
    const grid: THREE.Vector3[][] = [];
    for (let row = 0; row <= rows; row++) {
      grid[row] = [];
      const t = row / rows;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const c = Math.cos(angle),
          s = Math.sin(angle);
        // Square perimeter, soft irregular aperture: long fibres expose the pull.
        const box = 1 / Math.max(Math.abs(c), Math.abs(s));
        const inner = 0.95 + 0.17 * Math.sin(angle * 3 + layer);
        const outer = 2.7 * box;
        const radius = THREE.MathUtils.lerp(inner, outer, Math.pow(t, 0.85));
        const x = c * radius;
        const y = s * radius * 1.04;
        const z =
          ((layer - 1) * depth) / 90 +
          ((x * y) / 5) * (0.35 + pull * 0.8) +
          (Math.sin(angle * 2 + layer) * (1 - t) * depth) / 160;
        const jitter = t === 1 ? 0 : (random() - 0.5) * 0.065;
        const p = new THREE.Vector3(x + jitter - 0.2 * (1 - t), y + jitter, z);
        p.applyAxisAngle(new THREE.Vector3(0, 0, 1), (layer - 1) * 0.09);
        grid[row].push(p);
        if (row > 0)
          strand(
            grid[row - 1][i],
            p,
            i % 10 === 0 ? 0.009 : 0.0045,
            (1 - pull) * 0.075,
          );
        if (i > 0 && random() > 0.14) strand(grid[row][i - 1], p, 0.004);
        if (row > 0 && random() < 0.6)
          strand(grid[row - 1][(i + 1) % count], p, 0.0035);
      }
      strand(grid[row][count - 1], grid[row][0], 0.004);
    }
    sheets.push(grid);
  }
  for (let i = 0; i < 150; i++) {
    const layer = i % 2;
    const index = Math.floor(random() * count);
    const row = Math.floor(random() * (rows + 1));
    strand(
      sheets[layer][row][index],
      sheets[layer + 1][Math.min(rows, row + 2)][(index + 2) % count],
      0.0035,
    );
  }
  return finish();
}

/** A circular woven hoop, nested knotted mesh and three feather pendants. */
export function createDreamcatcher(
  density: number,
  tension: number,
  depth: number,
) {
  const { strand, finish } = silkBuilder();
  const point = (r: number, a: number, z = 0) =>
    new THREE.Vector3(Math.cos(a) * r, 0.9 + Math.sin(a) * r, z);
  const segments = 160;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const b = ((i + 1) / segments) * Math.PI * 2;
    strand(point(1.9, a), point(1.9, b), 0.045);
    // Fine binding spirals around the hoop.
    const wrapped = (angle: number) =>
      point(
        1.9 + Math.cos(angle * 64) * 0.053,
        angle,
        Math.sin(angle * 64) * 0.053,
      );
    strand(wrapped(a), wrapped(b), 0.009);
  }
  const knots = Math.round(10 + density / 10);
  const rounds = 7;
  let previous = Array.from({ length: knots }, (_, i) =>
    point(1.88, (i / knots) * Math.PI * 2),
  );
  for (let round = 1; round <= rounds; round++) {
    const radius = 1.88 * Math.pow(0.72, round);
    const current = Array.from({ length: knots }, (_, i) =>
      point(
        radius,
        ((i + round * 0.5) / knots) * Math.PI * 2,
        (Math.sin((i / knots) * Math.PI * 2) * depth) / 400,
      ),
    );
    for (let i = 0; i < knots; i++) {
      strand(previous[i], current[i], 0.008, (100 - tension) / 900);
      strand(
        previous[(i + 1) % knots],
        current[i],
        0.008,
        (100 - tension) / 900,
      );
    }
    previous = current;
  }
  // Suspension loop.
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2,
      b = ((i + 1) / 48) * Math.PI * 2;
    strand(
      new THREE.Vector3(Math.cos(a) * 0.17, 3.05 + Math.sin(a) * 0.24, 0),
      new THREE.Vector3(Math.cos(b) * 0.17, 3.05 + Math.sin(b) * 0.24, 0),
      0.015,
    );
  }
  for (let pendant = -1; pendant <= 1; pendant++) {
    const x = pendant * 0.95;
    const start = new THREE.Vector3(x, 0.9 - Math.sqrt(1.9 * 1.9 - x * x), 0);
    const tip = new THREE.Vector3(
      x + pendant * 0.1,
      pendant === 0 ? -3.05 : -2.45,
      depth / 400,
    );
    const top = tip.clone().add(new THREE.Vector3(-pendant * 0.15, 1.1, 0));
    strand(start, top, 0.014);
    // Bead binding on each hanging cord.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2,
        b = ((i + 1) / 8) * Math.PI * 2;
      const y = top.y + 0.16;
      strand(
        new THREE.Vector3(x + Math.cos(a) * 0.055, y + Math.sin(a) * 0.08, 0),
        new THREE.Vector3(x + Math.cos(b) * 0.055, y + Math.sin(b) * 0.08, 0),
        0.018,
      );
    }
    strand(top, tip, 0.018);
    for (let i = 1; i < 32; i++) {
      const t = i / 32;
      const stem = top.clone().lerp(tip, t);
      const width = Math.sin(Math.PI * t) * 0.22;
      for (const side of [-1, 1]) {
        const edge = stem
          .clone()
          .add(
            new THREE.Vector3(
              side * width,
              0.16 * (1 - t),
              (Math.sin(t * Math.PI) * side * depth) / 800,
            ),
          );
        strand(stem, edge, 0.009);
        if (i > 1) {
          const pt = (i - 1) / 32;
          const prev = top
            .clone()
            .lerp(tip, pt)
            .add(
              new THREE.Vector3(
                side * Math.sin(Math.PI * pt) * 0.22,
                0.16 * (1 - pt),
                (Math.sin(pt * Math.PI) * side * depth) / 800,
              ),
            );
          strand(prev, edge, 0.006);
        }
      }
    }
  }
  return finish();
}
