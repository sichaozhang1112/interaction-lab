import * as THREE from "three";

export interface ButterflyLegMotion {
  time: number;
  tuck: number;
  flap: number;
}

// Distinct incommensurate frequencies and phases keep all six legs asynchronous.
const legProfiles = [
  {
    f1: 0.57,
    f2: 1.93,
    burst: 0.41,
    p1: 0.1,
    p2: 1.4,
    p3: 0.2,
    lag: 0.0,
    mobility: 1.0,
  },
  {
    f1: 1.13,
    f2: 2.81,
    burst: 0.67,
    p1: 2.4,
    p2: 4.7,
    p3: 2.3,
    lag: 1.05,
    mobility: 0.86,
  },
  {
    f1: 1.73,
    f2: 3.67,
    burst: 0.53,
    p1: 4.6,
    p2: 0.8,
    p3: 4.5,
    lag: 2.1,
    mobility: 0.68,
  },
  {
    f1: 0.83,
    f2: 2.33,
    burst: 0.79,
    p1: 3.2,
    p2: 5.5,
    p3: 3.1,
    lag: 3.15,
    mobility: 0.98,
  },
  {
    f1: 1.41,
    f2: 3.17,
    burst: 0.47,
    p1: 5.4,
    p2: 2.6,
    p3: 5.3,
    lag: 4.2,
    mobility: 0.82,
  },
  {
    f1: 2.11,
    f2: 4.09,
    burst: 0.61,
    p1: 1.1,
    p2: 3.9,
    p3: 1.2,
    lag: 5.25,
    mobility: 0.65,
  },
] as const;

/** Reuses vertices and normals: no allocations or geometry reconstruction per beat. */
export class ButterflyDeformation {
  private readonly positions: Float32Array;
  private readonly normals: Float32Array;
  private readonly sides: Float32Array;
  private readonly legs: Float32Array | null;
  private readonly legPitch = new Float32Array(6);
  private readonly legSplay = new Float32Array(6);
  private readonly legCurl = new Float32Array(6);
  private readonly normalMatrix = new THREE.Matrix3();
  readonly vertexCount: number;

  constructor(readonly geometry: THREE.BufferGeometry) {
    this.positions = new Float32Array(geometry.getAttribute("position").array);
    this.normals = new Float32Array(geometry.getAttribute("normal").array);
    this.sides = new Float32Array(geometry.getAttribute("wingSide").array);
    this.legs = geometry.hasAttribute("legData")
      ? new Float32Array(geometry.getAttribute("legData").array)
      : null;
    this.vertexCount = this.sides.length;
    (geometry.getAttribute("position") as THREE.BufferAttribute).setUsage(
      THREE.DynamicDrawUsage,
    );
    (geometry.getAttribute("normal") as THREE.BufferAttribute).setUsage(
      THREE.DynamicDrawUsage,
    );
  }

  private updateLegPose(legMotion: ButterflyLegMotion) {
    const { time, tuck, flap } = legMotion;
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      for (let pair = 0; pair < 3; pair++) {
        const slot = s * 3 + pair;
        const prof = legProfiles[slot];
        const gate = Math.max(0, Math.sin(time * prof.burst + prof.p3));
        const envelope = gate * gate * gate;
        const pulse = envelope * Math.sin(time * prof.f2 * 1.4 + prof.p2);
        const drift = Math.sin(time * prof.f1 + prof.p1);
        const ripple = Math.sin(time * prof.f2 + prof.p2);
        const wingLag =
          tuck * 0.045 * Math.sin(flap - prof.lag) * prof.mobility;
        const tuckPitch = tuck * (0.22 + pair * 0.04);
        this.legPitch[slot] =
          tuckPitch +
          wingLag +
          prof.mobility * (0.14 * drift + 0.06 * ripple + 0.16 * pulse);
        this.legSplay[slot] =
          side *
          ((1 - tuck) * 0.12 +
            prof.mobility *
              (0.11 * Math.cos(time * prof.f1 * 0.87 + prof.p2) +
                0.08 * envelope * Math.cos(time * prof.f2 + prof.p1)));
        this.legCurl[slot] =
          tuck * 0.24 +
          prof.mobility *
            (0.17 * Math.sin(time * prof.f2 + prof.p2) +
              0.22 * pulse +
              0.08 * Math.cos(time * prof.f1 + prof.p1));
      }
    }
  }

  applyInto(
    angle: number,
    matrix: THREE.Matrix4 | undefined,
    outPosition: Float32Array,
    outNormal: Float32Array,
    offset = 0,
    legMotion?: ButterflyLegMotion,
  ): void {
    const rad = THREE.MathUtils.degToRad(angle);
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const srcP = this.positions;
    const srcN = this.normals;
    const sides = this.sides;
    const legs = legMotion ? this.legs : null;
    if (legs && legMotion) this.updateLegPose(legMotion);
    const legPitch = this.legPitch;
    const legSplay = this.legSplay;
    const legCurl = this.legCurl;
    const count = this.vertexCount;
    if (matrix) {
      const m = matrix.elements;
      const m0 = m[0],
        m1 = m[1],
        m2 = m[2],
        m4 = m[4],
        m5 = m[5],
        m6 = m[6],
        m8 = m[8],
        m9 = m[9],
        m10 = m[10],
        m12 = m[12],
        m13 = m[13],
        m14 = m[14];
      const nm = this.normalMatrix.getNormalMatrix(matrix).elements;
      const n0 = nm[0],
        n1 = nm[1],
        n2 = nm[2],
        n3 = nm[3],
        n4 = nm[4],
        n5 = nm[5],
        n6 = nm[6],
        n7 = nm[7],
        n8 = nm[8];
      for (let i = 0; i < count; i++) {
        const j = i * 3;
        const dst = offset + j;
        let px = srcP[j];
        let py = srcP[j + 1];
        let pz = srcP[j + 2];
        let nx = srcN[j];
        let ny = srcN[j + 1];
        let nz = srcN[j + 2];
        const side = sides[i];
        if (side) {
          const fx = px * c - side * pz * s;
          pz = side * px * s + pz * c;
          px = fx;
          const fnx = nx * c - side * nz * s;
          nz = side * nx * s + nz * c;
          nx = fnx;
        } else if (legs && legs[j] !== 0) {
          const lSide = legs[j];
          const pair = legs[j + 1];
          const u = legs[j + 2];
          if (u > 0) {
            const slot = (lSide < 0 ? 0 : 3) + pair;
            const ax = legPitch[slot] * u + legCurl[slot] * u * u;
            const ay = legSplay[slot] * u;
            const cx = Math.cos(ax),
              sx = Math.sin(ax);
            const cy = Math.cos(ay),
              sy = Math.sin(ay);
            const hx = lSide * 0.1,
              hy = 0.3 - pair * 0.17;
            const rx = px - hx,
              ry = py - hy,
              rz = pz;
            const y1 = ry * cx - rz * sx;
            const z1 = ry * sx + rz * cx;
            px = hx + rx * cy + z1 * sy;
            py = hy + y1;
            pz = -rx * sy + z1 * cy;
            const ny1 = ny * cx - nz * sx;
            const nz1 = ny * sx + nz * cx;
            const nx2 = nx * cy + nz1 * sy;
            nz = -nx * sy + nz1 * cy;
            nx = nx2;
            ny = ny1;
          }
        }
        outPosition[dst] = m0 * px + m4 * py + m8 * pz + m12;
        outPosition[dst + 1] = m1 * px + m5 * py + m9 * pz + m13;
        outPosition[dst + 2] = m2 * px + m6 * py + m10 * pz + m14;
        const rnx = n0 * nx + n3 * ny + n6 * nz;
        const rny = n1 * nx + n4 * ny + n7 * nz;
        const rnz = n2 * nx + n5 * ny + n8 * nz;
        const len = Math.sqrt(rnx * rnx + rny * rny + rnz * rnz);
        const inv = len > 0 ? 1 / len : 1;
        outNormal[dst] = rnx * inv;
        outNormal[dst + 1] = rny * inv;
        outNormal[dst + 2] = rnz * inv;
      }
      return;
    }
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const dst = offset + j;
      let px = srcP[j];
      let py = srcP[j + 1];
      let pz = srcP[j + 2];
      let nx = srcN[j];
      let ny = srcN[j + 1];
      let nz = srcN[j + 2];
      const side = sides[i];
      if (side) {
        const fx = px * c - side * pz * s;
        pz = side * px * s + pz * c;
        px = fx;
        const fnx = nx * c - side * nz * s;
        nz = side * nx * s + nz * c;
        nx = fnx;
      } else if (legs && legs[j] !== 0) {
        const lSide = legs[j];
        const pair = legs[j + 1];
        const u = legs[j + 2];
        if (u > 0) {
          const slot = (lSide < 0 ? 0 : 3) + pair;
          const ax = legPitch[slot] * u + legCurl[slot] * u * u;
          const ay = legSplay[slot] * u;
          const cx = Math.cos(ax),
            sx = Math.sin(ax);
          const cy = Math.cos(ay),
            sy = Math.sin(ay);
          const hx = lSide * 0.1,
            hy = 0.3 - pair * 0.17;
          const rx = px - hx,
            ry = py - hy,
            rz = pz;
          const y1 = ry * cx - rz * sx;
          const z1 = ry * sx + rz * cx;
          px = hx + rx * cy + z1 * sy;
          py = hy + y1;
          pz = -rx * sy + z1 * cy;
          const ny1 = ny * cx - nz * sx;
          const nz1 = ny * sx + nz * cx;
          const nx2 = nx * cy + nz1 * sy;
          nz = -nx * sy + nz1 * cy;
          nx = nx2;
          ny = ny1;
        }
      }
      outPosition[dst] = px;
      outPosition[dst + 1] = py;
      outPosition[dst + 2] = pz;
      outNormal[dst] = nx;
      outNormal[dst + 1] = ny;
      outNormal[dst + 2] = nz;
    }
  }

  apply(
    angle: number,
    matrix?: THREE.Matrix4,
    legMotion?: ButterflyLegMotion,
  ): void {
    const p = this.geometry.getAttribute("position");
    const n = this.geometry.getAttribute("normal");
    this.applyInto(
      angle,
      matrix,
      p.array as Float32Array,
      n.array as Float32Array,
      0,
      legMotion,
    );
    p.needsUpdate = n.needsUpdate = true;
  }
}
