import * as THREE from "three";

/** Reuses vertices and normals: no allocations or geometry reconstruction per beat. */
export class ButterflyDeformation {
  private readonly positions: Float32Array;
  private readonly normals: Float32Array;
  constructor(readonly geometry: THREE.BufferGeometry) {
    this.positions = new Float32Array(geometry.getAttribute("position").array);
    this.normals = new Float32Array(geometry.getAttribute("normal").array);
    (geometry.getAttribute("position") as THREE.BufferAttribute).setUsage(
      THREE.DynamicDrawUsage,
    );
    (geometry.getAttribute("normal") as THREE.BufferAttribute).setUsage(
      THREE.DynamicDrawUsage,
    );
  }
  apply(angle: number, matrix?: THREE.Matrix4): void {
    const p = this.geometry.getAttribute("position");
    const n = this.geometry.getAttribute("normal");
    const sides = this.geometry.getAttribute("wingSide");
    const c = Math.cos(THREE.MathUtils.degToRad(angle));
    const s = Math.sin(THREE.MathUtils.degToRad(angle));
    const point = new THREE.Vector3(),
      normal = new THREE.Vector3();
    const normalMatrix = matrix
      ? new THREE.Matrix3().getNormalMatrix(matrix)
      : null;
    for (let i = 0; i < p.count; i++) {
      const j = i * 3;
      point.fromArray(this.positions, j);
      normal.fromArray(this.normals, j);
      const side = sides.getX(i);
      if (side) {
        const x = point.x,
          nx = normal.x;
        point.x = x * c - side * point.z * s;
        point.z = side * x * s + point.z * c;
        normal.x = nx * c - side * normal.z * s;
        normal.z = side * nx * s + normal.z * c;
      }
      if (matrix && normalMatrix) {
        point.applyMatrix4(matrix);
        normal.applyNormalMatrix(normalMatrix);
      }
      p.setXYZ(i, point.x, point.y, point.z);
      n.setXYZ(i, normal.x, normal.y, normal.z);
    }
    p.needsUpdate = n.needsUpdate = true;
  }
}
