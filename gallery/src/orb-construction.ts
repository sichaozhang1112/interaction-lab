import { MathUtils, Vector3 } from "three";

type Silk = "frame" | "radius" | "scaffold" | "capture";
type Phase = "frame" | "radii" | "scaffold" | "capture" | "return";
export interface Strand {
  a: Vector3;
  b: Vector3;
  kind: Silk;
  ready: number;
  taut?: boolean;
}
export function pinFreedom(p: Vector3, pins: Vector3[]) {
  let d = 1;
  for (const pin of pins) d = Math.min(d, p.distanceToSquared(pin));
  return MathUtils.smoothstep(d, 0, 0.55);
}

export function restingDrop(p: Vector3, freedom: number) {
  return freedom * Math.max(0, 0.54 - 0.038 * p.x * p.x - 0.018 * p.z * p.z);
}

interface Trip {
  phase: Phase;
  points: Vector3[];
  lengths: number[];
  length: number;
  start: number;
  travel: number;
  end: number;
  distance: number;
  anchor?: Vector3;
}
const v = (x: number, y: number, z = 0) => new Vector3(x, y, z);

export const woodlandMotifs = [
  "lattice",
  "petals",
  "pinwheel",
  "pentagon",
] as const;
type WoodlandMotif = (typeof woodlandMotifs)[number];

/** T. clavata retains its non-sticky scaffold and leaves the top sector largely open.
 * https://pmc.ncbi.nlm.nih.gov/articles/PMC12271046/
 * Attachment and probing movements are informed by observations of related golden orb-weavers:
 * https://press.uchicago.edu/sites/eberhard/Eberhard-Text-Tables-Fig_Captions_WGE23xii20.pdf
 */
export function planOrb(barkFrame?: {
  corners: Vector3[];
  crown: Vector3;
  anchors?: Vector3[];
  pattern?: "orb" | "loop";
  motif?: WoodlandMotif;
}) {
  const hub = v(-0.12, 0.79, 0.045);
  const corners = barkFrame?.corners ?? [
    v(-2.56, 1.75, 0.07),
    v(-3.04, 0.06, -0.07),
    v(-2.23, -2.25, 0.025),
    v(-0.33, -3.11, -0.07),
    v(1.62, -2.68, 0.06),
    v(3.04, -0.83, -0.055),
    v(2.66, 1.72, 0.06),
  ];
  const crown = barkFrame?.crown ?? v(0.34, 2.29, -0.05);
  const rim: Vector3[] = [];
  for (let s = 0; s < corners.length - 1; s++)
    for (let j = 0; j < 4; j++) {
      const f = j / 4 + (j ? 0.033 * Math.sin(s * 4.1 + j * 3.7) : 0);
      rim.push(corners[s].clone().lerp(corners[s + 1], f));
    }
  rim.push(corners[corners.length - 1]);
  const strands: Strand[] = [],
    trips: Trip[] = [];
  const anchors = barkFrame
    ? (barkFrame.anchors ?? [...corners, crown])
    : [
        v(-3.67, 2.65, 0.35),
        v(-3.65, -0.3, -0.28),
        v(-2.95, -3.22, 0.14),
        v(-0.46, -3.57, -0.27),
        v(2.44, -3.39, 0.18),
        v(3.67, -1.1, 0.37),
        v(3.55, 2.63, -0.31),
      ];
  let at = anchors[0],
    elapsed = 0,
    distance = 0;
  function move(
    route: Vector3[],
    phase: Phase,
    anchor?: Vector3,
    kind?: Silk,
    taut = false,
  ) {
    const points = [at],
      lengths = [0];
    for (const p of route) {
      const leg = points[points.length - 1].distanceTo(p);
      if (leg > 1e-6) {
        points.push(p);
        lengths.push(lengths[lengths.length - 1] + leg);
      }
    }
    if (points.length === 1) return;
    const length = lengths[lengths.length - 1];
    const travel = length / (phase === "radii" ? 1.9 : 1.36);
    const end = elapsed + travel + (kind ? 0.085 : 0.025);
    trips.push({
      phase,
      points,
      lengths,
      length,
      travel,
      start: elapsed,
      end,
      distance,
      anchor,
    });
    at = points[points.length - 1];
    elapsed = end;
    distance += length;
    if (anchor && kind)
      strands.push({ a: anchor, b: at, kind, ready: elapsed, taut });
  }
  move([corners[0]], "frame", at, "frame", !!barkFrame);
  for (let i = 1; i < corners.length; i++) {
    move([corners[i]], "frame", at, "frame");
    move([anchors[i]], "frame", at, "frame", !!barkFrame);
    move([corners[i]], "frame");
  }
  move([crown], "frame", at, "frame");
  move([corners[0]], "frame", at, "frame");
  move([crown], "frame");
  if (barkFrame && barkFrame.pattern !== "orb") {
    // Stretch a silk rim across the fork. Each new course catches the middle
    // of the preceding loop, leaving an open eye in the finished weave.
    const border = [...corners, crown];
    const center = border
      .reduce((sum, p) => sum.add(p), v(0, 0, 0))
      .divideScalar(border.length)
      .lerp(hub, 0.48);
    const ties: Vector3[] = [];
    const rimPoints: Vector3[] = [];
    const count = 20;
    for (let i = 0; i < count; i++) {
      const angle = (2 * Math.PI * i) / count;
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      let nearest = Infinity,
        edge: Vector3 | undefined;
      for (let j = 0; j < border.length; j++) {
        const a = border[j],
          b = border[(j + 1) % border.length];
        const ex = b.x - a.x,
          ey = b.y - a.y,
          det = dx * ey - dy * ex;
        if (Math.abs(det) < 1e-8) continue;
        const ax = a.x - center.x,
          ay = a.y - center.y;
        const distance = (ax * ey - ay * ex) / det,
          u = (ax * dy - ay * dx) / det;
        if (distance > 0 && distance < nearest && u >= 0 && u <= 1) {
          nearest = distance;
          edge = a.clone().lerp(b, u);
        }
      }
      if (!edge)
        throw new Error("The woodland weave needs a surrounding silk frame");
      ties.push(edge);
    }
    const radius =
      Math.min(...ties.map((p) => Math.hypot(p.x - center.x, p.y - center.y))) *
      0.91;
    const first = Math.floor(count * 0.27),
      last = Math.ceil(count * 0.74);
    const lacing: Vector3[][] = [[], [], []];
    for (const [i, edge] of ties.entries()) {
      const f = MathUtils.lerp(
        radius / Math.hypot(edge.x - center.x, edge.y - center.y),
        0.94,
        0.46,
      );
      const knot = center.clone().lerp(edge, f);
      rimPoints.push(knot);
      move([edge], "radii");
      if (i >= first && i <= last) {
        for (const [row, fraction] of [0.28, 0.56, 0.8].entries()) {
          const junction = edge.clone().lerp(knot, fraction);
          move([junction], "radii", at, "radius");
          lacing[row].push(junction);
        }
      }
      move([knot], "radii", at, "radius");
    }
    // Cross-threads and the segmented dry stays share the same physical junctions.
    for (const row of lacing) {
      move([row[0]], "scaffold");
      for (const knot of row.slice(1)) move([knot], "scaffold", at, "scaffold");
    }
    let ring = rimPoints;
    function loop(midpoints: Vector3[], kind: "scaffold" | "capture") {
      move([ring[0]], kind);
      for (let i = 0; i < ring.length; i++) {
        move([midpoints[i]], kind, at, kind);
        move([ring[(i + 1) % ring.length]], kind, at, kind);
      }
    }
    let midpoints = ring.map((p, i) =>
      p.clone().lerp(ring[(i + 1) % count], 0.5),
    );
    loop(midpoints, "scaffold");
    const captureStart = elapsed;
    let repairStart = captureStart;
    for (let course = 0; course < 13; course++) {
      if (course === 2) repairStart = elapsed;
      const motif = course < 2 ? "lattice" : (barkFrame.motif ?? "lattice");
      ring = midpoints;
      // Pick up every other loop twice: twenty attachment points become ten, then five.
      if (motif === "pentagon" && (course === 3 || course === 6))
        ring = ring.filter((_, i) => i % 2 === 0);
      midpoints = ring.map((p, i) => {
        const next = ring[(i + 1) % ring.length];
        if (motif === "petals") {
          const lobe = Math.cos(((i + 0.5 * course) * Math.PI) / 2);
          return p
            .clone()
            .lerp(next, 0.5)
            .lerp(center, 0.13 + 0.12 * lobe);
        }
        if (motif === "pinwheel")
          return p.clone().lerp(next, 0.86).lerp(center, 0.105);
        if (motif === "pentagon")
          return p
            .clone()
            .lerp(next, course % 2 ? 0.18 : 0.82)
            .lerp(center, 0.053);
        return p
          .clone()
          .lerp(next, 0.5)
          .lerp(center, 0.097 + 0.018 * Math.sin(course * 1.7));
      });
      loop(midpoints, course % 3 === 2 ? "scaffold" : "capture");
      if (motif === "pinwheel") {
        // Five oblique ribs tie successive rows into separate sweeping fans.
        for (let i = 0; i < ring.length; i += 4) {
          move([ring[i]], "scaffold");
          move([midpoints[(i + 1) % ring.length]], "scaffold", at, "scaffold");
        }
      }
    }
    return {
      hub: center,
      repairStart,
      anchors,
      strands,
      trips,
      duration: elapsed,
      captureStart,
    };
  }
  move([hub], "radii", at, "radius");
  const missing = new Set([4, 7, 12, 16, 20]);
  const fork = (i: number) => (i === 4 || i === 12 || i === 20 ? 0.47 : 0);
  function spoke(i: number, f: number) {
    const split = fork(i);
    if (!split) return hub.clone().lerp(rim[i], f);
    if (f <= split) return hub.clone().lerp(rim[i - 1], f);
    return hub
      .clone()
      .lerp(rim[i - 1], split)
      .lerp(rim[i], (f - split) / (1 - split));
  }
  // Carry each new radius along finished silk and walk home on the new thread.
  let previousRim = -1;
  for (let i = 0; i < rim.length; i++) {
    if (missing.has(i)) continue;
    const support = previousRim < 0 ? crown : rim[previousRim];
    move(
      [support, ...rim.slice(previousRim + 1, i + 1)],
      "radii",
      hub,
      "radius",
    );
    move([hub], "radii");
    previousRim = i;
  }
  for (const i of missing) {
    const start = spoke(i, fork(i));
    move([start], "radii");
    // Carry a dragline out along an existing neighbor and across the frame, then walk the new radius home.
    move([rim[i - 1], rim[i]], "radii", start, "radius");
    move([start, hub], "radii");
  }
  const scaffold: Vector3[][] = [];
  function sweep(turn: number, total: number, sticky: boolean) {
    const phase = sticky ? "capture" : "scaffold";
    const row: Vector3[] = [];
    let previous = -1;
    for (let j = 0; j < rim.length; j++) {
      const i = turn % 2 ? rim.length - 1 - j : j;
      const progress = (turn + j / (rim.length - 1)) / total;
      const f = sticky ? 0.94 - 0.82 * progress : 0.12 + 0.77 * progress;
      if (f < fork(i)) continue;
      const point = spoke(i, f);
      row[i] = point;
      if (previous < 0) move([point], phase);
      else {
        const anchor = at;
        const route: Vector3[] = [];
        if (sticky && at.distanceTo(point) > 0.55) {
          // Cross long gaps on a finished dry scaffold, holding radii at both ends.
          const bridge = scaffold
            .filter((s) => s[previous] && s[i])
            .sort(
              (a, b) =>
                a[previous].distanceToSquared(at) -
                b[previous].distanceToSquared(at),
            )[0];
          if (bridge) route.push(bridge[previous], bridge[i]);
        }
        route.push(point);
        move(route, phase, anchor, phase);
      }
      previous = i;
    }
    if (!sticky) scaffold.push(row);
  }
  for (let i = 0; i < 4; i++) sweep(i, 4, false);
  const captureStart = elapsed;
  for (let i = 0; i < 18; i++) sweep(i, 18, true);
  move([hub], "return");
  return { hub, anchors, strands, trips, duration: elapsed, captureStart };
}

export type OrbPlan = ReturnType<typeof planOrb>;
// Keep the frame and outer capture silk attached while renewing the inner courses.
export function woodlandWeaving(plan: OrbPlan, ...alternates: OrbPlan[]) {
  const start = plan.strands[Math.floor(plan.strands.length / 2) - 1].ready;
  const permanentThrough =
    plan.repairStart ??
    plan.strands[Math.floor(plan.strands.length * 0.74) - 1].ready;
  // After the first teardown, lay each design on the same surviving course.
  const order = [...alternates, plan];
  const period = order.reduce(
    (sum, p) => sum + 2 * (p.duration - permanentThrough),
    0,
  );
  const firstPeak = plan.duration - start;
  const firstRepair = firstPeak + plan.duration - permanentThrough;
  function at(elapsed: number) {
    if (elapsed < firstPeak)
      return { plan, time: start + elapsed, removing: false };
    if (elapsed < firstRepair)
      return {
        plan,
        time: plan.duration - (elapsed - firstPeak),
        removing: true,
      };
    let phase = (elapsed - firstRepair) % period;
    for (const current of order) {
      const span = current.duration - permanentThrough;
      if (Math.abs(phase - span) < 1e-9)
        return { plan: current, time: current.duration, removing: true };
      if (phase < span)
        return {
          plan: current,
          time: permanentThrough + phase,
          removing: false,
        };
      if (phase < 2 * span)
        return {
          plan: current,
          time: current.duration - (phase - span),
          removing: true,
        };
      phase -= 2 * span;
    }
    return { plan: order[0], time: permanentThrough, removing: false };
  }
  return { at, permanentThrough };
}
export function sampleOrb(plan: OrbPlan, seconds: number) {
  const t = Math.max(0, Math.min(plan.duration, seconds));
  let lo = 0,
    hi = plan.trips.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (plan.trips[mid].end <= t) lo = mid + 1;
    else hi = mid;
  }
  const trip = plan.trips[lo],
    age = t - trip.start;
  const travelled = trip.length * Math.min(1, age / trip.travel);
  let i = 1;
  while (i < trip.points.length - 1 && trip.lengths[i] < travelled) i++;
  const a = trip.points[i - 1],
    b = trip.points[i];
  const point = a
    .clone()
    .lerp(
      b,
      (travelled - trip.lengths[i - 1]) /
        (trip.lengths[i] - trip.lengths[i - 1]),
    );
  const direction = b.clone().sub(a).normalize();
  const attachment =
    trip.anchor && age > trip.travel
      ? Math.sin(
          (Math.PI / 2) *
            Math.min(
              1,
              (age - trip.travel) / (trip.end - trip.start - trip.travel),
            ),
        )
      : 0;
  const inward = plan.hub.clone().sub(point);
  const heading =
    (trip.phase === "scaffold" || trip.phase === "capture") &&
    inward.lengthSq() > 0.001
      ? inward.normalize()
      : direction.clone();
  if (t === plan.duration) heading.set(0, -1, 0);
  return {
    time: t,
    phase: trip.phase,
    point,
    direction,
    heading,
    attachment,
    anchor: trip.anchor,
    distance: trip.distance + travelled,
    finished: t === plan.duration,
  };
}
