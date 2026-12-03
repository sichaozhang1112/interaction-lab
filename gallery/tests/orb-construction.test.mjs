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
  const newSilk = plan.strands.filter((strand) => strand.ready > 0);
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
