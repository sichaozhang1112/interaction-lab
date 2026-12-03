import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createArthropod } from "./arthropod-models";
import { planOrb, sampleOrb } from "./orb-construction";
import { createModelMaterial, createPrintStage } from "./print-stage";

const plan = planOrb(),
  camera = new THREE.PerspectiveCamera(37, 1, 0.05, 100);
const stage = createPrintStage(camera, { fitPortrait: true });
stage.renderer.toneMappingExposure = 0.88;
stage.print.halftone.uniforms.screenEnabled.value = false;
const orbit = new OrbitControls(camera, stage.canvas);
stage.canvas.classList.add("orbit");
orbit.enableDamping = true;
orbit.minDistance = 2;
orbit.maxDistance = 19;
const webCenter = new THREE.Vector3(0, -0.17, 0);
orbit.target.copy(webCenter);
camera.position.set(0.18, 0.02, 4.85);
orbit.update();
orbit.addEventListener("change", stage.invalidate);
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

const filament = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
const strandIndexCount = filament.index!.count;
const gauges = { frame: 0.01, radius: 0.007, scaffold: 0.005, capture: 0.0044 };
const colors = {
  frame: 0xb5b9a5,
  radius: 0x9eaa9f,
  scaffold: 0x788d87,
  capture: 0xd8c992,
};
const threads = plan.strands.map((s) => {
  const g = filament.clone().applyMatrix4(span(s.a, s.b, gauges[s.kind]));
  const c = new THREE.Color(colors[s.kind]),
    values = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < values.length; i += 3) c.toArray(values, i);
  g.setAttribute("color", new THREE.BufferAttribute(values, 3));
  return g;
});
const woven = mergeGeometries(threads)!;
threads.forEach((g) => g.dispose());
const silk = new THREE.Mesh(woven, createModelMaterial());
silk.name = "Attached silk";
stage.scene.add(silk);
const running = new THREE.Mesh(
  filament,
  createModelMaterial({ vertexColors: false, color: 0xe4d7a7 }),
);
running.name = "Silk from spinnerets";
stage.scene.add(running);

const size = 0.236,
  spider = new THREE.Group();
spider.scale.setScalar(size);
stage.scene.add(spider);
const body = new THREE.Mesh(
  createArthropod("spider", 45, "morpho", "clavata", "body"),
  createModelMaterial(),
);
spider.add(body);
// At specimen distance the frame follows the spider. Zooming out centers the complete web.
const lastFocus = webCenter.clone();
const focus = new THREE.Vector3();
function followSpider() {
  const distance = camera.position.distanceTo(orbit.target);
  const amount = 1 - THREE.MathUtils.smoothstep(distance, 4.5, 9.5);
  focus.copy(webCenter).lerp(spider.position, amount).sub(lastFocus);
  if (focus.lengthSq() < 1e-10) return false;
  orbit.target.add(focus);
  camera.position.add(focus);
  lastFocus.add(focus);
  return true;
}
const silkTip = new THREE.Vector3(0, 1.28, -0.09);
for (const x of [-0.045, 0.045]) {
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 8),
    createModelMaterial({ vertexColors: false, color: 0x6e614c }),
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
const legs = new THREE.InstancedMesh(limb, createModelMaterial(), 40);
legs.name = "Eight articulated legs";
legs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
legs.frustumCulled = false;
stage.scene.add(legs);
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
    line.at(
      THREE.MathUtils.clamp(
        line.closestPointToPointParameter(preferred, false),
        lo,
        hi,
      ),
      closest,
    );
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
let elapsed = 0,
  previous = -10,
  complete = 0;
function poseAt(t: number) {
  const pose = sampleOrb(plan, t),
    seek = t < previous || Math.abs(t - previous) > 0.6;
  if (seek) complete = 0;
  while (complete < plan.strands.length && plan.strands[complete].ready <= t)
    complete++;
  woven.setDrawRange(0, complete * strandIndexCount);
  const targetAngle = Math.atan2(pose.heading.x, -pose.heading.y);
  const turn = Math.atan2(
    Math.sin(targetAngle - spider.rotation.z),
    Math.cos(targetAngle - spider.rotation.z),
  );
  spider.rotation.z = seek
    ? targetAngle
    : spider.rotation.z +
      turn * (1 - Math.exp(-Math.max(0, t - previous) * 15));
  offset.copy(silkTip).multiplyScalar(size).applyQuaternion(spider.quaternion);
  spider.position.copy(pose.point).sub(offset);
  spider.position.z += 0.042 * (1 - pose.attachment);
  spider.updateMatrixWorld(true);
  spinnerets.copy(silkTip).applyMatrix4(spider.matrixWorld);
  running.visible =
    !!pose.anchor &&
    !pose.finished &&
    spinnerets.distanceToSquared(pose.anchor) > 0.00001;
  if (running.visible) {
    span(pose.anchor!, spinnerets, 0.0055).decompose(
      running.position,
      running.quaternion,
      running.scale,
    );
  }
  for (let leg = 0; leg < 8; leg++) {
    const side = leg < 4 ? -1 : 1,
      pair = leg % 4,
      state = feet[leg];
    hip
      .set(side * 0.18, -0.56 + pair * 0.085, 0.09)
      .applyMatrix4(spider.matrixWorld);
    coxa
      .set(side * 0.34, -0.56 + pair * 0.085, 0.12)
      .applyMatrix4(spider.matrixWorld);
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
        .applyMatrix4(spider.matrixWorld);
      if (!pose.finished) footLead.addScaledVector(pose.direction, 0.068);
      state.from.copy(state.at);
      grip(footLead, coxa, (upper + lower) * 0.94, t, state.to);
      state.beat = beat;
      state.stepped = t;
      if (seek) state.from.copy(state.to);
    }
    const swing = seek ? 1 : Math.min(1, (t - state.stepped) / 0.102);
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
      .addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - run * run)));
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
  legs.instanceMatrix.needsUpdate = true;
  previous = t;
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const replay = document.querySelector<HTMLButtonElement>("#web-replay")!;
elapsed = reduced.matches ? plan.duration : plan.captureStart;
let playing = !reduced.matches;
poseAt(elapsed);
replay.addEventListener("click", () => {
  elapsed = 0;
  previous = -10;
  playing = true;
  poseAt(0);
  stage.invalidate();
});
reduced.addEventListener("change", () => {
  playing = !reduced.matches && elapsed < plan.duration;
  stage.invalidate();
});
stage.start(
  body,
  (dt) => {
    if (!playing) {
      const followed = followSpider();
      return orbit.update() || followed;
    }
    elapsed = Math.min(plan.duration, elapsed + dt);
    poseAt(elapsed);
    followSpider();
    orbit.update();
    if (elapsed === plan.duration) playing = false;
    return true;
  },
  false,
);
