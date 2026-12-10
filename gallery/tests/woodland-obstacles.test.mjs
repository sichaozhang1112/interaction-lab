import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import * as THREE from "three";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());

const { GrowingTree, createBranches } = await vite.ssrLoadModule(
  "/src/growing-tree.ts",
);
const { createFlock, createMeadowFlockParameters, scatterFlock, stepFlock } =
  await vite.ssrLoadModule("/src/butterfly-motion.ts");
const { planOrb, woodlandMotifs } = await vite.ssrLoadModule(
  "/src/orb-construction.ts",
);
const {
  createWoodlandPerches,
  createWoodlandTreeCollider,
  flightClearanceAt,
  pickNextPerch,
  snapPerchToBark,
  steerFlockAroundTree,
} = await vite.ssrLoadModule("/src/woodland-obstacles.ts");

function buildWoodlandFixture() {
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const focus = v(1.8, 2.65, 1.1);
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 90);
  camera.position.copy(focus).add(v(-0.3, -3.6, 4.62));
  camera.lookAt(focus);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  const originalBranches = createBranches();
  const mainLimbs = originalBranches.filter((b) => b.level === 1);
  const removed = mainLimbs[2];
  const indexMap = new Map();
  const branches = originalBranches.filter((b, i) => {
    if (b === removed || (b.parent >= 0 && !indexMap.has(b.parent)))
      return false;
    indexMap.set(i, indexMap.size);
    if (b.parent >= 0) b.parent = indexMap.get(b.parent);
    return true;
  });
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
  const lean = new THREE.Quaternion().setFromUnitVectors(
    shoot.curve.getPoint(1).sub(pivot).normalize(),
    v(1, 0.45, -0.45).normalize(),
  );
  const bent = new Set();
  branches.forEach((b, i) => {
    if (b !== shoot && !bent.has(b.parent)) return;
    bent.add(i);
    for (const p of b.curve.points)
      p.sub(pivot).applyQuaternion(lean).add(pivot);
    b.curve.updateArcLengths();
  });
  branches[0].radius *= 1.2;
  lowerFork.radius *= 1.16;

  const specimen = new GrowingTree(new THREE.MeshBasicMaterial(), branches);
  specimen.update(specimen.endTime);
  const tree = specimen.group;

  const fork = new THREE.Group();
  fork.rotation.x = 0.32;
  fork.position.copy(focus).sub(focus.clone().applyQuaternion(fork.quaternion));
  fork.add(tree);
  fork.updateMatrixWorld(true);

  const web = new THREE.Group();
  web.position.set(3.23, 3.37, 1.48);
  web.scale.set(0.55, 0.54, 0.46);
  fork.add(web);
  web.updateMatrixWorld(true);

  const clearing = new THREE.Group();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(-0.61, -0.5), camera);
  ray.ray.at(7.4, clearing.position);
  clearing.scale.setScalar(0.115);
  clearing.position.y -= 0.32;
  clearing.updateMatrixWorld(true);

  const barkMesh = tree.children[0];
  const hubWorld = web.localToWorld(v(-0.12, 0.79, 0.045));
  function barkContact(branch, x, y) {
    const screen = v(2 * x - 1, 1 - 2 * y, 0);
    const candidates = branch.curve
      .getSpacedPoints(100)
      .slice(3, 96)
      .map((p) => tree.localToWorld(p));
    const score = (p) => {
      const ndc = p.clone().project(camera);
      return (ndc.x - screen.x) ** 2 + (ndc.y - screen.y) ** 2;
    };
    const center = candidates.reduce((a, b) => (score(a) < score(b) ? a : b));
    const approach = hubWorld
      .clone()
      .sub(center)
      .normalize()
      .add(camera.position.clone().sub(center).normalize())
      .normalize();
    const direction = approach.negate();
    ray.set(
      center.clone().addScaledVector(direction, -branch.radius * 1.8),
      direction,
    );
    const hit = ray.intersectObject(barkMesh, false)[0];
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
    const lifted = p.clone().lerp(v(-0.12, 0.79, 0.045), 0.24);
    lifted.y += 0.42;
    const world = web.localToWorld(lifted);
    return web.worldToLocal(
      world.addScaledVector(
        camera.position.clone().sub(world).normalize(),
        0.25,
      ),
    );
  });
  const perches = [0.48, 0.51, 0.54].map((x) =>
    barkContact(lowerFork, x, 0.9).add(v(0, 0.055, 0.04)),
  );
  const collider = createWoodlandTreeCollider(branches, tree.matrixWorld);
  return {
    camera,
    branches,
    tree,
    web,
    clearing,
    perches,
    corners,
    crown,
    contacts,
    collider,
  };
}

const fixture = buildWoodlandFixture();

test("woodland clearing butterflies stay clear of the trunk and branches during cruising and click scatter", () => {
  const { camera, clearing, collider } = fixture;
  const starts = [
    [-5, 2, 0],
    [-1.5, 3.2, -2],
    [2.1, 4.8, 1.4],
    [4.4, 1.9, 0.6],
  ];
  const visitors = createFlock(starts.length, starts);
  const settings = createMeadowFlockParameters();
  settings.bounds = { minX: -7, maxX: 7, minY: 1, maxY: 6, minZ: -4, maxZ: 4 };
  visitors.forEach((a, i) => {
    a.state = "flying";
    a.duration = Infinity;
    a.flightHeight = starts[i][1];
  });

  const butterflyRadius = 0.185;
  const ray = new THREE.Raycaster();
  const world = new THREE.Vector3();
  let minClearance = Infinity;

  // Run 40 seconds of boids flight with repeated click-scatter bursts toward the trunk side.
  for (let frame = 0; frame < 2400; frame++) {
    if (frame % 300 === 120) {
      ray.setFromCamera(new THREE.Vector2(-0.72, -0.45), camera);
      const origin = clearing.worldToLocal(ray.ray.origin.clone()).toArray();
      const direction = ray.ray.direction.toArray();
      scatterFlock(visitors, origin, direction);
    }
    stepFlock(visitors, starts, 1 / 60, settings);
    steerFlockAroundTree(
      visitors,
      clearing,
      collider,
      1 / 60,
      settings,
      butterflyRadius,
    );
    for (const agent of visitors) {
      world.fromArray(agent.position);
      clearing.localToWorld(world);
      const cl = collider.clearance(world);
      if (cl < minClearance) minClearance = cl;
      assert.ok(
        cl >= butterflyRadius - 0.005,
        `clearing butterfly clearance ${cl.toFixed(4)}m fell below wing radius ${butterflyRadius}m on frame ${frame}`,
      );
    }
  }
  assert.ok(minClearance >= butterflyRadius - 0.005);
});

test("woodland guided flights route around the trunk and branches for arrive, depart and strike paths", () => {
  const { camera, clearing, web, perches, corners, crown, contacts, collider } =
    fixture;
  const cameraBias = new THREE.Vector3(0, 0.25, 1).normalize();
  const flightClearance = 0.215;
  const perchClearance = 0.02;
  const ray = new THREE.Raycaster();
  const leftEdges = [-0.3, -0.52, -0.75].map((ny) => {
    ray.setFromCamera(new THREE.Vector2(-1.12, ny), camera);
    const pt = ray.ray.at(7.4, new THREE.Vector3());
    collider.resolve(pt, flightClearance, undefined, cameraBias);
    return pt;
  });

  const plans = woodlandMotifs.map((motif) =>
    planOrb({ corners, crown, anchors: [...contacts, crown], motif }),
  );
  const webTargets = plans.flatMap((plan) => {
    const caps = plan.strands.filter((s) => s.kind === "capture");
    return [0, Math.floor(caps.length / 2), caps.length - 1].map((idx) =>
      web.localToWorld(caps[idx].a.clone().lerp(caps[idx].b, 0.5)),
    );
  });

  const clearingPoints = [
    [-5, 2, 0],
    [0, 3.5, 0],
    [4, 2.5, 1],
  ].map((p) => clearing.localToWorld(new THREE.Vector3(...p)));
  const perchWorlds = perches.map((p) => web.localToWorld(p.clone()));

  const routes = [
    // Clearing -> perch (crosses the main trunk)
    ...clearingPoints.flatMap((from) =>
      perchWorlds.map((to) => ({
        name: "arrive",
        from,
        to,
        fromPerch: false,
        toPerch: true,
      })),
    ),
    // Perch -> leftEdge (crosses the main trunk back)
    ...perchWorlds.flatMap((from) =>
      leftEdges.map((to) => ({
        name: "depart",
        from,
        to,
        fromPerch: true,
        toPerch: false,
      })),
    ),
    // Clearing -> web capture strand (crosses the main trunk)
    ...clearingPoints.flatMap((from) =>
      webTargets.slice(0, 4).map((to) => ({
        name: "strike-from-clearing",
        from,
        to,
        fromPerch: false,
        toPerch: false,
      })),
    ),
    // Perch -> web capture strand (lifts off lowerFork to web)
    ...perchWorlds.flatMap((from) =>
      webTargets.slice(0, 4).map((to) => ({
        name: "strike-from-perch",
        from,
        to,
        fromPerch: true,
        toPerch: false,
      })),
    ),
  ];

  let checked = 0;
  for (const route of routes) {
    const startClearance = route.fromPerch
      ? Math.min(perchClearance, collider.clearance(route.from))
      : flightClearance;
    const endClearance = route.toPerch
      ? Math.min(perchClearance, collider.clearance(route.to))
      : flightClearance;
    const startNormal = route.fromPerch
      ? collider.outwardNormal(route.from, new THREE.Vector3(), cameraBias)
      : undefined;
    const endNormal = route.toPerch
      ? collider.outwardNormal(route.to, new THREE.Vector3(), cameraBias)
      : undefined;

    const worldPath = collider.planFlightPath(route.from, route.to, {
      flightClearance,
      startClearance,
      endClearance,
      startNormal,
      endNormal,
      preferredSide: cameraBias,
      phase: (checked * 1.37) % (Math.PI * 2),
      rise: 0.42,
      sway: 0.35,
    });
    const curve = new THREE.CatmullRomCurve3(worldPath, false, "centripetal");
    const sample = new THREE.Vector3();
    for (let s = 1; s < 64; s++) {
      const u = s / 64;
      curve.getPointAt(u, sample);
      const req = flightClearanceAt(
        u,
        flightClearance,
        startClearance,
        endClearance,
      );
      const cl = collider.clearance(sample);
      assert.ok(
        cl >= req - 0.015,
        `${route.name} clipped bark at u=${u.toFixed(2)}: clearance=${cl.toFixed(3)}m < req=${req.toFixed(3)}m`,
      );
    }
    checked++;
  }
  assert.ok(checked >= 40, "verified all woodland flight route families");
});

test("woodland perches span the visible trunk, limbs and twigs and support collision-free hopping", () => {
  const { camera, branches, tree, web, collider } = fixture;
  const t0 = performance.now();
  const treePerches = createWoodlandPerches(
    branches,
    tree.matrixWorld,
    web,
    camera,
    collider,
  );
  const elapsed = performance.now() - t0;
  assert.ok(
    treePerches.length >= 30,
    `expected broad tree-wide perch coverage, got ${treePerches.length}`,
  );
  assert.ok(
    elapsed < 250,
    `tree perch generation stayed fast (${elapsed.toFixed(1)}ms)`,
  );

  const levels = new Set(treePerches.map((p) => p.branchLevel));
  for (const level of [0, 1, 2, 3]) {
    assert.ok(levels.has(level), `perches include branch level ${level}`);
  }
  const quadrants = new Set(
    treePerches.map((p) => {
      const ndc = p.worldPosition.clone().project(camera);
      return (ndc.y >= 0 ? "T" : "B") + (ndc.x >= 0 ? "R" : "L");
    }),
  );
  assert.equal(
    quadrants.size,
    4,
    "perches span all four quadrants of the woodland frame",
  );

  // Consecutive picks spread across different branches instead of repeating one spot.
  let seed = 42;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let prev = null;
  const visitedBranches = new Set();
  const sampleHops = [];
  for (let i = 0; i < 16; i++) {
    const next = pickNextPerch(treePerches, prev, rng);
    if (prev) {
      assert.notEqual(next.branchIndex, prev.branchIndex);
      assert.ok(
        next.worldPosition.distanceTo(prev.worldPosition) >= 1.4,
        "consecutive landings move to a different part of the tree",
      );
      sampleHops.push([prev, next]);
    }
    visitedBranches.add(next.branchIndex);
    prev = next;
  }
  assert.ok(
    visitedBranches.size >= 8,
    "repeated visits land on many distinct branches across the tree",
  );

  // Snapping to the grown bark mesh keeps perches flush on bark and hops remain collision-free.
  const barkMesh = tree.children[0];
  const ray = new THREE.Raycaster();
  const cameraBias = new THREE.Vector3(0, 0.25, 1).normalize();
  const flightClearance = 0.215;
  const perchClearance = 0.02;
  for (const [from, to] of sampleHops.slice(0, 8)) {
    snapPerchToBark(from, barkMesh, web, ray);
    snapPerchToBark(to, barkMesh, web, ray);
    assert.ok(from.snapped && to.snapped);
    const startClearance = Math.min(
      perchClearance,
      collider.clearance(from.worldPosition),
    );
    const endClearance = Math.min(
      perchClearance,
      collider.clearance(to.worldPosition),
    );
    const path = collider.planFlightPath(from.worldPosition, to.worldPosition, {
      flightClearance,
      startClearance,
      endClearance,
      startNormal: from.worldNormal,
      endNormal: to.worldNormal,
      preferredSide: cameraBias,
      phase: 1.2,
      rise: 0.36,
      sway: 0.3,
    });
    const curve = new THREE.CatmullRomCurve3(path, false, "centripetal");
    const sample = new THREE.Vector3();
    for (let s = 1; s < 64; s++) {
      const u = s / 64;
      curve.getPointAt(u, sample);
      const req = flightClearanceAt(
        u,
        flightClearance,
        startClearance,
        endClearance,
      );
      const cl = collider.clearance(sample, flightClearance + 0.5, false);
      assert.ok(
        cl >= req - 0.015,
        `perch-to-perch hop clipped bark at u=${u.toFixed(2)}: clearance=${cl.toFixed(3)}m < req=${req.toFixed(3)}m`,
      );
    }
  }
});

test("woodland scene wires tree obstacle avoidance and tree-wide perching", async () => {
  const source = await readFile(
    new URL("../src/woodland.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    source,
    /createWoodlandTreeCollider\(branches,\s*tree\.matrixWorld\)/,
  );
  assert.match(source, /createWoodlandPerches\(/);
  assert.match(source, /pickNextPerch\(/);
  assert.match(source, /snapPerchToBark\(/);
  assert.match(source, /steerFlockAroundTree\(/);
  assert.match(source, /treeCollider\.planFlightPath\(/);
  assert.match(source, /treeCollider\.resolve\(flightWorld/);
});
