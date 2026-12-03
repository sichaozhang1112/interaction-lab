/** A deterministic, fixed-step motion study; positions use metres and seconds. */
export type ButterflyBehavior = "waiting" | "taking-off" | "flying" | "landing";
export type Vec3 = [number, number, number];
export interface ButterflyAgent {
  position: Vec3;
  velocity: Vec3;
  origin: Vec3;
  target: number;
  state: ButterflyBehavior;
  age: number;
  duration: number;
  phase: number;
  seed: number;
  flightHeight?: number;
}
export interface FlockParameters {
  speed: number;
  separation: number;
  alignment: number;
  cohesion: number;
}
export const defaultFlock: FlockParameters = {
  speed: 1,
  separation: 1.3,
  alignment: 0.8,
  cohesion: 0.55,
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
function random(agent: ButterflyAgent): number {
  agent.seed = (Math.imul(agent.seed, 1664525) + 1013904223) >>> 0;
  return agent.seed / 4294967296;
}
export function createFlock(count: number, flowers: Vec3[]): ButterflyAgent[] {
  if (!Number.isInteger(count) || count < 1 || !flowers.length)
    throw new Error("A flock needs a positive count and at least one flower.");
  return Array.from({ length: count }, (_, i) => {
    const position = [...flowers[(i * 7) % flowers.length]] as Vec3;
    return {
      position,
      velocity: [Math.cos(i * 2.4), 0, Math.sin(i * 2.4)],
      origin: [...position],
      target: (i * 7) % flowers.length,
      state: "waiting",
      age: 0,
      duration: 0.3 + ((i * 1.37) % 7),
      phase: i * 1.71,
      seed: 8128 + i * 97,
    };
  });
}
export function beginBehavior(
  agent: ButterflyAgent,
  state: ButterflyBehavior,
): void {
  agent.state = state;
  agent.age = 0;
  agent.origin = [...agent.position];
  agent.duration =
    state === "waiting"
      ? 3 + random(agent) * 5
      : state === "taking-off"
        ? 1.4
        : state === "landing"
          ? 2.2
          : 9 + random(agent) * 8;
}
/** Fold angle about the thorax: waiting breathes slowly, flight beats quickly. */
export function wingAngle(agent: ButterflyAgent, time: number): number {
  const phase = time * (agent.state === "waiting" ? 2.2 : 27) + agent.phase;
  if (agent.state === "waiting") return 58 + 8 * Math.sin(phase);
  const strength =
    agent.state === "taking-off"
      ? Math.min(1, agent.age / 0.3)
      : agent.state === "landing"
        ? Math.max(0.15, 1 - agent.age / agent.duration)
        : 1;
  return 17 + 49 * strength * Math.sin(phase);
}
/** Snapshot neighbours before integrating so array order does not steer the flock. */
export function stepFlock(
  agents: ButterflyAgent[],
  flowers: Vec3[],
  dt: number,
  settings: FlockParameters = defaultFlock,
): void {
  if (!(dt > 0 && dt <= 1 / 30))
    throw new Error("Use a fixed step of at most 1/30 s.");
  if (!flowers.length)
    throw new Error("A flock needs at least one landing site.");
  let fieldX = 0,
    fieldZ = 0;
  for (const [x, , z] of flowers) {
    fieldX += x;
    fieldZ += z;
  }
  fieldX /= flowers.length;
  fieldZ /= flowers.length;
  const snapshot = agents.map((a) => ({
    p: [...a.position],
    v: [...a.velocity],
    flying: a.state === "flying",
  }));
  agents.forEach((agent, index) => {
    agent.age += dt;
    if (agent.state === "waiting") {
      const flower = flowers[agent.target];
      agent.position[0] = flower[0];
      agent.position[1] = flower[1];
      agent.position[2] = flower[2];
      if (agent.age >= agent.duration) beginBehavior(agent, "taking-off");
      return;
    }
    if (agent.state === "taking-off") {
      const t = Math.min(1, agent.age / agent.duration);
      agent.position[0] = agent.origin[0] + Math.cos(agent.phase) * t * 0.5;
      agent.position[1] = agent.origin[1] + ease(t) * 1.6;
      agent.position[2] = agent.origin[2] + Math.sin(agent.phase) * t * 0.5;
      if (t === 1) beginBehavior(agent, "flying");
      return;
    }
    if (agent.state === "landing") {
      const t = ease(Math.min(1, agent.age / agent.duration));
      agent.position = flowers[agent.target].map((v, k) =>
        mix(agent.origin[k], v, t),
      ) as Vec3;
      if (agent.age >= agent.duration) beginBehavior(agent, "waiting");
      return;
    }
    const separation = [0, 0, 0],
      alignment = [0, 0, 0],
      center = [0, 0, 0];
    let neighbours = 0;
    snapshot.forEach((other, j) => {
      if (j === index || !other.flying) return;
      const delta = agent.position.map((v, k) => v - other.p[k]);
      const d2 = delta.reduce((n, v) => n + v * v, 0);
      if (d2 < 0.000001 || d2 > 16) return;
      neighbours++;
      for (let k = 0; k < 3; k++) {
        if (d2 < 1.6) separation[k] += delta[k] / Math.max(d2, 0.08);
        alignment[k] += other.v[k];
        center[k] += other.p[k];
      }
    });
    for (let k = 0; k < 3; k++) {
      const attraction =
        k === 1
          ? (agent.flightHeight ?? 3.5) - agent.position[k]
          : ((k === 0 ? fieldX : fieldZ) - agent.position[k]) * 0.075;
      const turn = neighbours
        ? settings.alignment *
            (alignment[k] / neighbours - agent.velocity[k]) *
            0.6 +
          settings.cohesion * (center[k] / neighbours - agent.position[k]) * 0.2
        : 0;
      const drift = Math.sin(agent.age * 1.7 + agent.phase + k * 2.4) * 0.45;
      agent.velocity[k] +=
        (separation[k] * settings.separation +
          turn +
          attraction * 0.5 +
          drift) *
        dt;
    }
    const speed = Math.hypot(...agent.velocity);
    const max = 1.8 * settings.speed;
    if (speed > max)
      agent.velocity = agent.velocity.map((v) => (v * max) / speed) as Vec3;
    for (let k = 0; k < 3; k++) agent.position[k] += agent.velocity[k] * dt;
    agent.position[1] = Math.max(1.8, agent.position[1]);
    if (agent.age >= agent.duration) {
      // Prefer nearby blossoms; a deterministic offset avoids every butterfly choosing one.
      const candidates = flowers.map((p, i) => ({
        i,
        d: Math.hypot(...p.map((v, k) => v - agent.position[k])),
      }));
      candidates.sort((a, b) => a.d - b.d);
      agent.target =
        candidates[
          Math.floor(random(agent) * Math.min(5, candidates.length))
        ].i;
      beginBehavior(agent, "landing");
    }
  });
}
