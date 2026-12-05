import * as THREE from "three";
import { createArthropod } from "./arthropod-models";
import { ButterflyDeformation } from "./butterfly-deformation";
import {
  acrylic,
  block,
  canvasSurface,
  cylinder,
  DeviceKeys,
  finish,
  legend,
  part,
  tubing,
  type GalleryDevice,
} from "./device-parts";

/** A local optical subject for the viewfinder. Zoom changes this camera's field of view. */
function viewfinder(renderer: THREE.WebGLRenderer) {
  const width = 192,
    height = 144;
  const target = new THREE.WebGLRenderTarget(width, height);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x879ba3);
  scene.fog = new THREE.FogExp2(0x718a98, 0.069);
  scene.add(new THREE.HemisphereLight(0xf4f0d7, 0x56684f, 1.7));
  const sun = new THREE.DirectionalLight(0xffeacb, 2.2);
  sun.position.set(-4, 6, 3);
  scene.add(sun);
  const eye = new THREE.PerspectiveCamera(38, width / height, 0.1, 65);
  eye.position.set(0, 1.2, 6.7);
  eye.lookAt(0, 1.15, 0);
  const leaves = new THREE.MeshStandardMaterial({ color: 0x697f65 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xeaceaa });
  const gold = new THREE.MeshStandardMaterial({ color: 0xbd9243 });
  const petal = new THREE.SphereGeometry(1, 8, 5);
  for (let i = 0; i < 17; i++) {
    const x = 4.4 * Math.sin(i * 2.36),
      z = -1.4 + (i % 4) * 0.54,
      y = -0.45 + (i % 5) * 0.19;
    tubing(
      scene,
      leaves,
      [
        [x - 0.23, -2.7, z],
        [x + 0.04, y - 0.65, z + 0.12],
        [x, y, z],
      ],
      0.025,
    );
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      const flower = part(scene, petal, ivory, [
        x + 0.18 * Math.cos(a),
        y + 0.18 * Math.sin(a),
        z,
      ]);
      flower.scale.set(0.17, 0.075, 0.048);
      flower.rotation.z = a;
    }
    part(scene, petal, gold, [x, y, z + 0.055]).scale.set(0.11, 0.11, 0.065);
  }
  const wings = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
  });
  const insects = (["morpho", "monarch", "white"] as const).map((id, i) => {
    const geometry = createArthropod("butterfly", 0, id, "clavata", "flock");
    const mesh = part(scene, geometry, wings, [0, 1, 0]);
    mesh.scale.setScalar(0.33 - i * 0.03);
    mesh.frustumCulled = false;
    return { mesh, deform: new ButterflyDeformation(geometry) };
  });
  const fovs = [38, 29, 22, 16];
  function render(t: number, zoom: number) {
    eye.fov = fovs[zoom];
    eye.updateProjectionMatrix();
    insects.forEach(({ mesh, deform }, i) => {
      const phase = t * 0.68 + i * 2.4;
      mesh.position.set(
        Math.sin(phase) * 1.6,
        1.02 + 0.44 * Math.sin(phase * 1.8 + i),
        0.25 - i * 0.47,
      );
      mesh.rotation.z = 0.2 * Math.cos(phase);
      mesh.rotation.y = 0.32 * Math.sin(phase * 0.8);
      deform.apply(28 + 38 * Math.sin(t * 12 + i));
    });
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(previous);
  }
  function capture() {
    const pixels = new Uint8Array(width * height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    return pixels;
  }
  const review = new THREE.DataTexture(
    new Uint8Array(width * height * 4),
    width,
    height,
  );
  review.colorSpace = target.texture.colorSpace;
  review.minFilter = review.magFilter = THREE.LinearFilter;
  return {
    render,
    capture,
    live: target.texture,
    review,
    show(frame: Uint8Array) {
      review.image.data.set(frame);
      review.needsUpdate = true;
    },
  };
}

// Rounded cross-sections follow the magnesium casting from the optical block to the battery shoe.
function bodyCasting() {
  const stations = [
    [-0.95, 0.49, 0.5, 0.13],
    [-0.74, 0.63, 0.6, 0.095],
    [-0.34, 0.71, 0.68, 0.065],
    [0.14, 0.74, 0.72, 0.022],
    [1.14, 0.73, 0.71, 0],
    [1.57, 0.67, 0.635, -0.035],
    [1.79, 0.56, 0.52, -0.08],
  ];
  const points: number[] = [],
    indices: number[] = [];
  const steps = 6,
    ring = 4 * (steps + 1);
  stations.forEach(([x, hh, hw, cy], k) => {
    const r = 0.14;
    for (let corner = 0; corner < 4; corner++)
      for (let n = 0; n <= steps; n++) {
        const a = ((corner + n / steps) * Math.PI) / 2;
        const y =
          (corner === 0 || corner === 3 ? 1 : -1) * (hh - r) + r * Math.cos(a);
        const z = (corner < 2 ? 1 : -1) * (hw - r) + r * Math.sin(a);
        points.push(x, y + cy, z);
      }
    if (k)
      for (let i = 0; i < ring; i++) {
        const a = (k - 1) * ring + i,
          b = (k - 1) * ring + ((i + 1) % ring),
          c = k * ring + i,
          d = k * ring + ((i + 1) % ring);
        indices.push(a, b, c, b, d, c);
      }
  });
  for (let i = 1; i < ring - 1; i++) {
    const end = (stations.length - 1) * ring;
    indices.push(0, i + 1, i, end, end + i, end + i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      stations.flatMap(([x]) =>
        Array.from({ length: ring }, (_, i) => [x, (i / ring) * 3]).flat(),
      ),
      2,
    ),
  );
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Functional layout after the VX2000 service manual, lens block, VC-242 board and mechanism deck.
function cameraMechanism(root: THREE.Group) {
  const chassis = new THREE.Group();
  root.add(chassis);
  const alloy = finish(0xb8b7ab, 0.35, 0.72),
    graphite = finish(0x343e41, 0.54, 0.21);
  const copper = finish(0xad8656, 0.47, 0.51),
    board = finish(0x536b60, 0.53, 0.17);
  const glass = acrylic(0xb9dadc, 0.16);
  const opticalAxis = new THREE.Group();
  opticalAxis.position.set(0, 0.16, -0.04);
  chassis.add(opticalAxis);
  function lensCell(x: number, r: number) {
    const cell = new THREE.Group();
    opticalAxis.add(cell);
    cell.position.x = x;
    const element = part(
      cell,
      new THREE.SphereGeometry(1, 32, 18),
      glass,
      [0, 0, 0],
    );
    element.scale.set(0.065, r, r);
    const rim = part(
      cell,
      new THREE.TorusGeometry(r, 0.024, 8, 40),
      alloy,
      [0, 0, 0],
    );
    rim.rotation.y = Math.PI / 2;
    return cell;
  }
  lensCell(-1.96, 0.44);
  const variator = lensCell(-1.58, 0.36),
    compensator = lensCell(-1.15, 0.28);
  lensCell(-0.74, 0.2);
  for (const y of [-0.36, 0.36])
    cylinder(opticalAxis, alloy, [-1.33, y, 0], 0.022, 1.27, "x");
  const iris = part(
    opticalAxis,
    new THREE.RingGeometry(0.12, 0.3, 40),
    graphite,
    [-0.96, 0, 0],
  );
  iris.rotation.y = -Math.PI / 2;
  graphite.side = THREE.DoubleSide;
  // Bonded prism elements send the three bands to separate CCD packages.
  const prism = new THREE.Shape();
  prism.moveTo(-0.18, -0.17);
  prism.lineTo(0.18, -0.17);
  prism.lineTo(0.18, 0.17);
  prism.closePath();
  for (const a of [0, Math.PI]) {
    const half = part(
      opticalAxis,
      new THREE.ExtrudeGeometry(prism, { depth: 0.33, bevelEnabled: false }),
      glass,
      [-0.42, 0, -0.165],
    );
    half.rotation.z = a;
  }
  // Ray paths are an inspection aid. The color-separation block has three exits.
  const rays = new THREE.Group();
  opticalAxis.add(rays);
  rays.visible = false;
  tubing(
    rays,
    new THREE.MeshBasicMaterial({ color: 0xdde9e2 }),
    [
      [-1.95, 0, 0],
      [-1.3, 0, 0],
      [-0.52, 0, 0],
    ],
    0.012,
  );
  for (const [x, y, tint] of [
    [-0.42, 0.2, 0xf49e86],
    [-0.42, -0.2, 0x94b5eb],
    [-0.2, 0, 0xaad6a2],
  ]) {
    tubing(
      rays,
      new THREE.MeshBasicMaterial({ color: tint }),
      [
        [-0.52, 0, 0],
        [-0.42, 0, 0],
        [x, y, 0],
      ],
      0.012,
    );
  }
  for (const [x, y, tilt] of [
    [-0.42, 0.22, Math.PI / 2],
    [-0.42, -0.22, -Math.PI / 2],
    [-0.19, 0, 0],
  ]) {
    const ccd = new THREE.Group();
    opticalAxis.add(ccd);
    ccd.position.set(x, y, 0);
    ccd.rotation.z = tilt;
    block(ccd, board, [0, 0, 0], [0.045, 0.35, 0.37], 0.01);
    block(ccd, graphite, [-0.033, 0, 0], [0.024, 0.23, 0.28], 0.006);
    tubing(
      chassis,
      copper,
      [
        [x, 0.16 + y, 0.15],
        [x + 0.07, y, 0.35],
        [-0.12, -0.34, 0.35],
        [0.23, -0.41, 0.22],
      ],
      0.018,
    );
  }
  block(chassis, board, [0.52, -0.45, -0.06], [1.75, 0.055, 1.04], 0.025);
  for (const x of [0.18, 0.5, 0.92])
    block(chassis, graphite, [x, -0.401, -0.13], [0.22, 0.05, 0.25], 0.014);
  const deck = new THREE.Group();
  chassis.add(deck);
  deck.position.set(0.82, 0.06, 0.31);
  block(deck, alloy, [0, 0, -0.16], [1.78, 1.12, 0.075], 0.052);
  function spool(x: number) {
    const hub = new THREE.Group();
    deck.add(hub);
    hub.position.set(x, -0.13, 0);
    cylinder(hub, graphite, [0, 0, 0], 0.265, 0.15, "z");
    cylinder(hub, alloy, [0, 0, 0.089], 0.151, 0.025, "z");
    for (let i = 0; i < 3; i++) {
      const angle = (i * 2 * Math.PI) / 3;
      cylinder(
        hub,
        graphite,
        [0.084 * Math.cos(angle), 0.084 * Math.sin(angle), 0.11],
        0.032,
        0.018,
        "z",
      );
    }
    return hub;
  }
  const supply = spool(-0.49),
    takeup = spool(0.49);
  const drum = new THREE.Group();
  deck.add(drum);
  drum.position.set(0, 0.19, 0);
  drum.rotation.x = 0.14;
  cylinder(drum, alloy, [0, 0, 0], 0.239, 0.23, "z");
  for (const x of [-0.23, 0.23])
    block(drum, graphite, [x, 0, 0.02], [0.023, 0.055, 0.055], 0.004);
  const capstan = cylinder(deck, alloy, [0.43, 0.24, 0], 0.046, 0.23, "z");
  cylinder(deck, graphite, [0.58, 0.24, 0], 0.094, 0.21, "z");
  for (const [x, y] of [
    [-0.77, 0.14],
    [-0.29, 0.19],
    [0.28, 0.19],
    [0.76, 0.12],
  ])
    cylinder(deck, alloy, [x, y, 0], 0.035, 0.21, "z");
  // Model the tape as a strip, rising across the rotating head drum.
  const path = [
    [-0.69, -0.3, -0.04],
    [-0.8, 0.14, -0.04],
    [-0.29, 0.23, -0.04],
  ];
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI * (1 - i / 32);
    path.push([
      0.244 * Math.cos(a),
      0.19 + 0.244 * Math.sin(a),
      -0.04 + (0.08 * i) / 32,
    ]);
  }
  path.push(
    [0.28, 0.22, 0.04],
    [0.48, 0.24, 0.04],
    [0.79, 0.12, 0.04],
    [0.69, -0.3, 0.04],
  );
  const vertices: number[] = [],
    indices: number[] = [];
  path.forEach(([x, y, z], i) => {
    vertices.push(x, y, z - 0.042, x, y, z + 0.042);
    if (i) {
      const j = 2 * i;
      indices.push(j - 2, j - 1, j, j - 1, j + 1, j);
    }
  });
  const strip = new THREE.BufferGeometry();
  strip.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  strip.setIndex(indices);
  strip.computeVertexNormals();
  copper.side = THREE.DoubleSide;
  part(deck, strip, copper, [0, 0, 0]);
  return {
    rays,
    zoom(step: number) {
      variator.position.x = -1.58 + 0.075 * step;
      compensator.position.x = -1.15 - 0.033 * step;
    },
    transport(dt: number) {
      supply.rotation.z += dt * 0.95;
      takeup.rotation.z += dt * 1.1;
      drum.rotateZ(dt * 12);
      capstan.rotateY(dt * 4);
    },
  };
}

export function createCamcorder(
  renderer: THREE.WebGLRenderer,
  status: HTMLOutputElement,
): GalleryDevice {
  const root = new THREE.Group(),
    keys = new DeviceKeys();
  // The VX2000 has a long optical axis, a flared hood, a barrel microphone and a hinged LCD.
  // https://www.sony.jp/products/Consumer/VD/VX2000/
  const body = acrylic(0xe3f2f2, 0.25),
    trim = acrylic(0xb8cfd5, 0.32),
    dark = finish(0x373b3b, 0.84, 0.015, 0.019);
  const blackMetal = finish(0x303637, 0.43, 0.72);
  const shell = part(root, bodyCasting(), body, [0, 0, 0]);
  cylinder(root, body, [-1.03, 0.12, -0.05], 0.596, 0.84, "x");
  for (const x of [-0.76, -1.23]) {
    const seam = part(
      root,
      new THREE.TorusGeometry(0.597, 0.012, 8, 48),
      blackMetal,
      [x, 0.12, -0.05],
    );
    seam.rotation.y = Math.PI / 2;
  }
  block(root, dark, [0.38, -0.71, 0], [2.52, 0.18, 1.17], 0.08);
  // A stepped lens barrel, its front glass, and a rubber eyecup on the opposite end.
  const lens = new THREE.Group();
  lens.position.set(-1.29, 0.16, -0.04);
  root.add(lens);
  const tube = part(
    lens,
    new THREE.CylinderGeometry(0.55, 0.55, 0.79, 48, 1, true),
    dark,
    [-0.36, 0, 0],
  );
  tube.rotation.z = Math.PI / 2;
  for (const x of [-0.18, -0.25, -0.32, -0.6, -0.67, -0.76]) {
    const ridge = part(
      lens,
      new THREE.TorusGeometry(0.55, 0.019, 8, 48),
      trim,
      [x, 0, 0],
    );
    ridge.rotation.y = Math.PI / 2;
  }
  const optic = canvasSurface(256, 256);
  const g = optic.ctx;
  const glass = g.createRadialGradient(100, 87, 5, 128, 128, 126);
  glass.addColorStop(0, "#182737");
  glass.addColorStop(0.48, "#354955");
  glass.addColorStop(0.76, "#1f384c");
  glass.addColorStop(1, "#64737a");
  g.fillStyle = glass;
  g.fillRect(0, 0, 256, 256);
  for (const r of [61, 85, 108, 119]) {
    g.beginPath();
    g.arc(128, 128, r, 0, Math.PI * 2);
    g.strokeStyle = "rgba(137,163,161,0.36)";
    g.lineWidth = 1.5;
    g.stroke();
  }
  g.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7;
    const x = 128 + 36 * Math.cos(a),
      y = 128 + 36 * Math.sin(a);
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
  g.fillStyle = "#08131e";
  g.fill();
  g.beginPath();
  g.ellipse(94, 87, 15, 6, -0.6, 0, Math.PI * 2);
  g.fillStyle = "rgba(186,200,174,0.56)";
  g.fill();
  optic.texture.needsUpdate = true;
  const element = part(
    lens,
    new THREE.CircleGeometry(0.53, 48),
    optic.material,
    [-0.752, 0, 0],
  );
  element.rotation.y = -Math.PI / 2;
  // The hood is a hollow bell with a thick rounded lip. Its opening exposes the inset iris.
  const hoodPositions: number[] = [],
    hoodIndices: number[] = [];
  const corners = (hw: number, hh: number) => {
    const pts: [number, number][] = [];
    const r = 0.14;
    for (let k = 0; k < 4; k++) {
      const cy = k < 2 ? hh - r : -hh + r,
        cz = k === 0 || k === 3 ? hw - r : -hw + r;
      for (let j = 0; j <= 5; j++) {
        const a = (k * Math.PI) / 2 + (j * Math.PI) / 10;
        pts.push([cy + r * Math.sin(a), cz + r * Math.cos(a)]);
      }
    }
    return pts;
  };
  const rings = [
    [-0.76, 0.59, 0.54],
    [-1.19, 0.8, 0.66],
    [-1.18, 0.735, 0.6],
    [-0.77, 0.49, 0.45],
  ];
  const sides = 24;
  rings.forEach(([x, w, h], k) => {
    for (const [y, z] of corners(w, h)) hoodPositions.push(x, y, z);
    for (let i = 0; i < sides; i++) {
      const a = k * sides + i,
        b = k * sides + ((i + 1) % sides),
        c = ((k + 1) % 4) * sides + i,
        d = ((k + 1) % 4) * sides + ((i + 1) % sides);
      hoodIndices.push(a, b, c, b, d, c);
    }
  });
  const hood = new THREE.BufferGeometry();
  hood.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(hoodPositions, 3),
  );
  hood.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      rings.flatMap(([x]) =>
        Array.from({ length: sides }, (_, i) => [x, (i / sides) * 3]).flat(),
      ),
      2,
    ),
  );
  hood.setIndex(hoodIndices);
  hood.computeVertexNormals();
  const hoodMaterial = acrylic(0xa3bdc6, 0.31);
  hoodMaterial.side = THREE.DoubleSide;
  part(lens, hood, hoodMaterial, [0, 0, 0]);
  for (const offset of [-0.22, -0.46]) {
    const knurl = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.14, 0.025, 0.035),
        dark,
        52,
      ),
      m = new THREE.Matrix4();
    for (let i = 0; i < 52; i++) {
      const a = (i * Math.PI * 2) / 52;
      m.makeRotationX(a);
      m.setPosition(offset, 0.553 * Math.cos(a), 0.553 * Math.sin(a));
      knurl.setMatrixAt(i, m);
    }
    lens.add(knurl);
  }
  const opticalStop = part(
    lens,
    new THREE.TorusGeometry(0.48, 0.025, 8, 48),
    blackMetal,
    [-0.749, 0, 0],
  );
  opticalStop.rotation.y = Math.PI / 2;
  // Rear battery pack, cassette door seam, palm swell and the hand strap.
  block(root, dark, [1.91, -0.02, 0], [0.41, 1.06, 1.03], 0.083);
  for (let i = 0; i < 5; i++)
    block(
      root,
      blackMetal,
      [2.12, -0.38 + i * 0.17, 0],
      [0.026, 0.063, 0.75],
      0.01,
    );
  block(root, blackMetal, [0.43, -0.04, -0.72], [2.05, 1.17, 0.2], 0.16);
  tubing(
    root,
    dark,
    [
      [-0.44, -0.27, -0.82],
      [-0.08, -0.2, -1.03],
      [0.79, 0.08, -1.07],
      [1.4, 0.31, -0.74],
    ],
    0.092,
  );
  block(root, trim, [0.42, -0.04, 0.685], [2.13, 1.15, 0.055], 0.065);
  block(root, body, [0.42, -0.04, 0.721], [2.05, 1.075, 0.046], 0.059);
  for (const x of [-0.49, 1.32])
    for (const y of [-0.44, 0.36])
      cylinder(root, blackMetal, [x, y, 0.75], 0.031, 0.015, "z");
  for (let i = 0; i < 8; i++)
    block(
      root,
      dark,
      [0.91 + i * 0.055, -0.26, 0.749],
      [0.018, 0.28, 0.014],
      0.004,
    );

  // Angled rear eyepiece with flared rubber cup.
  const finder = new THREE.Group();
  finder.position.set(1.2, 0.72, -0.36);
  finder.rotation.z = 0.19;
  root.add(finder);
  cylinder(finder, blackMetal, [0.32, 0, 0], 0.217, 0.8, "x");
  const eyeCup = part(
    finder,
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.19, 0),
        new THREE.Vector2(0.2, 0.1),
        new THREE.Vector2(0.31, 0.22),
        new THREE.Vector2(0.34, 0.27),
        new THREE.Vector2(0.25, 0.28),
        new THREE.Vector2(0.18, 0.16),
      ],
      40,
    ),
    dark,
    [0.63, 0, 0],
  );
  eyeCup.rotation.z = -Math.PI / 2;
  cylinder(finder, dark, [0.78, 0, 0], 0.16, 0.015, "x");
  // The accessory shoe, grip and stereo microphone sit above the optical block.
  tubing(
    root,
    blackMetal,
    [
      [-0.85, 0.73, -0.45],
      [-0.79, 1.11, -0.45],
      [-0.56, 1.25, -0.45],
      [0.69, 1.25, -0.45],
      [1.02, 1.03, -0.45],
      [1.04, 0.73, -0.45],
    ],
    0.103,
  );
  block(root, dark, [0.05, 1.25, -0.45], [0.96, 0.19, 0.27], 0.085);
  block(root, blackMetal, [-0.76, 1.36, -0.43], [0.42, 0.11, 0.59], 0.043);
  cylinder(root, dark, [-1.03, 1.53, -0.41], 0.212, 0.94, "x");
  part(
    root,
    new THREE.SphereGeometry(1, 28, 17),
    dark,
    [-1.48, 1.53, -0.41],
  ).scale.set(0.135, 0.21, 0.21);
  for (let i = 0; i < 13; i++) {
    const rib = part(
      root,
      new THREE.TorusGeometry(0.209, 0.009, 5, 32),
      blackMetal,
      [-1.45 + i * 0.04, 1.53, -0.41],
    );
    rib.rotation.y = Math.PI / 2;
  }
  block(root, trim, [0.57, 1.36, -0.45], [0.34, 0.052, 0.27], 0.01);
  block(root, dark, [0.57, 1.389, -0.45], [0.23, 0.02, 0.19], 0.004);
  const reel = new THREE.Group();
  reel.position.set(0.66, 0.06, 0.752);
  root.add(reel);
  cylinder(reel, dark, [0, 0, 0], 0.116, 0.02, "z");
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const mark = block(
      reel,
      trim,
      [0.055 * Math.sin(a), 0.055 * Math.cos(a), 0.018],
      [0.014, 0.072, 0.009],
      0.002,
    );
    mark.rotation.z = -a;
  }

  const badge = canvasSurface(256, 64);
  badge.ctx.fillStyle = "#515957";
  badge.ctx.fillRect(0, 0, 256, 64);
  badge.ctx.fillStyle = "#e3e5da";
  badge.ctx.font = "bold 32px sans-serif";
  badge.ctx.fillText("3CCD", 9, 38);
  badge.ctx.font = "14px monospace";
  badge.ctx.fillText("DIGITAL VIDEO", 109, 40);
  badge.texture.needsUpdate = true;
  part(
    root,
    new THREE.PlaneGeometry(0.67, 0.165),
    badge.material,
    [-0.52, 0.265, 0.714],
  );
  const jack = block(
    root,
    dark,
    [1.06, -0.18, 0.717],
    [0.55, 0.48, 0.092],
    0.043,
  );
  for (let i = 0; i < 4; i++)
    block(
      jack,
      blackMetal,
      [0, 0.13 - i * 0.074, 0.05],
      [0.38, 0.018, 0.012],
      0.004,
    );
  const feed = viewfinder(renderer);
  const monitor = new THREE.Group();
  monitor.position.set(0.35, -0.1, 1.58);
  monitor.rotation.set(-0.29, -0.66, 0);
  root.add(monitor);
  cylinder(root, trim, [-0.19, -0.04, 1.12], 0.105, 0.8, "y");
  block(root, body, [-0.18, -0.04, 0.94], [0.21, 0.15, 0.45], 0.06);
  block(monitor, dark, [0, 0, 0], [1.52, 1.13, 0.115], 0.1);
  const display = new THREE.MeshBasicMaterial({
    map: feed.live,
    toneMapped: false,
  });
  part(
    monitor,
    new THREE.PlaneGeometry(1.34, 0.88),
    display,
    [0, 0.058, 0.061],
  );
  const strip = canvasSurface(384, 44);
  part(
    monitor,
    new THREE.PlaneGeometry(1.33, 0.125),
    strip.material,
    [0, -0.462, 0.063],
  );
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x243d37 });
  part(
    root,
    new THREE.SphereGeometry(0.061, 12, 8),
    lampMat,
    [1.48, 0.82, 0.33],
  );
  const controls = [
    ["power", "PWR", -0.75, 0.31, 0.32],
    ["play", "▶", -0.3, 0.34, 0.29],
    ["photo", "PHOTO", 0.15, 0.36, 0.35],
    ["record", "●", 1.16, 0.32, 0.32],
    ["wide", "W", 0.34, -0.11, 0.3],
    ["tele", "T", 0.68, -0.11, 0.3],
  ] as const;
  block(root, blackMetal, [0.51, 0.785, -0.11], [0.71, 0.053, 0.3], 0.07);
  for (const [id, glyph, x, z, w] of controls) {
    const key = keys.add(root, id, [x, 0.815, z]);
    if (id === "record") {
      cylinder(key, blackMetal, [0, 0, 0], 0.181, 0.054);
      const rec = finish(0xa63c32, 0.48, 0.04);
      cylinder(key, rec, [0, 0.041, 0], 0.13, 0.062);
      const face = part(
        key,
        new THREE.CircleGeometry(0.085, 24),
        legend(glyph, "#a63c32", "#edc7b5"),
        [0, 0.073, 0],
      );
      face.rotation.x = -Math.PI / 2;
    } else {
      block(key, dark, [0, 0.012, 0], [w, 0.066, 0.239], 0.041);
      const face = part(
        key,
        new THREE.PlaneGeometry(w * 0.8, 0.181),
        legend(glyph, "#292d2d"),
        [0, 0.047, 0],
      );
      face.rotation.x = -Math.PI / 2;
    }
  }

  const casingParts = root.children.filter(
    (node) => node !== monitor && !node.userData.control,
  );
  const mechanism = cameraMechanism(root);
  type Mode = "live" | "record" | "play" | "photo" | "end";
  let mode: Mode = "live",
    power = true,
    zoom = 0,
    subjectTime = 0,
    acc = 0,
    index = 0,
    dirty = true,
    notice = "";
  let still: Uint8Array | undefined;
  const tape: Uint8Array[] = [];
  const fps = 10,
    capacity = 30 * fps;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let writtenStatus = "";
  function refreshStatus() {
    const clock = (frames: number) =>
      "00:" + String(Math.floor(frames / fps)).padStart(2, "0");
    const line = !power
      ? "OFF"
      : notice ||
        {
          live: "LIVE",
          record: "● REC " + clock(tape.length) + " / 00:30",
          play: "▶ PLAY " + clock(index),
          photo: "STILL",
          end: "END " + clock(tape.length),
        }[mode];
    const text = line + "     " + [1, 1.33, 1.8, 2.45][zoom] + "×";
    if (writtenStatus === text) return;
    writtenStatus = text;
    const ctx = strip.ctx;
    ctx.fillStyle = "#152737";
    ctx.fillRect(0, 0, 384, 44);
    ctx.fillStyle = "#f3edda";
    ctx.font = "bold 25px monospace";
    ctx.textBaseline = "middle";
    ctx.fillText(power ? text : "OFF", 10, 23);
    strip.texture.needsUpdate = true;
    lampMat.color.set(
      !power
        ? 0x101820
        : mode === "record"
          ? 0xff582f
          : mode === "play"
            ? 0x8ce1bb
            : 0x708b75,
    );
    status.value = power ? text : "OFF";
  }
  function liveFrame() {
    feed.render(subjectTime, zoom);
    display.map = feed.live;
  }
  function review(frame: Uint8Array) {
    feed.show(frame);
    display.map = feed.review;
  }
  function press(id: string) {
    keys.strike(id);
    notice = "";
    dirty = true;
    if (id === "power") {
      power = !power;
      mode = "live";
      display.color.set(power ? 0xffffff : 0x000000);
    } else if (power) {
      if (id === "wide" || id === "tele") {
        zoom = THREE.MathUtils.clamp(zoom + (id === "tele" ? 1 : -1), 0, 3);
        if (mode !== "record") mode = "live";
        mechanism.zoom(zoom);
      } else if (id === "record") {
        if (mode === "record") mode = "live";
        else {
          mode = "record";
          tape.length = 0;
          acc = 0;
          liveFrame();
          tape.push(feed.capture());
        }
      } else if (id === "photo") {
        if (mode === "photo") mode = "live";
        else {
          liveFrame();
          still = feed.capture();
          mode = "photo";
          review(still);
        }
      } else if (id === "play") {
        if (mode === "play") {
          mode = "live";
        } else if (tape.length) {
          mode = "play";
          index = 0;
          acc = 0;
          review(tape[0]);
        } else if (mode === "photo") {
          mode = "live";
        } else if (still) {
          mode = "photo";
          review(still);
        } else {
          mode = "live";
          notice = "NO CLIP";
        }
      }
    }
    refreshStatus();
  }
  liveFrame();
  refreshStatus();
  return {
    root,
    shell,
    inspect(open) {
      for (const piece of casingParts) piece.visible = !open;
      mechanism.rays.visible = open;
      monitor.position.set(
        open ? 0.7 : 0.35,
        open ? 1.35 : -0.1,
        open ? 0.45 : 1.58,
      );
    },
    press,
    keyboard(event) {
      const id: Record<string, string> = {
        p: "power",
        r: "record",
        " ": "play",
        s: "photo",
        w: "wide",
        t: "tele",
        "-": "wide",
        "+": "tele",
        "=": "tele",
      };
      const action = id[event.key.toLowerCase()];
      if (!action) return false;
      if (!event.repeat || action === "wide" || action === "tele")
        press(action);
      return true;
    },
    update(dt) {
      const stroke = keys.update(dt);
      const dirtyFrame = dirty;
      let changed = dirty;
      dirty = false;
      if (!power) return stroke || changed;
      if (mode === "record" || mode === "play") {
        mechanism.transport(dt);
        changed = true;
      }
      acc += dt;
      const tick = acc >= 1 / fps;
      if (tick) acc %= 1 / fps;
      if (mode === "live" || mode === "record") {
        if (!reduced.matches || mode === "record") subjectTime += dt;
        if (dirtyFrame || (tick && (!reduced.matches || mode === "record"))) {
          liveFrame();
          changed = true;
          if (mode === "record" && tick) {
            tape.push(feed.capture());
            reel.rotation.z += 0.16;
            if (tape.length >= capacity) {
              mode = "end";
              index = tape.length - 1;
              review(tape[index]);
            }
          }
        }
      } else if (mode === "play" && tick) {
        if (index + 1 < tape.length) {
          review(tape[++index]);
          reel.rotation.z += 0.16;
        } else mode = "end";
        changed = true;
      }
      if (changed) refreshStatus();
      return changed || stroke;
    },
  };
}
