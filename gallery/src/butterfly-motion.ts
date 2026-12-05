/** A deterministic, fixed-step boids motion study; positions use metres and seconds. */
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
  fleeTime?: number;
  fleeVelocity?: Vec3;
  heading?: number;
  bank?: number;
  wingPhase?: number;
}

export interface FlockBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Optional camera Z and horizontal half-slope to keep lateral spread aligned with the view frustum. */
  frustumAnchorZ?: number;
  frustumSlope?: number;
}

export interface FlockParameters {
  speed: number;
  minSpeed?: number;
  maxSpeed?: number;
  separation: number;
  alignment: number;
  cohesion: number;
  neighborRadius?: number;
  separationRadius?: number;
  maxForce?: number;
  bounds?: FlockBounds;
}

export interface ScatterOptions {
  angularRadius?: number;
  minWorldRadius?: number;
  fleeSpeed?: number;
  fleeDuration?: number;
}

export const meadowButterflyCount = 36;

export const defaultFlock: FlockParameters = {
  speed: 1,
  minSpeed: 1.15,
  maxSpeed: 2.55,
  separation: 2.35,
  alignment: 1.35,
  cohesion: 0.62,
  neighborRadius: 6.2,
  separationRadius: 2.6,
  maxForce: 4.8,
};

export const meadowFlockParameters: FlockParameters = {
  speed: 2.5,
  minSpeed: 1.25,
  maxSpeed: 2.75,
  separation: 5,
  alignment: 0,
  cohesion: 3,
  neighborRadius: 20,
  separationRadius: 10,
  maxForce: 5.4,
  bounds: {
    minX: -42,
    maxX: 42,
    minY: 0.9,
    maxY: 7.4,
    minZ: -48,
    maxZ: 5.5,
    frustumAnchorZ: 18,
    frustumSlope: 0.65,
  },
};

export function createMeadowFlockParameters(): FlockParameters {
  return {
    ...meadowFlockParameters,
    bounds: meadowFlockParameters.bounds
      ? { ...meadowFlockParameters.bounds }
      : undefined,
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clampVector(x: number, y: number, z: number, limit: number): Vec3 {
  const m = Math.hypot(x, y, z);
  if (m <= limit || m === 0) return [x, y, z];
  const s = limit / m;
  return [x * s, y * s, z * s];
}

function random(agent: ButterflyAgent): number {
  agent.seed = (Math.imul(agent.seed, 1664525) + 1013904223) >>> 0;
  return agent.seed / 4294967296;
}

export function createFlock(count: number, flowers: Vec3[]): ButterflyAgent[] {
  if (!Number.isInteger(count) || count < 1 || !flowers.length)
    throw new Error("A flock needs a positive count and at least one flower.");
  let stride = 7;
  while (flowers.length > 1 && gcd(stride, flowers.length) !== 1) stride++;
  return Array.from({ length: count }, (_, i) => {
    const target = (i * stride) % flowers.length;
    const position = [...flowers[target]] as Vec3;
    const heading = wrapAngle(i * 2.4);
    return {
      position,
      velocity: [-Math.sin(heading) * 1.4, 0, -Math.cos(heading) * 1.4],
      origin: [...position],
      target,
      state: "waiting",
      age: 0,
      duration: 0.3 + ((i * 1.37) % 7),
      phase: i * 1.71,
      seed: 8128 + i * 97,
      heading,
      bank: 0,
      fleeTime: 0,
    };
  });
}

/** Initialize the 36-butterfly meadow flock spread broadly across near, mid and far depths. */
export function createMeadowFlock(flowers: Vec3[]): ButterflyAgent[] {
  const agents = createFlock(meadowButterflyCount, flowers);
  const subFlocks: { center: Vec3; spread: Vec3; heading: number }[] = [
    { center: [-6.5, 1.5, 2.2], spread: [3.2, 0.8, 2.4], heading: 0.45 },
    { center: [0.6, 2.1, -3.5], spread: [5.5, 1.1, 3.6], heading: -1.9 },
    { center: [8.8, 1.9, 0.5], spread: [3.8, 0.9, 2.8], heading: -0.55 },
    { center: [-19.0, 3.2, -18.5], spread: [6.8, 1.6, 6.0], heading: 2.35 },
    { center: [1.5, 3.6, -21.0], spread: [9.0, 1.8, 6.2], heading: -0.9 },
    { center: [19.5, 3.3, -20.5], spread: [6.8, 1.6, 6.0], heading: -2.45 },
    { center: [-28.5, 4.4, -39.5], spread: [9.0, 2.0, 6.5], heading: 0.95 },
    { center: [2.0, 4.7, -41.0], spread: [12.0, 2.0, 6.0], heading: 2.8 },
    { center: [29.0, 4.2, -40.0], spread: [9.0, 2.0, 6.5], heading: -1.1 },
  ];
  agents.forEach((agent, i) => {
    agent.flightHeight = 1.15 + ((i * 2.17) % 5.4);
    // Keep 5 butterflies perched on blossoms and launch 31 across the full meadow depth and width.
    if (i % 7 === 0 && i < 35) {
      agent.duration = 2.4 + ((i * 0.91) % 4.6);
      return;
    }
    const group = subFlocks[i % subFlocks.length];
    const angle = i * 2.39996;
    const radial = 0.4 + ((i * 0.41) % 0.8);
    const z = Math.max(
      -46.5,
      Math.min(
        4.5,
        group.center[2] + Math.sin(angle) * group.spread[2] * radial,
      ),
    );
    const maxHalfX = Math.min(40, (18 - z) * 0.62);
    const x = Math.max(
      -maxHalfX,
      Math.min(
        maxHalfX,
        group.center[0] + Math.cos(angle) * group.spread[0] * radial,
      ),
    );
    const y = Math.max(
      1.05,
      Math.min(6.8, group.center[1] + Math.sin(angle * 1.7) * group.spread[1]),
    );
    agent.position = [x, y, z];
    const h = wrapAngle(group.heading + Math.sin(agent.phase) * 0.65);
    const spd = 1.65 + (i % 5) * 0.16;
    agent.velocity = [
      -Math.sin(h) * spd,
      Math.cos(agent.phase) * 0.25,
      -Math.cos(h) * spd,
    ];
    agent.heading = h;
    beginBehavior(agent, "flying");
    agent.duration = 20 + random(agent) * 20;
    agent.age = (i % 8) * 1.4;
  });
  return agents;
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
      ? 2.8 + random(agent) * 4.5
      : state === "taking-off"
        ? 1.25
        : state === "landing"
          ? 2.0
          : 13 + random(agent) * 11;
}

/** Fold angle about the thorax: waiting breathes slowly, flight beats quickly, fleeing beats faster. */
export function wingAngle(agent: ButterflyAgent, time: number): number {
  const phase =
    agent.wingPhase !== undefined
      ? agent.wingPhase
      : time * (agent.state === "waiting" ? 2.2 : 27) + agent.phase;
  if (agent.state === "waiting") return 58 + 8 * Math.sin(phase);
  const panic = Math.min(1, (agent.fleeTime ?? 0) / 1.4);
  const strength =
    agent.state === "taking-off"
      ? Math.min(1, agent.age / 0.28)
      : agent.state === "landing"
        ? Math.max(0.18, 1 - agent.age / agent.duration)
        : 1 + 0.14 * panic;
  return 17 + 49 * strength * Math.sin(phase);
}

/** Startle butterflies near a camera click ray so surrounding butterflies burst away. */
export function scatterFlock(
  agents: ButterflyAgent[],
  rayOrigin: Vec3,
  rayDirection: Vec3,
  options: ScatterOptions = {},
): number {
  const dLen = Math.hypot(rayDirection[0], rayDirection[1], rayDirection[2]);
  if (dLen < 1e-6) return 0;
  const dx = rayDirection[0] / dLen;
  const dy = rayDirection[1] / dLen;
  const dz = rayDirection[2] / dLen;
  const angularRadius = options.angularRadius ?? 0.135;
  const minWorldRadius = options.minWorldRadius ?? 2.8;
  const fleeSpeed = options.fleeSpeed ?? 5.6;
  const fleeDuration = options.fleeDuration ?? 2.2;

  const rightLen = Math.hypot(dx, dz) || 1;
  const rightX = -dz / rightLen;
  const rightZ = dx / rightLen;

  let startled = 0;
  for (const agent of agents) {
    const vx = agent.position[0] - rayOrigin[0];
    const vy = agent.position[1] - rayOrigin[1];
    const vz = agent.position[2] - rayOrigin[2];
    const t = vx * dx + vy * dy + vz * dz;
    if (t <= 0.5) continue;

    const cx = rayOrigin[0] + dx * t;
    const cy = rayOrigin[1] + dy * t;
    const cz = rayOrigin[2] + dz * t;
    const rx = agent.position[0] - cx;
    const ry = agent.position[1] - cy;
    const rz = agent.position[2] - cz;
    const dist = Math.hypot(rx, ry, rz);
    const radius = Math.max(minWorldRadius, t * angularRadius);
    if (dist > radius) continue;

    const closeness = 1 - dist / radius;
    const strength = 0.62 + 0.38 * closeness;

    let fx: number;
    let fy: number;
    let fz: number;
    if (dist > 0.05) {
      fx = rx / dist;
      fy = ry / dist;
      fz = rz / dist;
    } else {
      const side = Math.cos(agent.phase) >= 0 ? 1 : -1;
      fx = rightX * side;
      fy = 0.65;
      fz = rightZ * side;
    }

    const wasResting = agent.state !== "flying";
    const sideProj = rx * rightX + rz * rightZ;
    const sideSign =
      Math.abs(sideProj) > 0.15
        ? Math.sign(sideProj)
        : Math.cos(agent.phase) >= 0
          ? 1
          : -1;
    if (ry >= -0.15) {
      // Butterfly is level with or above the click ray: burst radially away and upward.
      fy += wasResting ? 0.45 : 0.25;
    } else if (wasResting || agent.position[1] < 1.55) {
      // Low/perched butterfly below the click ray: dart strongly sideways off the flower instead of rising into the cursor.
      fx = fx * 0.6 + rightX * sideSign * 1.15;
      fz = fz * 0.6 + rightZ * sideSign * 1.15;
      fy = 0.14;
    } else {
      // Mid-air butterfly below the click ray: dart diagonally outward and clear of the ray.
      fx = fx * 0.8 + rightX * sideSign * 0.7;
      fz = fz * 0.8 + rightZ * sideSign * 0.7;
      fy = Math.max(-0.35, fy * 0.55);
    }
    const depthSpread = 0.22 * Math.sin(agent.phase * 2.3);
    fx += dx * depthSpread;
    fz += dz * depthSpread;

    const fLen = Math.hypot(fx, fy, fz) || 1;
    fx /= fLen;
    fy /= fLen;
    fz /= fLen;

    if (wasResting) {
      beginBehavior(agent, "flying");
      agent.position[1] += 0.12;
    } else {
      agent.age = Math.min(agent.age, agent.duration * 0.25);
    }
    agent.duration = Math.max(agent.duration, 10 + random(agent) * 8);

    const burst = fleeSpeed * strength;
    const targetVx = fx * burst;
    const targetVy = fy * burst;
    const targetVz = fz * burst;
    agent.fleeVelocity = [targetVx, targetVy, targetVz];
    agent.fleeTime = Math.max(
      agent.fleeTime ?? 0,
      fleeDuration * (0.72 + 0.5 * closeness),
    );
    const blend = wasResting ? 0.94 : 0.84;
    agent.velocity[0] = mix(agent.velocity[0], targetVx, blend);
    agent.velocity[1] = mix(agent.velocity[1], targetVy, blend);
    agent.velocity[2] = mix(agent.velocity[2], targetVz, blend);
    if (Math.hypot(agent.velocity[0], agent.velocity[2]) > 0.15) {
      agent.heading = Math.atan2(-agent.velocity[0], -agent.velocity[2]);
    }
    startled++;
  }
  return startled;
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

  const speedScale = settings.speed;
  const minSpeed = (settings.minSpeed ?? defaultFlock.minSpeed!) * speedScale;
  const maxSpeed = (settings.maxSpeed ?? defaultFlock.maxSpeed!) * speedScale;
  const cruiseSpeed = mix(minSpeed, maxSpeed, 0.52);
  const neighborRadius =
    settings.neighborRadius ?? defaultFlock.neighborRadius!;
  const separationRadius =
    settings.separationRadius ?? defaultFlock.separationRadius!;
  const searchRadius = Math.max(neighborRadius, separationRadius);
  const searchR2 = searchRadius * searchRadius;
  const maxForce = (settings.maxForce ?? defaultFlock.maxForce!) * speedScale;
  const bounds: FlockBounds = settings.bounds ?? {
    minX: fieldX - 15,
    maxX: fieldX + 15,
    minY: 1.4,
    maxY: 5.4,
    minZ: fieldZ - 8,
    maxZ: fieldZ + 8.5,
  };

  const snapshot = agents.map((a) => ({
    p: [a.position[0], a.position[1], a.position[2]] as Vec3,
    v: [a.velocity[0], a.velocity[1], a.velocity[2]] as Vec3,
    flying: a.state === "flying",
  }));

  const occupied = new Set<number>();
  for (const a of agents) {
    if (a.state === "waiting" || a.state === "landing") occupied.add(a.target);
  }

  agents.forEach((agent, index) => {
    agent.age += dt;
    if (agent.wingPhase === undefined) agent.wingPhase = agent.phase;
    const panic = Math.min(1, (agent.fleeTime ?? 0) / 1.4);
    const flightWingRate = Math.max(16, Math.min(36, 22 + 5 * speedScale));
    const wingRate =
      agent.state === "waiting" ? 2.2 : flightWingRate + 13 * panic;
    agent.wingPhase += dt * wingRate;

    if (agent.state === "waiting") {
      const flower = flowers[agent.target];
      agent.position[0] = flower[0];
      agent.position[1] = flower[1];
      agent.position[2] = flower[2];
      agent.bank = (agent.bank ?? 0) * Math.max(0, 1 - dt * 6);
      if (agent.age >= agent.duration) beginBehavior(agent, "taking-off");
      return;
    }

    if (agent.state === "taking-off") {
      const t = Math.min(1, agent.age / agent.duration);
      const heading = agent.heading ?? agent.phase;
      agent.position[0] = agent.origin[0] - Math.sin(heading) * t * 0.65;
      agent.position[1] = agent.origin[1] + ease(t) * 1.6;
      agent.position[2] = agent.origin[2] - Math.cos(heading) * t * 0.65;
      agent.velocity[0] = -Math.sin(heading) * minSpeed;
      agent.velocity[1] = 0.45;
      agent.velocity[2] = -Math.cos(heading) * minSpeed;
      if (t === 1) beginBehavior(agent, "flying");
      return;
    }

    if (agent.state === "landing") {
      const t = ease(Math.min(1, agent.age / agent.duration));
      const flower = flowers[agent.target];
      const prevX = agent.position[0];
      const prevZ = agent.position[2];
      agent.position = flower.map((v, k) => mix(agent.origin[k], v, t)) as Vec3;
      const moveX = agent.position[0] - prevX;
      const moveZ = agent.position[2] - prevZ;
      if (Math.hypot(moveX, moveZ) > 0.001) {
        const targetHeading = Math.atan2(-moveX, -moveZ);
        agent.heading = wrapAngle(
          (agent.heading ?? targetHeading) +
            wrapAngle(targetHeading - (agent.heading ?? targetHeading)) *
              Math.min(1, dt * 6),
        );
      }
      agent.bank = (agent.bank ?? 0) * Math.max(0, 1 - dt * 6);
      if (agent.age >= agent.duration) beginBehavior(agent, "waiting");
      return;
    }

    // Active 3D Boids flight: separation, alignment, cohesion, soft bounds and flee response.
    let sepX = 0,
      sepY = 0,
      sepZ = 0;
    let alignX = 0,
      alignY = 0,
      alignZ = 0;
    let cohX = 0,
      cohY = 0,
      cohZ = 0;
    let neighbours = 0;

    for (let j = 0; j < snapshot.length; j++) {
      if (j === index || !snapshot[j].flying) continue;
      const other = snapshot[j];
      const dx = agent.position[0] - other.p[0];
      const dy = agent.position[1] - other.p[1];
      const dz = agent.position[2] - other.p[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 1e-6 || d2 > searchR2) continue;
      const d = Math.sqrt(d2);
      if (d <= neighborRadius) {
        neighbours++;
        alignX += other.v[0];
        alignY += other.v[1];
        alignZ += other.v[2];
        cohX += other.p[0];
        cohY += other.p[1];
        cohZ += other.p[2];
      }
      if (d < separationRadius) {
        const closeness = 1 - d / separationRadius;
        const push = (closeness * closeness + closeness * 0.45) / d;
        sepX += dx * push;
        sepY += dy * push;
        sepZ += dz * push;
      }
    }

    let ax = 0,
      ay = 0,
      az = 0;

    // 1. Separation: steer smoothly away from overly close flockmates.
    const sepMag = Math.hypot(sepX, sepY, sepZ);
    if (sepMag > 1e-5) {
      const [sx, sy, sz] = clampVector(
        sepX * maxSpeed * settings.separation,
        sepY * maxSpeed * settings.separation,
        sepZ * maxSpeed * settings.separation,
        maxForce * 1.4,
      );
      ax += sx;
      ay += sy;
      az += sz;
    }

    // 2. Alignment and 3. Cohesion with flying neighbours.
    if (neighbours > 0) {
      const avgVx = alignX / neighbours;
      const avgVy = alignY / neighbours;
      const avgVz = alignZ / neighbours;
      const avgSpeed = Math.hypot(avgVx, avgVy, avgVz);
      if (avgSpeed > 1e-4) {
        const desiredVx = (avgVx / avgSpeed) * cruiseSpeed;
        const desiredVy = (avgVy / avgSpeed) * cruiseSpeed;
        const desiredVz = (avgVz / avgSpeed) * cruiseSpeed;
        const [alx, aly, alz] = clampVector(
          desiredVx - agent.velocity[0],
          desiredVy - agent.velocity[1],
          desiredVz - agent.velocity[2],
          maxForce,
        );
        const alignWeight = settings.alignment * (1 - 0.55 * panic);
        ax += alx * alignWeight;
        ay += aly * alignWeight;
        az += alz * alignWeight;
      }

      const toCenterX = cohX / neighbours - agent.position[0];
      const toCenterY = cohY / neighbours - agent.position[1];
      const toCenterZ = cohZ / neighbours - agent.position[2];
      const centerDist = Math.hypot(toCenterX, toCenterY, toCenterZ);
      if (centerDist > 1e-4) {
        const pull =
          cruiseSpeed * Math.min(1, centerDist / (separationRadius * 1.3));
        const desiredCx = (toCenterX / centerDist) * pull;
        const desiredCy = (toCenterY / centerDist) * pull;
        const desiredCz = (toCenterZ / centerDist) * pull;
        const [cx, cy, cz] = clampVector(
          desiredCx - agent.velocity[0],
          desiredCy - agent.velocity[1],
          desiredCz - agent.velocity[2],
          maxForce,
        );
        const cohWeight = settings.cohesion * (1 - 0.85 * panic);
        ax += cx * cohWeight;
        ay += cy * cohWeight;
        az += cz * cohWeight;
      }
    }

    // Soft 3D boundary turn-back (perspective-aware in X when frustum bounds are configured).
    const marginZ = 3.2;
    const marginY = 0.9;
    const turnStrength = 3.4;
    let localMinX = bounds.minX;
    let localMaxX = bounds.maxX;
    if (
      bounds.frustumAnchorZ !== undefined &&
      bounds.frustumSlope !== undefined
    ) {
      const depth = Math.max(8, bounds.frustumAnchorZ - agent.position[2]);
      const frustumHalfX = depth * bounds.frustumSlope;
      localMinX = Math.max(bounds.minX, -frustumHalfX);
      localMaxX = Math.min(bounds.maxX, frustumHalfX);
    }
    const marginX = Math.min(3.5, (localMaxX - localMinX) * 0.12);
    const wallSlope = bounds.frustumSlope ?? 0;
    if (agent.position[0] < localMinX + marginX) {
      const push =
        ((localMinX + marginX - agent.position[0]) / Math.max(marginX, 1)) *
        turnStrength;
      ax += push;
      az -= push * wallSlope * 0.6;
    } else if (agent.position[0] > localMaxX - marginX) {
      const push =
        ((agent.position[0] - (localMaxX - marginX)) / Math.max(marginX, 1)) *
        turnStrength;
      ax -= push;
      az -= push * wallSlope * 0.6;
    }
    if (agent.position[2] < bounds.minZ + marginZ) {
      az +=
        ((bounds.minZ + marginZ - agent.position[2]) / marginZ) * turnStrength;
    } else if (agent.position[2] > bounds.maxZ - marginZ) {
      az -=
        ((agent.position[2] - (bounds.maxZ - marginZ)) / marginZ) *
        turnStrength;
    }
    if (agent.position[1] < bounds.minY + marginY) {
      ay +=
        ((bounds.minY + marginY - agent.position[1]) / marginY) * turnStrength;
    } else if (agent.position[1] > bounds.maxY - marginY) {
      ay -=
        ((agent.position[1] - (bounds.maxY - marginY)) / marginY) *
        turnStrength;
    }

    // Gentle individual height preference and organic wingbeat flutter.
    const preferredY = agent.flightHeight ?? (bounds.minY + bounds.maxY) * 0.5;
    ay += (preferredY - agent.position[1]) * 0.34 * (1 - 0.7 * panic);
    ax += Math.sin(agent.age * 1.9 + agent.phase) * 0.36;
    ay += Math.sin(agent.age * 3.1 + agent.phase * 1.3) * 0.44;
    az += Math.cos(agent.age * 1.7 + agent.phase * 0.7) * 0.36;

    // Active click-scatter flee steering.
    if (agent.fleeTime && agent.fleeTime > 0 && agent.fleeVelocity) {
      agent.fleeTime = Math.max(0, agent.fleeTime - dt);
      const fleePull = 4.2 * panic;
      ax += (agent.fleeVelocity[0] - agent.velocity[0]) * fleePull;
      ay += (agent.fleeVelocity[1] - agent.velocity[1]) * fleePull;
      az += (agent.fleeVelocity[2] - agent.velocity[2]) * fleePull;
      if (agent.fleeTime === 0) agent.fleeVelocity = undefined;
    }

    agent.velocity[0] += ax * dt;
    agent.velocity[1] += ay * dt;
    agent.velocity[2] += az * dt;

    // Limit climb/dive steepness slightly during calm cruising so trajectories glide gracefully.
    const verticalLimit = maxSpeed * (0.46 + 0.42 * panic);
    if (Math.abs(agent.velocity[1]) > verticalLimit) {
      agent.velocity[1] = Math.sign(agent.velocity[1]) * verticalLimit;
    }

    const speed = Math.hypot(
      agent.velocity[0],
      agent.velocity[1],
      agent.velocity[2],
    );
    const effectiveMax = maxSpeed + 3.8 * panic;
    if (speed < 1e-4) {
      const h = agent.heading ?? agent.phase;
      agent.velocity[0] = -Math.sin(h) * minSpeed;
      agent.velocity[1] = 0;
      agent.velocity[2] = -Math.cos(h) * minSpeed;
    } else if (speed > effectiveMax) {
      const s = effectiveMax / speed;
      agent.velocity[0] *= s;
      agent.velocity[1] *= s;
      agent.velocity[2] *= s;
    } else if (speed < minSpeed) {
      const s = minSpeed / speed;
      agent.velocity[0] *= s;
      agent.velocity[1] *= s;
      agent.velocity[2] *= s;
    }

    agent.position[0] += agent.velocity[0] * dt;
    agent.position[1] += agent.velocity[1] * dt;
    agent.position[2] += agent.velocity[2] * dt;
    const floorY = Math.max(0.85, bounds.minY - 0.25);
    if (agent.position[1] < floorY) {
      agent.position[1] = floorY;
      if (agent.velocity[1] < 0) agent.velocity[1] *= -0.3;
    }

    // Smoothly track 3D heading and turn banking for natural body attitude.
    const horiz = Math.hypot(agent.velocity[0], agent.velocity[2]);
    if (horiz > 0.12) {
      const prevHeading =
        agent.heading ?? Math.atan2(-agent.velocity[0], -agent.velocity[2]);
      const targetHeading = Math.atan2(-agent.velocity[0], -agent.velocity[2]);
      const deltaHeading = wrapAngle(targetHeading - prevHeading);
      const stepHeading = deltaHeading * Math.min(1, dt * (7.5 + 4 * panic));
      agent.heading = wrapAngle(prevHeading + stepHeading);
      const turnRate = Math.max(
        -0.58,
        Math.min(0.58, (-stepHeading / dt) * 0.22),
      );
      agent.bank = mix(agent.bank ?? 0, turnRate, Math.min(1, dt * 6));
    }

    if (
      agent.age >= agent.duration &&
      !(agent.fleeTime && agent.fleeTime > 0)
    ) {
      // In wide meadow flight, keep most butterflies airborne and only land near open blossoms.
      const wideMeadow = settings.bounds?.frustumSlope !== undefined;
      if (wideMeadow && occupied.size >= 6) {
        agent.age = 0;
        agent.duration = 14 + random(agent) * 14;
      } else {
        const candidates = flowers.map((p, i) => {
          const dist = Math.hypot(
            p[0] - agent.position[0],
            p[1] - agent.position[1],
            p[2] - agent.position[2],
          );
          return { i, dist, score: dist + (occupied.has(i) ? 24 : 0) };
        });
        candidates.sort((a, b) => a.score - b.score);
        if (wideMeadow && candidates[0].dist > 14) {
          agent.age = 0;
          agent.duration = 14 + random(agent) * 14;
        } else {
          const pick =
            candidates[
              Math.floor(random(agent) * Math.min(5, candidates.length))
            ].i;
          agent.target = pick;
          occupied.add(pick);
          beginBehavior(agent, "landing");
        }
      }
    }
  });
}
