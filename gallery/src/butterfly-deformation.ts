import * as THREE from "three";

/** Reuses vertices and normals: no allocations or geometry reconstruction per beat. */
export class ButterflyDeformation {
  private readonly positions: Float32Array;
  private readonly normals: Float32Array;
  private readonly sides: Float32Array;
  private readonly normalMatrix = new THREE.Matrix3();
  readonly vertexCount: number;

  constructor(readonly geometry: THREE.BufferGeometry) {
    this.positions = new Float32Array(geometry.getAttribute("position").array);
    this.normals = new Float32Array(geometry.getAttribute("normal").array);
    this.sides = new Float32Array(geometry.getAttribute("wingSide").array);
    this.vertexCount = this.sides.length;
    (geometry.getAttribute("position") as THREE.BufferAttribute).setUsage(
      THREE.DynamicDrawUsage,
    );
    (geometry.getAttribute("normal") as THREE.BufferAttribute).setUsage(
      THREE.DynamicDrawUsage,
    );
  }

  applyInto(
    angle: number,
    matrix: THREE.Matrix4 | undefined,
    outPosition: Float32Array,
    outNormal: Float32Array,
    offset = 0,
  ): void {
    const rad = THREE.MathUtils.degToRad(angle);
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const srcP = this.positions;
    const srcN = this.normals;
    const sides = this.sides;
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
        const py = srcP[j + 1];
        let pz = srcP[j + 2];
        let nx = srcN[j];
        const ny = srcN[j + 1];
        let nz = srcN[j + 2];
        const side = sides[i];
        if (side) {
          const fx = px * c - side * pz * s;
          pz = side * px * s + pz * c;
          px = fx;
          const fnx = nx * c - side * nz * s;
          nz = side * nx * s + nz * c;
          nx = fnx;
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
      const py = srcP[j + 1];
      let pz = srcP[j + 2];
      let nx = srcN[j];
      const ny = srcN[j + 1];
      let nz = srcN[j + 2];
      const side = sides[i];
      if (side) {
        const fx = px * c - side * pz * s;
        pz = side * px * s + pz * c;
        px = fx;
        const fnx = nx * c - side * nz * s;
        nz = side * nx * s + nz * c;
        nx = fnx;
      }
      outPosition[dst] = px;
      outPosition[dst + 1] = py;
      outPosition[dst + 2] = pz;
      outNormal[dst] = nx;
      outNormal[dst + 1] = ny;
      outNormal[dst + 2] = nz;
    }
  }

  apply(angle: number, matrix?: THREE.Matrix4): void {
    const p = this.geometry.getAttribute("position");
    const n = this.geometry.getAttribute("normal");
    this.applyInto(
      angle,
      matrix,
      p.array as Float32Array,
      n.array as Float32Array,
      0,
    );
    p.needsUpdate = n.needsUpdate = true;
  }
}
