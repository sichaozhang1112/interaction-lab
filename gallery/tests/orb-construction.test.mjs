import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
});
after(() => vite.close());
const { planOrb, sampleOrb } = await vite.ssrLoadModule(
  "/src/orb-construction.ts",
);
const plan = planOrb();
const close = (a, b) => a.distanceTo(b) < 1e-6;

test("each new strand stays attached to the last anchor until the spider reaches its next attachment", () => {
  const ties = plan.trips.filter((trip) => trip.anchor);
  const newSilk = plan.strands;
  assert.ok(close(sampleOrb(plan, 0).point, plan.anchors[0]));
  assert.ok(
    newSilk.every((strand) => strand.ready > 0),
    "the web starts empty",
  );
  assert.deepEqual(
    [...new Set(newSilk.map((strand) => strand.kind))],
    ["frame", "radius", "scaffold", "capture"],
  );
  assert.equal(ties.length, newSilk.length);
  for (const [i, trip] of ties.entries()) {
    const strand = newSilk[i];
    const walking = sampleOrb(plan, trip.start + trip.travel / 2);
    const attaching = sampleOrb(plan, trip.end - 1e-8);
    assert.equal(strand.ready, trip.end);
    assert.equal(walking.attachment, 0);
    assert.ok(close(walking.anchor, strand.a));
    assert.ok(close(attaching.point, strand.b));
    assert.ok(attaching.attachment > 0.99);
  }
  for (let i = 1; i < plan.trips.length; i++) {
    assert.ok(close(plan.trips[i - 1].points.at(-1), plan.trips[i].points[0]));
  }
  assert.ok(close(sampleOrb(plan, plan.duration).point, plan.hub));
});

test("the Joro web retains its outward dry scaffold beneath an inward, open-topped capture spiral", () => {
  const dry = plan.strands.filter((s) => s.kind === "scaffold");
  const sticky = plan.strands.filter((s) => s.kind === "capture");
  assert.ok(dry.length > 0 && dry.at(-1).ready <= plan.captureStart);
  assert.ok(sticky[0].ready > plan.captureStart);
  assert.ok(dry[0].b.distanceTo(plan.hub) < dry.at(-1).b.distanceTo(plan.hub));
  assert.ok(
    sticky[0].b.distanceTo(plan.hub) > sticky.at(-1).b.distanceTo(plan.hub),
  );
  assert.ok(
    plan.strands.some((s) => s.kind === "radius" && !close(s.a, plan.hub)),
  );
  for (const strand of [...dry, ...sticky]) {
    const middle = strand.a.clone().lerp(strand.b, 0.5).sub(plan.hub);
    assert.ok(middle.y < Math.abs(middle.x), "the upper fan remains open");
  }
});

test("the spinnerets meet the live thread even when the tree scales and offsets the web", async () => {
  const { createOrbWeaver } = await vite.ssrLoadModule("/src/orb-weaver.ts");
  const rig = createOrbWeaver(plan);
  rig.group.position.set(2.75, 2.76, 1.4);
  rig.group.scale.set(0.49, 0.45, 0.46);
  rig.group.updateMatrixWorld(true);
  const first = plan.trips[0];
  rig.poseAt(first.travel * 0.5);
  const thread = rig.group.getObjectByName("Silk from spinnerets");
  assert.ok(thread.visible);
  const points = thread.geometry.attributes.position;
  const tip = plan.hub.clone().set(0, 1.28, -0.09);
  const end = tip.clone().fromBufferAttribute(points, points.count - 1);
  assert.ok(close(rig.spider.localToWorld(tip), thread.localToWorld(end)));
  const silk = rig.group.getObjectByName("Attached silk");
  assert.equal(silk.geometry.drawRange.count, 0);
  rig.poseAt(first.end);
  assert.ok(silk.geometry.drawRange.count > 0);
  rig.poseAt(0);
  assert.equal(silk.geometry.drawRange.count, 0);
  assert.equal(thread.visible, false);
});

test("a web built against bark keeps every perimeter junction fixed under load", async () => {
  const { createOrbWeaver } = await vite.ssrLoadModule("/src/orb-weaver.ts");
  const corners = plan.anchors.map((p) => p.clone());
  const crown = plan.hub.clone().set(0.3, 2.3, 0.1);
  const woodland = planOrb({ corners, crown });
  const rig = createOrbWeaver(woodland);
  const perimeter = woodland.strands.filter((s) => s.kind === "frame");
  assert.equal(perimeter.length, corners.length + 1);
  for (const time of [woodland.captureStart, woodland.duration]) {
    rig.poseAt(time);
    for (const point of perimeter.flatMap((s) => [s.a, s.b])) {
      assert.ok(woodland.anchors.includes(point));
      assert.ok(close(rig.settlePoint(point.clone()), point));
    }
  }
});

test("woodland capture loops interlock at knots and leave a clear central eye", () => {
  const woodland = planOrb({
    corners: plan.anchors.map((p) => p.clone()),
    crown: plan.hub.clone().set(0.3, 2.3, 0.1),
  });
  const ties = new Map();
  const crossings = woodland.strands.filter(
    (s) => s.kind === "scaffold" || s.kind === "capture",
  );
  for (const s of crossings) {
    for (const knot of [s.a, s.b]) ties.set(knot, (ties.get(knot) ?? 0) + 1);
    const middle = s.a.clone().lerp(s.b, 0.5);
    assert.ok(
      Math.hypot(middle.x - woodland.hub.x, middle.y - woodland.hub.y) > 0.1,
    );
  }
  assert.ok(
    [...ties.values()].some((degree) => degree === 4),
    "successive courses share their load at a common knot",
  );
  assert.ok(
    [...ties].every(
      ([point, degree]) =>
        degree >= 2 ||
        woodland.strands.some(
          (s) => s.kind === "radius" && (s.a === point || s.b === point),
        ),
    ),
    "loops have no loose ends",
  );
});

test("the outer lacing is tied directly to dry stays on the trunk side", () => {
  const woodland = planOrb({
    corners: plan.anchors,
    crown: plan.hub.clone().set(0.3, 2.3, 0.1),
  });
  const dry = new Set(
    woodland.strands
      .filter((s) => s.kind === "radius")
      .flatMap((s) => [s.a, s.b]),
  );
  const crossThreads = woodland.strands.filter(
    (s) =>
      s.kind === "scaffold" &&
      dry.has(s.a) &&
      dry.has(s.b) &&
      s.a.x < woodland.hub.x &&
      s.b.x < woodland.hub.x,
  );
  assert.ok(crossThreads.length >= 12);
});

test("a loaded stay spans straight from the moving frame to the bark", async () => {
  const { createOrbWeaver } = await vite.ssrLoadModule("/src/orb-weaver.ts");
  const anchors = plan.anchors;
  const woodland = planOrb({
    corners: anchors.map((p) => p.clone().lerp(plan.hub, 0.25)),
    crown: plan.hub.clone().set(0.3, 2.3, 0.1),
    anchors,
  });
  const rig = createOrbWeaver(woodland);
  const stay = woodland.strands.find((s) => s.taut);
  const silk = rig.group.getObjectByName("Attached silk").geometry;
  rig.poseAt(stay.ready - 1e-5);
  const start = silk.drawRange.count;
  rig.poseAt(stay.ready);
  const vertices = new Set(silk.index.array.slice(start, silk.drawRange.count));
  const a = rig.settlePoint(stay.a.clone()),
    b = rig.settlePoint(stay.b.clone());
  const axis = b.clone().sub(a).normalize();
  for (const i of vertices) {
    const p = a.clone().fromBufferAttribute(silk.attributes.position, i);
    // Only the tube radius separates a surface vertex from the tension line.
    assert.ok(p.sub(a).cross(axis).length() < 0.0065);
  }
  assert.ok(vertices.size > 0);
});

test("the woodland weaver opens on half a web, then removes and reties only the inner silk", async () => {
  const { woodlandWeaving } = await vite.ssrLoadModule(
    "/src/orb-construction.ts",
  );
  const { createOrbWeaver } = await vite.ssrLoadModule("/src/orb-weaver.ts");
  const w = planOrb({
    corners: plan.anchors,
    crown: plan.hub.clone().set(0.3, 2.3, 0.1),
  });
  const cycle = woodlandWeaving(w),
    rig = createOrbWeaver(w);
  const start = cycle.at(0).time;
  assert.equal(
    w.strands.filter((s) => s.ready <= start).length,
    Math.floor(w.strands.length / 2),
  );
  const firstFinish = w.duration - start,
    section = w.duration - cycle.permanentThrough;
  const geometry = rig.group.getObjectByName("Attached silk").geometry;
  let clock = 0;
  function visible(age) {
    const state = cycle.at(age);
    rig.poseAt(state.time, sampleOrb(w, state.time), (clock += 0.05));
    return geometry.drawRange.count;
  }
  const full = visible(firstFinish);
  assert.equal(full, geometry.index.count);
  const partial = visible(firstFinish + section * 0.45);
  const core = visible(firstFinish + section);
  assert.ok(full > partial && partial > core && core > 0);
  assert.ok(visible(firstFinish + section * 1.6) > core);
  assert.equal(visible(firstFinish + section * 2), full);
});

test("silk wrapping lays down more fibers before the folded prey is hidden", async () => {
  const { createSilkParcel } = await vite.ssrLoadModule("/src/silk-parcel.ts");
  const parcel = createSilkParcel(),
    [veil, line] = parcel.group.children;
  parcel.wind(0);
  assert.equal(veil.material.opacity, 0);
  parcel.wind(0.45);
  const partial = line.geometry.drawRange.count;
  assert.ok(partial > 1 && veil.material.opacity < 0.5);
  parcel.wind(1);
  assert.ok(
    line.geometry.drawRange.count > partial && veil.material.opacity > 0.7,
  );
});

test("each renewal keeps the woven border and walks into a different motif", async () => {
  const { woodlandMotifs, woodlandWeaving } = await vite.ssrLoadModule(
    "/src/orb-construction.ts",
  );
  const patterns = woodlandMotifs.map((motif) =>
    planOrb({
      corners: plan.anchors,
      crown: plan.hub.clone().set(0.3, 2.3, 0.1),
      motif,
    }),
  );
  const [first, ...others] = patterns,
    clock = woodlandWeaving(first, ...others);
  const cut = clock.permanentThrough;
  const retained = (p) => p.strands.filter((s) => s.ready <= cut);
  const drawings = new Set();
  let t = first.duration - clock.at(0).time + first.duration - cut;
  for (const next of [...others, first]) {
    assert.deepEqual(retained(next), retained(first));
    const before = clock.at(t - 0.001),
      after = clock.at(t + 0.001);
    assert.equal(before.removing, true);
    assert.equal(after.removing, false);
    assert.equal(after.plan, next);
    assert.ok(
      sampleOrb(before.plan, before.time).point.distanceTo(
        sampleOrb(next, after.time).point,
      ) < 0.01,
    );
    const knots = next.strands
      .filter((s) => s.ready > cut)
      .map((s) => s.b.toArray());
    drawings.add(JSON.stringify(knots));
    t += 2 * (next.duration - cut);
  }
  assert.equal(drawings.size, patterns.length);
});

test("plucking a built strand ripples the web while keeping bark anchors pinned and spinnerets attached", async () => {
  const THREE = await import("three");
  const { createOrbWeaver } = await vite.ssrLoadModule("/src/orb-weaver.ts");
  const corners = plan.anchors.map((p) => p.clone());
  const crown = plan.hub.clone().set(0.3, 2.3, 0.1);
  const woodland = planOrb({ corners, crown });
  const rig = createOrbWeaver(woodland);
  rig.group.position.set(1.5, 2.1, 0.8);
  rig.group.scale.set(0.55, 0.54, 0.46);
  rig.group.updateMatrixWorld(true);

  const silk = rig.group.getObjectByName("Attached silk");
  const posAttr = silk.geometry.attributes.position;
  // Empty web ignores clicks.
  rig.poseAt(0, undefined, 0);
  const emptyRay = new THREE.Ray(
    rig.group
      .localToWorld(woodland.hub.clone())
      .add(new THREE.Vector3(0, 0, 5)),
    new THREE.Vector3(0, 0, -1),
  );
  assert.equal(rig.pluckRay(emptyRay), false);
  assert.equal(rig.vibrating(), false);

  const midTime = woodland.captureStart + 1.2;
  const pose = sampleOrb(woodland, midTime);
  rig.poseAt(midTime, pose, 1);
  const baseline = new Float32Array(posAttr.array);
  const builtStrand = woodland.strands.find(
    (s) =>
      s.ready <= midTime &&
      s.kind === "capture" &&
      s.a.distanceTo(woodland.anchors[0]) > 1,
  );
  const targetLocal = rig.strandPoint(builtStrand, 0.5, new THREE.Vector3());
  const restTarget = rig.settlePoint(targetLocal.clone());

  // Click off to the side misses cleanly.
  const missRay = new THREE.Ray(
    rig.group.localToWorld(new THREE.Vector3(9, 9, 5)),
    new THREE.Vector3(0, 0, -1),
  );
  assert.equal(rig.pluckRay(missRay), false);

  // Click on a built strand hits and excites an outward damped oscillation.
  const worldHit = rig.group.localToWorld(restTarget.clone());
  const hitRay = new THREE.Ray(
    worldHit.clone().add(new THREE.Vector3(0, 0, 5)),
    new THREE.Vector3(0, 0, -1),
  );
  assert.equal(rig.pluckRay(hitRay), true);
  assert.equal(rig.vibrating(), true);

  let peakShift = 0;
  let sawNegZ = false;
  let sawPosZ = false;
  for (const dt of [0.04, 0.08, 0.14, 0.22, 0.34]) {
    rig.poseAt(midTime, pose, 1 + dt);
    const displaced = rig.settlePoint(targetLocal.clone());
    const dz = displaced.z - restTarget.z;
    if (dz < -0.01) sawNegZ = true;
    if (dz > 0.01) sawPosZ = true;
    peakShift = Math.max(peakShift, displaced.distanceTo(restTarget));
    for (const anchor of woodland.anchors) {
      assert.ok(
        close(rig.settlePoint(anchor.clone()), anchor),
        "bark anchors stay fixed during vibration",
      );
    }
    const thread = rig.group.getObjectByName("Silk from spinnerets");
    if (thread.visible) {
      const pts = thread.geometry.attributes.position;
      const tip = new THREE.Vector3(0, 1.28, -0.09);
      const end = new THREE.Vector3().fromBufferAttribute(pts, pts.count - 1);
      assert.ok(
        close(rig.spider.localToWorld(tip), thread.localToWorld(end)),
        "live spinneret thread stays attached while the spider bounces",
      );
    }
  }
  assert.ok(
    peakShift > 0.06 && peakShift < 0.22,
    "plucked web vibrates with subtle, visible amplitude",
  );
  assert.ok(
    sawNegZ && sawPosZ,
    "vibration oscillates back and forth across rest",
  );

  // After damping out, vertices return to their exact resting coordinates.
  rig.poseAt(midTime, pose, 4.0);
  assert.equal(rig.vibrating(), false);
  let maxResidual = 0;
  for (let i = 0; i < baseline.length; i++) {
    maxResidual = Math.max(
      maxResidual,
      Math.abs(posAttr.array[i] - baseline[i]),
    );
  }
  assert.ok(maxResidual < 1e-6, "web settles back to exact rest after damping");

  // On a completed lattice web, clicking inside the central eye also plucks the web.
  rig.poseAt(woodland.duration, sampleOrb(woodland, woodland.duration), 5.0);
  const fullHub = rig.group.localToWorld(rig.settlePoint(woodland.hub.clone()));
  assert.equal(
    rig.pluckRay(
      new THREE.Ray(
        fullHub.clone().add(new THREE.Vector3(0, 0, 5)),
        new THREE.Vector3(0, 0, -1),
      ),
    ),
    true,
  );

  // Finishing a wrapped silk parcel in woodland releases both recoil and a silk-guided light pulse.
  const { readFile } = await import("node:fs/promises");
  const woodlandSource = await readFile(
    new URL("../src/woodland.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    woodlandSource,
    /packageSilk\.scale\.setScalar\(1 - u\);\s*if \(u === 1\) \{\s*weaver\.pluck\(target,\s*1,\s*1\);\s*weaver\.pulseLight\(target\);\s*change\("return"\);\s*\}/,
    "woodland plucks the web and emits a light pulse at the parcel contact point once feeding finishes",
  );
});

test("pulseLight travels outward along connected silk strands from the eaten parcel and fades back to dark", async () => {
  const THREE = await import("three");
  const { createOrbWeaver } = await vite.ssrLoadModule("/src/orb-weaver.ts");
  const woodland = planOrb({
    corners: plan.anchors.map((p) => p.clone()),
    crown: plan.hub.clone().set(0.3, 2.3, 0.1),
  });
  const rig = createOrbWeaver(woodland);
  const fullPose = sampleOrb(woodland, woodland.duration);
  rig.poseAt(woodland.duration, fullPose, 10);

  const glowMesh = rig.group.getObjectByName("Silk light pulse");
  const silk = rig.group.getObjectByName("Attached silk");
  const glowAttr = silk.geometry.attributes.aGlow;
  const posAttr = silk.geometry.attributes.position;
  assert.equal(glowMesh.visible, false);

  const originStrand = woodland.strands.find((s) => s.kind === "capture");
  const origin = rig.strandPoint(originStrand, 0.5, new THREE.Vector3());
  const originSettled = rig.settlePoint(origin.clone());
  assert.equal(rig.pulseLight(origin), true);
  assert.equal(rig.vibrating(), true);

  let nearVertex = 0;
  let farVertex = 0;
  let minD = Infinity;
  let maxD = -Infinity;
  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    const d = v.distanceTo(originSettled);
    if (d < minD) {
      minD = d;
      nearVertex = i;
    }
    if (d > maxD) {
      maxD = d;
      farVertex = i;
    }
  }

  // Right after release, the origin glows brightly while the far corner is still dark.
  rig.poseAt(woodland.duration, fullPose, 10.08);
  assert.equal(glowMesh.visible, true);
  assert.ok(glowAttr.getX(nearVertex) > 0.6, "origin strand lights up first");
  assert.ok(
    glowAttr.getX(farVertex) < 0.05,
    "far perimeter waits for the wave",
  );

  // Later, the traveling light reaches the far side of the web.
  let farPeak = 0;
  for (let dt = 0.2; dt <= 2.2; dt += 0.15) {
    rig.poseAt(woodland.duration, fullPose, 10 + dt);
    farPeak = Math.max(farPeak, glowAttr.getX(farVertex));
  }
  assert.ok(farPeak > 0.15, "light propagates all the way along the strands");

  // Once faded out, the overlay hides and vertex glow returns to zero.
  rig.poseAt(woodland.duration, fullPose, 13.0);
  assert.equal(glowMesh.visible, false);
  assert.equal(rig.vibrating(), false);
  assert.ok(
    glowAttr.array.every((val) => val === 0),
    "all silk vertices return to zero glow after dissipation",
  );
});
