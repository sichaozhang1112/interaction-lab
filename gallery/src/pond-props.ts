import * as T from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { blade, mergeParts, tint } from "./meadow-landscape";

const noise = new ImprovedNoise();

function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  const g = new T.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  return tint(g.translate(x, y, z), color);
}

// Sculpted multi-lobe shrub matching the meadow woodlandTree crown language.
export function bankShrub(seedOffset = 0) {
  const parts: T.BufferGeometry[] = [];
  const shade = new T.Color(0x283f37);
  const leaf = new T.Color(0x6d8458);
  const color = new T.Color();

  function lobe(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    index: number,
    detail: 0 | 1,
  ) {
    const g = new T.IcosahedronGeometry(1, detail);
    const pos = g.getAttribute("position");
    const colors = new Float32Array(pos.count * 3);
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j);
      const y = pos.getY(j);
      const z = pos.getZ(j);
      const grain = noise.noise(
        x * 2.5 + index + seedOffset,
        y * 2.3,
        z * 2.7 - seedOffset,
      );
      const bump = 1 + 0.28 * grain;
      pos.setXYZ(j, cx + x * rx * bump, cy + y * ry * bump, cz + z * rz * bump);
      color.lerpColors(
        shade,
        leaf,
        T.MathUtils.clamp(
          0.16 + 0.42 * y - 0.16 * x + 0.26 * cy + 0.48 * grain,
          0,
          1,
        ),
      );
      color.toArray(colors, j * 3);
    }
    g.computeVertexNormals();
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }

  for (let i = 0; i < 7; i++) {
    const angle = i * 2.39996 + seedOffset;
    const ring = i === 0 ? 0 : 0.28 + 0.16 * ((i % 3) / 2);
    const cx = Math.cos(angle) * ring * 1.18;
    const cz = Math.sin(angle) * ring * 0.92;
    const r = i === 0 ? 0.34 : 0.21 + 0.06 * Math.cos(i * 2.1 + seedOffset);
    const ry = r * (i === 0 ? 0.96 : 0.78 + 0.14 * Math.sin(i * 3.1));
    const cy = ry * 0.72 + (i === 0 ? 0.12 : 0.02);
    lobe(cx, cy, cz, r * 1.08, ry, r, i * 3, 1);

    for (let k = 0; k < 5; k++) {
      const az = k * 2.39996 + i * 1.4;
      const up = 0.05 + 0.78 * ((k + 0.5) / 5);
      const spread = Math.sqrt(Math.max(0, 1 - up * up));
      const sr = r * (0.24 + 0.09 * Math.cos(k * 3.7 + i));
      lobe(
        cx + spread * Math.cos(az) * r * 1.02,
        cy + up * ry * 0.98,
        cz + spread * Math.sin(az) * r * 0.98,
        sr,
        sr * 0.9,
        sr,
        i * 11 + k + 40,
        0,
      );
    }
  }
  return mergeParts(parts);
}

// Weathered mossy fieldstone boulder for grassy slopes and shallow water edges.
export function fieldstone(seedOffset = 0) {
  const g = new T.IcosahedronGeometry(1, 2);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const broad = noise.noise(x * 1.15 + seedOffset, y * 1.2, z * 1.15);
    const crag = noise.noise(x * 3.1 - seedOffset, y * 2.8, z * 3.2);
    const flatBottom = y < -0.25 ? 0.62 : 1;
    const r = 1 + 0.26 * broad + 0.09 * crag;
    pos.setXYZ(i, x * r * 1.28, y * r * 0.68 * flatBottom, z * r * 0.96);
  }
  g.computeVertexNormals();
  const nrm = g.getAttribute("normal");
  const colors = new Float32Array(pos.count * 3);
  const dark = new T.Color(0x52544b);
  const stone = new T.Color(0x959283);
  const moss = new T.Color(0x637846);
  const c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = nrm.getY(i);
    const speckle = noise.noise(x * 4.2 + seedOffset, y * 4.2, z * 4.2);
    c.lerpColors(
      dark,
      stone,
      T.MathUtils.clamp(0.45 + 0.42 * ny + 0.28 * speckle, 0, 1),
    );
    const mossAmount =
      T.MathUtils.smoothstep(ny, 0.42, 0.88) *
      T.MathUtils.smoothstep(speckle, -0.15, 0.45) *
      0.72;
    c.lerp(moss, mossAmount);
    c.toArray(colors, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  return g;
}

// Golden summer grass seedhead modeled in the same style as the meadow ears.
export function grassSeedhead() {
  const parts = [blade(1.18, 0.011, 0.14, 0x898a5b)];
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 0.78 + i * 0.045;
    parts.push(
      blade(0.15, 0.02, 0.055, i % 3 ? 0xd2be87 : 0xb39f68)
        .rotateZ(side * 0.46)
        .rotateY(i * 0.55)
        .translate(0, y, 0.14 * (y / 1.18) ** 2),
    );
  }
  return mergeParts(parts);
}

// Radiating woodland fern rosette for shaded slopes under the alder and rocks.
export function fernRosette() {
  const parts: T.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + (i % 2) * 0.18;
    const len = 0.72 + 0.18 * (i % 3);
    const bend = 0.56 + 0.14 * ((i + 1) % 2);
    const frondParts: T.BufferGeometry[] = [blade(len, 0.018, bend, 0x4c6838)];
    for (let p = 0; p < 7; p++) {
      const t = 0.22 + (p / 6) * 0.68;
      const y = t * len;
      const z = bend * t * t;
      const span = 0.145 * Math.sin(Math.PI * t) ** 0.7 + 0.03;
      const tone = p % 2 ? 0x5d7d43 : 0x739051;
      for (const side of [-1, 1]) {
        frondParts.push(
          blade(span, 0.016, 0.03, tone)
            .rotateZ(side * (1.22 - 0.18 * t))
            .rotateX(0.32 * t)
            .translate(0, y, z),
        );
      }
    }
    const frond = mergeParts(frondParts);
    frond.rotateX(0.38 + (i % 2) * 0.14).rotateY(angle);
    parts.push(frond);
  }
  return mergeParts(parts);
}

// Restrained clump of yellow flag iris (no petalTint attribute).
export function shoreIris() {
  const parts: T.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const h = 0.68 + 0.22 * (i % 3);
    parts.push(
      blade(h, 0.03, 0.16 + 0.08 * (i % 2), i % 2 ? 0x506e3f : 0x67834c)
        .rotateX(0.08 + 0.09 * (i % 3))
        .rotateY(i * 2.4)
        .translate(Math.cos(i * 2.4) * 0.05, 0, Math.sin(i * 2.4) * 0.05),
    );
  }
  for (let s = 0; s < 3; s++) {
    const h = 0.78 + 0.16 * s;
    const ox = Math.cos(s * 2.2 + 0.4) * 0.11;
    const oz = Math.sin(s * 2.2 + 0.4) * 0.11;
    parts.push(
      tint(
        new T.CylinderGeometry(0.009, 0.014, h, 5).translate(ox, h * 0.5, oz),
        0x5a7342,
      ),
    );
    parts.push(
      tint(
        new T.IcosahedronGeometry(0.036, 0)
          .scale(1, 0.8, 1)
          .translate(ox, h + 0.015, oz),
        0xcf9b2c,
      ),
    );
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + s * 0.9;
      parts.push(
        blade(0.125, 0.034, 0.068, 0xe4c556)
          .rotateX(1.02)
          .rotateY(a)
          .translate(ox, h + 0.02, oz),
      );
      parts.push(
        blade(0.085, 0.022, 0.02, 0xeed678)
          .rotateX(0.32)
          .rotateY(a + Math.PI / 3)
          .translate(ox, h + 0.03, oz),
      );
    }
  }
  return mergeParts(parts);
}

// Tiny cream-and-straw wild clover cluster tucked loosely into hillside grass.
export function cloverTuft() {
  const parts: T.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.65 + 0.3;
    const r = 0.07 + 0.06 * (i % 2);
    const h = 0.24 + 0.11 * (i % 3);
    const ox = Math.cos(a) * r;
    const oz = Math.sin(a) * r;
    parts.push(
      tint(
        new T.CylinderGeometry(0.006, 0.008, h, 4).translate(ox, h * 0.5, oz),
        0x5e7644,
      ),
      tint(
        new T.IcosahedronGeometry(0.038 + 0.008 * (i % 2), 0)
          .scale(1.1, 0.72, 1.1)
          .translate(ox, h + 0.012, oz),
        i === 3 ? 0xe5cf7a : 0xeee9d8,
      ),
    );
  }
  return mergeParts(parts);
}

// Rustic split-rail wooden fence following sampled ground heights.
export function splitRailFence(
  posts: Array<[number, number]>,
  heightAt: (x: number, z: number) => number,
) {
  const parts: T.BufferGeometry[] = [];
  const postWood = [0x877661, 0x7b6b57, 0x94836d];
  const railWood = [0xa19078, 0x918069];

  const tops: T.Vector3[] = [];
  for (let i = 0; i < posts.length; i++) {
    const [x, z] = posts[i];
    const y = heightAt(x, z);
    const h = 1.24 + 0.1 * Math.sin(i * 2.7);
    const tiltX = 0.032 * Math.sin(i * 3.9);
    const tiltZ = 0.038 * Math.cos(i * 2.3);
    const post = new T.CylinderGeometry(0.072, 0.09, h + 0.32, 6);
    post.rotateX(tiltX);
    post.rotateZ(tiltZ);
    post.translate(x, y + (h - 0.32) * 0.5, z);
    parts.push(tint(post, postWood[i % postWood.length]));
    tops.push(new T.Vector3(x, y + h, z));
  }

  const up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < tops.length - 1; i++) {
    const a = tops[i];
    const b = tops[i + 1];
    for (let r = 0; r < 2; r++) {
      const drop = r === 0 ? 0.24 : 0.64;
      const start = a.clone().setY(a.y - drop + 0.025 * Math.sin(i * 4.1 + r));
      const end = b.clone().setY(b.y - drop + 0.025 * Math.cos(i * 3.3 - r));
      const span = end.clone().sub(start);
      const length = span.length() + 0.14;
      const rail = new T.BoxGeometry(0.084, length, 0.112);
      rail.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(up, span.clone().normalize()),
      );
      const mid = start.lerp(end, 0.5);
      rail.translate(mid.x, mid.y, mid.z);
      parts.push(tint(rail, railWood[(i + r) % railWood.length]));
    }
  }
  return mergeParts(parts);
}

// Simple weathered timber bench facing +Z.
export function woodenBench() {
  const dark = 0x755e46;
  const slat = 0xa78b6a;
  const highlight = 0xb79c7a;
  const parts: T.BufferGeometry[] = [];
  for (const sx of [-0.72, 0.72]) {
    parts.push(
      box(sx, 0.14, 0.21, 0.08, 0.72, 0.08, dark),
      box(sx, 0.14, -0.21, 0.08, 0.72, 0.08, dark),
      box(sx, 0.44, 0, 0.07, 0.07, 0.5, dark),
      box(sx, 0.19, 0, 0.06, 0.06, 0.42, dark),
      box(sx, 0.72, -0.27, 0.07, 0.58, 0.07, dark, -0.18),
    );
  }
  parts.push(box(0, 0.19, -0.16, 1.44, 0.06, 0.06, dark));
  for (let i = 0; i < 3; i++) {
    parts.push(
      box(
        0,
        0.5,
        -0.16 + i * 0.16,
        1.88,
        0.052,
        0.13,
        i === 1 ? highlight : slat,
      ),
    );
  }
  parts.push(
    box(0, 0.76, -0.26, 1.86, 0.11, 0.044, slat, -0.18),
    box(0, 0.92, -0.29, 1.86, 0.12, 0.044, highlight, -0.18),
  );
  return mergeParts(parts);
}

// Short weathered wooden pond landing extending toward +Z with mossy mooring posts.
export function pondLanding() {
  const piling = 0x6c5b49;
  const mossPiling = 0x62674a;
  const beam = 0x7c6a56;
  const planks = [0xa18e73, 0x948168, 0xac997d, 0x8a7860];
  const parts: T.BufferGeometry[] = [];
  const deckY = 0.34;

  for (const sx of [-0.84, 0.84]) {
    parts.push(box(sx, deckY - 0.08, 1.85, 0.14, 0.14, 4.0, beam));
    for (const pz of [0.25, 1.9, 3.55]) {
      const tall = pz > 3.1 ? 0.72 : 0.08;
      const top = deckY + tall;
      const h = top + 1.35;
      const post = new T.CylinderGeometry(0.1, 0.118, h, 7);
      post.translate(sx * 1.07, top - h * 0.5, pz);
      parts.push(tint(post, pz > 3.1 ? piling : mossPiling));
      if (pz > 3.1 && sx > 0) {
        for (let c = 0; c < 3; c++) {
          const coil = new T.TorusGeometry(0.12, 0.023, 5, 10);
          coil.rotateX(Math.PI / 2 + 0.05 * (c - 1));
          coil.translate(sx * 1.07, deckY + 0.3 + c * 0.04, pz);
          parts.push(tint(coil, 0xc4b188));
        }
      }
    }
  }
  const plankCount = 14;
  for (let i = 0; i < plankCount; i++) {
    const z = 0.06 + i * 0.285;
    const jitterX = 0.03 * Math.sin(i * 3.7);
    const tilt = 0.015 * Math.cos(i * 2.9);
    const width = 2.15 + 0.06 * Math.sin(i * 4.3);
    parts.push(
      box(
        jitterX,
        deckY + 0.01 * Math.sin(i * 5.1),
        z,
        width,
        0.075,
        0.24,
        planks[i % planks.length],
        0,
        tilt,
        0,
      ),
    );
  }
  return mergeParts(parts);
}

// Small flat-bottomed weathered wooden skiff moored along the pond edge.
export function woodenSkiff() {
  const hullOuter = 0x8e7255;
  const hullInner = 0x6f5841;
  const gunwale = 0xbda98a;
  const seat = 0xb39d7d;
  const parts: T.BufferGeometry[] = [];
  const length = 2.95;
  const segs = 8;

  const widthAt = (t: number) => {
    const u = t * 2 - 1;
    return 0.54 * Math.pow(Math.max(0.08, 1 - u * u * 0.88), 0.72);
  };
  const sheerAt = (t: number) => {
    const u = t * 2 - 1;
    return 0.26 + 0.14 * u * u;
  };
  const keelAt = (t: number) => {
    const u = t * 2 - 1;
    return -0.05 + 0.11 * Math.pow(Math.abs(u), 2.4);
  };

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const z0 = (t0 - 0.5) * length;
    const z1 = (t1 - 0.5) * length;
    const zm = (z0 + z1) * 0.5;
    const dz = z1 - z0 + 0.015;
    const w0 = widthAt(t0);
    const w1 = widthAt(t1);
    const wm = (w0 + w1) * 0.5;
    const yBot = keelAt(tm);
    const yTop = sheerAt(tm);
    const h = yTop - yBot;
    const yaw = Math.atan2(w1 - w0, z1 - z0);
    const sideLen = Math.hypot(w1 - w0, z1 - z0) + 0.025;

    // Floor plank segment
    parts.push(box(0, yBot, zm, wm * 1.52, 0.048, dz, hullInner));
    for (const side of [-1, 1]) {
      const flare = side * 0.22;
      const sx = side * wm * 0.88;
      const plank = new T.BoxGeometry(0.052, h, sideLen)
        .rotateZ(-flare)
        .rotateY(side * yaw)
        .translate(sx, (yBot + yTop) * 0.5, zm);
      parts.push(
        tint(plank, hullOuter),
        box(
          side * (wm * 0.88 + h * 0.11),
          yTop,
          zm,
          0.075,
          0.055,
          sideLen,
          gunwale,
          0,
          side * yaw,
          0,
        ),
      );
    }
  }
  // Stern transom and bow block
  parts.push(
    box(0, 0.18, -length * 0.49, 0.42, 0.34, 0.07, hullOuter),
    box(0, 0.22, length * 0.49, 0.18, 0.34, 0.12, gunwale),
  );
  // Three bench thwarts
  for (const [tz, w] of [
    [-0.95, 0.82],
    [0.02, 1.02],
    [0.88, 0.74],
  ]) {
    parts.push(box(0, 0.22, tz, w, 0.048, 0.26, seat));
  }
  // Single oar resting diagonally inside
  parts.push(
    tint(
      new T.CylinderGeometry(0.02, 0.024, 1.85, 6)
        .rotateX(Math.PI / 2)
        .rotateY(0.14)
        .translate(-0.08, 0.27, -0.05),
      0x9d8462,
    ),
    box(0.06, 0.27, 0.88, 0.13, 0.026, 0.44, 0x947b59, 0, 0.14, 0),
  );
  return mergeParts(parts);
}

// Neat stacked firewood rack with a narrow pitched timber shelter.
export function firewoodRack() {
  const parts: T.BufferGeometry[] = [];
  const frame = 0x745f49;
  const roof = 0x927f67;
  for (const sx of [-0.92, 0.92]) {
    parts.push(
      box(sx, 0.52, -0.26, 0.08, 1.44, 0.08, frame),
      box(sx, 0.46, 0.26, 0.08, 1.32, 0.08, frame),
      box(sx, 0.1, 0, 0.07, 0.07, 0.56, frame),
    );
  }
  parts.push(box(0, 1.2, 0, 2.08, 0.07, 0.78, roof, 0.14));
  const bark = [0x785e46, 0x6a533d, 0x856a4f];
  const cut = [0xd6be92, 0xcab184, 0xdec89e];
  for (let row = 0; row < 5; row++) {
    const count = 9 - (row % 2);
    for (let col = 0; col < count; col++) {
      const r = 0.074 + 0.014 * Math.sin(row * 5 + col * 3);
      const x = -0.76 + (col + (row % 2) * 0.45) * 0.186;
      const y = 0.18 + row * 0.148;
      const len = 0.5 + 0.06 * Math.cos(col * 4.1 + row);
      const log = new T.CylinderGeometry(r, r * 1.04, len, 6);
      log.rotateX(Math.PI / 2);
      log.translate(x, y, 0);
      parts.push(tint(log, bark[(row + col) % bark.length]));
      for (const end of [-1, 1]) {
        const cap = new T.CircleGeometry(r * 0.92, 6);
        if (end < 0) cap.rotateY(Math.PI);
        cap.translate(x, y, end * (len * 0.5 + 0.004));
        parts.push(tint(cap, cut[(row + col) % cut.length]));
      }
    }
  }
  return mergeParts(parts);
}

// Small hooped oak rain barrel placed under the farmhouse eaves.
export function rainBarrel() {
  const parts: T.BufferGeometry[] = [];
  const stave = new T.CylinderGeometry(0.32, 0.29, 0.86, 10, 3);
  const pos = stave.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 0.43;
    const bulge = 1 + 0.11 * (1 - y * y);
    pos.setX(i, pos.getX(i) * bulge);
    pos.setZ(i, pos.getZ(i) * bulge);
  }
  stave.computeVertexNormals();
  parts.push(tint(stave.translate(0, 0.43, 0), 0x785e44));
  for (const hy of [0.16, 0.44, 0.72]) {
    const r = hy === 0.44 ? 0.345 : 0.326;
    parts.push(
      tint(
        new T.CylinderGeometry(r, r, 0.042, 12, 1, true).translate(0, hy, 0),
        0x3f4345,
      ),
    );
  }
  parts.push(
    tint(
      new T.CircleGeometry(0.28, 10)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.82, 0),
      0x344c49,
    ),
  );
  return mergeParts(parts);
}

// Notched floating lily pad with optional pale cream blossom (no petalTint attribute).
export function lilyPad(withBloom: boolean) {
  const pad = new T.CylinderGeometry(
    1,
    0.96,
    0.018,
    14,
    1,
    false,
    0.22,
    Math.PI * 2 - 0.44,
  );
  const pos = pad.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const rim = new T.Color(0x4d6c40);
  const center = new T.Color(0x2f4b2c);
  const c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    pos.setY(i, pos.getY(i) + 0.025 * r * r);
    c.lerpColors(center, rim, T.MathUtils.clamp(r, 0, 1)).toArray(
      colors,
      i * 3,
    );
  }
  pad.computeVertexNormals();
  pad.setAttribute("color", new T.BufferAttribute(colors, 3));
  const parts: T.BufferGeometry[] = [pad];
  if (withBloom) {
    parts.push(
      tint(
        new T.IcosahedronGeometry(0.11, 0)
          .scale(1, 0.65, 1)
          .translate(0.14, 0.055, 0.08),
        0xe0be4e,
      ),
    );
    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.45;
        parts.push(
          blade(
            ring === 0 ? 0.28 : 0.21,
            ring === 0 ? 0.085 : 0.065,
            ring === 0 ? 0.07 : 0.02,
            ring === 0 ? 0xf2ede0 : 0xfaeae4,
          )
            .rotateX(ring === 0 ? 1.12 : 0.62)
            .rotateY(a)
            .translate(0.14, 0.035, 0.08),
        );
      }
    }
  }
  return mergeParts(parts);
}

// Cozy waterside stone quay, timber veranda, planters, trellis vines, seating, and door hood
// built in the farmhouse's local coordinate frame (3-window front faces -X, door faces +Z).
export function farmhouseTerrace() {
  const parts: T.BufferGeometry[] = [];
  const deckY = 0.11;
  const stoneLight = 0x9b9789;
  const stoneMid = 0x827f72;
  const stoneDark = 0x626157;
  const stoneMoss = 0x556444;
  const deckPlanks = [0x9f8b70, 0x917e65, 0xa89579, 0x87745c];
  const timber = 0x745f49;
  const railTone = 0x948068;
  const clay = [0xc26a47, 0xb15b3b, 0xca7450];
  const foliageDark = 0x355336;
  const foliageLit = 0x5d7d48;
  const blossoms = [0xf2ece0, 0xe8cf6f, 0xe8b5a0];

  function addShrubPot(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    seed: number,
    withFlowers = true,
  ) {
    const pot = new T.CylinderGeometry(r, r * 0.72, h, 8);
    parts.push(
      tint(pot.translate(x, y + h * 0.5, z), clay[seed % clay.length]),
    );
    const rim = new T.CylinderGeometry(r * 1.12, r * 1.06, h * 0.2, 8);
    parts.push(
      tint(rim.translate(x, y + h * 0.92, z), clay[(seed + 1) % clay.length]),
    );
    parts.push(
      tint(
        new T.CircleGeometry(r * 0.92, 8)
          .rotateX(-Math.PI / 2)
          .translate(x, y + h + 0.004, z),
        0x4c3f30,
      ),
    );
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + seed;
      const ox = i === 0 ? 0 : Math.cos(a) * r * 0.45;
      const oz = i === 0 ? 0 : Math.sin(a) * r * 0.45;
      const lr = r * (i === 0 ? 0.92 : 0.62);
      const bush = new T.IcosahedronGeometry(lr, 0).scale(1, 0.88, 1);
      parts.push(
        tint(
          bush.translate(x + ox, y + h + lr * 0.62, z + oz),
          i % 2 ? foliageLit : foliageDark,
        ),
      );
      if (withFlowers && i > 0) {
        parts.push(
          tint(
            new T.IcosahedronGeometry(r * 0.26, 0).translate(
              x + ox * 1.25,
              y + h + lr * 1.08,
              z + oz * 1.25,
            ),
            blossoms[(seed + i) % blossoms.length],
          ),
        );
      }
    }
  }

  // Dressed stone retaining quay supporting the front (-X) and door (+Z) terrace down into the bed.
  parts.push(
    box(-1.84, -0.53, 0.34, 1.24, 1.22, 5.14, stoneMid),
    box(0.06, -0.53, 2.48, 2.72, 1.22, 0.86, stoneMid),
    // Damp moss waterline skirt right around local y = -0.34 (world y = 0).
    box(-2.46, -0.34, 0.34, 0.07, 0.34, 5.2, stoneMoss),
    box(-0.52, -0.34, 2.91, 3.92, 0.34, 0.07, stoneMoss),
  );
  // Protruding masonry courses along the visible front (-X) and right (+Z) stone faces.
  for (let row = 0; row < 3; row++) {
    const ry = -0.02 - row * 0.17;
    const tone = row === 2 ? stoneDark : row === 1 ? stoneMid : stoneLight;
    for (let i = 0; i < 11; i++) {
      const z = -2.02 + i * 0.46 + (row % 2) * 0.14;
      if (z > 2.72) continue;
      const w = 0.36 + 0.06 * Math.sin(i * 3.1 + row);
      const out = 0.05 + 0.025 * Math.cos(i * 4.7 + row * 2);
      parts.push(box(-2.46 - out * 0.3, ry, z, out, 0.135, w, tone));
    }
    for (let i = 0; i < 8; i++) {
      const x = -2.2 + i * 0.48 + (row % 2) * 0.12;
      if (x > 1.25) continue;
      const w = 0.38 + 0.05 * Math.cos(i * 2.9 + row);
      parts.push(box(x, ry, 2.91, w, 0.135, 0.06, tone));
    }
  }
  // Stone coping edge capping the top of the quay.
  parts.push(
    box(-2.45, deckY - 0.04, 0.34, 0.18, 0.07, 5.28, stoneLight),
    box(-0.52, deckY - 0.04, 2.91, 4.02, 0.07, 0.18, stoneLight),
  );

  // Weathered timber veranda deck boards along the 3-window front and door stoop.
  for (let i = 0; i < 24; i++) {
    const z = -2.14 + i * 0.212;
    parts.push(
      box(
        -1.84,
        deckY + 0.004 * Math.sin(i * 3.7),
        z,
        1.12,
        0.045,
        0.19,
        deckPlanks[i % deckPlanks.length],
      ),
    );
  }
  for (let i = 0; i < 13; i++) {
    const x = -1.2 + i * 0.205;
    parts.push(
      box(
        x,
        deckY + 0.004 * Math.cos(i * 4.1),
        2.47,
        0.185,
        0.045,
        0.78,
        deckPlanks[(i + 1) % deckPlanks.length],
      ),
    );
  }

  // Low open timber porch railing framing both front corners while keeping the center open.
  const railRuns: Array<Array<[number, number]>> = [
    [
      [-2.33, -2.08],
      [-2.33, -1.35],
      [-2.33, -0.62],
    ],
    [
      [-2.33, 0.92],
      [-2.33, 1.88],
      [-2.33, 2.78],
      [-1.42, 2.78],
      [-0.58, 2.78],
    ],
  ];
  for (const run of railRuns) {
    for (const [px, pz] of run) {
      parts.push(box(px, deckY + 0.28, pz, 0.068, 0.56, 0.068, timber));
      parts.push(box(px, deckY + 0.57, pz, 0.09, 0.032, 0.09, railTone));
    }
    for (let i = 0; i < run.length - 1; i++) {
      const [ax, az] = run[i];
      const [bx, bz] = run[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(bx - ax, bz - az);
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      parts.push(
        box(mx, deckY + 0.48, mz, 0.055, 0.052, len, railTone, 0, yaw, 0),
        box(mx, deckY + 0.24, mz, 0.042, 0.042, len, timber, 0, yaw, 0),
      );
    }
  }

  // Timber steps descending off the door veranda (+Z) toward the water landing.
  for (let s = 0; s < 3; s++) {
    const sy = deckY - 0.09 * (s + 1);
    const sz = 3.04 + s * 0.24;
    parts.push(
      box(0.38, sy, sz, 0.88, 0.06, 0.24, deckPlanks[s % deckPlanks.length]),
      box(0.02, sy - 0.35, sz, 0.07, 0.72, 0.07, timber),
      box(0.74, sy - 0.35, sz, 0.07, 0.72, 0.07, timber),
    );
  }

  // Three flower-box planters tucked right beneath the front windows.
  for (let i = 0; i < 3; i++) {
    const wz = [-1.32, 0, 1.32][i];
    parts.push(box(-1.42, 0.59, wz, 0.14, 0.11, 0.48, timber));
    for (let k = 0; k < 5; k++) {
      const fz = wz - 0.18 + k * 0.09;
      parts.push(
        tint(
          new T.IcosahedronGeometry(0.068, 0)
            .scale(1.1, 0.85, 1)
            .translate(-1.44, 0.67 + 0.015 * (k % 2), fz),
          k % 2 ? foliageLit : foliageDark,
        ),
      );
      if (k % 2 === 0) {
        parts.push(
          tint(
            new T.IcosahedronGeometry(0.032, 0).translate(
              -1.47,
              0.72,
              fz + 0.015,
            ),
            blossoms[(i + k) % blossoms.length],
          ),
        );
      }
    }
  }

  // Two slender wooden wall trellises with climbing ivy framing the plaster facade.
  for (const [tz, seed] of [
    [-0.68, 1],
    [1.88, 4],
  ] as Array<[number, number]>) {
    for (const dz of [-0.14, 0, 0.14]) {
      parts.push(box(-1.335, 0.76, tz + dz, 0.024, 1.24, 0.024, railTone));
    }
    for (let r = 0; r < 6; r++) {
      parts.push(box(-1.342, 0.28 + r * 0.2, tz, 0.022, 0.022, 0.32, railTone));
    }
    for (let k = 0; k < 24; k++) {
      const t = k / 23;
      const ly = 0.2 + t * 1.16;
      const wave = Math.sin(t * 9.5 + seed) * (0.09 + 0.05 * t);
      const lz = tz + wave + 0.045 * Math.cos(k * 3.1 + seed);
      const lr = 0.056 + 0.026 * Math.cos(k * 2.7 + seed);
      parts.push(
        tint(
          new T.IcosahedronGeometry(lr, 0)
            .scale(0.62, 0.95, 1.08)
            .translate(-1.36 - 0.018 * (k % 2), ly, lz),
          k % 3 === 0 ? foliageDark : foliageLit,
        ),
      );
      if (k % 5 === 2) {
        parts.push(
          tint(
            new T.IcosahedronGeometry(0.024, 0).translate(
              -1.395,
              ly + 0.015,
              lz,
            ),
            0xf3eee1,
          ),
        );
      }
    }
  }

  // Small pitched wooden awning hood and warm iron lantern over the green front door.
  parts.push(
    box(0.38, 1.24, 2.34, 0.78, 0.045, 0.46, 0x9b4335, 0.34),
    box(0.06, 1.12, 2.28, 0.045, 0.24, 0.045, timber, 0.62),
    box(0.7, 1.12, 2.28, 0.045, 0.24, 0.045, timber, 0.62),
    box(-0.02, 0.98, 2.18, 0.05, 0.03, 0.11, 0x3b4042),
    box(-0.02, 0.9, 2.22, 0.075, 0.11, 0.075, 0xf2dba1),
    box(-0.02, 0.96, 2.22, 0.1, 0.03, 0.1, 0x3b4042),
  );

  // Front-porch bench tucked beneath the middle window facing the pond.
  const bx = -1.66,
    bz = 0.02;
  for (const dz of [-0.36, 0.36]) {
    parts.push(
      box(bx - 0.11, deckY + 0.14, bz + dz, 0.045, 0.28, 0.045, timber),
      box(bx + 0.11, deckY + 0.14, bz + dz, 0.045, 0.28, 0.045, timber),
      box(
        bx + 0.14,
        deckY + 0.39,
        bz + dz,
        0.04,
        0.3,
        0.04,
        timber,
        0,
        0,
        -0.14,
      ),
    );
  }
  parts.push(
    box(bx, deckY + 0.28, bz, 0.28, 0.036, 0.88, 0xab906e),
    box(bx + 0.15, deckY + 0.44, bz, 0.032, 0.13, 0.86, 0xb59b78, 0, 0, -0.14),
  );

  // Small round wooden garden table and two chairs on the sunny front-right veranda corner.
  const tx = -1.84,
    tz = 1.66;
  parts.push(
    tint(
      new T.CylinderGeometry(0.28, 0.28, 0.036, 10).translate(
        tx,
        deckY + 0.42,
        tz,
      ),
      0xae9473,
    ),
    tint(
      new T.CylinderGeometry(0.036, 0.044, 0.41, 6).translate(
        tx,
        deckY + 0.21,
        tz,
      ),
      timber,
    ),
    box(tx, deckY + 0.04, tz, 0.32, 0.04, 0.06, timber),
    box(tx, deckY + 0.04, tz, 0.06, 0.04, 0.32, timber),
    // Tiny cream teacup/pitcher accent on the table.
    tint(
      new T.CylinderGeometry(0.042, 0.052, 0.09, 7).translate(
        tx + 0.05,
        deckY + 0.48,
        tz - 0.04,
      ),
      0xeae4d3,
    ),
  );
  for (const [cx, cz, yaw] of [
    [tx + 0.04, tz - 0.44, 0.25],
    [tx + 0.02, tz + 0.45, Math.PI - 0.22],
  ]) {
    const chair: T.BufferGeometry[] = [
      box(0, 0.26, 0, 0.26, 0.032, 0.26, 0xa88d6b),
      box(0, 0.44, -0.12, 0.26, 0.16, 0.028, 0xb49977),
    ];
    for (const sx of [-0.1, 0.1]) {
      for (const sz of [-0.1, 0.1]) {
        chair.push(box(sx, 0.13, sz, 0.032, 0.26, 0.032, timber));
      }
      chair.push(box(sx, 0.39, -0.12, 0.03, 0.26, 0.03, timber));
    }
    const mergedChair = mergeParts(chair).rotateY(yaw).translate(cx, deckY, cz);
    parts.push(mergedChair);
  }

  // Assorted terracotta potted shrubs and herbs along the terrace edges and flanking the door.
  addShrubPot(-2.08, deckY, -1.78, 0.16, 0.2, 0);
  addShrubPot(-1.62, deckY, -1.44, 0.11, 0.15, 2);
  addShrubPot(-2.1, deckY, -0.82, 0.14, 0.18, 1);
  addShrubPot(-1.64, deckY, 0.66, 0.13, 0.17, 3);
  addShrubPot(-2.12, deckY, 2.48, 0.17, 0.22, 4);
  addShrubPot(-1.12, deckY, 2.52, 0.14, 0.18, 5);
  addShrubPot(-0.14, deckY, 2.34, 0.13, 0.17, 6);
  addShrubPot(0.92, deckY, 2.36, 0.16, 0.21, 7);

  // Small weathered wooden crate and pale olive watering can near the bench.
  parts.push(
    box(-1.58, deckY + 0.11, -0.96, 0.26, 0.22, 0.32, 0x917a5e, 0, 0.12, 0),
    tint(
      new T.CylinderGeometry(0.068, 0.082, 0.15, 7).translate(
        -1.92,
        deckY + 0.08,
        -0.55,
      ),
      0x6a8072,
    ),
  );

  return mergeParts(parts);
}
