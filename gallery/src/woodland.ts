import * as T from "three";
import { windVertex } from "./meadow-wind";
import { GrowingTree, createBranches } from "./growing-tree";
import { createWoodlandCanopy } from "./woodland-canopy";
import { TreePrint } from "./tree-print";
import { createArthropod, createButterflyMesh } from "./arthropod-models";
import { ButterflyDeformation } from "./butterfly-deformation";
import { createSilkParcel } from "./silk-parcel";
import {
  planOrb,
  sampleOrb,
  woodlandMotifs,
  woodlandWeaving,
} from "./orb-construction";
import {
  createFlock,
  createMeadowFlockParameters,
  scatterFlock,
  stepFlock,
  wingAngle,
  type Vec3,
} from "./butterfly-motion";
import { createOrbWeaver } from "./orb-weaver";
import {
  createWoodlandPerches,
  createWoodlandTreeCollider,
  flightClearanceAt,
  pickNextPerch,
  snapPerchToBark,
  steerFlockAroundTree,
  type WoodlandPerch,
} from "./woodland-obstacles";

const canvas = document.querySelector("canvas")!;
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new T.Scene();
scene.background = new T.Color(0x536445);
scene.fog = new T.FogExp2(0x425840, 0.03);
const camera = new T.PerspectiveCamera(38, 1, 0.1, 90);
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const focus = v(1.8, 2.65, 1.1);
camera.position.copy(focus).add(v(-0.3, -3.6, 4.62));
camera.lookAt(focus);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
const print = new TreePrint(renderer, scene, camera, new T.TextureLoader());
print.composer.renderTarget1.samples = print.composer.renderTarget2.samples = 2;
print.cyanotype.enabled = print.halftone.enabled = false;
print.highlightGlow.strength = 0.09;
const film = print.projectionOutput.uniforms;
film.saturation.value = 1.48;
film.filmGradeStrength.value = 0.66;
film.filmWarmth.value = 0.09;
film.filmContrast.value = 0.22;
film.filmGrainStrength.value = 0.47;
scene.add(new T.HemisphereLight(0xf9f5e4, 0x8eabad, 2.2));
const sun = new T.DirectionalLight(0xfff4df, 2.2);
sun.position.set(-4.5, 9.75, -6.5);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -7,
  right: 7,
  top: 7,
  bottom: -7,
  near: 0.1,
  far: 32,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.012;
sun.shadow.autoUpdate = false;
sun.shadow.needsUpdate = true;
scene.add(sun);

// Keep the branch centerlines for perches and silk ties on the same tree.
const bark = new T.MeshStandardMaterial({
  color: 0x89796a,
  vertexColors: true,
  roughness: 0.94,
});
// Bark pigment follows the grain beneath the canopy shadows.
bark.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 barkPoint;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n barkPoint=position;",
    );
  shader.fragmentShader =
    "varying vec3 barkPoint;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
    #include <color_fragment>
    vec3 p = barkPoint;
    float light = sin(p.y*3.3+p.z*2.4)*sin(p.x*4.7+p.y*2.8);
    float sunspot = smoothstep(-1.2,1.6,light);
    float fissure = sin(p.y*33.0 + p.z*64.0 + 4.0*sin(5.0*p.x+p.y)) * sin(p.x*43.0-p.y*12.0);
    diffuseColor.rgb *= 0.94+0.085*fissure;
    diffuseColor.rgb *= mix(vec3(0.87,0.90,0.87),vec3(1.15,1.12,1.05),sunspot);
  `,
    );
};
const originalBranches = createBranches();
const mainLimbs = originalBranches.filter((b) => b.level === 1);
const removed = mainLimbs[2];
const indexMap = new Map<number, number>();
const branches = originalBranches.filter((b, i) => {
  if (b === removed || (b.parent >= 0 && !indexMap.has(b.parent))) return false;
  indexMap.set(i, indexMap.size);
  if (b.parent >= 0) b.parent = indexMap.get(b.parent)!;
  return true;
});
// Keep the lower fork on the silhouette; its inward shoot grows out to the right.
const lowerFork = mainLimbs[1];
const shoot = branches
  .filter((b) => branches[b.parent] === lowerFork)
  .reduce((a, b) =>
    a.curve.getPoint(0).distanceToSquared(v(3, 1.3, 1)) <
    b.curve.getPoint(0).distanceToSquared(v(3, 1.3, 1))
      ? a
      : b,
  );
const pivot = shoot.curve.getPoint(0);
const lean = new T.Quaternion().setFromUnitVectors(
  shoot.curve.getPoint(1).sub(pivot).normalize(),
  v(1, 0.45, -0.45).normalize(),
);
const bent = new Set<number>();
branches.forEach((b, i) => {
  if (b !== shoot && !bent.has(b.parent)) return;
  bent.add(i);
  for (const p of b.curve.points) p.sub(pivot).applyQuaternion(lean).add(pivot);
  b.curve.updateArcLengths();
});
branches[0].radius *= 1.2;
lowerFork.radius *= 1.16;
const specimen = new GrowingTree(bark, branches);
specimen.update(specimen.endTime);
const tree = specimen.group;
tree.children[0].castShadow = tree.children[0].receiveShadow = true;

const windTime = { value: 0 };
const blade = new T.Shape();
blade.moveTo(0, -1);
blade.quadraticCurveTo(-1.5, -0.1, 0, 1);
blade.quadraticCurveTo(1.4, 0.2, 0, -1);
const leaf = new T.ShapeGeometry(blade, 7);
const leafPos = leaf.attributes.position;
const leafPigment = [];
for (let i = 0; i < leafPos.count; i++) {
  const x = leafPos.getX(i),
    y = leafPos.getY(i);
  leafPos.setZ(i, 0.18 * (1 - y * y) - 0.22 * Math.abs(x));
  const tint = new T.Color(0x667c55).lerp(
    new T.Color(0xb1bd7a),
    0.5 + 0.35 * y + 0.13 * x,
  );
  leafPigment.push(tint.r, tint.g, tint.b);
}
leaf.setAttribute("color", new T.Float32BufferAttribute(leafPigment, 3));
leaf.computeVertexNormals();
// The narrow end of the blade is the petiole; its local origin stays on the twig.
leaf.translate(0, 1, 0);
const material = new T.MeshStandardMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  roughness: 0.85,
});
material.onBeforeCompile = (shader) => {
  shader.uniforms.meadowTime = windTime;
  shader.vertexShader =
    windVertex +
    shader.vertexShader
      .replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nvec2 bend=stemBend(); objectNormal=bendNormal(objectNormal,position.y,bend);",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed=bendPosition(transformed,bend);",
      );
};
const terminals = branches.filter((b) => b.level === 5);
const foliage = new T.InstancedMesh(leaf, material, terminals.length);
const matrix = new T.Object3D();
terminals.forEach((b, i) => {
  matrix.position.copy(b.curve.getPointAt(1));
  matrix.quaternion.setFromUnitVectors(v(0, 1, 0), b.curve.getTangentAt(1));
  matrix.rotateY(b.phase);
  matrix.rotateZ(0.45 * Math.sin(b.phase));
  matrix.scale
    .set(0.061, 0.115, 0.058)
    .multiplyScalar(0.86 + 0.25 * Math.sin(b.phase));
  matrix.updateMatrix();
  foliage.setMatrixAt(i, matrix.matrix);
});
foliage.castShadow = true;
foliage.receiveShadow = true;
tree.add(foliage);
// Look up along the leaning trunk into the fork and canopy.
const fork = new T.Group();
fork.rotation.x = 0.32;
fork.position.copy(focus).sub(focus.clone().applyQuaternion(fork.quaternion));
fork.add(tree);
scene.add(fork);
fork.updateMatrixWorld(true);
const treeCollider = createWoodlandTreeCollider(branches, tree.matrixWorld);
const cameraBias = new T.Vector3(0, 0.25, 1).normalize();
const BUTTERFLY_CLEARANCE = 0.185;
const FLIGHT_CLEARANCE = 0.215;
const PERCH_CLEARANCE = 0.02;
const canopy = createWoodlandCanopy(renderer, camera);
scene.background = canopy.texture;
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.zoom = Math.min(1, camera.aspect / 1.5);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
  print.resize(innerWidth, innerHeight);
  canopy.render(innerWidth, innerHeight);
}
resize();
window.addEventListener("resize", resize);
const web = new T.Group();
web.position.set(3.23, 3.37, 1.48);
web.scale.set(0.55, 0.54, 0.46);
fork.add(web);
web.updateMatrixWorld(true);
// Select substantial foreground branches in the reference camera's framing,
// then intersect the grown bark triangles to get the actual attachment surface.
const framing = camera.clone();
framing.aspect = 16 / 9;
framing.zoom = 1;
framing.updateProjectionMatrix();
framing.updateMatrixWorld();

const barkMesh = tree.children[0] as T.Mesh;
const ray = new T.Raycaster();
const hubWorld = web.localToWorld(v(-0.12, 0.79, 0.045));
function barkContact(branch: typeof lowerFork, x: number, y: number) {
  const screen = v(2 * x - 1, 1 - 2 * y, 0);
  const candidates = branch.curve
    .getSpacedPoints(100)
    .slice(3, 96)
    .map((p) => tree.localToWorld(p));
  const score = (p: T.Vector3) => {
    const ndc = p.clone().project(framing);
    return (ndc.x - screen.x) ** 2 + (ndc.y - screen.y) ** 2;
  };
  const center = candidates.reduce((a, b) => (score(a) < score(b) ? a : b));
  // Use the quarter of the bark facing both the web and the viewer.
  const approach = hubWorld
    .clone()
    .sub(center)
    .normalize()
    .add(framing.position.clone().sub(center).normalize())
    .normalize();
  const direction = approach.negate();
  ray.set(
    center.clone().addScaledVector(direction, -branch.radius * 1.8),
    direction,
  );
  const hit = ray.intersectObject(barkMesh, false)[0];
  if (!hit || hit.point.distanceTo(center) > branch.radius * 1.9)
    throw new Error("No bark at woodland attachment");
  return web.worldToLocal(hit.point);
}
const contacts = [
  barkContact(mainLimbs[4], 0.4, 0.14),
  barkContact(branches[0], 0.29, 0.34),
  barkContact(branches[0], 0.31, 0.6),
  barkContact(lowerFork, 0.54, 0.86),
  barkContact(lowerFork, 0.72, 0.71),
  barkContact(lowerFork, 0.87, 0.48),
  barkContact(lowerFork, 0.93, 0.18),
];
const crown = barkContact(mainLimbs[4], 0.52, 0.08);
const corners = contacts.map((p, i) => {
  if (i < 3) return p;
  // Suspend the frame inside the fork. Only short outward stays meet the wood.
  const lifted = p.clone().lerp(v(-0.12, 0.79, 0.045), 0.24);
  lifted.y += 0.42;
  const world = web.localToWorld(lifted);
  return web.worldToLocal(
    world.addScaledVector(
      framing.position.clone().sub(world).normalize(),
      0.25,
    ),
  );
});
const frame = { corners, crown, anchors: [...contacts, crown] };
const [firstWeave, ...alternates] = woodlandMotifs.map((motif) =>
  planOrb({ ...frame, motif }),
);
let plan = firstWeave;
const insectMaterial = (options: T.MeshPhysicalMaterialParameters = {}) =>
  new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.72,
    side: T.DoubleSide,
    ...options,
  });
const weaver = createOrbWeaver(plan, insectMaterial, 1.8, "spiny");
web.add(weaver.group);
// The clearing uses the meadow simulation in its own smaller flight volume.
const clearing = new T.Group();
ray.setFromCamera(new T.Vector2(-0.61, -0.5), framing);
ray.ray.at(7.4, clearing.position);
clearing.scale.setScalar(0.115);
clearing.position.y -= 0.32;
scene.add(clearing);
clearing.updateMatrixWorld(true);
const starts: Vec3[] = [
  [-5, 2, 0],
  [-1.5, 3.2, -2],
  [2.1, 4.8, 1.4],
  [4.4, 1.9, 0.6],
];
const visitors = createFlock(starts.length, starts);
const settings = createMeadowFlockParameters();
settings.bounds = { minX: -7, maxX: 7, minY: 1, maxY: 6, minZ: -4, maxZ: 4 };
const kinds = ["morpho", "white", "swallowtail", "peacock"] as const;
const wingStudies = visitors.map((agent, i) => {
  agent.state = "flying";
  agent.duration = Infinity;
  agent.flightHeight = starts[i][1];
  const g = createArthropod("butterfly", 0, kinds[i], "clavata", "flock");
  const mesh = createButterflyMesh(g, insectMaterial());
  mesh.scale.setScalar(0.63);
  clearing.add(mesh);
  return { mesh, wings: new ButterflyDeformation(g) };
});
let active = -1;
let flightAccumulator = 0;
function updateVisitors(dt: number) {
  const free = visitors.filter((_, i) => i !== active);
  flightAccumulator += dt;
  while (flightAccumulator >= 1 / 60) {
    stepFlock(free, starts, 1 / 60, settings);
    steerFlockAroundTree(
      free,
      clearing,
      treeCollider,
      1 / 60,
      settings,
      BUTTERFLY_CLEARANCE,
    );
    flightAccumulator -= 1 / 60;
  }
  visitors.forEach((agent, i) => {
    if (i === active) return;
    const { mesh, wings } = wingStudies[i];
    mesh.position.fromArray(agent.position);
    const [vx, vy, vz] = agent.velocity;
    const climb = T.MathUtils.clamp(
      Math.atan2(vy, Math.max(0.35, Math.hypot(vx, vz))),
      -0.38,
      0.52,
    );
    mesh.rotation.set(
      -Math.PI / 2 + 0.48 + 0.65 * climb,
      agent.heading ?? 0,
      0,
      "YXZ",
    );
    mesh.rotateY((agent.bank ?? 0) + 0.08 * Math.sin(time * 2.1 + agent.phase));
    wings.apply(wingAngle(agent, time));
  });
}
let butterfly = wingStudies[0].mesh;
let flap = wingStudies[0].wings;
let flier = visitors[0];
const cruiseScale = new T.Vector3();
const parcel = createSilkParcel();
const packageSilk = parcel.group;
web.add(packageSilk);

const perches = createWoodlandPerches(
  branches,
  tree.matrixWorld,
  web,
  framing,
  treeCollider,
);
function leftEdge() {
  ray.setFromCamera(new T.Vector2(-1.12, -0.3 - 0.45 * Math.random()), camera);
  const point = ray.ray.at(7.4, new T.Vector3());
  treeCollider.resolve(point, FLIGHT_CLEARANCE, undefined, cameraBias);
  return point;
}
const contact = new T.Vector3();
const lastHuntPoint = new T.Vector3();
let perch: WoodlandPerch = perches[0],
  lastPerch: WoodlandPerch | null = null,
  hopsRemaining = 0,
  restDuration = 2.8,
  target = new T.Vector3(),
  waiting = 1.8,
  age = 0;
let stage:
  | "absent"
  | "arrive"
  | "rest"
  | "depart"
  | "strike"
  | "retrieve"
  | "wrap"
  | "feed"
  | "return" = "absent";
const work = woodlandWeaving(firstWeave, ...alternates);
let workAge = 0;
let weaving = work.at(0).time,
  huntDistance = 0,
  time = 0;
const hunting = () => ["retrieve", "wrap", "feed", "return"].includes(stage);
function change(next: typeof stage) {
  stage = next;
  age = 0;
}

const aim = new T.Quaternion(),
  orientation = new T.Euler(0, 0, 0, "YXZ");
const track = new T.CatmullRomCurve3([], false, "centripetal");
const ahead = new T.Vector3(),
  previousDirection = new T.Vector3(),
  flightWorld = new T.Vector3();
let flightDuration = 1,
  phase = 0,
  bank = 0,
  glide = 0,
  flightStartClearance = BUTTERFLY_CLEARANCE,
  flightEndClearance = BUTTERFLY_CLEARANCE;
function beginFlight(
  next: "arrive" | "depart" | "strike",
  from: T.Vector3,
  to: T.Vector3,
  endpoints: { fromPerch?: WoodlandPerch; toPerch?: WoodlandPerch } = {},
) {
  change(next);
  phase = Math.random() * Math.PI * 2;
  const { fromPerch, toPerch } = endpoints;
  if (toPerch) snapPerchToBark(toPerch, barkMesh, web, ray);
  const fromWorld = web.localToWorld(from.clone());
  const toWorld = toPerch
    ? toPerch.worldPosition.clone()
    : web.localToWorld(to.clone());
  const startClearance = fromPerch
    ? Math.min(PERCH_CLEARANCE, treeCollider.clearance(fromWorld))
    : Math.min(
        FLIGHT_CLEARANCE,
        Math.max(BUTTERFLY_CLEARANCE, treeCollider.clearance(fromWorld)),
      );
  const endClearance = toPerch
    ? Math.min(PERCH_CLEARANCE, treeCollider.clearance(toWorld))
    : FLIGHT_CLEARANCE;
  flightStartClearance = fromPerch ? startClearance : BUTTERFLY_CLEARANCE;
  flightEndClearance = toPerch ? endClearance : BUTTERFLY_CLEARANCE;
  const startNormal = fromPerch?.worldNormal;
  const endNormal = toPerch?.worldNormal;
  const worldPath = treeCollider.planFlightPath(fromWorld, toWorld, {
    flightClearance: FLIGHT_CLEARANCE,
    startClearance,
    endClearance,
    startNormal,
    endNormal,
    preferredSide: cameraBias,
    phase,
    rise: 0.3 + 0.28 * Math.random(),
    sway: 0.26 + 0.26 * Math.random(),
  });
  track.points = worldPath.map((p) => web.worldToLocal(p));
  track.updateArcLengths();
  flightDuration = T.MathUtils.clamp(
    track.getLength() / (2.4 + 0.65 * Math.random()),
    1.7,
    6,
  );
  track.getTangentAt(0, previousDirection);
  bank = 0;
  butterfly.position.copy(from);
}
function fly(dt: number) {
  const u = Math.min(1, age / flightDuration),
    landing = stage === "arrive";
  // Decelerate into the perch; leave it with a short climbing acceleration.
  const travel = landing ? u * (2 - u) : u * u * (2 - u);
  track.getPointAt(travel, butterfly.position);
  track.getTangentAt(travel, ahead);
  const envelope = Math.sin(Math.PI * u);
  glide = T.MathUtils.smoothstep(Math.sin(phase + age * 3.2), 0.3, 0.92);
  butterfly.position.y +=
    0.075 * envelope * (1 - glide) * Math.sin(flier.wingPhase ?? 0);
  const reqClearance = flightClearanceAt(
    travel,
    BUTTERFLY_CLEARANCE,
    flightStartClearance,
    flightEndClearance,
  );
  flightWorld.copy(butterfly.position);
  web.localToWorld(flightWorld);
  if (treeCollider.resolve(flightWorld, reqClearance, undefined, cameraBias)) {
    web.worldToLocal(flightWorld);
    butterfly.position.copy(flightWorld);
  }
  const turn = previousDirection.z * ahead.x - previousDirection.x * ahead.z;
  bank = T.MathUtils.damp(
    bank,
    T.MathUtils.clamp((turn / Math.max(dt, 0.001)) * 0.56, -0.65, 0.65),
    6,
    dt,
  );
  orientation.set(
    -Math.PI / 2 + 0.4 + 0.58 * Math.asin(T.MathUtils.clamp(ahead.y, -1, 1)),
    Math.atan2(-ahead.x, -ahead.z),
    bank,
    "YXZ",
  );
  aim.setFromEuler(orientation);
  if (landing) aim.slerp(perch.rotation, T.MathUtils.smoothstep(u, 0.69, 1));
  butterfly.quaternion.slerp(aim, 1 - Math.exp(-10 * dt));
  previousDirection.copy(ahead);
  flier.state =
    landing && u > 0.69
      ? "landing"
      : !landing && u < 0.16
        ? "taking-off"
        : "flying";
  flier.age = flier.state === "landing" ? (u - 0.69) * flightDuration : age;
  flier.duration =
    flier.state === "landing" ? flightDuration * 0.31 : flightDuration;
  return u >= 1;
}
function approachWeb(from: T.Vector3, fromPerch?: WoodlandPerch) {
  const sticky = plan.strands.filter(
    (s) =>
      s.kind === "capture" &&
      s.ready <= Math.min(weaving, work.permanentThrough),
  );
  if (!sticky.length || Math.random() >= 0.48) return false;
  weaver.strandPoint(
    sticky[Math.floor(Math.random() * sticky.length)],
    0.5,
    target,
  );
  beginFlight("strike", from, weaver.settlePoint(contact.copy(target)), {
    fromPerch,
  });
  return true;
}
function releaseVisitor(replace: boolean) {
  const worldPoint = replace
    ? leftEdge()
    : butterfly.getWorldPosition(new T.Vector3());
  if (!replace) {
    const outNormal = new T.Vector3();
    const fallback = stage === "rest" ? perch.worldNormal : cameraBias;
    if (
      treeCollider.resolve(
        worldPoint,
        BUTTERFLY_CLEARANCE,
        outNormal,
        fallback,
      ) &&
      flier.fleeVelocity
    ) {
      const flee = v(...flier.fleeVelocity);
      const vn = flee.dot(outNormal);
      if (vn < 0) flee.addScaledVector(outNormal, -1.2 * vn);
      flier.fleeVelocity = [flee.x, flee.y, flee.z];
    }
  }
  const point = clearing.worldToLocal(worldPoint);
  clearing.add(butterfly);
  butterfly.position.copy(point);
  butterfly.scale.setScalar(0.63);
  butterfly.visible = true;
  flier.position = point.toArray();
  flier.state = "flying";
  flier.duration = Infinity;
  if (replace) {
    flier.velocity = [3, 0.25, 0];
    flier.heading = -Math.PI / 2;
    flier.fleeTime = 0;
    flier.fleeVelocity = undefined;
    flier.age = 0;
  }
  active = -1;
  waiting = 2.5 + Math.random() * 3.5;
  change("absent");
}
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const rect = canvas.getBoundingClientRect();
  ray.setFromCamera(
    new T.Vector2(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height,
    ),
    camera,
  );
  weaver.pluckRay(ray.ray);
  const origin = clearing.worldToLocal(ray.ray.origin.clone()).toArray();
  const direction = ray.ray.direction.toArray(); // The clearing has uniform scale and no rotation.
  scatterFlock(
    visitors.filter((_, i) => i !== active),
    origin,
    direction,
  );
  if (active < 0 || hunting()) return;
  flier.position = clearing
    .worldToLocal(butterfly.getWorldPosition(new T.Vector3()))
    .toArray();
  if (scatterFlock([flier], origin, direction)) releaseVisitor(false);
});
function update(dt: number) {
  time += dt;
  updateVisitors(dt);
  windTime.value = time;
  age += dt;
  if (!hunting()) workAge += dt;
  const progress = work.at(workAge);
  if (progress.plan !== plan) {
    plan = progress.plan;
    weaver.changeWeave(plan);
  }
  weaving = progress.time;
  const pose = sampleOrb(plan, weaving);
  if (progress.removing) {
    pose.direction.negate();
    pose.heading.copy(pose.direction);
    pose.finished = false;
  }
  const onHunt = hunting();
  if (active >= 0) butterfly.visible = stage !== "feed" && stage !== "return";
  packageSilk.visible = stage === "wrap" || stage === "feed";
  if (stage === "absent" && age >= waiting) {
    const candidates = visitors
      .map((agent, i) => ({ agent, i }))
      .filter(
        ({ agent }) =>
          !(agent.fleeTime && agent.fleeTime > 0) &&
          Math.abs(agent.position[0]) < 7,
      );
    if (candidates.length) {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      active = pick.i;
      flier = pick.agent;
      butterfly = wingStudies[active].mesh;
      flap = wingStudies[active].wings;
      web.attach(butterfly);
      cruiseScale.copy(butterfly.scale);
      perch = snapPerchToBark(
        pickNextPerch(perches, lastPerch),
        barkMesh,
        web,
        ray,
      );
      lastPerch = perch;
      hopsRemaining =
        Math.random() < 0.65 ? 1 + Math.floor(Math.random() * 2) : 0;
      restDuration = 2.4 + Math.random() * 1.8;
      if (Math.random() >= 0.5 || !approachWeb(butterfly.position))
        beginFlight("arrive", butterfly.position, perch.position, {
          toPerch: perch,
        });
    }
  } else if (stage === "arrive") {
    if (fly(dt)) change("rest");
  } else if (stage === "rest") {
    butterfly.position.copy(perch.position);
    butterfly.quaternion.slerp(perch.rotation, 1 - Math.exp(-10 * dt));
    flier.state = "waiting";
    if (age >= restDuration) {
      if (hopsRemaining > 0 && Math.random() < 0.65) {
        const previous = perch;
        hopsRemaining--;
        perch = snapPerchToBark(
          pickNextPerch(perches, previous),
          barkMesh,
          web,
          ray,
        );
        lastPerch = perch;
        restDuration = 2.4 + Math.random() * 1.8;
        beginFlight("arrive", previous.position, perch.position, {
          fromPerch: previous,
          toPerch: perch,
        });
      } else if (!approachWeb(perch.position, perch)) {
        beginFlight("depart", perch.position, web.worldToLocal(leftEdge()), {
          fromPerch: perch,
        });
      }
    }
  } else if (stage === "depart" || stage === "strike") {
    const caught = stage === "strike";
    if (fly(dt)) {
      waiting = 2.5 + Math.random() * 4;
      if (caught) {
        lastHuntPoint.copy(pose.point);
        huntDistance = pose.distance;
      }
      if (caught) change("retrieve");
      else releaseVisitor(true);
    }
  } else if (onHunt) {
    pose.anchor = undefined;
    pose.attachment = 0;
    pose.finished = stage === "feed";
    const near = target.clone().add(v(0, 0.29, 0.09));
    if (stage === "retrieve" || stage === "return") {
      const u = T.MathUtils.smoothstep(age, 0, 1.8);
      pose.point.lerp(near, stage === "retrieve" ? u : 1 - u);
      if (u === 1) {
        if (stage === "retrieve") change("wrap");
        else releaseVisitor(true);
      }
    } else if (stage === "wrap") {
      const u = Math.min(1, age / 5.2),
        a = u * Math.PI * 8;
      const strandTip = parcel.wind(u);
      packageSilk.scale.setScalar(1);
      pose.anchor = target.clone().add(strandTip);
      pose.point
        .copy(target)
        .add(
          v(0.28 * Math.sin(a), strandTip.y * 0.8, 0.12 + 0.15 * Math.cos(a)),
        );
      pose.heading.set(Math.sin(-a), -Math.cos(-a), 0);
      butterfly.scale.copy(cruiseScale).multiplyScalar(1 - 0.52 * u);
      if (u === 1) change("feed");
    } else {
      const u = Math.min(1, age / 3.2);
      pose.point.copy(near);
      pose.point.y -= 0.05 * Math.abs(Math.sin(age * 5));
      packageSilk.scale.setScalar(1 - u);
      if (u === 1) {
        weaver.pluck(target, 1, 1);
        weaver.pulseLight(target);
        change("return");
      }
    }
  }
  if (onHunt) {
    pose.direction.subVectors(pose.point, lastHuntPoint);
    huntDistance += pose.direction.length();
    pose.distance = huntDistance;
    if (pose.direction.lengthSq() > 1e-8) {
      pose.direction.normalize();
      if (!packageSilk.visible) pose.heading.copy(pose.direction);
    }
    lastHuntPoint.copy(pose.point);
  }
  weaver.poseAt(weaving, pose, time);
  if (onHunt && active >= 0) {
    weaver.settlePoint(contact.copy(target));
    butterfly.position.copy(contact);
    packageSilk.position.copy(contact);
  }
  if (active >= 0 && butterfly.visible) {
    const resting = stage === "rest";
    flier.wingPhase =
      (flier.wingPhase ?? phase) +
      dt * (resting ? 2.2 : onHunt ? 31 : 27 - 9 * glide);
    const angle =
      stage === "wrap"
        ? T.MathUtils.lerp(
            wingAngle(flier, time),
            78,
            T.MathUtils.smoothstep(age, 0, 2),
          )
        : wingAngle(flier, time);
    flap.apply(
      resting || onHunt ? angle : T.MathUtils.lerp(angle, 13, 0.7 * glide),
    );
  }
}
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (document.hidden) return;
  update(dt);
  film.filmFrame.value = Math.floor(time * 18);
  print.composer.render();
  canvas.classList.add("ready");
});
