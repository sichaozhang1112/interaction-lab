import { Vector3 } from "three";

type Silk = "frame" | "radius" | "scaffold" | "capture";
type Phase = "radii" | "scaffold" | "capture" | "return";
export interface Strand {
  a: Vector3;
  b: Vector3;
  kind: Silk;
  ready: number;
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

/** T. clavata retains its non-sticky scaffold and leaves the top sector largely open.
 * https://pmc.ncbi.nlm.nih.gov/articles/PMC12271046/
 * Attachment and probing movements are informed by observations of related golden orb-weavers:
 * https://press.uchicago.edu/sites/eberhard/Eberhard-Text-Tables-Fig_Captions_WGE23xii20.pdf
 */
export function planOrb() {
  const hub = v(-0.12, 0.79, 0.045);
  const corners = [
    v(-2.56, 1.75, 0.07),
    v(-3.04, 0.06, -0.07),
    v(-2.23, -2.25, 0.025),
    v(-0.33, -3.11, -0.07),
    v(1.62, -2.68, 0.06),
    v(3.04, -0.83, -0.055),
    v(2.66, 1.72, 0.06),
  ];
  const crown = v(0.34, 2.29, -0.05);
  const rim: Vector3[] = [];
  for (let s = 0; s < corners.length - 1; s++)
    for (let j = 0; j < 4; j++) {
      const f = j / 4 + (j ? 0.033 * Math.sin(s * 4.1 + j * 3.7) : 0);
      rim.push(corners[s].clone().lerp(corners[s + 1], f));
    }
  rim.push(corners[corners.length - 1]);
  const strands: Strand[] = [],
    trips: Trip[] = [];
  let at = hub,
    elapsed = 0,
    distance = 0;
  const tie = (a: Vector3, b: Vector3, kind: Silk, ready = 0) => {
    strands.push({ a, b, kind, ready });
  };
  function move(route: Vector3[], phase: Phase, anchor?: Vector3, kind?: Silk) {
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
    if (anchor && kind) tie(anchor, at, kind, elapsed);
  }
  // The bridge, perimeter and primary radii are already load bearing at the start of this bout.
  for (let i = 1; i < corners.length; i++)
    tie(corners[i - 1], corners[i], "frame");
  tie(corners[0], crown, "frame");
  tie(crown, corners[corners.length - 1], "frame");
  tie(hub, crown, "radius");
  const anchors = [
    v(-3.67, 2.65, 0.35),
    v(-3.65, -0.3, -0.28),
    v(-2.95, -3.22, 0.14),
    v(-0.46, -3.57, -0.27),
    v(2.44, -3.39, 0.18),
    v(3.67, -1.1, 0.37),
    v(3.55, 2.63, -0.31),
  ];
  corners.forEach((p, i) => tie(p, anchors[i], "frame"));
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
  rim.forEach((p, i) => {
    if (!missing.has(i)) tie(hub, p, "radius");
  });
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
  return { hub, strands, trips, duration: elapsed, captureStart };
}

export type OrbPlan = ReturnType<typeof planOrb>;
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
