import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** A real receding forest behind the foreground flowers and web. */
export function createForestBackground(frameHeight: number): THREE.Group {
  const forest = new THREE.Group();
  let seed = 35917;
  const random = (min: number, max: number): number => {
    seed = (seed * 16807) % 2147483647;
    return min + (seed / 2147483647) * (max - min);
  };
  const v = (x: number, y: number, z: number): THREE.Vector3 =>
    new THREE.Vector3(x, y, z);
  const groundY = -frameHeight * 0.47;
  const bark = new THREE.MeshStandardMaterial({
    color: "#365444",
    roughness: 0.93,
  });
  const rootMaterial = new THREE.MeshStandardMaterial({
    color: "#425b3d",
    roughness: 0.9,
  });
  const soil = new THREE.MeshStandardMaterial({
    color: "#335f3f",
    roughness: 1,
    vertexColors: true,
  });
  const terrain = new THREE.PlaneGeometry(105, 100, 45, 50);
  terrain.rotateX(-Math.PI / 2);
  terrain.translate(0, groundY, -45);
  const colors: number[] = [];
  const tint = new THREE.Color();
  for (let i = 0; i < terrain.attributes.position.count; i++) {
    const p = terrain.attributes.position,
      x = p.getX(i),
      z = p.getZ(i);
    const bank = Math.min(1, Math.abs(x - Math.sin(z * 0.14) * 1.7) / 4);
    p.setY(i, groundY + bank * (0.15 + 0.2 * Math.sin(x * 0.4 + z * 0.3)));
    tint.setHSL(0.27 + random(-0.025, 0.025), 0.22, random(0.52, 0.7));
    colors.push(tint.r, tint.g, tint.b);
  }
  terrain.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  const ground = new THREE.Mesh(terrain, soil);
  ground.receiveShadow = true;
  forest.add(ground);
  // A narrow stream gives the eye an unbroken route from near ground to distance.
  const waterPositions: number[] = [],
    waterIndices: number[] = [];
  for (let i = 0; i <= 100; i++) {
    const z = 3 - i * 0.86,
      x = Math.sin(z * 0.14) * 1.7;
    for (const side of [-1, 1])
      waterPositions.push(
        x + side * (1.15 + 0.15 * Math.sin(z * 0.21)),
        groundY + 0.075,
        z,
      );
    if (i < 100) {
      const a = i * 2;
      waterIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const river = new THREE.BufferGeometry();
  river.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(waterPositions, 3),
  );
  river.setIndex(waterIndices);
  river.computeVertexNormals();
  forest.add(
    new THREE.Mesh(
      river,
      new THREE.MeshStandardMaterial({
        color: "#418b80",
        roughness: 0.24,
        metalness: 0.25,
        side: THREE.DoubleSide,
      }),
    ),
  );
  function tube(
    points: THREE.Vector3[],
    radius: number,
    mat: THREE.Material,
  ): void {
    const m = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points),
        28,
        radius,
        10,
        false,
      ),
      mat,
    );
    m.castShadow = true;
    m.receiveShadow = true;
    forest.add(m);
  }
  const blade = new THREE.BufferGeometry();
  const vertices: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 12; i++)
    for (let j = 0; j <= 6; j++) {
      const t = i / 12,
        u = (j / 6) * 2 - 1,
        w = Math.sin(t * Math.PI) * 0.36;
      vertices.push(
        u * w,
        t,
        0.16 * Math.sin(t * Math.PI) * (1 - u * u) - t * t * 0.12,
      );
      if (i < 12 && j < 6) {
        const a = i * 7 + j;
        indices.push(a, a + 1, a + 7, a + 1, a + 8, a + 7);
      }
    }
  blade.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  blade.setIndex(indices);
  blade.computeVertexNormals();
  const leaves: THREE.Matrix4[] = [];
  const leafObject = new THREE.Object3D();
  function leaf(
    x: number,
    y: number,
    z: number,
    length: number,
    width: number,
    rx: number,
    ry: number,
    rz: number,
  ): void {
    leafObject.position.set(x, y, z);
    leafObject.rotation.set(rx, ry, rz);
    leafObject.scale.set(width, length, length);
    leafObject.updateMatrix();
    leaves.push(leafObject.matrix.clone());
  }
  const cylinder = new THREE.CylinderGeometry(0.65, 1, 1, 18, 8);
  function trunk(
    x: number,
    z: number,
    height: number,
    radius: number,
    lean: number,
  ): void {
    const m = new THREE.Mesh(cylinder, bark);
    m.position.set(x + lean * 0.5, groundY + height * 0.5, z);
    m.scale.set(radius, height, radius * 0.85);
    m.rotation.z = -Math.atan2(lean, height);
    m.castShadow = true;
    m.receiveShadow = true;
    forest.add(m);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      tube(
        [
          v(x, groundY + 2, z),
          v(
            x + Math.cos(a) * radius * 1.5,
            groundY + 0.5,
            z + Math.sin(a) * radius * 1.5,
          ),
          v(
            x + Math.cos(a) * radius * 4,
            groundY + 0.1,
            z + Math.sin(a) * radius * 4,
          ),
        ],
        radius * 0.2,
        rootMaterial,
      );
    }
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + z;
      const by = groundY + height * (0.65 + j * 0.045),
        spread = random(2.2, 4.4);
      const end = v(
        x + lean + Math.cos(a) * spread,
        by + random(0.4, 1.7),
        z + Math.sin(a) * spread,
      );
      tube(
        [
          v(x + lean * 0.7, by - 1, z),
          v((x + end.x) * 0.5, by + 0.35, (z + end.z) * 0.5),
          end,
        ],
        radius * 0.26,
        bark,
      );
      for (let k = 0; k < 27; k++) {
        const angle = random(0, Math.PI * 2),
          r = random(0.1, 2.6);
        leaf(
          end.x + Math.cos(angle) * r,
          end.y + random(-0.45, 0.8),
          end.z + Math.sin(angle) * r,
          random(1.6, 2.8),
          random(0.55, 1.25),
          random(-1.7, -0.6),
          angle,
          random(-1, 1),
        );
      }
    }
    // Long slender vines hang below the canopy in several depth planes.
    if (z > -32)
      for (let j = 0; j < 2; j++) {
        const vx = x + random(-2, 2),
          vy = groundY + height * 0.8;
        tube(
          [
            v(vx, vy, z + 0.6),
            v(vx + 0.25, vy - 3, z + 0.4),
            v(vx - 0.3, vy - 7, z + 0.1),
          ],
          0.025,
          rootMaterial,
        );
      }
  }
  for (let row = 0; row < 6; row++) {
    const z = -6 - row * 9;
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const x = side * (3.6 + j * 5 + random(-0.8, 1.3));
        trunk(
          x,
          z + random(-2, 2),
          Math.max(
            16,
            (frameHeight * 0.47 +
              (frameHeight * random(0.36, 0.5) * (24 - z)) / 24) /
              0.75,
          ),
          random(0.3, 0.66),
          random(-1.3, 1.3),
        );
      }
  }
  // Layered undergrowth recedes along both riverbanks.
  for (let i = 0; i < 210; i++) {
    const z = random(-65, -3),
      side = i % 2 ? 1 : -1,
      x = side * random(2.2, 18);
    const size = random(0.7, 2.0);
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2;
      leaf(
        x,
        groundY + 0.12,
        z,
        size,
        size * 0.65,
        Math.sin(a) * 0.85,
        0,
        Math.cos(a) * 1.1,
      );
    }
  }
  const leafMaterials = ["#2c6948", "#45794b", "#648b52", "#28674e"].map(
    (color) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
  );
  for (let k = 0; k < 4; k++) {
    const instances = leaves.filter((_, i) => i % 4 === k);
    const instanced = new THREE.InstancedMesh(
      blade,
      leafMaterials[k],
      instances.length,
    );
    instances.forEach((matrix, i) => instanced.setMatrixAt(i, matrix));
    instanced.castShadow = true;
    instanced.receiveShadow = true;
    forest.add(instanced);
  }
  // Batch opaque woody parts to keep the background inexpensive to draw.
  forest.updateMatrixWorld(true);
  for (const mat of [bark, rootMaterial]) {
    const sources: THREE.Mesh[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    forest.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh &&
        !(obj instanceof THREE.InstancedMesh) &&
        obj.material === mat
      ) {
        sources.push(obj);
        geometries.push(obj.geometry.clone().applyMatrix4(obj.matrixWorld));
      }
    });
    const merged = mergeGeometries(geometries);
    for (const obj of sources) {
      forest.remove(obj);
      if (obj.geometry !== cylinder) obj.geometry.dispose();
    }
    geometries.forEach((g) => g.dispose());
    if (merged) {
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      forest.add(m);
    }
  }
  cylinder.dispose();
  // Warm diagonal shafts are intentionally faint enough to preserve web contrast.
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: "#e6efb1",
    transparent: true,
    opacity: 0.035,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let j = 0; j < 3; j++) {
    const z = -14 - j * 7,
      x = 1 + j * 3;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          x,
          14,
          z,
          x + 0.5,
          14,
          z,
          x - 6,
          groundY,
          z + 2,
          x - 8,
          groundY,
          z + 2,
        ],
        3,
      ),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.computeVertexNormals();
    forest.add(new THREE.Mesh(geometry, beamMaterial));
  }
  return forest;
}

export function disposeForestBackground(forest: THREE.Group): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  forest.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      geometries.add(object.geometry);
      for (const mat of Array.isArray(object.material)
        ? object.material
        : [object.material])
        materials.add(mat);
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  forest.removeFromParent();
}
