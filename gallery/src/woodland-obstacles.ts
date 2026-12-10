import * as THREE from "three";
import type { Branch } from "./growing-tree";
import type { ButterflyAgent, FlockParameters } from "./butterfly-motion";

interface BranchCapsule {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  ra: number;
  rb: number;
  level: number;
}

export interface FlightPathOptions {
  /** Minimum world-space clearance from bark during mid-flight (covers wing radius + bob). */
  flightClearance: number;
  /** Minimum world-space clearance allowed at the start endpoint (smaller when lifting off a perch). */
  startClearance?: number;
  /** Minimum world-space clearance allowed at the end endpoint (smaller when landing on a perch). */
  endClearance?: number;
  /** Outward bark normal at a perched start point so takeoff lifts cleanly off the branch. */
  startNormal?: THREE.Vector3;
  /** Outward bark normal at a perched end point so landing descends cleanly onto the branch. */
  endNormal?: THREE.Vector3;
  /** Preferred side direction when detouring around a trunk or limb (e.g. camera-facing +Z). */
  preferredSide?: THREE.Vector3;
  /** Organic wave parameters matching the woodland butterfly flight rhythm. */
  phase?: number;
  rise?: number;
  sway?: number;
}

export interface WoodlandTreeCollider {
  readonly capsuleCount: number;
  /** Signed distance from a world point to the nearest bark surface (negative = inside bark). */
  clearance(
    point: THREE.Vector3,
    maxSearch?: number,
    exactFallback?: boolean,
  ): number;
  /** Compute outward surface normal away from the nearest branch at a world point. */
  outwardNormal(
    point: THREE.Vector3,
    out: THREE.Vector3,
    fallback?: THREE.Vector3,
  ): THREE.Vector3;
  /** Push a world-space point outside every trunk/branch surface to at least `minClearance`. */
  resolve(
    point: THREE.Vector3,
    minClearance: number,
    outNormal?: THREE.Vector3,
    fallbackDir?: THREE.Vector3,
  ): boolean;
  /** Smooth repulsive + tangential steering acceleration in world space near bark surfaces. */
  avoidanceAcceleration(
    point: THREE.Vector3,
    velocity: THREE.Vector3,
    minClearance: number,
    margin: number,
    out: THREE.Vector3,
    fallbackDir?: THREE.Vector3,
  ): boolean;
  /** Plan a smooth, collision-free world-space flight polyline between `from` and `to`. */
  planFlightPath(
    from: THREE.Vector3,
    to: THREE.Vector3,
    options: FlightPathOptions,
  ): THREE.Vector3[];
}

export function flightClearanceAt(
  u: number,
  flightClearance: number,
  startClearance = flightClearance,
  endClearance = flightClearance,
): number {
  const startRamp = THREE.MathUtils.lerp(
    startClearance,
    flightClearance,
    THREE.MathUtils.smoothstep(u, 0, 0.2),
  );
  const endRamp = THREE.MathUtils.lerp(
    endClearance,
    flightClearance,
    THREE.MathUtils.smoothstep(1 - u, 0, 0.2),
  );
  return Math.min(startRamp, endRamp);
}

const CELL_SIZE = 0.6;
const HASH_OFFSET = 512;
const SEGMENTS_BY_LEVEL = [28, 16, 8, 4, 2, 1];
const DEFAULT_FALLBACK = new THREE.Vector3(0, 0.25, 1).normalize();

function cellKey(cx: number, cy: number, cz: number): number {
  return (
    ((cx + HASH_OFFSET) & 1023) |
    (((cy + HASH_OFFSET) & 1023) << 10) |
    (((cz + HASH_OFFSET) & 1023) << 20)
  );
}

function wrapAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function closestOnCapsule(
  px: number,
  py: number,
  pz: number,
  c: BranchCapsule,
  outNormal: THREE.Vector3,
  fallback: THREE.Vector3,
): number {
  const abx = c.bx - c.ax;
  const aby = c.by - c.ay;
  const abz = c.bz - c.az;
  const apx = px - c.ax;
  const apy = py - c.ay;
  const apz = pz - c.az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  const t =
    abLenSq > 1e-12
      ? Math.max(0, Math.min(1, (apx * abx + apy * aby + apz * abz) / abLenSq))
      : 0;
  const cx = c.ax + abx * t;
  const cy = c.ay + aby * t;
  const cz = c.az + abz * t;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const dist = Math.hypot(dx, dy, dz);
  const radius = c.ra + (c.rb - c.ra) * t;
  if (dist > 1e-6) {
    outNormal.set(dx / dist, dy / dist, dz / dist);
  } else {
    // Break symmetry perpendicular to the branch axis toward the preferred side.
    outNormal.copy(fallback);
    if (abLenSq > 1e-12) {
      const inv = 1 / Math.sqrt(abLenSq);
      const ax = abx * inv;
      const ay = aby * inv;
      const az = abz * inv;
      const dot = outNormal.x * ax + outNormal.y * ay + outNormal.z * az;
      outNormal.x -= ax * dot;
      outNormal.y -= ay * dot;
      outNormal.z -= az * dot;
    }
    if (outNormal.lengthSq() < 1e-6) outNormal.set(0, 0, 1);
    else outNormal.normalize();
  }
  return dist - radius;
}

/**
 * Build a static world-space collider over every trunk, limb, branch and twig of a mature GrowingTree.
 * Capsule radii match the exact mature taper, collar flare, and bark relief upper bound.
 */
export function createWoodlandTreeCollider(
  branches: Branch[],
  worldMatrix: THREE.Matrix4,
): WoodlandTreeCollider {
  const scaleVec = new THREE.Vector3();
  worldMatrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), scaleVec);
  const radiusScale = Math.max(
    Math.abs(scaleVec.x),
    Math.abs(scaleVec.y),
    Math.abs(scaleVec.z),
  );

  const capsules: BranchCapsule[] = [];
  const sampleA = new THREE.Vector3();
  const sampleB = new THREE.Vector3();

  for (let i = 0; i < branches.length; i++) {
    const b = branches[i];
    const segs = SEGMENTS_BY_LEVEL[b.level] ?? 1;
    const parent = b.parent >= 0 ? branches[b.parent] : undefined;
    const length = b.curve.getLength();
    const collarLength = Math.max(b.radius * 4, parent?.radius ?? 0);
    // Measured conservative upper bound over GrowingTree bark lobe + relief ridges.
    const reliefBound = b.level < 3 ? 1.12 : 1.04;

    const radiusAt = (u: number) => {
      const collar =
        b.level > 0
          ? 1 +
            0.32 *
              Math.exp(
                -Math.pow((u * length) / Math.max(collarLength, 0.01), 2) * 3,
              )
          : 1;
      return (
        b.radius * Math.pow(1 - u, 0.68) * collar * reliefBound * radiusScale
      );
    };

    sampleA.copy(b.curve.getPointAt(0)).applyMatrix4(worldMatrix);
    let ra = radiusAt(0);
    for (let k = 1; k <= segs; k++) {
      const u = k / segs;
      sampleB.copy(b.curve.getPointAt(u)).applyMatrix4(worldMatrix);
      const rb = radiusAt(u);
      capsules.push({
        ax: sampleA.x,
        ay: sampleA.y,
        az: sampleA.z,
        bx: sampleB.x,
        by: sampleB.y,
        bz: sampleB.z,
        ra,
        rb,
        level: b.level,
      });
      sampleA.copy(sampleB);
      ra = rb;
    }
  }

  const grid = new Map<number, number[]>();
  for (let i = 0; i < capsules.length; i++) {
    const c = capsules[i];
    const pad = Math.max(c.ra, c.rb);
    const minX = Math.floor((Math.min(c.ax, c.bx) - pad) / CELL_SIZE);
    const maxX = Math.floor((Math.max(c.ax, c.bx) + pad) / CELL_SIZE);
    const minY = Math.floor((Math.min(c.ay, c.by) - pad) / CELL_SIZE);
    const maxY = Math.floor((Math.max(c.ay, c.by) + pad) / CELL_SIZE);
    const minZ = Math.floor((Math.min(c.az, c.bz) - pad) / CELL_SIZE);
    const maxZ = Math.floor((Math.max(c.az, c.bz) + pad) / CELL_SIZE);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        for (let cz = minZ; cz <= maxZ; cz++) {
          const key = cellKey(cx, cy, cz);
          let bucket = grid.get(key);
          if (!bucket) {
            bucket = [];
            grid.set(key, bucket);
          }
          bucket.push(i);
        }
      }
    }
  }

  const visited = new Uint32Array(capsules.length);
  let stamp = 0;

  function forEachNearby(
    px: number,
    py: number,
    pz: number,
    queryRadius: number,
    fn: (capsule: BranchCapsule) => void,
  ) {
    stamp = (stamp + 1) >>> 0;
    if (stamp === 0) {
      visited.fill(0);
      stamp = 1;
    }
    const minX = Math.floor((px - queryRadius) / CELL_SIZE);
    const maxX = Math.floor((px + queryRadius) / CELL_SIZE);
    const minY = Math.floor((py - queryRadius) / CELL_SIZE);
    const maxY = Math.floor((py + queryRadius) / CELL_SIZE);
    const minZ = Math.floor((pz - queryRadius) / CELL_SIZE);
    const maxZ = Math.floor((pz + queryRadius) / CELL_SIZE);
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        for (let cz = minZ; cz <= maxZ; cz++) {
          const bucket = grid.get(cellKey(cx, cy, cz));
          if (!bucket) continue;
          for (let j = 0; j < bucket.length; j++) {
            const idx = bucket[j];
            if (visited[idx] === stamp) continue;
            visited[idx] = stamp;
            fn(capsules[idx]);
          }
        }
      }
    }
  }

  const scratchNormal = new THREE.Vector3();
  const bestNormal = new THREE.Vector3();

  function clearance(
    point: THREE.Vector3,
    maxSearch = 2.0,
    exactFallback = true,
  ): number {
    let best = Infinity;
    forEachNearby(point.x, point.y, point.z, maxSearch, (c) => {
      const d = closestOnCapsule(
        point.x,
        point.y,
        point.z,
        c,
        scratchNormal,
        DEFAULT_FALLBACK,
      );
      if (d < best) best = d;
    });
    if (best < Infinity || !exactFallback) return best;
    // Fallback full scan if the point is farther than maxSearch from all bark.
    for (let i = 0; i < capsules.length; i++) {
      const d = closestOnCapsule(
        point.x,
        point.y,
        point.z,
        capsules[i],
        scratchNormal,
        DEFAULT_FALLBACK,
      );
      if (d < best) best = d;
    }
    return best;
  }

  function outwardNormal(
    point: THREE.Vector3,
    out: THREE.Vector3,
    fallback = DEFAULT_FALLBACK,
  ): THREE.Vector3 {
    let best = Infinity;
    out.copy(fallback);
    forEachNearby(point.x, point.y, point.z, 1.5, (c) => {
      const d = closestOnCapsule(
        point.x,
        point.y,
        point.z,
        c,
        scratchNormal,
        fallback,
      );
      if (d < best) {
        best = d;
        out.copy(scratchNormal);
      }
    });
    return out;
  }

  function resolve(
    point: THREE.Vector3,
    minClearance: number,
    outNormal?: THREE.Vector3,
    fallbackDir = DEFAULT_FALLBACK,
  ): boolean {
    let moved = false;
    const accumNormal = new THREE.Vector3();
    for (let iter = 0; iter < 10; iter++) {
      let worst = minClearance;
      let hit = false;
      forEachNearby(point.x, point.y, point.z, minClearance + 0.05, (c) => {
        const d = closestOnCapsule(
          point.x,
          point.y,
          point.z,
          c,
          scratchNormal,
          fallbackDir,
        );
        if (d < worst) {
          worst = d;
          bestNormal.copy(scratchNormal);
          hit = true;
        }
      });
      if (!hit) break;
      const push = minClearance - worst + 0.001;
      point.addScaledVector(bestNormal, push);
      accumNormal.addScaledVector(bestNormal, push);
      moved = true;
    }
    if (moved && outNormal) {
      if (accumNormal.lengthSq() > 1e-12)
        outNormal.copy(accumNormal).normalize();
      else outNormal.copy(bestNormal);
    }
    return moved;
  }

  function avoidanceAcceleration(
    point: THREE.Vector3,
    velocity: THREE.Vector3,
    minClearance: number,
    margin: number,
    out: THREE.Vector3,
    fallbackDir = DEFAULT_FALLBACK,
  ): boolean {
    out.set(0, 0, 0);
    const reach = minClearance + margin;
    let active = false;
    let weightSum = 0;
    const weightedNormal = new THREE.Vector3();
    let closestGap = reach;

    forEachNearby(point.x, point.y, point.z, reach, (c) => {
      const d = closestOnCapsule(
        point.x,
        point.y,
        point.z,
        c,
        scratchNormal,
        fallbackDir,
      );
      if (d >= reach) return;
      active = true;
      if (d < closestGap) closestGap = d;
      const proximity = THREE.MathUtils.clamp(
        1 - Math.max(0, d - minClearance) / Math.max(margin, 0.05),
        0,
        1,
      );
      const w = proximity * proximity + 0.15 * proximity;
      weightedNormal.addScaledVector(scratchNormal, w);
      weightSum += w;
    });

    if (!active || weightSum <= 1e-6) return false;
    weightedNormal.divideScalar(weightSum);
    if (weightedNormal.lengthSq() < 1e-6) weightedNormal.copy(fallbackDir);
    else weightedNormal.normalize();

    const closeness = THREE.MathUtils.clamp(
      1 - Math.max(0, closestGap - minClearance) / Math.max(margin, 0.05),
      0,
      1,
    );
    const speed = velocity.length();
    const inward = -velocity.dot(weightedNormal);

    // Smooth outward repulsion plus tangential wrap when approaching bark head-on.
    const repel =
      0.9 +
      2.4 * closeness * closeness +
      Math.max(0, inward) * (2.5 + 4.5 * closeness);
    out.addScaledVector(weightedNormal, repel);

    if (inward > 0.05 && speed > 0.05) {
      const tangent = velocity.clone().addScaledVector(weightedNormal, inward);
      if (tangent.lengthSq() < 0.01 * speed * speed) {
        // Nearly head-on: steer smoothly toward the camera-open side around the branch.
        tangent
          .copy(fallbackDir)
          .addScaledVector(weightedNormal, -fallbackDir.dot(weightedNormal));
        if (tangent.lengthSq() < 1e-5) {
          tangent.set(-weightedNormal.z, 0, weightedNormal.x);
        }
      }
      if (tangent.lengthSq() > 1e-6) {
        tangent.normalize();
        out.addScaledVector(tangent, (0.65 + 1.4 * closeness) * speed);
      }
    }
    return true;
  }

  function planFlightPath(
    from: THREE.Vector3,
    to: THREE.Vector3,
    options: FlightPathOptions,
  ): THREE.Vector3[] {
    const flightClearance = options.flightClearance;
    const startClearance = options.startClearance ?? flightClearance;
    const endClearance = options.endClearance ?? flightClearance;
    const preferredSide = (options.preferredSide ?? DEFAULT_FALLBACK)
      .clone()
      .normalize();
    const phase = options.phase ?? 0;
    const rise = options.rise ?? 0.35;
    const sway = options.sway ?? 0.25;

    const chord = to.clone().sub(from);
    const chordLen = Math.max(chord.length(), 1e-4);
    const chordDir = chord.clone().divideScalar(chordLen);
    const lateral = new THREE.Vector3(-chordDir.z, 0, chordDir.x);
    if (lateral.lengthSq() < 1e-5) lateral.set(0, 0, 1);
    else lateral.normalize();
    // Ensure +lateral aligns with preferredSide (camera-facing +Z side).
    if (lateral.dot(preferredSide) < 0) lateral.negate();

    const up = new THREE.Vector3(0, 1, 0);
    const steps = 24;

    const reqAt = (u: number) =>
      flightClearanceAt(u, flightClearance, startClearance, endClearance);

    const startLift = options.startNormal
      ? options.startNormal.clone().normalize()
      : null;
    const endLift = options.endNormal
      ? options.endNormal.clone().normalize()
      : null;

    // Candidate detours: direct, front-of-trunk (+lateral), wide front, over (+up), behind (-lateral).
    const candidates: {
      offset: THREE.Vector3;
      fallback: THREE.Vector3;
      penalty: number;
    }[] = [
      {
        offset: new THREE.Vector3(0, 0, 0),
        fallback: preferredSide,
        penalty: 0,
      },
      {
        offset: lateral.clone().multiplyScalar(1.25).addScaledVector(up, 0.25),
        fallback: lateral,
        penalty: 0.08,
      },
      {
        offset: lateral.clone().multiplyScalar(2.0).addScaledVector(up, 0.45),
        fallback: lateral,
        penalty: 0.2,
      },
      {
        offset: up.clone().multiplyScalar(1.3).addScaledVector(lateral, 0.7),
        fallback: up.clone().add(lateral).normalize(),
        penalty: 0.25,
      },
      {
        offset: lateral.clone().multiplyScalar(-1.35).addScaledVector(up, 0.25),
        fallback: lateral.clone().negate(),
        penalty: 0.45,
      },
    ];

    const midpoint = new THREE.Vector3();
    const midBefore = new THREE.Vector3();
    const neighborAvg = new THREE.Vector3();
    const bend = new THREE.Vector3();

    let bestPath: THREE.Vector3[] | null = null;
    let bestScore = Infinity;

    for (const candidate of candidates) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= steps; k++) {
        const u = k / steps;
        const p = from.clone().lerp(to, u);
        const env = Math.sin(Math.PI * u);
        p.addScaledVector(candidate.offset, env);
        p.addScaledVector(lateral, env * sway * Math.sin(phase + u * 8.5));
        p.y += env * (rise + 0.16 * Math.sin(phase + u * 11));
        if (startLift && u > 0 && u < 0.35) {
          const w = Math.sin((u / 0.35) * Math.PI);
          p.addScaledVector(startLift, 0.26 * w);
        }
        if (endLift && u > 0.65 && u < 1) {
          const w = Math.sin(((1 - u) / 0.35) * Math.PI);
          p.addScaledVector(endLift, 0.26 * w);
        }
        pts.push(p);
      }
      pts[0].copy(from);
      pts[steps].copy(to);

      let touched = false;
      // Iterative elastic-band relaxation: smooth curvature while projecting every point & chord outside bark.
      for (let iter = 0; iter < 30; iter++) {
        const smooth = iter < 24;
        if (smooth && touched) {
          for (let k = 1; k < steps; k++) {
            neighborAvg
              .copy(pts[k - 1])
              .add(pts[k + 1])
              .multiplyScalar(0.5);
            pts[k].lerp(neighborAvg, 0.38);
          }
        }
        for (let k = 1; k < steps; k++) {
          if (
            resolve(pts[k], reqAt(k / steps), undefined, candidate.fallback)
          ) {
            touched = true;
          }
        }
        // Keep chords between consecutive waypoints outside branches too.
        for (let k = 0; k < steps; k++) {
          const uMid = (k + 0.5) / steps;
          midpoint
            .copy(pts[k])
            .add(pts[k + 1])
            .multiplyScalar(0.5);
          midBefore.copy(midpoint);
          if (resolve(midpoint, reqAt(uMid), undefined, candidate.fallback)) {
            touched = true;
            midpoint.sub(midBefore);
            if (k > 0 && k + 1 < steps) {
              pts[k].addScaledVector(midpoint, 0.6);
              pts[k + 1].addScaledVector(midpoint, 0.6);
            } else if (k > 0) {
              pts[k].addScaledVector(midpoint, 1.0);
            } else {
              pts[k + 1].addScaledVector(midpoint, 1.0);
            }
          }
        }
        if (!touched) break;
      }

      if (touched) {
        // Final strict endpoint-to-endpoint projection pass.
        for (let k = 1; k < steps; k++) {
          resolve(pts[k], reqAt(k / steps), undefined, candidate.fallback);
        }
      }

      // Verify the actual Catmull-Rom curve densely and score clearance + smoothness + length.
      const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
      let worstViolation = 0;
      let pathLen = 0;
      const prev = curve.getPointAt(0);
      const curr = new THREE.Vector3();
      const samples = 64;
      for (let s = 1; s <= samples; s++) {
        const u = s / samples;
        curve.getPointAt(u, curr);
        pathLen += curr.distanceTo(prev);
        prev.copy(curr);
        if (s < samples) {
          const cl = clearance(curr, flightClearance + 0.5, false);
          const violation = reqAt(u) - cl;
          if (violation > worstViolation) worstViolation = violation;
        }
      }

      let roughness = 0;
      for (let k = 1; k < steps; k++) {
        bend
          .copy(pts[k - 1])
          .add(pts[k + 1])
          .addScaledVector(pts[k], -2);
        roughness += bend.lengthSq();
      }

      const score =
        worstViolation * 250 +
        (pathLen / chordLen) * 1.2 +
        roughness * 1.5 +
        candidate.penalty;
      if (score < bestScore) {
        bestScore = score;
        bestPath = pts;
      }
      // Early out only if the unperturbed direct arc was already completely clear.
      if (candidate.penalty === 0 && !touched && worstViolation <= 0.002) break;
    }

    return bestPath!;
  }

  return {
    capsuleCount: capsules.length,
    clearance,
    outwardNormal,
    resolve,
    avoidanceAcceleration,
    planFlightPath,
  };
}

const worldPos = new THREE.Vector3();
const worldVel = new THREE.Vector3();
const worldAccel = new THREE.Vector3();
const hitNormal = new THREE.Vector3();
const fleeVec = new THREE.Vector3();
const localPos = new THREE.Vector3();

/**
 * Steer and clamp free-flying clearing butterflies so neither normal boids cruising
 * nor click-scatter flee bursts clip through the woodland trunk or branches.
 */
export function steerFlockAroundTree(
  agents: ButterflyAgent[],
  clearing: THREE.Object3D,
  collider: WoodlandTreeCollider,
  dt: number,
  settings: FlockParameters,
  butterflyRadius = 0.185,
  avoidMargin = 0.42,
): void {
  const scale = clearing.scale.x;
  const invScale = 1 / Math.max(scale, 1e-6);
  const speedScale = Math.max(0.15, settings.speed);
  const minSpeed = (settings.minSpeed ?? 1.15) * speedScale;
  const maxSpeed = (settings.maxSpeed ?? 2.55) * speedScale;

  for (const agent of agents) {
    worldPos.set(agent.position[0], agent.position[1], agent.position[2]);
    clearing.localToWorld(worldPos);
    worldVel.set(
      agent.velocity[0] * scale,
      agent.velocity[1] * scale,
      agent.velocity[2] * scale,
    );

    let deflected = false;

    if (
      collider.avoidanceAcceleration(
        worldPos,
        worldVel,
        butterflyRadius,
        avoidMargin,
        worldAccel,
        DEFAULT_FALLBACK,
      )
    ) {
      worldVel.addScaledVector(worldAccel, dt);
      deflected = true;
    }

    // Deflect click-scatter flee velocity whenever a butterfly is heading toward nearby bark.
    if (agent.fleeTime && agent.fleeTime > 0 && agent.fleeVelocity) {
      const cl = collider.clearance(worldPos, butterflyRadius + avoidMargin);
      if (cl < butterflyRadius + avoidMargin) {
        collider.outwardNormal(worldPos, hitNormal, DEFAULT_FALLBACK);
        fleeVec.fromArray(agent.fleeVelocity);
        const vn = fleeVec.dot(hitNormal);
        if (vn < 0) {
          fleeVec.addScaledVector(hitNormal, -1.2 * vn);
          agent.fleeVelocity = [fleeVec.x, fleeVec.y, fleeVec.z];
        }
      }
    }

    if (
      collider.resolve(worldPos, butterflyRadius, hitNormal, DEFAULT_FALLBACK)
    ) {
      const vn = worldVel.dot(hitNormal);
      if (vn < 0) {
        worldVel.addScaledVector(hitNormal, -1.15 * vn);
      } else {
        worldVel.addScaledVector(hitNormal, 0.15 * scale);
      }
      localPos.copy(worldPos);
      clearing.worldToLocal(localPos);
      agent.position[0] = localPos.x;
      agent.position[1] = localPos.y;
      agent.position[2] = localPos.z;
      deflected = true;
    }

    if (!deflected) continue;

    const panic = Math.min(1, (agent.fleeTime ?? 0) / 1.4);
    const effectiveMax = maxSpeed + 3.8 * panic;
    agent.velocity[0] = worldVel.x * invScale;
    agent.velocity[1] = worldVel.y * invScale;
    agent.velocity[2] = worldVel.z * invScale;

    const spd = Math.hypot(
      agent.velocity[0],
      agent.velocity[1],
      agent.velocity[2],
    );
    if (spd > effectiveMax) {
      const s = effectiveMax / spd;
      agent.velocity[0] *= s;
      agent.velocity[1] *= s;
      agent.velocity[2] *= s;
    } else if (spd > 1e-4 && spd < minSpeed) {
      const s = minSpeed / spd;
      agent.velocity[0] *= s;
      agent.velocity[1] *= s;
      agent.velocity[2] *= s;
    }

    const horiz = Math.hypot(agent.velocity[0], agent.velocity[2]);
    if (horiz > 0.12) {
      const prevHeading =
        agent.heading ?? Math.atan2(-agent.velocity[0], -agent.velocity[2]);
      const targetHeading = Math.atan2(-agent.velocity[0], -agent.velocity[2]);
      agent.heading = wrapAngle(
        prevHeading +
          wrapAngle(targetHeading - prevHeading) * Math.min(1, dt * 10),
      );
    }
  }
}

export interface WoodlandPerch {
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  worldPosition: THREE.Vector3;
  worldNormal: THREE.Vector3;
  branchCenter: THREE.Vector3;
  branchRadius: number;
  branchIndex: number;
  branchLevel: number;
  snapped: boolean;
}

/**
 * Sample visible, unobstructed butterfly resting sites across the entire foreground tree
 * (trunk, main limbs, secondary branches and twigs), each oriented to its local bark normal.
 */
export function createWoodlandPerches(
  branches: Branch[],
  treeMatrix: THREE.Matrix4,
  web: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  collider: WoodlandTreeCollider,
): WoodlandPerch[] {
  const up = new THREE.Vector3(0, 1, 0);
  const invWebRot = new THREE.Quaternion();
  web.getWorldQuaternion(invWebRot).invert();
  const probe = new THREE.Vector3();
  const rayDir = new THREE.Vector3();

  function visibleFromCamera(point: THREE.Vector3): boolean {
    rayDir.subVectors(point, camera.position);
    const total = rayDir.length();
    if (total < 0.35) return false;
    rayDir.divideScalar(total);
    for (let d = 0.4; d < total - 0.16; d += 0.14) {
      probe.copy(camera.position).addScaledVector(rayDir, d);
      if (collider.clearance(probe, 0.22, false) < -0.02) return false;
    }
    return true;
  }

  const perches: WoodlandPerch[] = [];
  const samplesByLevel = [36, 18, 8, 4];

  for (let bi = 0; bi < branches.length; bi++) {
    const b = branches[bi];
    if (b.level > 3) continue;
    const parent = b.parent >= 0 ? branches[b.parent] : undefined;
    const length = b.curve.getLength();
    const collarLength = Math.max(b.radius * 4, parent?.radius ?? 0);
    const count = samplesByLevel[b.level];

    for (let s = 1; s < count; s++) {
      const u = 0.08 + (0.84 * s) / count;
      const center = b.curve.getPointAt(u).applyMatrix4(treeMatrix);
      const ndc = center.clone().project(camera);
      if (
        ndc.z < -1 ||
        ndc.z > 1 ||
        Math.abs(ndc.x) > 0.9 ||
        Math.abs(ndc.y) > 0.88
      )
        continue;

      const collar =
        b.level > 0
          ? 1 +
            0.32 *
              Math.exp(
                -Math.pow((u * length) / Math.max(collarLength, 0.01), 2) * 3,
              )
          : 1;
      const baseR = b.radius * Math.pow(1 - u, 0.68) * collar;
      if (baseR < 0.012) continue;
      const surfaceR = baseR * (b.level < 3 ? 1.07 : 1.02);

      const tangent = b.curve
        .getTangentAt(u)
        .transformDirection(treeMatrix)
        .normalize();
      const toCam = camera.position.clone().sub(center).normalize();
      const camPerp = toCam
        .clone()
        .addScaledVector(tangent, -toCam.dot(tangent));
      if (camPerp.lengthSq() < 1e-4) continue;
      camPerp.normalize();
      const sidePerp = new THREE.Vector3()
        .crossVectors(tangent, camPerp)
        .normalize();
      const upPerp = up.clone().addScaledVector(tangent, -up.dot(tangent));
      if (upPerp.lengthSq() > 1e-4) upPerp.normalize();
      else upPerp.copy(camPerp);

      const approaches =
        b.level === 0
          ? [
              camPerp.clone(),
              camPerp.clone().addScaledVector(sidePerp, 0.85).normalize(),
              camPerp.clone().addScaledVector(sidePerp, -0.85).normalize(),
            ]
          : [
              upPerp.clone().addScaledVector(camPerp, 0.65).normalize(),
              camPerp.clone().addScaledVector(upPerp, 0.25).normalize(),
            ];

      for (let ai = 0; ai < approaches.length; ai++) {
        const normal = approaches[ai];
        const surface = center.clone().addScaledVector(normal, surfaceR);
        const hitNdc = surface.clone().project(camera);
        if (Math.abs(hitNdc.x) > 0.88 || Math.abs(hitNdc.y) > 0.85) continue;

        const forward = tangent
          .clone()
          .addScaledVector(normal, -tangent.dot(normal));
        if (forward.lengthSq() < 1e-4) {
          forward.copy(up).addScaledVector(normal, -up.dot(normal));
        }
        forward.normalize();
        if (forward.y < -0.2) forward.negate();

        // Add subtle organic per-perch yaw around the bark normal.
        const yaw = 0.28 * Math.sin(b.phase * 3.1 + s * 1.9 + ai * 2.3);
        forward.applyAxisAngle(normal, yaw).normalize();
        const right = new THREE.Vector3()
          .crossVectors(forward, normal)
          .normalize();
        const orthoForward = new THREE.Vector3()
          .crossVectors(normal, right)
          .normalize();

        // Verify open air for folded wings and the approach/takeoff corridor.
        const wingCenter = surface.clone().addScaledVector(normal, 0.16);
        if (collider.clearance(wingCenter, 0.28, false) < 0.08) continue;
        const wingL = surface
          .clone()
          .addScaledVector(normal, 0.14)
          .addScaledVector(right, -0.11);
        const wingR = surface
          .clone()
          .addScaledVector(normal, 0.14)
          .addScaledVector(right, 0.11);
        if (
          collider.clearance(wingL, 0.22, false) < 0.04 ||
          collider.clearance(wingR, 0.22, false) < 0.04
        )
          continue;
        const approachPt = surface.clone().addScaledVector(normal, 0.28);
        if (collider.clearance(approachPt, 0.35, false) < 0.18) continue;

        if (!visibleFromCamera(surface)) continue;

        const minSpace = b.level === 0 ? 0.36 : 0.44;
        if (perches.some((p) => p.worldPosition.distanceTo(surface) < minSpace))
          continue;

        const worldPos = surface.clone().addScaledVector(normal, 0.025);
        const rotMat = new THREE.Matrix4().makeBasis(
          right,
          orthoForward,
          normal,
        );
        const worldQuat = new THREE.Quaternion().setFromRotationMatrix(rotMat);
        const localQuat = invWebRot.clone().multiply(worldQuat);

        perches.push({
          position: web.worldToLocal(worldPos.clone()),
          rotation: localQuat,
          worldPosition: worldPos,
          worldNormal: normal,
          branchCenter: center.clone(),
          branchRadius: baseR,
          branchIndex: bi,
          branchLevel: b.level,
          snapped: false,
        });
      }
    }
  }

  return perches;
}

const snapOrigin = new THREE.Vector3();
const snapDir = new THREE.Vector3();

/**
 * Refine a chosen perch onto the exact grown bark triangle surface (cached once per perch).
 */
export function snapPerchToBark(
  perch: WoodlandPerch,
  barkMesh: THREE.Mesh,
  web: THREE.Object3D,
  raycaster: THREE.Raycaster,
): WoodlandPerch {
  if (perch.snapped) return perch;
  perch.snapped = true;
  snapDir.copy(perch.worldNormal).negate();
  snapOrigin
    .copy(perch.branchCenter)
    .addScaledVector(
      perch.worldNormal,
      Math.max(perch.branchRadius * 1.9, 0.2),
    );
  raycaster.set(snapOrigin, snapDir);
  const hit = raycaster.intersectObject(barkMesh, false)[0];
  if (
    hit &&
    hit.point.distanceTo(perch.branchCenter) <=
      Math.max(perch.branchRadius * 1.7, 0.18)
  ) {
    perch.worldPosition
      .copy(hit.point)
      .addScaledVector(perch.worldNormal, 0.024);
    perch.position.copy(perch.worldPosition);
    web.worldToLocal(perch.position);
  }
  return perch;
}

/**
 * Pick a perch anywhere across the tree while avoiding repeating the previous landing area.
 */
export function pickNextPerch(
  perches: WoodlandPerch[],
  previous: WoodlandPerch | null,
  rng: () => number = Math.random,
): WoodlandPerch {
  if (perches.length <= 1 || !previous) {
    return perches[Math.floor(rng() * perches.length)];
  }
  const distant = perches.filter(
    (p) =>
      p !== previous &&
      p.branchIndex !== previous.branchIndex &&
      p.worldPosition.distanceTo(previous.worldPosition) >= 1.4,
  );
  const pool =
    distant.length > 0
      ? distant
      : perches.filter(
          (p) =>
            p !== previous &&
            p.worldPosition.distanceTo(previous.worldPosition) >= 0.7,
        );
  const choices =
    pool.length > 0 ? pool : perches.filter((p) => p !== previous);
  return choices[Math.floor(rng() * choices.length)];
}
