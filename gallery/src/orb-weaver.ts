import * as THREE from "three";
import type { SpiderId } from "./spider-species";
import { createArthropod } from "./arthropod-models";
import {
  sampleOrb,
  pinFreedom,
  restingDrop,
  type OrbPlan,
} from "./orb-construction";
import { createModelMaterial } from "./print-stage";

export const silkColors = {
  frame: 0xb5b9a5,
  radius: 0x9eaa9f,
  scaffold: 0x788d87,
  capture: 0xd8c992,
};

export function createOrbWeaver(
  plan: OrbPlan,
  material = createModelMaterial,
  filamentScale = 1,
  species: SpiderId = "clavata",
) {
  const group = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0),
    matrix = new THREE.Matrix4(),
    rotation = new THREE.Quaternion();
  const axis = new THREE.Vector3(),
    mid = new THREE.Vector3(),
    scale = new THREE.Vector3();
  function span(a: THREE.Vector3, b: THREE.Vector3, r: number) {
    axis.subVectors(b, a);
    const length = axis.length();
    rotation.setFromUnitVectors(up, axis.divideScalar(Math.max(length, 1e-8)));
    return matrix.compose(
      mid.copy(a).lerp(b, 0.5),
      rotation,
      scale.set(r, Math.max(length, 1e-6), r),
    );
  }

  const gauges = {
    frame: 0.0058,
    radius: 0.004,
    scaffold: 0.003,
    capture: 0.0028,
  };

  type Strand = (typeof plan.strands)[number];

  const load = new THREE.Vector3();
  let pressure = 0;
  function deflection(p: THREE.Vector3, freedom: number) {
    const d = p.distanceToSquared(load);
    return (
      freedom *
      (0.09 / (1 + 0.23 * p.distanceToSquared(plan.hub)) +
        pressure * Math.exp(-2.8 * d))
    );
  }
  function settlePoint(p: THREE.Vector3) {
    const freedom = pinFreedom(p, plan.anchors);
    const bend = deflection(p, freedom);
    p.y -= restingDrop(p, freedom) + bend;
    p.z -= bend * 0.8;
    return p;
  }
  // Transverse silk hangs between spokes. Vertical spans have little visible sag.
  function spanDrop(s: Strand, u: number) {
    const slack =
      s.kind === "capture" ? 0.12 : s.kind === "scaffold" ? 0.075 : 0;
    return slack * Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z) * 4 * u * (1 - u);
  }
  function strandPoint(s: Strand, u: number, out: THREE.Vector3) {
    out.lerpVectors(s.a, s.b, u);
    out.y -= spanDrop(s, u);
    if (s.kind === "capture")
      out.z -= s.a.distanceTo(s.b) * 0.035 * 4 * u * (1 - u);
    return out;
  }
  const sides = 5;
  const ringX = Array.from({ length: sides }, (_, i) =>
    Math.cos((i * Math.PI * 2) / sides),
  );
  const ringZ = Array.from({ length: sides }, (_, i) =>
    Math.sin((i * Math.PI * 2) / sides),
  );
  const cross = new THREE.Vector3(),
    normal = new THREE.Vector3();
  const tangent = new THREE.Vector3(),
    sample = new THREE.Vector3();
  function silkGeometry(strands: Strand[]) {
    const centers: THREE.Vector3[] = [],
      freedom: number[] = [],
      ends = [0];
    const indices: number[] = [],
      normals: number[] = [],
      rgb: number[] = [];
    const rest: number[] = [];
    for (const s of strands) {
      const length = s.a.distanceTo(s.b);
      const gauge = gauges[s.kind] * filamentScale;
      // A tensioned stay spans its two deformed endpoints as one straight tube.
      const steps = s.taut ? 1 : Math.max(4, Math.ceil(length / 0.075));
      const color = new THREE.Color(silkColors[s.kind]);
      tangent.subVectors(s.b, s.a).normalize();
      cross.set(-tangent.y, tangent.x, 0).normalize();
      for (let j = 0; j <= steps; j++) {
        strandPoint(s, j / steps, sample);
        centers.push(sample.clone());
        const mobility = pinFreedom(sample, plan.anchors);
        freedom.push(mobility);
        const drop = restingDrop(sample, mobility);
        const base = rest.length / 3;
        for (let k = 0; k < sides; k++) {
          normal
            .crossVectors(tangent, cross)
            .multiplyScalar(ringZ[k])
            .addScaledVector(cross, ringX[k]);
          rest.push(
            sample.x + normal.x * gauge,
            sample.y - drop + normal.y * gauge,
            sample.z + normal.z * gauge,
          );
          normals.push(normal.x, normal.y, normal.z);
          rgb.push(color.r, color.g, color.b);
          if (j < steps) {
            const a = base + k,
              b = base + ((k + 1) % sides);
            indices.push(a, b, a + sides, b, b + sides, a + sides);
          }
        }
      }
      ends.push(indices.length);
    }
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.Float32BufferAttribute(rest, 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    geometry.setAttribute("position", position);
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(normals, 3),
    );
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
    geometry.setIndex(indices);
    function update(count: number) {
      geometry.setDrawRange(0, ends[count]);
      const rings = ends[count] / (6 * sides) + count;
      for (let j = 0; j < rings; j++) {
        const bend = deflection(centers[j], freedom[j]);
        for (let k = 0; k < sides; k++) {
          const i = j * sides + k;
          position.setY(i, rest[i * 3 + 1] - bend);
          position.setZ(i, rest[i * 3 + 2] - bend * 0.8);
        }
      }
      position.needsUpdate = true;
    }
    return { geometry, update };
  }
  let woven = silkGeometry(plan.strands);
  const silk = new THREE.Mesh(woven.geometry, material());
  silk.name = "Attached silk";
  group.add(silk);
  const running = new THREE.Line(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(new Float32Array(17 * 3), 3),
    ),
    new THREE.LineBasicMaterial({ color: 0xe4d7a7 }),
  );
  running.frustumCulled = false;
  running.name = "Silk from spinnerets";
  group.add(running);

  const size = 0.236,
    spider = new THREE.Group();
  spider.scale.setScalar(size);
  group.add(spider);
  const body = new THREE.Mesh(
    createArthropod("spider", 45, "morpho", species, "body"),
    material(),
  );
  spider.add(body);
  const silkTip = new THREE.Vector3(0, 1.28, -0.09);
  for (const x of [-0.045, 0.045]) {
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 8),
      material({ vertexColors: false, color: 0x6e614c }),
    );
    tip.position.set(x, 1.19, -0.075);
    tip.scale.set(0.046, 0.11, 0.05);
    spider.add(tip);
  }
  const leadX = [1.3, 1.63, 1.48, 1.23],
    leadY = [-1.89, -1.12, 0.84, 1.81];
  const limb = new THREE.CylinderGeometry(0.78, 1, 1, 8, 16),
    bands = new Float32Array(limb.attributes.position.count * 3);
  for (let i = 0; i < limb.attributes.position.count; i++) {
    const t = limb.attributes.position.getY(i) + 0.5,
      c = new THREE.Color(
        (t > 0.14 && t < 0.29) || (t > 0.78 && t < 0.88) ? 0xd3b55a : 0x343732,
      );
    c.toArray(bands, i * 3);
  }
  limb.setAttribute("color", new THREE.BufferAttribute(bands, 3));
  const legs = new THREE.InstancedMesh(limb, material(), 40);
  legs.name = "Eight articulated legs";
  legs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  legs.frustumCulled = false;
  group.add(legs);
  const feet = Array.from({ length: 8 }, () => ({
    at: new THREE.Vector3(),
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    beat: -1,
    stepped: 0,
  }));
  const closest = new THREE.Vector3(),
    line = new THREE.Line3();
  function grip(
    preferred: THREE.Vector3,
    hip: THREE.Vector3,
    reach: number,
    t: number,
    out: THREE.Vector3,
  ) {
    let best = Infinity;
    for (const s of plan.strands) {
      if (s.ready > t) break;
      if (s.kind === "capture") continue;
      line.set(s.a, s.b);
      const center = line.closestPointToPointParameter(hip, false),
        length = line.distance();
      line.at(center, closest);
      const room = reach * reach - closest.distanceToSquared(hip);
      if (room < 0) continue;
      const half = Math.sqrt(room) / length,
        lo = Math.max(0, center - half),
        hi = Math.min(1, center + half);
      if (lo > hi) continue;
      const u = THREE.MathUtils.clamp(
        line.closestPointToPointParameter(preferred, false),
        lo,
        hi,
      );
      line.at(u, closest);
      closest.y -= spanDrop(s, u);
      const d = closest.distanceToSquared(preferred);
      if (d < best) {
        best = d;
        out.copy(closest);
      }
    }
    if (!Number.isFinite(best)) out.copy(preferred);
  }
  const footLead = new THREE.Vector3(),
    hip = new THREE.Vector3(),
    coxa = new THREE.Vector3(),
    knee = new THREE.Vector3(),
    ankle = new THREE.Vector3(),
    toe = new THREE.Vector3(),
    foot = new THREE.Vector3(),
    pole = new THREE.Vector3(),
    along = new THREE.Vector3(),
    spinnerets = new THREE.Vector3(),
    offset = new THREE.Vector3();
  let previous = -10,
    complete = 0;
  function poseAt(t: number, pose = sampleOrb(plan, t), clock = t) {
    const seek =
      clock < previous || Math.abs(clock - previous) > 0.6 || t === 0;
    if (seek) complete = 0;
    while (complete > 0 && plan.strands[complete - 1].ready > t) complete--;
    while (complete < plan.strands.length && plan.strands[complete].ready <= t)
      complete++;
    load.copy(pose.point);
    pressure =
      0.135 +
      0.023 *
        Math.sin((pose.distance * 2 * Math.PI) / 0.205) *
        (pose.finished ? 0 : 1);
    woven.update(complete);
    const targetAngle = Math.atan2(pose.heading.x, -pose.heading.y);
    const turn = Math.atan2(
      Math.sin(targetAngle - spider.rotation.z),
      Math.cos(targetAngle - spider.rotation.z),
    );
    spider.rotation.z = seek
      ? targetAngle
      : spider.rotation.z +
        turn * (1 - Math.exp(-Math.max(0, clock - previous) * 15));
    offset
      .copy(silkTip)
      .multiplyScalar(size)
      .applyQuaternion(spider.quaternion);
    spider.position.copy(pose.point).sub(offset);
    spider.position.z += 0.042 * (1 - pose.attachment);
    spider.updateMatrix();
    const bodyShift = offset.copy(spider.position);
    settlePoint(bodyShift);
    bodyShift.sub(spider.position);
    spinnerets.copy(silkTip).applyMatrix4(spider.matrix);
    running.visible =
      t > 0 &&
      !!pose.anchor &&
      !pose.finished &&
      spinnerets.distanceToSquared(pose.anchor) > 0.00001;
    if (running.visible) {
      const points = running.geometry.attributes.position;
      const slack =
        0.065 * spinnerets.distanceTo(pose.anchor!) * (1 - pose.attachment);
      const tipShift = closest.copy(spinnerets);
      settlePoint(tipShift);
      tipShift.sub(spinnerets);
      for (let j = 0; j < points.count; j++) {
        const u = j / (points.count - 1);
        sample.lerpVectors(pose.anchor!, spinnerets, u);
        settlePoint(sample);
        sample.y += (bodyShift.y - tipShift.y) * u;
        sample.z += (bodyShift.z - tipShift.z) * u;
        sample.y -= slack * 4 * u * (1 - u);
        points.setXYZ(j, sample.x, sample.y, sample.z);
      }
      points.needsUpdate = true;
    }
    for (let leg = 0; leg < 8; leg++) {
      const side = leg < 4 ? -1 : 1,
        pair = leg % 4,
        state = feet[leg];
      hip
        .set(side * 0.18, -0.56 + pair * 0.085, 0.09)
        .applyMatrix4(spider.matrix);
      coxa
        .set(side * 0.34, -0.56 + pair * 0.085, 0.12)
        .applyMatrix4(spider.matrix);
      const beat = Math.floor(
        pose.distance / 0.205 +
          [0, 0.56, 0.12, 0.63][pair] +
          (side > 0 ? 0.49 : 0),
      );
      const upper = size * (pair === 2 ? 1.08 : 1.27),
        lower = size * (pair === 2 ? 1.38 : 1.64);
      if (
        seek ||
        beat !== state.beat ||
        state.to.distanceTo(coxa) > upper + lower + 0.04
      ) {
        footLead
          .set(side * leadX[pair], leadY[pair], -0.14)
          .applyMatrix4(spider.matrix);
        if (!pose.finished) footLead.addScaledVector(pose.direction, 0.068);
        state.from.copy(state.at);
        grip(footLead, coxa, (upper + lower) * 0.94, t, state.to);
        state.beat = beat;
        state.stepped = clock;
        if (seek) state.from.copy(state.to);
      }
      const swing = seek ? 1 : Math.min(1, (clock - state.stepped) / 0.102);
      state.at
        .copy(state.from)
        .lerp(state.to, THREE.MathUtils.smoothstep(swing, 0, 1));
      state.at.z += 0.056 * Math.sin(swing * Math.PI);
      foot.copy(state.at);
      if (
        pair === 3 &&
        side === (Math.sin(pose.distance) > 0 ? 1 : -1) &&
        pose.attachment > 0
      ) {
        foot.lerp(spinnerets, pose.attachment * 0.82);
      } else if (pair === 1 && pose.attachment > 0) {
        foot.addScaledVector(pose.direction, 0.038 * pose.attachment);
        foot.z += 0.03 * pose.attachment;
      }
      settlePoint(foot);
      hip.add(bodyShift);
      coxa.add(bodyShift);
      along.subVectors(foot, coxa);
      const d = Math.max(0.001, along.length());
      along.divideScalar(d);
      const run = THREE.MathUtils.clamp(
        (upper * upper - lower * lower + d * d) / (2 * d),
        -upper,
        upper,
      );
      pole
        .set(side * 0.55, pair < 2 ? -0.12 : 0.15, 0.86)
        .applyQuaternion(spider.quaternion);
      pole.addScaledVector(along, -pole.dot(along)).normalize();
      knee
        .copy(coxa)
        .addScaledVector(along, run)
        .addScaledVector(
          pole,
          Math.sqrt(Math.max(0, upper * upper - run * run)),
        );
      ankle.copy(knee).lerp(foot, 0.56);
      ankle.z += 0.023;
      toe.copy(knee).lerp(foot, 0.88);
      toe.z += 0.009;
      const joints = [hip, coxa, knee, ankle, toe, foot];
      for (let j = 0; j < 5; j++)
        legs.setMatrixAt(
          leg * 5 + j,
          span(
            joints[j],
            joints[j + 1],
            size * [0.049, 0.042, 0.032, 0.023, 0.014][j],
          ),
        );
    }
    spider.position.add(bodyShift);
    legs.instanceMatrix.needsUpdate = true;
    previous = clock;
  }
  function changeWeave(next: OrbPlan) {
    plan = next;
    const old = woven.geometry;
    woven = silkGeometry(plan.strands);
    silk.geometry = woven.geometry;
    old.dispose();
    complete = 0;
  }
  return { group, spider, body, poseAt, strandPoint, settlePoint, changeWeave };
}
