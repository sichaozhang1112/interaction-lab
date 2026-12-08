import * as THREE from "three";
import type { SpiderId } from "./spider-species";
import { createArthropod } from "./arthropod-models";
import {
  sampleOrb,
  pinFreedom,
  restingDrop,
  type OrbPlan,
} from "./orb-construction";
import { createModelMaterial } from "./print-stage";

export const silkColors = {
  frame: 0xb5b9a5,
  radius: 0x9eaa9f,
  scaffold: 0x788d87,
  capture: 0xd8c992,
};

const speciesRig: Record<
  SpiderId,
  {
    tipY: number;
    hipX: number;
    legReach: number;
    legThickness: number;
    bandColor: number;
  }
> = {
  clavata: {
    tipY: 1.28,
    hipX: 0.18,
    legReach: 1,
    legThickness: 1,
    bandColor: 0xd3b55a,
  },
  plumipes: {
    tipY: 1.2,
    hipX: 0.18,
    legReach: 1,
    legThickness: 1,
    bandColor: 0xcdbb92,
  },
  argiope: {
    tipY: 1.22,
    hipX: 0.18,
    legReach: 0.96,
    legThickness: 1,
    bandColor: 0xcdbb92,
  },
  spiny: {
    tipY: 0.98,
    hipX: 0.2,
    legReach: 0.74,
    legThickness: 1.18,
    bandColor: 0xcdbb92,
  },
  peacock: {
    tipY: 1.16,
    hipX: 0.28,
    legReach: 0.72,
    legThickness: 1.45,
    bandColor: 0xcdbb92,
  },
  araneus: {
    tipY: 1.34,
    hipX: 0.2,
    legReach: 0.84,
    legThickness: 1.32,
    bandColor: 0xcdbb92,
  },
};

export function createOrbWeaver(
  plan: OrbPlan,
  material = createModelMaterial,
  filamentScale = 1,
  species: SpiderId = "clavata",
) {
  const group = new THREE.Group();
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

  const gauges = {
    frame: 0.0058,
    radius: 0.004,
    scaffold: 0.003,
    capture: 0.0028,
  };

  type Strand = (typeof plan.strands)[number];

  const load = new THREE.Vector3();
  let pressure = 0;
  const rippleDuration = 2.4;
  const lightDuration = 2.6;
  const lightSpeed = 9.0;
  const ripples: {
    origin: THREE.Vector3;
    start: number;
    strength: number;
    pushZ: number;
  }[] = [];
  const lightPulses: {
    start: number;
    strength: number;
    dists: Float32Array;
  }[] = [];
  let tremorClock = 0;
  let lastClock = 0;
  let glowDirty = false;
  const quiver = new THREE.Vector3();
  function pruneRipples(clock: number) {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const age = clock - ripples[i].start;
      if (age < 0 || age > rippleDuration) ripples.splice(i, 1);
    }
    for (let i = lightPulses.length - 1; i >= 0; i--) {
      const age = clock - lightPulses[i].start;
      if (age < 0 || age > lightDuration) {
        lightPulses.splice(i, 1);
        glowDirty = true;
      }
    }
  }
  function lightAt(ringIndex: number) {
    let total = 0;
    for (const pulse of lightPulses) {
      const g = pulse.dists[ringIndex];
      if (!Number.isFinite(g)) continue;
      const age = tremorClock - pulse.start;
      if (age <= 0 || age > lightDuration) continue;
      const lag = age * lightSpeed - g;
      // Soft leading front gliding along the strands with a delicate trailing shimmer.
      const wave =
        lag < 0
          ? Math.exp(-((lag / 0.36) ** 2))
          : 0.85 * Math.exp(-lag * 0.82) +
            0.45 * Math.exp(-((lag / 0.42) ** 2));
      const ember = 0.55 * Math.exp(-g * 2.4) * Math.exp(-age * 3.0);
      const fadeIn = THREE.MathUtils.smoothstep(age, 0, 0.07);
      const fadeOut =
        Math.exp(-g * 0.055) *
        (1 - THREE.MathUtils.smoothstep(age, 1.8, lightDuration));
      total += pulse.strength * (wave + ember) * fadeIn * fadeOut;
    }
    return Math.min(1.15, total);
  }
  function tremorOffset(p: THREE.Vector3, freedom: number, out: THREE.Vector3) {
    out.set(0, 0, 0);
    if (!ripples.length || freedom <= 0) return out;
    let anchorDistSq = Infinity;
    for (const pin of plan.anchors) {
      const dSq = p.distanceToSquared(pin);
      if (dSq < anchorDistSq) anchorDistSq = dSq;
    }
    // Keep outer anchor spans taut near the bark while letting the inner orb ripple freely.
    const mobility =
      freedom * THREE.MathUtils.smoothstep(anchorDistSq, 0.15, 1.9);
    if (mobility <= 0) return out;
    const hubFalloff = 1 / (1 + 0.14 * p.distanceToSquared(plan.hub));
    for (const r of ripples) {
      const age = tremorClock - r.start;
      if (age <= 0 || age > rippleDuration) continue;
      const dx = p.x - r.origin.x;
      const dy = p.y - r.origin.y;
      const dz = p.z - r.origin.z;
      const dist = Math.hypot(dx, dy, dz);
      // Outward elastic wave from the plucked thread, paired with a quick twang and whole-web recoil.
      const front = age - dist / 14;
      const arrival = THREE.MathUtils.smoothstep(front, -0.02, 0.045);
      const waveAge = Math.max(0, front);
      const ring =
        Math.sin(front * 28) *
        Math.exp(-2.5 * waveAge) *
        Math.exp(-0.26 * dist) *
        arrival;
      const twang =
        0.38 *
        Math.sin(front * 56) *
        Math.exp(-5.0 * waveAge) *
        Math.exp(-0.85 * dist) *
        arrival;
      const sway =
        0.3 * Math.sin(age * 13.5) * Math.exp(-1.9 * age) * hubFalloff;
      const scaleAmp = mobility * r.strength;
      const wave = scaleAmp * (ring + twang + sway);
      out.x += (dx / (dist + 0.35)) * scaleAmp * (ring * 0.04 + twang * 0.0225);
      out.y -= wave * 0.0825;
      out.z += r.pushZ * wave * 0.14;
    }
    return out;
  }
  function deflection(p: THREE.Vector3, freedom: number) {
    const d = p.distanceToSquared(load);
    return (
      freedom *
      (0.09 / (1 + 0.23 * p.distanceToSquared(plan.hub)) +
        pressure * Math.exp(-2.8 * d))
    );
  }
  function settlePoint(p: THREE.Vector3) {
    const freedom = pinFreedom(p, plan.anchors);
    const drop = restingDrop(p, freedom);
    const bend = deflection(p, freedom);
    tremorOffset(p, freedom, quiver);
    p.x += quiver.x;
    p.y -= drop + bend - quiver.y;
    p.z -= bend * 0.8 - quiver.z;
    return p;
  }
  // Transverse silk hangs between spokes. Vertical spans have little visible sag.
  function spanDrop(s: Strand, u: number) {
    const slack =
      s.kind === "capture" ? 0.12 : s.kind === "scaffold" ? 0.075 : 0;
    return slack * Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z) * 4 * u * (1 - u);
  }
  function strandPoint(s: Strand, u: number, out: THREE.Vector3) {
    out.lerpVectors(s.a, s.b, u);
    out.y -= spanDrop(s, u);
    if (s.kind === "capture")
      out.z -= s.a.distanceTo(s.b) * 0.035 * 4 * u * (1 - u);
    return out;
  }
  const sides = 5;
  const ringX = Array.from({ length: sides }, (_, i) =>
    Math.cos((i * Math.PI * 2) / sides),
  );
  const ringZ = Array.from({ length: sides }, (_, i) =>
    Math.sin((i * Math.PI * 2) / sides),
  );
  const cross = new THREE.Vector3(),
    normal = new THREE.Vector3();
  const tangent = new THREE.Vector3(),
    sample = new THREE.Vector3();
  function silkGeometry(strands: Strand[]) {
    const centers: THREE.Vector3[] = [],
      freedom: number[] = [],
      ringStrand: number[] = [],
      ringU: number[] = [],
      ends = [0];
    const indices: number[] = [],
      normals: number[] = [],
      rgb: number[] = [];
    const rest: number[] = [];
    for (let strandIndex = 0; strandIndex < strands.length; strandIndex++) {
      const s = strands[strandIndex];
      const length = s.a.distanceTo(s.b);
      const gauge = gauges[s.kind] * filamentScale;
      // A tensioned stay spans its two deformed endpoints as one straight tube.
      const steps = s.taut ? 1 : Math.max(4, Math.ceil(length / 0.075));
      const color = new THREE.Color(silkColors[s.kind]);
      tangent.subVectors(s.b, s.a).normalize();
      cross.set(-tangent.y, tangent.x, 0).normalize();
      for (let j = 0; j <= steps; j++) {
        const u = j / steps;
        strandPoint(s, u, sample);
        centers.push(sample.clone());
        ringStrand.push(strandIndex);
        ringU.push(u);
        const mobility = pinFreedom(sample, plan.anchors);
        freedom.push(mobility);
        const drop = restingDrop(sample, mobility);
        const base = rest.length / 3;
        for (let k = 0; k < sides; k++) {
          normal
            .crossVectors(tangent, cross)
            .multiplyScalar(ringZ[k])
            .addScaledVector(cross, ringX[k]);
          rest.push(
            sample.x + normal.x * gauge,
            sample.y - drop + normal.y * gauge,
            sample.z + normal.z * gauge,
          );
          normals.push(normal.x, normal.y, normal.z);
          rgb.push(color.r, color.g, color.b);
          if (j < steps) {
            const a = base + k,
              b = base + ((k + 1) % sides);
            indices.push(a, b, a + sides, b, b + sides, a + sides);
          }
        }
      }
      ends.push(indices.length);
    }
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.Float32BufferAttribute(rest, 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    const glow = new THREE.Float32BufferAttribute(
      new Float32Array(rest.length / 3),
      1,
    ).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", position);
    geometry.setAttribute("aGlow", glow);
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(normals, 3),
    );
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
    geometry.setIndex(indices);
    const knotKey = (p: THREE.Vector3) =>
      `${Math.round(p.x * 250)},${Math.round(p.y * 250)},${Math.round(p.z * 250)}`;
    function graphDistances(origin: THREE.Vector3, count: number) {
      const dists = new Float32Array(centers.length).fill(Infinity);
      if (count <= 0) return dists;
      const adj = new Map<string, Array<[string, number]>>();
      const link = (a: string, b: string, len: number) => {
        let edges = adj.get(a);
        if (!edges) adj.set(a, (edges = []));
        edges.push([b, len]);
      };
      let seedIndex = 0;
      let seedU = 0;
      let bestSq = Infinity;
      const tmp = new THREE.Vector3();
      const seg = new THREE.Line3();
      for (let i = 0; i < count; i++) {
        const s = strands[i];
        const len = s.a.distanceTo(s.b);
        const ka = knotKey(s.a);
        const kb = knotKey(s.b);
        link(ka, kb, len);
        link(kb, ka, len);
        const u = seg.set(s.a, s.b).closestPointToPointParameter(origin, true);
        strandPoint(s, u, tmp);
        const dSq = tmp.distanceToSquared(origin);
        if (dSq < bestSq) {
          bestSq = dSq;
          seedIndex = i;
          seedU = u;
        }
      }
      const seed = strands[seedIndex];
      const seedLen = seed.a.distanceTo(seed.b);
      const nodeDist = new Map<string, number>();
      const queue: Array<[number, string]> = [];
      const pushNode = (key: string, d: number) => {
        if (d < (nodeDist.get(key) ?? Infinity)) {
          nodeDist.set(key, d);
          queue.push([d, key]);
        }
      };
      pushNode(knotKey(seed.a), seedU * seedLen);
      pushNode(knotKey(seed.b), (1 - seedU) * seedLen);
      while (queue.length) {
        let bestQ = 0;
        for (let i = 1; i < queue.length; i++) {
          if (queue[i][0] < queue[bestQ][0]) bestQ = i;
        }
        const [d, u] = queue.splice(bestQ, 1)[0];
        if (d > (nodeDist.get(u) ?? Infinity)) continue;
        for (const [v, len] of adj.get(u) ?? []) pushNode(v, d + len);
      }
      const rings = ends[count] / (6 * sides) + count;
      for (let j = 0; j < rings; j++) {
        const si = ringStrand[j];
        const u = ringU[j];
        const s = strands[si];
        const len = s.a.distanceTo(s.b);
        if (si === seedIndex) {
          dists[j] = Math.abs(u - seedU) * len;
          continue;
        }
        const da = nodeDist.get(knotKey(s.a)) ?? Infinity;
        const db = nodeDist.get(knotKey(s.b)) ?? Infinity;
        const path = Math.min(da + u * len, db + (1 - u) * len);
        dists[j] = Number.isFinite(path) ? path : centers[j].distanceTo(origin);
      }
      return dists;
    }
    function update(count: number) {
      geometry.setDrawRange(0, ends[count]);
      const rings = ends[count] / (6 * sides) + count;
      const lit = lightPulses.length > 0;
      for (let j = 0; j < rings; j++) {
        const bend = deflection(centers[j], freedom[j]);
        tremorOffset(centers[j], freedom[j], quiver);
        const g = lit ? lightAt(j) : 0;
        for (let k = 0; k < sides; k++) {
          const i = j * sides + k;
          position.setXYZ(
            i,
            rest[i * 3] + quiver.x,
            rest[i * 3 + 1] - bend + quiver.y,
            rest[i * 3 + 2] - bend * 0.8 + quiver.z,
          );
          if (lit || glowDirty) glow.setX(i, g);
        }
      }
      position.needsUpdate = true;
      if (lit || glowDirty) {
        if (!lit) glow.array.fill(0);
        glow.needsUpdate = true;
        glowDirty = false;
      }
    }
    return { geometry, update, graphDistances };
  }
  let woven = silkGeometry(plan.strands);
  const silk = new THREE.Mesh(woven.geometry, material());
  silk.name = "Attached silk";
  group.add(silk);
  const silkGlow = new THREE.Mesh(
    woven.geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      blending: THREE.AdditiveBlending,
      uniforms: {
        spread: { value: 0.0005 * filamentScale },
      },
      vertexShader: `
        attribute float aGlow;
        uniform float spread;
        varying float vGlow;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vGlow = aGlow;
          vec3 expanded = position + normal * (spread * step(0.005, aGlow));
          vNormalView = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(expanded, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vGlow;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          if (vGlow <= 0.005) discard;
          float center = abs(dot(normalize(vNormalView), normalize(vViewPos)));
          float core = pow(center, 1.35);
          vec3 amber = vec3(1.0, 0.74, 0.26);
          vec3 pearl = vec3(1.0, 0.95, 0.78);
          vec3 tint = mix(amber, pearl, clamp(vGlow * 0.45 + core * 0.55, 0.0, 1.0));
          float energy = vGlow * (0.55 + 1.45 * core);
          gl_FragColor = vec4(tint * energy, 1.0);
        }
      `,
    }),
  );
  silkGlow.name = "Silk light pulse";
  silkGlow.visible = false;
  silkGlow.renderOrder = 3;
  group.add(silkGlow);
  const running = new THREE.Line(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(new Float32Array(17 * 3), 3),
    ),
    new THREE.LineBasicMaterial({ color: 0xe4d7a7 }),
  );
  running.frustumCulled = false;
  running.name = "Silk from spinnerets";
  group.add(running);

  const size = 0.236,
    spider = new THREE.Group();
  spider.scale.setScalar(size);
  group.add(spider);
  let rig = speciesRig[species];
  const body = new THREE.Mesh(
    createArthropod("spider", 45, "morpho", species, "body"),
    material(),
  );
  spider.add(body);
  const silkTip = new THREE.Vector3(0, rig.tipY, -0.09);
  const spinneretTips: THREE.Mesh[] = [];
  for (const x of [-0.045, 0.045]) {
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 8),
      material({ vertexColors: false, color: 0x6e614c }),
    );
    tip.position.set(x, rig.tipY - 0.09, -0.075);
    tip.scale.set(0.046, 0.11, 0.05);
    spider.add(tip);
    spinneretTips.push(tip);
  }
  const leadX = [1.3, 1.63, 1.48, 1.23],
    leadY = [-1.89, -1.12, 0.84, 1.81];
  const limb = new THREE.CylinderGeometry(0.78, 1, 1, 8, 16),
    bands = new Float32Array(limb.attributes.position.count * 3);
  function paintLimbs(bandHex: number) {
    const bandColor = new THREE.Color(bandHex),
      darkColor = new THREE.Color(0x343732);
    for (let i = 0; i < limb.attributes.position.count; i++) {
      const t = limb.attributes.position.getY(i) + 0.5,
        c =
          (t > 0.14 && t < 0.29) || (t > 0.78 && t < 0.88)
            ? bandColor
            : darkColor;
      c.toArray(bands, i * 3);
    }
    const attr = limb.getAttribute("color") as
      THREE.BufferAttribute | undefined;
    if (attr) attr.needsUpdate = true;
    else limb.setAttribute("color", new THREE.BufferAttribute(bands, 3));
  }
  paintLimbs(rig.bandColor);
  const legs = new THREE.InstancedMesh(limb, material(), 40);
  legs.name = "Eight articulated legs";
  legs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  legs.frustumCulled = false;
  group.add(legs);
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
      const u = THREE.MathUtils.clamp(
        line.closestPointToPointParameter(preferred, false),
        lo,
        hi,
      );
      line.at(u, closest);
      closest.y -= spanDrop(s, u);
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
  let previous = -10,
    complete = 0;
  function poseAt(t: number, pose = sampleOrb(plan, t), clock = t) {
    const seek =
      clock < previous || Math.abs(clock - previous) > 0.6 || t === 0;
    if (seek) complete = 0;
    if (t === 0) {
      ripples.length = 0;
      if (lightPulses.length) {
        lightPulses.length = 0;
        glowDirty = true;
      }
    }
    tremorClock = clock;
    lastClock = clock;
    pruneRipples(clock);
    while (complete > 0 && plan.strands[complete - 1].ready > t) complete--;
    while (complete < plan.strands.length && plan.strands[complete].ready <= t)
      complete++;
    load.copy(pose.point);
    pressure =
      0.135 +
      0.023 *
        Math.sin((pose.distance * 2 * Math.PI) / 0.205) *
        (pose.finished ? 0 : 1);
    woven.update(complete);
    silkGlow.visible = lightPulses.length > 0;
    const targetAngle = Math.atan2(pose.heading.x, -pose.heading.y);
    const turn = Math.atan2(
      Math.sin(targetAngle - spider.rotation.z),
      Math.cos(targetAngle - spider.rotation.z),
    );
    spider.rotation.z = seek
      ? targetAngle
      : spider.rotation.z +
        turn * (1 - Math.exp(-Math.max(0, clock - previous) * 15));
    offset
      .copy(silkTip)
      .multiplyScalar(size)
      .applyQuaternion(spider.quaternion);
    spider.position.copy(pose.point).sub(offset);
    spider.position.z += 0.042 * (1 - pose.attachment);
    spider.updateMatrix();
    const bodyShift = offset.copy(spider.position);
    settlePoint(bodyShift);
    bodyShift.sub(spider.position);
    spinnerets.copy(silkTip).applyMatrix4(spider.matrix);
    running.visible =
      t > 0 &&
      !!pose.anchor &&
      !pose.finished &&
      spinnerets.distanceToSquared(pose.anchor) > 0.00001;
    if (running.visible) {
      const points = running.geometry.attributes.position;
      const slack =
        0.065 * spinnerets.distanceTo(pose.anchor!) * (1 - pose.attachment);
      const tipShift = closest.copy(spinnerets);
      settlePoint(tipShift);
      tipShift.sub(spinnerets);
      for (let j = 0; j < points.count; j++) {
        const u = j / (points.count - 1);
        sample.lerpVectors(pose.anchor!, spinnerets, u);
        settlePoint(sample);
        sample.x += (bodyShift.x - tipShift.x) * u;
        sample.y += (bodyShift.y - tipShift.y) * u;
        sample.z += (bodyShift.z - tipShift.z) * u;
        sample.y -= slack * 4 * u * (1 - u);
        points.setXYZ(j, sample.x, sample.y, sample.z);
      }
      points.needsUpdate = true;
    }
    for (let leg = 0; leg < 8; leg++) {
      const side = leg < 4 ? -1 : 1,
        pair = leg % 4,
        state = feet[leg];
      hip
        .set(side * rig.hipX, -0.56 + pair * 0.085, 0.09)
        .applyMatrix4(spider.matrix);
      coxa
        .set(side * (rig.hipX + 0.16), -0.56 + pair * 0.085, 0.12)
        .applyMatrix4(spider.matrix);
      const stride = 0.205 * rig.legReach;
      const beat = Math.floor(
        pose.distance / stride +
          [0, 0.56, 0.12, 0.63][pair] +
          (side > 0 ? 0.49 : 0),
      );
      const upper = size * rig.legReach * (pair === 2 ? 1.08 : 1.27),
        lower = size * rig.legReach * (pair === 2 ? 1.38 : 1.64);
      if (
        seek ||
        beat !== state.beat ||
        state.to.distanceTo(coxa) > upper + lower + 0.04
      ) {
        footLead
          .set(
            side * leadX[pair] * rig.legReach,
            leadY[pair] * rig.legReach,
            -0.14,
          )
          .applyMatrix4(spider.matrix);
        if (!pose.finished)
          footLead.addScaledVector(pose.direction, 0.068 * rig.legReach);
        state.from.copy(state.at);
        grip(footLead, coxa, (upper + lower) * 0.94, t, state.to);
        state.beat = beat;
        state.stepped = clock;
        if (seek) state.from.copy(state.to);
      }
      const swing = seek ? 1 : Math.min(1, (clock - state.stepped) / 0.102);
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
      settlePoint(foot);
      hip.add(bodyShift);
      coxa.add(bodyShift);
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
        .addScaledVector(
          pole,
          Math.sqrt(Math.max(0, upper * upper - run * run)),
        );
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
            size * rig.legThickness * [0.049, 0.042, 0.032, 0.023, 0.014][j],
          ),
        );
    }
    spider.position.add(bodyShift);
    legs.instanceMatrix.needsUpdate = true;
    previous = clock;
  }
  function changeWeave(next: OrbPlan) {
    plan = next;
    const old = woven.geometry;
    woven = silkGeometry(plan.strands);
    silk.geometry = woven.geometry;
    silkGlow.geometry = woven.geometry;
    lightPulses.length = 0;
    silkGlow.visible = false;
    glowDirty = false;
    old.dispose();
    complete = 0;
  }
  function setSpecies(nextSpecies: SpiderId) {
    rig = speciesRig[nextSpecies];
    silkTip.y = rig.tipY;
    for (const tip of spinneretTips) tip.position.y = rig.tipY - 0.09;
    // Keep the registered body geometry instance so all print passes update in place.
    const nextBody = createArthropod(
      "spider",
      45,
      "morpho",
      nextSpecies,
      "body",
    );
    body.geometry.dispose();
    body.geometry.copy(nextBody);
    nextBody.dispose();
    paintLimbs(rig.bandColor);
    for (const state of feet) state.beat = -1;
    previous = -10;
  }
  const invWorld = new THREE.Matrix4(),
    localRay = new THREE.Ray(),
    segA = new THREE.Vector3(),
    segM = new THREE.Vector3(),
    segB = new THREE.Vector3(),
    hitCand = new THREE.Vector3(),
    hitOrigin = new THREE.Vector3(),
    segLine = new THREE.Line3();
  function pluck(point: THREE.Vector3, strength = 1, pushZ = -1) {
    if (complete === 0) return false;
    ripples.push({
      origin: point.clone(),
      start: lastClock,
      strength,
      pushZ: pushZ >= 0 ? 1 : -1,
    });
    if (ripples.length > 6) ripples.shift();
    return true;
  }
  function pluckRay(worldRay: THREE.Ray, hitRadius = 0.58, strength = 1) {
    if (complete === 0) return false;
    group.updateWorldMatrix(true, false);
    invWorld.copy(group.matrixWorld).invert();
    localRay.copy(worldRay).applyMatrix4(invWorld);
    let best = hitRadius * hitRadius;
    let bestIndex = -1;
    let bestU = 0;
    const testSegment = (
      index: number,
      a: THREE.Vector3,
      b: THREE.Vector3,
      u0: number,
      u1: number,
    ) => {
      const d = localRay.distanceSqToSegment(a, b, undefined, hitCand);
      if (d >= best) return;
      best = d;
      bestIndex = index;
      const frac = segLine
        .set(a, b)
        .closestPointToPointParameter(hitCand, true);
      bestU = THREE.MathUtils.lerp(u0, u1, frac);
    };
    for (let i = 0; i < complete; i++) {
      const s = plan.strands[i];
      settlePoint(segA.copy(s.a));
      settlePoint(segB.copy(s.b));
      if (s.taut) {
        testSegment(i, segA, segB, 0, 1);
      } else {
        settlePoint(strandPoint(s, 0.5, segM));
        testSegment(i, segA, segM, 0, 0.5);
        testSegment(i, segM, segB, 0.5, 1);
      }
    }
    if (bestIndex >= 0) {
      strandPoint(plan.strands[bestIndex], bestU, hitOrigin);
      return pluck(hitOrigin, strength, localRay.direction.z);
    }
    if (localRay.distanceSqToPoint(spider.position) < 0.48 * 0.48) {
      return pluck(load, strength, localRay.direction.z);
    }
    return false;
  }
  function pulseLight(point: THREE.Vector3, strength = 1) {
    if (complete === 0) return false;
    lightPulses.push({
      start: lastClock,
      strength,
      dists: woven.graphDistances(point, complete),
    });
    if (lightPulses.length > 4) lightPulses.shift();
    glowDirty = true;
    return true;
  }
  const vibrating = () => ripples.length > 0 || lightPulses.length > 0;
  return {
    group,
    spider,
    body,
    poseAt,
    pluck,
    pluckRay,
    pulseLight,
    vibrating,
    strandPoint,
    settlePoint,
    changeWeave,
    setSpecies,
  };
}
