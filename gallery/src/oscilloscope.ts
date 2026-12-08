import * as THREE from "three";
import {
  acrylic,
  block,
  canvasSurface,
  cylinder,
  finish,
  part,
  tubing,
  type GalleryDevice,
} from "./device-parts";

export function createOscilloscope(status: HTMLOutputElement): GalleryDevice {
  const root = new THREE.Group();
  const pearl = finish(0xbac4bf, 0.41, 0.02);
  const frontShell = acrylic(0xbdd1ce, 0.24);
  frontShell.opacity = 0.68;
  const bondi = acrylic(0x69b9bf, 0.26);
  const alloy = finish(0xa5b3ac, 0.36, 0.65);
  const dark = finish(0x263336, 0.53, 0.08);
  const faceY = 0.3,
    screenW = 1.58,
    screenH = screenW * 0.75;
  const tilt = 0.13;
  const frontZ = (y: number) => 1.1 - tilt * y;
  const glassZ = (x: number, y: number) =>
    frontZ(y) -
    0.015 +
    0.095 * (1 - (x / screenW) ** 2 * 0.5 - ((y - faceY) / screenH) ** 2 * 0.5);

  // Each station describes a continuous rounded rectangle. The face surround,
  // glass seal and rear shell meet on the same tilted seam.
  type Station = [
    width: number,
    height: number,
    cy: number,
    z: number,
    exponent: number,
    slope: number,
  ];
  function loft(stations: Station[]) {
    const positions: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    const n = 96;
    stations.forEach(([w, h, cy, z, e, slope], k) => {
      for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n,
          co = Math.cos(a),
          si = Math.sin(a);
        const x = w * Math.sign(co) * Math.abs(co) ** e,
          y = cy + h * Math.sign(si) * Math.abs(si) ** e;
        positions.push(x, y, z - slope * y);
        uv.push(x / 4 + 0.5, y / 4 + 0.5);
        if (k) {
          const j = (k - 1) * n + i,
            m = (k - 1) * n + ((i + 1) % n);
          indices.push(j, j + n, m, m, j + n, m + n);
        }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  const seam: Station = [1.97, 1.77, -0.035, 0.93, 0.27, tilt];
  // Side elevations of the tray-loader: the upper dome falls toward the tail,
  // while the milky lower bucket rises behind the CRT. Both skins share a seam.
  // z, half-width, top, bottom, parting line, section exponent, front rake.
  const profile = [
    [
      seam[3],
      seam[0],
      seam[2] + seam[1],
      seam[2] - seam[1],
      -1.1,
      seam[4],
      tilt,
    ],
    [0.56, 1.99, 1.77, -1.82, -1.06, 0.29, 0.1],
    [0.14, 2.0, 1.74, -1.84, -1.0, 0.32, 0.06],
    [-0.3, 1.98, 1.61, -1.84, -0.93, 0.37, 0.025],
    [-0.76, 1.93, 1.4, -1.81, -0.85, 0.43, 0],
    [-1.22, 1.82, 1.09, -1.76, -0.77, 0.52, 0],
    [-1.65, 1.66, 0.77, -1.68, -0.69, 0.63, 0],
    [-2.0, 1.45, 0.49, -1.59, -0.63, 0.72, 0],
    [-2.28, 1.21, 0.22, -1.46, -0.58, 0.81, 0],
    [-2.48, 0.93, -0.01, -1.28, -0.54, 0.88, 0],
    [-2.6, 0.65, -0.22, -1.08, -0.52, 0.94, 0],
    [-2.66, 0.37, -0.37, -0.86, -0.51, 0.98, 0],
    [-2.68, 0.12, -0.47, -0.64, -0.51, 1, 0],
    [-2.683, 0.002, -0.508, -0.512, -0.51, 1, 0],
  ];
  function rearSkin(upper: boolean) {
    const positions: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    const slices = 96;
    profile.forEach(([z, w, top, bottom, split, e, rake], k) => {
      const h = (top - bottom) / 2,
        cy = (top + bottom) / 2,
        level = (split - cy) / h;
      const cut = Math.asin(Math.sign(level) * Math.abs(level) ** (1 / e));
      const start = upper ? cut : Math.PI - cut,
        sweep = upper ? Math.PI - 2 * cut : Math.PI + 2 * cut;
      for (let i = 0; i <= slices; i++) {
        const a = start + (sweep * i) / slices,
          co = Math.cos(a),
          si = Math.sin(a);
        const x = w * Math.sign(co) * Math.abs(co) ** e;
        const y = cy + h * Math.sign(si) * Math.abs(si) ** e;
        positions.push(x, y, z - rake * y);
        uv.push(i / slices, k / (profile.length - 1));
        if (k && i) {
          const j = k * (slices + 1) + i;
          indices.push(
            j - slices - 2,
            j - 1,
            j - slices - 1,
            j - slices - 1,
            j - 1,
            j,
          );
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  const shell = part(root, rearSkin(true), bondi, [0, 0, 0]);
  const frost = finish(0xadc3bf, 0.48, 0.02);
  frost.transparent = true;
  frost.opacity = 0.58;
  frost.depthWrite = false;
  const lowerShell = part(root, rearSkin(false), frost, [0, 0, 0]);
  const bezelGeometry = loft([
    [screenW + 0.027, screenH + 0.025, faceY, 1.12, 0.16, tilt],
    [screenW + 0.067, screenH + 0.065, faceY, 1.165, 0.17, tilt],
    [1.83, 1.66, -0.025, 1.15, 0.25, tilt],
    [1.94, 1.745, -0.032, 1.055, 0.26, tilt],
    seam,
  ]);
  bezelGeometry.userData.shrinkInner = false;
  const bezel = part(root, bezelGeometry, frontShell, [0, 0, 0]);
  const ribs = canvasSurface(1024, 8);
  ribs.ctx.fillStyle = "#c8d0ca";
  ribs.ctx.fillRect(0, 0, 1024, 8);
  ribs.ctx.fillStyle = "#758883";
  for (let x = 0; x < 1024; x += 5) ribs.ctx.fillRect(x, 0, 1, 8);
  pearl.map = ribs.texture;
  frontShell.map = ribs.texture;
  const trim = new THREE.Group();
  root.add(trim);
  // Seat the grip and vent slots against the actual sloping crown.
  function crown(x: number, z: number) {
    const k = profile.findIndex((row) => row[0] <= z);
    const a = profile[k - 1],
      b = profile[k],
      t = (z - a[0]) / (b[0] - a[0]);
    const mix = (i: number) => THREE.MathUtils.lerp(a[i], b[i], t);
    const w = mix(1),
      top = mix(2),
      bottom = mix(3),
      e = mix(5);
    return (
      (top + bottom) / 2 +
      ((top - bottom) / 2) * (1 - Math.abs(x / w) ** (2 / e)) ** (e / 2)
    );
  }
  const upperTrim = new THREE.Group();
  trim.add(upperTrim);
  function crownPatch(
    x: number,
    z: number,
    w: number,
    h: number,
    material: THREE.Material,
    offset: number,
  ) {
    const geometry = new THREE.CircleGeometry(1, 48);
    const points = geometry.getAttribute("position");
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i),
        v = points.getY(i);
      const px = x + w * Math.sign(u) * Math.abs(u) ** 0.64,
        pz = z - h * Math.sign(v) * Math.abs(v) ** 0.64;
      points.setXYZ(i, px, crown(px, pz) + offset, pz);
    }
    geometry.computeVertexNormals();
    return part(upperTrim, geometry, material, [0, 0, 0]);
  }
  crownPatch(0, -0.87, 0.62, 0.19, pearl, 0.018);
  crownPatch(0, -0.87, 0.53, 0.135, dark, 0.034);
  const grip: [number, number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const x = -0.55 + i * 0.0917,
      z = -0.78;
    grip.push([x, crown(x, z) + 0.058, z]);
  }
  tubing(upperTrim, bondi, grip, 0.052);
  for (let row = 0; row < 4; row++) {
    for (let i = -8; i <= 8; i++) {
      const x = i * 0.071,
        z = -1.2 - row * 0.118 - 0.095 * x * x;
      crownPatch(x, z, 0.023, 0.032, dark, 0.014);
    }
  }

  const stand = block(trim, bondi, [0, -1.85, 0.65], [2.47, 0.17, 0.49], 0.08);
  stand.rotation.x = -0.2;

  // The tube flares into the same 4:3 opening as the cover glass.
  const tube = part(
    root,
    loft([
      [screenW, screenH, faceY, 1.07, 0.16, tilt],
      [1.43, 1.06, 0.36, 0.62, 0.3, 0.06],
      [0.38, 0.32, 0.46, -0.54, 0.75, 0],
      [0.16, 0.16, 0.47, -0.83, 1, 0],
      [0.14, 0.14, 0.47, -1.68, 1, 0],
    ]),
    acrylic(0xb0ccd0, 0.21),
    [0, 0, 0],
  );
  function ring(
    parent: THREE.Object3D,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    wire: number,
  ) {
    return part(parent, new THREE.TorusGeometry(r, wire, 12, 80), material, [
      x,
      y,
      z,
    ]);
  }
  part(
    trim,
    loft([
      [screenW - 0.008, screenH - 0.008, faceY, 1.091, 0.16, tilt],
      [screenW + 0.027, screenH + 0.025, faceY, 1.12, 0.16, tilt],
    ]),
    dark,
    [0, 0, 0],
  );
  const screen = canvasSurface(640, 480);
  // Map by physical X and Y so the graticule and the X-Y spot share equal scales.
  const glass = loft(
    Array.from({ length: 19 }, (_, i): Station => {
      const r = (i + 0.0001) / 18.0001;
      return [screenW * r, screenH * r, faceY, 1.1, 0.16, tilt];
    }),
  );
  const pos = glass.getAttribute("position"),
    uv = glass.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    pos.setZ(i, glassZ(x, y));
    uv.setXY(i, 0.5 + x / (2 * screenW), 0.5 + (y - faceY) / (2 * screenH));
  }
  glass.computeVertexNormals();
  part(root, glass, screen.material, [0, 0, 0]);

  // CRT electron gun, focusing electrodes and successive Y then X plate pairs.
  const mechanism = new THREE.Group();
  root.add(mechanism);
  const heater = finish(0xb78251, 0.46, 0.6);
  const coil: [number, number, number][] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i * Math.PI) / 6;
    coil.push([
      0.064 * Math.cos(a),
      0.47 + 0.064 * Math.sin(a),
      -1.55 + i * 0.003,
    ]);
  }
  tubing(mechanism, heater, coil, 0.012);
  cylinder(mechanism, alloy, [0, 0.47, -1.37], 0.076, 0.072, "z");
  for (const z of [-1.28, -1.14, -0.99, -0.87])
    ring(mechanism, alloy, 0, 0.47, z, 0.095, 0.021);
  for (const side of [-1, 1]) {
    block(
      mechanism,
      alloy,
      [0, 0.47 + side * 0.14, -0.62],
      [0.22, 0.025, 0.34],
      0.01,
    );
    block(
      mechanism,
      alloy,
      [side * 0.19, 0.47, -0.17],
      [0.025, 0.3, 0.34],
      0.01,
    );
    const boardX = side * 0.87;
    block(mechanism, dark, [boardX, -0.73, -0.35], [0.65, 0.052, 1.22], 0.024);
    for (let i = 0; i < 3; i++) {
      cylinder(
        mechanism,
        heater,
        [boardX - 0.17, -0.62, -0.76 + i * 0.3],
        0.065,
        0.17,
      );
      block(
        mechanism,
        alloy,
        [boardX + 0.12, -0.66, -0.76 + i * 0.3],
        [0.18, 0.085, 0.17],
        0.012,
      );
    }
    tubing(
      mechanism,
      heater,
      [
        [boardX, -0.7, -0.45],
        [side * 0.42, -0.24, -0.45],
        [side * 0.19, 0.47, -0.17],
      ],
      0.016,
    );
    tubing(
      mechanism,
      heater,
      [
        [boardX, -0.7, -0.7],
        [side * 0.34, 0.06, -0.7],
        [0, 0.47 + side * 0.14, -0.62],
      ],
      0.016,
    );
  }
  // Isolated CRT supply: transformer, smoothing capacitors, and the gun lead.
  block(mechanism, dark, [0, -0.91, -0.95], [0.52, 0.4, 0.51], 0.035);
  for (let n = 0; n < 9; n++)
    ring(mechanism, heater, 0, -0.91, -1.16 + n * 0.052, 0.19, 0.021);
  for (const x of [-0.38, 0.38])
    cylinder(mechanism, alloy, [x, -0.85, -0.98], 0.1, 0.38);
  tubing(
    mechanism,
    heater,
    [
      [0, -0.7, -1.12],
      [0, -0.51, -1.5],
      [0, 0.12, -1.6],
      [0, 0.47, -1.55],
    ],
    0.026,
  );
  const beamGeometry = new THREE.BufferGeometry();
  const beamPoints = new THREE.Float32BufferAttribute(new Float32Array(12), 3);
  beamGeometry.setAttribute("position", beamPoints);
  const beam = new THREE.Line(
    beamGeometry,
    new THREE.LineBasicMaterial({ color: 0xe4f7ce }),
  );
  beam.frustumCulled = false;
  beam.visible = false;
  root.add(beam);
  let inspecting = false;
  const phases = [0, 45, 90, 135, 180];
  const gains = [0.5, 1, 1.5, 2];
  const pairs = [
    [1, 1],
    [1, 2],
    [2, 3],
    [2, 3.01],
  ];
  let phase = 0,
    gain = 1,
    pair = 0,
    elapsed = 0,
    frameAge = 0;
  // The original tray-loading chin has perforated oval speaker pods and a
  // shallow center drawer. These three flush surfaces operate the scope.
  const chinY = -1.4;
  function faceControl(
    id: string,
    x: number,
    w: number,
    h: number,
    material: THREE.Material,
  ) {
    const control = block(
      root,
      material,
      [x, chinY, frontZ(chinY) + 0.09],
      [w, h, 0.11],
      0.05,
    );
    control.rotation.x = -Math.atan(tilt);
    control.userData.control = id;
    return control;
  }
  const grille = canvasSurface(288, 144);
  const gc = grille.ctx;
  gc.fillStyle = "#58979e";
  gc.beginPath();
  gc.roundRect(2, 2, 284, 140, 61);
  gc.fill();
  gc.save();
  gc.clip();
  gc.fillStyle = "#213b40";
  for (let y = 4; y < 144; y += 10)
    for (let x = y % 20 ? 4 : 9; x < 288; x += 10) {
      gc.beginPath();
      gc.arc(x, y, 2.7, 0, 2 * Math.PI);
      gc.fill();
    }
  gc.restore();
  grille.material.transparent = true;
  const lip = finish(0xc8d1cb, 0.36, 0.05);
  for (const [id, x] of [
    ["phase", -1.36],
    ["gain", 1.36],
  ] as const) {
    const pod = faceControl(id, x, 0.64, 0.34, lip);
    part(
      pod,
      new THREE.PlaneGeometry(0.62, 0.32),
      grille.material,
      [0, 0, 0.057],
    );
  }
  const drawer = faceControl("ratio", 0, 1.61, 0.24, lip);
  block(drawer, dark, [0, 0.057, 0.057], [1.44, 0.012, 0.008], 0.003);
  block(drawer, bondi, [0, -0.029, 0.06], [0.24, 0.037, 0.018], 0.008);

  tubing(
    trim,
    lip,
    [
      [-1.85, -1.16, frontZ(-1.16) - 0.005],
      [-1.67, -1.17, frontZ(-1.17) + 0.055],
      [0, -1.18, frontZ(-1.18) + 0.057],
      [1.67, -1.17, frontZ(-1.17) + 0.055],
      [1.85, -1.16, frontZ(-1.16) - 0.005],
    ],
    0.009,
  );
  const phosphor = screen.ctx.createRadialGradient(278, 171, 24, 320, 235, 380);
  phosphor.addColorStop(0, "#405254");
  phosphor.addColorStop(0.8, "#304448");
  phosphor.addColorStop(1, "#1d3037");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function deflection(t: number) {
    const [fx, fy] = pairs[pair];
    return [
      111 *
        gains[gain] *
        Math.sin(2 * Math.PI * fx * t + (phases[phase] * Math.PI) / 180),
      111 * Math.sin(2 * Math.PI * fy * t),
    ];
  }
  function drawTrace() {
    const g = screen.ctx;
    g.fillStyle = phosphor;
    g.fillRect(0, 0, 640, 480);
    g.strokeStyle = "#607780";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(30, 240);
    g.lineTo(610, 240);
    g.moveTo(320, 30);
    g.lineTo(320, 435);
    for (let n = -6; n <= 6; n++) {
      const x = 320 + 40 * n;
      g.moveTo(x, 236);
      g.lineTo(x, 244);
    }
    for (let n = -5; n <= 5; n++) {
      const y = 240 + 40 * n;
      g.moveTo(316, y);
      g.lineTo(324, y);
    }
    g.stroke();
    g.font = "21px monospace";
    g.fillStyle = "#dee7dc";
    g.textAlign = "center";
    g.fillText(
      "PHASE " +
        phases[phase] +
        "°       " +
        pairs[pair].join(":") +
        "       X " +
        gains[gain] +
        "×",
      320,
      453,
    );
    for (let segment = 0; segment < 8; segment++) {
      g.beginPath();
      for (let i = 0; i <= 80; i++) {
        const t = elapsed - 1 + (segment + i / 80) / 8;
        const [dx, dy] = deflection(t);
        const x = 320 + dx,
          y = 240 - dy;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokeStyle = "rgba(224,248,237," + (0.78 + segment * 0.03) + ")";
      g.lineWidth = 4.4;
      g.stroke();
    }
    if (inspecting) {
      const [dx, dy] = deflection(elapsed),
        x = (dx * screenW) / 320,
        y = faceY + (dy * screenH) / 240;
      beamPoints.setXYZ(0, 0, 0.47, -1.34);
      beamPoints.setXYZ(1, 0, 0.47, -0.62);
      beamPoints.setXYZ(
        2,
        0,
        0.47 + ((y - 0.47) * 0.45) / (glassZ(x, y) + 0.62),
        -0.17,
      );
      beamPoints.setXYZ(3, x, y, glassZ(x, y));
      beamPoints.needsUpdate = true;
      g.fillStyle = "#fffadb";
      g.beginPath();
      g.arc(320 + dx, 240 - dy, 6, 0, 2 * Math.PI);
      g.fill();
    }
    screen.texture.needsUpdate = true;
  }
  function refresh() {
    const [fx, fy] = pairs[pair];
    status.value =
      "Phase " +
      phases[phase] +
      " degrees, X gain " +
      gains[gain] +
      ", X " +
      fx +
      " Hz, Y " +
      fy +
      " Hz";
    drawTrace();
  }
  function press(action: string) {
    if (action === "phase") phase = (phase + 1) % phases.length;
    else if (action === "gain") gain = (gain + 1) % gains.length;
    else if (action === "ratio") pair = (pair + 1) % pairs.length;
    else if (action === "reset") {
      phase = 0;
      gain = 1;
      pair = 0;
    } else return;
    elapsed = frameAge = 0;
    refresh();
  }
  refresh();
  return {
    root,
    shell,
    inspect(open) {
      inspecting = open;
      for (const cover of [shell, lowerShell, bezel, trim, tube])
        cover.visible = !open;
      beam.visible = open;
      drawTrace();
    },
    press,
    keyboard(event) {
      const action: Record<string, string> = {
        p: "phase",
        a: "gain",
        f: "ratio",
        r: "reset",
      };
      const id = action[event.key.toLowerCase()];
      if (!id) return false;
      if (!event.repeat) press(id);
      return true;
    },
    update(dt) {
      if ((!inspecting && pair !== 3) || reduced.matches) return false;
      elapsed += dt;
      frameAge += dt;
      if (frameAge < 1 / 15) return false;
      frameAge %= 1 / 15;
      drawTrace();
      return true;
    },
  };
}
