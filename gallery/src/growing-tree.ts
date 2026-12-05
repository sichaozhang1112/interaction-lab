import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";

const barkNoise = new ImprovedNoise();

// Section steering and radial branching adapted from EZ-Tree 1.1.0 (MIT).
// Copyright (c) 2024 Daniel Greenheck. See assets/explorations/rainforest/runtime/cyanotype/THIRD-PARTY.txt at the repository root.
export interface Branch {
  parent: number;
  attachment: number;
  curve: THREE.CatmullRomCurve3;
  radius: number;
  birth: number;
  duration: number;
  level: number;
  phase: number;
}

export function createBranches(seed = 418): Branch[] {
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const branches: Branch[] = [
    {
      parent: -1,
      attachment: 0,
      radius: 0.76,
      birth: 0,
      duration: 25,
      level: 0,
      phase: 0,
      curve: new THREE.CatmullRomCurve3([
        v(-1.5, -6.6, 1),
        v(-0.9, -3.9, 0.3),
        v(0.1, -1.2, -0.4),
        v(0.65, 1.6, 0.1),
        v(-0.25, 4.4, 0.6),
        v(-1.15, 7.1, -0.1),
        v(-0.4, 10, -0.8),
      ]),
    },
  ];
  function grow(
    parentIndex: number,
    attachment: number,
    direction: THREE.Vector3,
    length: number,
  ) {
    const parent = branches[parentIndex],
      level = parent.level + 1;
    const root = parent.curve.getPointAt(attachment);
    const radius = Math.max(
      0.005,
      parent.radius *
        Math.pow(1 - attachment, 0.68) *
        (level === 1 ? 0.55 : 0.61),
    );
    const sectionCount = level < 3 ? 14 : 8;
    const points = [root.clone()];
    const orientation = new THREE.Quaternion().setFromUnitVectors(
      v(0, 1, 0),
      direction,
    );
    const force = new THREE.Quaternion().setFromUnitVectors(
      v(0, 1, 0),
      v(direction.x * 0.65, 0.75, direction.z * 0.65).normalize(),
    );
    const origin = root.clone();
    for (let i = 0; i < sectionCount; i++) {
      const bend =
        (level === 1 ? 0.24 : 0.18) * Math.min(2, 1 / Math.sqrt(radius + 0.12));
      orientation.multiply(
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            (random() - 0.5) * bend,
            0.07,
            (random() - 0.5) * bend,
          ),
        ),
      );
      orientation.rotateTowards(force, level === 1 ? 0.009 : 0.025);
      origin.add(v(0, length / sectionCount, 0).applyQuaternion(orientation));
      points.push(origin.clone());
    }
    const index = branches.length;
    const spec: Branch = {
      parent: parentIndex,
      attachment,
      curve: new THREE.CatmullRomCurve3(points),
      radius,
      birth: parent.birth + parent.duration * attachment + 1 + random(),
      duration: Math.max(4, 18 - level * 2),
      level,
      phase: random() * Math.PI * 2,
    };
    branches.push(spec);
    if (level >= 5) return;
    const count = level === 1 ? 7 : level === 2 ? 6 : level === 3 ? 4 : 2;
    const radialOffset = random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const at = 0.32 + random() * 0.65;
      const tangent = spec.curve.getTangentAt(at);
      const frame = new THREE.Quaternion().setFromUnitVectors(
        v(0, 1, 0),
        tangent,
      );
      const angle = radialOffset + i * 2.39996 + (random() - 0.5) * 0.6;
      const spread = (level === 1 ? 0.82 : 0.6) + (random() - 0.5) * 0.4;
      const childDirection = v(
        Math.sin(spread) * Math.cos(angle),
        Math.cos(spread),
        Math.sin(spread) * Math.sin(angle),
      ).applyQuaternion(frame);
      grow(
        index,
        at,
        childDirection,
        length * (0.4 + random() * 0.22) * (1 - at * 0.2),
      );
    }
  }
  const primaries = [
    [0.34, -1, 0.38, -0.5, 5.5],
    [0.43, 1, 0.15, -0.1, 6.3],
    [0.51, 0.1, -0.6, -1, 5.2],
    [0.56, -1, 0.8, -0.3, 5.8],
    [0.61, 1, 0.72, -0.35, 6.4],
    [0.68, 0.8, -0.35, 0.5, 5.7],
    [0.74, -0.75, 0.45, 0.55, 4.9],
    [0.8, 1, 0.9, -0.4, 5.3],
    [0.87, -1, 0.3, -0.5, 4.2],
    [0.93, 0.6, 1, -0.4, 3.8],
  ];
  for (const [at, x, y, z, length] of primaries)
    grow(0, at, v(x, y, z).normalize(), length);
  return branches;
}

export class GrowingTree {
  readonly group = new THREE.Group();
  readonly branches: Branch[];
  readonly endTime: number;
  private readonly parts;
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  private visible = 0;
  private relief = 1;
  setRelief(amount: number) {
    this.relief = THREE.MathUtils.clamp(amount, 0, 1.8);
    this.parts.forEach((part) => (part.last = -1));
  }
  constructor(material: THREE.Material, branches = createBranches()) {
    this.branches = branches;
    this.endTime = Math.max(...branches.map((b) => b.birth + b.duration + 12));
    this.parts = this.branches.map((spec) => {
      const segments = [420, 110, 28, 12, 8, 5][spec.level];
      const sides = [96, 40, 12, 6, 4, 3][spec.level];
      const geometry = new THREE.TubeGeometry(
        spec.curve,
        segments,
        spec.radius,
        sides,
        false,
      );
      const bark = new Float32Array(geometry.attributes.position.count);
      geometry.setAttribute("barkWeight", new THREE.BufferAttribute(bark, 1));
      geometry.setAttribute(
        "joinVisibility",
        new THREE.BufferAttribute(new Float32Array(bark.length).fill(1), 1),
      );
      geometry.setAttribute(
        "color",
        new THREE.BufferAttribute(new Float32Array(bark.length * 3), 3),
      );
      return {
        spec,
        geometry,
        segments,
        sides,
        offset: 0,
        frames: spec.curve.computeFrenetFrames(segments, false),
        points: Array.from({ length: segments + 1 }, (_, i) =>
          spec.curve.getPointAt(i / segments),
        ),
        last: -1,
      };
    });
    const merged = mergeGeometries(this.parts.map((p) => p.geometry))!;
    let offset = 0;
    // Branch-local views update one merged mesh, keeping draw calls independent of twig count.
    for (const part of this.parts) {
      part.offset = offset;
      const count = part.geometry.attributes.position.count;
      for (const name of [
        "position",
        "normal",
        "uv",
        "barkWeight",
        "color",
        "joinVisibility",
      ]) {
        const all = merged.getAttribute(name) as THREE.BufferAttribute;
        const values = (all.array as Float32Array).subarray(
          offset * all.itemSize,
          (offset + count) * all.itemSize,
        );
        part.geometry.setAttribute(
          name,
          new THREE.BufferAttribute(values, all.itemSize),
        );
      }
      offset += count;
    }
    for (const name of [
      "position",
      "normal",
      "uv",
      "barkWeight",
      "color",
      "joinVisibility",
    ])
      (merged.getAttribute(name) as THREE.BufferAttribute).setUsage(
        THREE.DynamicDrawUsage,
      );
    this.mesh = new THREE.Mesh(merged, material);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.update(0);
  }
  update(time: number) {
    let dirty = false;
    this.visible = 0;
    const center = new THREE.Vector3(),
      n = new THREE.Vector3(),
      b = new THREE.Vector3();
    for (const part of this.parts) {
      const { spec, geometry, segments, sides, frames, points } = part;
      const age = Math.max(0, time - spec.birth);
      if (age > 0) this.visible++;
      const maturity = Math.min(1, age / (spec.duration + 12));
      if (part.last === maturity) continue;
      part.last = maturity;
      dirty = true;
      const progress = Math.min(1, age / spec.duration);
      const position = geometry.getAttribute("position"),
        uv = geometry.getAttribute("uv"),
        bark = geometry.getAttribute("barkWeight"),
        color = geometry.getAttribute("color");
      const length = spec.curve.getLength();
      const join = geometry.getAttribute("joinVisibility");
      const parent = spec.parent >= 0 ? this.parts[spec.parent] : undefined;
      // Sample the actual grown parent surface near the attachment. Only related
      // branch roots are tested: independent branches behind the trunk stay visible.
      const parentSamples: { center: THREE.Vector3; radius: number }[] = [];
      if (parent && age > 0) {
        const parentProgress = Math.min(
          1,
          Math.max(0, time - parent.spec.birth) / parent.spec.duration,
        );
        const attachmentRing =
          (spec.attachment / Math.max(parentProgress, 0.001)) * parent.segments;
        const span = Math.max(
          3,
          Math.ceil(
            ((parent.spec.radius * 3) / parent.spec.curve.getLength()) *
              parent.segments,
          ),
        );
        const p = parent.geometry.getAttribute("position");
        for (
          let k = Math.max(0, Math.floor(attachmentRing - span));
          k <= Math.min(parent.segments - 1, Math.ceil(attachmentRing + span));
          k++
        ) {
          const c = new THREE.Vector3();
          for (let j = 0; j < parent.sides; j++)
            c.add(
              new THREE.Vector3().fromBufferAttribute(
                p,
                k * (parent.sides + 1) + j,
              ),
            );
          c.divideScalar(parent.sides);
          let r = Infinity;
          for (let j = 0; j < parent.sides; j++)
            r = Math.min(
              r,
              c.distanceTo(
                new THREE.Vector3().fromBufferAttribute(
                  p,
                  k * (parent.sides + 1) + j,
                ),
              ),
            );
          parentSamples.push({ center: c, radius: r });
        }
      }
      const vertex = new THREE.Vector3(),
        joinAxis = new THREE.Vector3(),
        relative = new THREE.Vector3();
      for (let ring = 0; ring <= segments; ring++) {
        const local = ring / segments,
          t = local * progress,
          f = t * segments,
          a = Math.min(segments - 1, Math.floor(f)),
          mix = f - a;
        center.copy(points[a]).lerp(points[a + 1], mix);
        n.copy(frames.normals[a])
          .lerp(frames.normals[a + 1], mix)
          .normalize();
        b.copy(frames.binormals[a])
          .lerp(frames.binormals[a + 1], mix)
          .normalize();
        const tip = Math.min(1, ((1 - local) * segments) / 1.5);
        const collarLength = Math.max(
          spec.radius * 4,
          parent?.spec.radius ?? 0,
        );
        const collar =
          spec.level > 0
            ? 1 +
              0.32 *
                Math.exp(
                  -Math.pow((t * length) / Math.max(collarLength, 0.01), 2) * 3,
                )
            : 1;
        const radius =
          spec.radius *
          (0.22 + 0.78 * maturity) *
          Math.pow(1 - t, 0.68) *
          tip *
          collar *
          (age > 0 ? 1 : 0);
        for (let j = 0; j <= sides; j++) {
          const angle = (j / sides) * Math.PI * 2,
            c = -Math.cos(angle),
            s = Math.sin(angle);
          const lobe =
            1 +
            0.025 * Math.sin(5 * angle + t * 4 + spec.phase) +
            0.012 * Math.sin(9 * angle - t * 6);
          // Cylindrical noise keeps patches continuous around the UV seam.
          const axis = t * length;
          const twist = angle + axis * 0.14 + spec.phase;
          const patch =
            spec.level < 3
              ? barkNoise.noise(c * 4 + spec.phase, s * 4, axis * 3)
              : 0;
          const broad =
            spec.level < 3
              ? barkNoise.noise(c * 1.7, s * 1.7 + spec.phase, axis * 1.2)
              : 0;
          const furrow = Math.pow(
            0.5 + 0.5 * Math.sin(twist * 17 + 0.6 * Math.sin(axis * 2.3)),
            5,
          );
          const chips =
            Math.sin(axis * 19 + Math.sin(angle * 7)) *
            Math.sin(twist * 29 + axis * 4);
          const crossCrack =
            Math.pow(
              0.5 + 0.5 * Math.sin(axis * 13 + broad * 4 + Math.sin(angle * 3)),
              12,
            ) * THREE.MathUtils.smoothstep(patch, -0.2, 0.3);
          const groove =
            spec.level < 3
              ? radius *
                this.relief *
                (0.008 * (0.35 - furrow) * (0.6 + broad) +
                  0.095 * patch +
                  0.012 * chips -
                  0.045 * crossCrack)
              : 0;
          const r = radius * lobe + groove * tip;
          const index = ring * (sides + 1) + j;
          position.setXYZ(
            index,
            center.x + (n.x * c + b.x * s) * r,
            center.y + (n.y * c + b.y * s) * r,
            center.z + (n.z * c + b.z * s) * r,
          );
          let visibility = 1;
          if (
            parentSamples.length > 1 &&
            t * length < (parent!.spec.radius + spec.radius) * 4
          ) {
            vertex.fromBufferAttribute(position, index);
            let distance = Infinity;
            for (let k = 0; k < parentSamples.length - 1; k++) {
              const a = parentSamples[k],
                z = parentSamples[k + 1];
              joinAxis.copy(z.center).sub(a.center);
              const along = THREE.MathUtils.clamp(
                relative.copy(vertex).sub(a.center).dot(joinAxis) /
                  Math.max(joinAxis.lengthSq(), 1e-12),
                0,
                1,
              );
              relative.copy(a.center).addScaledVector(joinAxis, along);
              distance = Math.min(
                distance,
                vertex.distanceTo(relative) -
                  THREE.MathUtils.lerp(a.radius, z.radius, along),
              );
            }
            // Clip against the parent's inner bark envelope, not its tallest ridges.
            // Keep the short fade inside that envelope so emerging roots stay solid.
            const blendWidth = Math.max(spec.radius * 0.08, 0.001);
            visibility = THREE.MathUtils.clamp(
              (distance + blendWidth) / blendWidth,
              -1,
              1,
            );
          }
          join.setX(index, visibility);
          // Use mature circumference so bark does not slide around during radial growth.
          uv.setXY(
            index,
            ((j / sides) * Math.max(0.12, 2 * Math.PI * spec.radius)) / 1.5,
            (t * length) / 1.5,
          );
          bark.setX(index, Math.min(1, radius / 0.25) * tip);
          const tone =
            spec.level < 3
              ? 0.72 +
                0.28 *
                  THREE.MathUtils.smoothstep(patch + broad * 0.6, -0.35, 0.4)
              : 0.92;
          color.setXYZ(index, tone, tone, tone);
        }
      }
      geometry.computeVertexNormals();
      const normals = geometry.getAttribute("normal");
      // Average duplicate seam vertices after recalculating the displaced surface normals.
      for (let ring = 0; ring <= segments; ring++) {
        const a = ring * (sides + 1),
          z = a + sides;
        n.fromBufferAttribute(normals, a)
          .add(b.fromBufferAttribute(normals, z))
          .normalize();
        normals.setXYZ(a, n.x, n.y, n.z);
        normals.setXYZ(z, n.x, n.y, n.z);
      }
    }
    if (dirty)
      for (const name of [
        "position",
        "normal",
        "uv",
        "barkWeight",
        "color",
        "joinVisibility",
      ])
        this.mesh.geometry.getAttribute(name).needsUpdate = true;
  }
  setMaterial(material: THREE.Material) {
    this.mesh.material = material;
  }
  get visibleBranches() {
    return this.visible;
  }
  get vertexCount() {
    return this.mesh.geometry.attributes.position.count;
  }
  dispose() {
    this.parts.forEach((p) => p.geometry.dispose());
    this.mesh.geometry.dispose();
  }
}
