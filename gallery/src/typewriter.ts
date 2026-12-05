import * as THREE from "three";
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

export function createTypewriter(status: HTMLOutputElement): GalleryDevice {
  const root = new THREE.Group();
  const keys = new DeviceKeys();
  // Front-strike frame, nickel fittings and key arrangement studied from the 1924 Underwood No. 5.
  // https://collections.museumsvictoria.com.au/items/388645
  const housing = acrylic(0xbcd7dc, 0.28),
    steel = finish(0xbcb8aa, 0.3, 0.86),
    graphite = finish(0x252923, 0.83, 0.02, 0.008),
    brass = finish(0xb19a62, 0.42, 0.78);
  const shell = block(root, housing, [0, -0.46, 0], [4.54, 0.18, 3.63], 0.09);
  for (const x of [-1.96, 1.96])
    for (const z of [-1.42, 1.43])
      cylinder(root, graphite, [x, -0.605, z], 0.155, 0.12);
  const cheek = new THREE.Shape();
  cheek.moveTo(-1.72, -0.42);
  cheek.lineTo(1.66, -0.42);
  cheek.lineTo(1.61, 1.17);
  cheek.quadraticCurveTo(1.6, 1.36, 1.41, 1.36);
  cheek.lineTo(0.72, 1.36);
  cheek.quadraticCurveTo(0.55, 1.31, 0.49, 0.95);
  cheek.lineTo(0.29, 0.57);
  cheek.lineTo(-1.51, 0.01);
  cheek.quadraticCurveTo(-1.73, -0.06, -1.72, -0.42);
  cheek.closePath();
  const window = new THREE.Path();
  window.moveTo(0.5, -0.19);
  window.lineTo(0.5, 0.35);
  window.quadraticCurveTo(0.63, 0.67, 1.25, 0.78);
  window.quadraticCurveTo(1.4, 0.8, 1.42, 0.63);
  window.lineTo(1.42, -0.19);
  window.closePath();
  cheek.holes.push(window);
  const casting = new THREE.ExtrudeGeometry(cheek, {
    depth: 0.12,
    bevelSize: 0.034,
    bevelThickness: 0.034,
    bevelSegments: 3,
    curveSegments: 16,
  });
  casting.rotateY(Math.PI / 2);
  for (const x of [-2.22, 2.1]) {
    part(root, casting, housing, [x, 0, 0]);
    for (const z of [-1.38, -0.66, 1.34]) {
      const screw = cylinder(
        root,
        steel,
        [x + (x < 0 ? -0.042 : 0.166), z < 0 ? 0.98 : -0.2, z],
        0.061,
        0.026,
        "x",
      );
      block(screw, graphite, [0, 0.014, 0], [0.072, 0.006, 0.012], 0.002);
    }
  }
  block(root, housing, [0, -0.16, 1.72], [4.43, 0.24, 0.12], 0.035);
  block(root, housing, [0, 0.74, -1.53], [4.32, 1.89, 0.16], 0.055);
  // Recessed comb and exposed key levers occupy the opening between the cast cheeks.
  block(root, graphite, [0, -0.29, 0.53], [4.15, 0.09, 2.22], 0.015);
  for (const x of [-1.73, 1.73])
    block(root, housing, [x, 1.0, -0.82], [0.8, 0.13, 1.14], 0.036);
  block(root, housing, [0, 1.06, -1.44], [4.22, 0.15, 0.22], 0.035);
  for (const z of [0.26, 1.06])
    cylinder(root, steel, [0, -0.16, z], 0.033, 4.07, "x");
  const front = new THREE.Shape();
  front.moveTo(-2.12, 0.17);
  front.lineTo(2.12, 0.17);
  front.lineTo(2.11, 1.17);
  front.lineTo(1.39, 1.17);
  front.bezierCurveTo(1.1, 0.42, 0.7, 0.36, 0, 0.36);
  front.bezierCurveTo(-0.7, 0.36, -1.1, 0.42, -1.39, 1.17);
  front.lineTo(-2.11, 1.17);
  front.closePath();
  part(
    root,
    new THREE.ExtrudeGeometry(front, {
      depth: 0.095,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      bevelSegments: 2,
    }),
    housing,
    [0, 0, -0.34],
  );
  for (const x of [-1.91, 1.91])
    cylinder(root, brass, [x, 0.85, -0.2], 0.07, 0.035, "z");

  const spools = [-1.56, 1.56].map((x) => {
    const spool = new THREE.Group();
    spool.position.set(x, 1.04, -0.77);
    root.add(spool);
    cylinder(spool, graphite, [0, 0.03, 0], 0.4, 0.13);
    const rim = part(
      spool,
      new THREE.TorusGeometry(0.37, 0.022, 8, 40),
      steel,
      [0, 0.115, 0],
    );
    rim.rotation.x = -Math.PI / 2;
    cylinder(spool, steel, [0, 0.11, 0], 0.076, 0.06);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const spoke = block(
        spool,
        steel,
        [0.18 * Math.sin(a), 0.11, 0.18 * Math.cos(a)],
        [0.025, 0.023, 0.33],
        0.006,
      );
      spoke.rotation.y = a;
    }
    return spool;
  });
  // The ribbon leaves the two reels, passes through the lifting guide and crosses the strike point.
  const ribbon = new THREE.Group();
  root.add(ribbon);
  for (const side of [-1, 1]) {
    const strip = block(
      root,
      graphite,
      [side * 0.86, 1.25, -1.0],
      [1.42, 0.086, 0.014],
      0.003,
    );
    strip.rotation.y = side * 0.17;
    tubing(
      ribbon,
      steel,
      [
        [side * 0.18, 1.17, -1.1],
        [side * 0.18, 1.38, -1.1],
        [side * 0.12, 1.39, -1.1],
      ],
      0.014,
    );
  }
  block(ribbon, graphite, [0, 1.26, -1.116], [0.34, 0.086, 0.014], 0.003);

  const strikePoint = new THREE.Vector3(0, 1.34, -1.13);
  const up = new THREE.Vector3(0, 1, 0);
  const bars = Array.from({ length: 42 }, (_, i) => {
    const angle = (i / 41 - 0.5) * 2.55;
    const lever = new THREE.Group();
    lever.position.set(
      Math.sin(angle) * 1.26,
      0.34 + 0.58 * (1 - Math.cos(angle)),
      -0.85 + 0.2 * Math.cos(angle),
    );
    const strike = strikePoint.clone().sub(lever.position);
    const length = strike.length();
    const resting = new THREE.Vector3(
      Math.sin(angle) * 0.46,
      0.43,
      0.58,
    ).normalize();
    const rest = new THREE.Quaternion().setFromUnitVectors(up, resting);
    const contact = new THREE.Quaternion().setFromUnitVectors(
      up,
      strike.normalize(),
    );
    lever.quaternion.copy(rest);
    block(lever, steel, [0, length * 0.5, 0], [0.018, length, 0.036], 0.005);
    block(lever, graphite, [0, length - 0.027, 0], [0.06, 0.082, 0.053], 0.007);
    root.add(lever);
    return { lever, rest, contact };
  });
  const columns = 24,
    advance = 22,
    paperWidth = 3.55,
    paperPixels = 840;
  const pitch = (advance * paperWidth) / paperPixels,
    homeX = (columns * pitch) / 2;
  const carriage = new THREE.Group();
  carriage.position.set(homeX, 1.33, -1.32);
  root.add(carriage);
  const platen = cylinder(carriage, graphite, [0, 0, 0], 0.17, 4.55, "x");
  cylinder(carriage, steel, [0, -0.09, 0.14], 0.038, 4.64, "x");
  for (const x of [-2.35, 2.35]) {
    cylinder(carriage, graphite, [x, 0, 0], 0.228, 0.24, "x");
    for (const offset of [-0.085, 0, 0.085])
      cylinder(carriage, steel, [x + offset, 0, 0], 0.232, 0.017, "x");
  }
  const sheet = canvasSurface(840, 420);
  const paperGeometry = new THREE.PlaneGeometry(paperWidth, 1.52, 1, 20);
  const paperVertices = paperGeometry.getAttribute("position");
  for (let i = 0; i < paperVertices.count; i++) {
    const h = paperVertices.getY(i) + 0.76;
    paperVertices.setZ(i, 0.194 - 0.15 * h - 0.12 * h * h);
  }
  paperGeometry.computeVertexNormals();
  sheet.material.side = THREE.DoubleSide;
  part(carriage, paperGeometry, sheet.material, [0, 0.76, -0.02]);
  cylinder(carriage, steel, [0, 0.17, 0.12], 0.025, 3.93, "x");
  for (const x of [-2, 2]) {
    block(carriage, housing, [x, -0.03, 0.006], [0.085, 0.45, 0.33], 0.034);
    tubing(
      carriage,
      steel,
      [
        [x, 0.0, -0.14],
        [x, 0.23, -0.02],
        [x, 0.17, 0.12],
      ],
      0.028,
    );
  }
  for (const x of [-1.45, 1.45]) {
    cylinder(carriage, steel, [x, 0.17, 0.12], 0.073, 0.23, "x");
  }
  const returnLever = keys.add(carriage, "return", [-2.23, 0.15, 0]);
  tubing(
    returnLever,
    steel,
    [
      [0, 0, 0],
      [-0.22, 0.08, 0.12],
      [-0.35, 0.17, 0.49],
      [-0.46, 0.17, 0.6],
    ],
    0.038,
  );
  block(returnLever, graphite, [-0.46, 0.17, 0.6], [0.15, 0.095, 0.37]);

  const rows = [
    ["backspace", ..."1234567890-"],
    [..."QWERTYUIOP'"],
    [..."ASDFGHJKL;", "enter"],
    ["shift", ..."ZXCVBNM,./", "tab"],
  ];
  const symbols: Record<string, string> = {
    backspace: "⌫",
    enter: "↵",
    shift: "⇧",
    tab: "TAB",
  };
  const keyOrder = rows.flat().filter((id) => id.length === 1);
  // Underwood Standard TM 10-601: a key lever drives a sublever and pull link.
  const actions = new Map<string, () => void>();
  const rodAxis = new THREE.Vector3(0, 1, 0);
  const rodDelta = new THREE.Vector3();
  function span(rod: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
    rodDelta.subVectors(b, a);
    rod.position.copy(a).lerp(b, 0.5);
    rod.scale.y = rodDelta.length();
    rod.quaternion.setFromUnitVectors(rodAxis, rodDelta.normalize());
  }
  cylinder(root, steel, [0, -0.15, -0.66], 0.028, 3.99, "x");
  const keyInk = new Map<string, THREE.MeshBasicMaterial>();
  rows.forEach((row, r) =>
    row.forEach((id, i) => {
      const x = (i - (row.length - 1) / 2) * 0.342,
        y = 0.52 - r * 0.166,
        z = -0.005 + r * 0.438;
      const group = keys.add(root, id, [x, y, z]);
      const keyLever = block(root, steel, [0, 0, 0], [0.027, 1, 0.037], 0.004);
      const pivot = new THREE.Vector3(x, -0.15, -0.66);
      const pin = new THREE.Vector3(x, y - 0.12, z);
      const bar = bars[keyOrder.indexOf(id)];
      if (bar) {
        const bellPivot = new THREE.Vector3(x * 0.85, 0.02, -0.73);
        const joint = new THREE.Vector3();
        const tail = new THREE.Vector3();
        const lowLink = cylinder(root, brass, [0, 0, 0], 0.012, 1);
        const sublever = block(
          root,
          steel,
          [0, 0, 0],
          [0.036, 1, 0.041],
          0.005,
        );
        const pullLink = cylinder(root, steel, [0, 0, 0], 0.012, 1);
        block(bar.lever, steel, [0, -0.074, 0], [0.034, 0.15, 0.04], 0.005);
        const pose = () => {
          pin.y = group.position.y - 0.12;
          span(keyLever, pivot, pin);
          const travel = y - group.position.y;
          joint.set(
            bellPivot.x,
            bellPivot.y + 0.17 - travel,
            bellPivot.z + 0.1 + travel,
          );
          span(lowLink, pin, joint);
          span(sublever, bellPivot, joint);
          tail
            .set(0, -0.15, 0)
            .applyQuaternion(bar.lever.quaternion)
            .add(bar.lever.position);
          span(pullLink, joint, tail);
        };
        actions.set(id, pose);
        pose();
      } else span(keyLever, pivot, pin);
      cylinder(group, steel, [0, -0.026, 0], 0.034, 0.19);
      cylinder(group, graphite, [0, 0.056, 0], 0.145, 0.056);
      const rim = part(
        group,
        new THREE.TorusGeometry(0.14, 0.009, 7, 32),
        steel,
        [0, 0.084, 0],
      );
      rim.rotation.x = -Math.PI / 2;
      const ink = legend(symbols[id] ?? id, "#d6cdb5", "#29251e");
      keyInk.set(id, ink);
      const face = part(
        group,
        new THREE.CircleGeometry(0.132, 32),
        ink,
        [0, 0.091, 0],
      );
      face.rotation.x = -Math.PI / 2;
    }),
  );
  const space = keys.add(root, "space", [0, -0.065, 1.65]);
  block(space, housing, [0, 0, 0], [2.57, 0.086, 0.205], 0.039);
  for (const x of [-0.9, 0.9])
    block(space, steel, [x, -0.045, -0.15], [0.052, 0.045, 0.32], 0.009);
  const ruler = canvasSurface(768, 48);
  ruler.ctx.fillStyle = "#373b36";
  ruler.ctx.fillRect(0, 0, 768, 48);
  ruler.ctx.fillStyle = "#d7d0ab";
  ruler.ctx.font = "15px monospace";
  for (let i = 0; i <= 70; i++) {
    const x = 14 + i * 10.5;
    ruler.ctx.fillRect(x, 0, 1, i % 5 ? 10 : 20);
    if (i % 10 === 0) ruler.ctx.fillText(String(i), x + 2, 38);
  }
  ruler.texture.needsUpdate = true;
  part(
    carriage,
    new THREE.PlaneGeometry(3.77, 0.16),
    ruler.material,
    [0, -0.105, 0.163],
  );
  // The carriage rack meshes with a pinion on the escapement shaft.
  const rackZ = -1.1,
    wheelX = 0.18,
    wheelY = 0.87;
  block(carriage, steel, [0, -0.38, rackZ + 1.32], [3.9, 0.055, 0.075], 0.006);
  for (let i = -20; i <= 20; i++)
    block(
      carriage,
      brass,
      [i * pitch, -0.423, rackZ + 1.32],
      [pitch * 0.45, 0.039, 0.066],
      0.004,
    );
  const escapement = new THREE.Group();
  escapement.position.set(wheelX, wheelY - 0.14, rackZ);
  root.add(escapement);
  const teeth = 12,
    wheelRadius = (pitch * teeth) / (2 * Math.PI);
  cylinder(escapement, brass, [0, 0, 0], wheelRadius - 0.008, 0.16, "z");
  for (let i = 0; i < teeth; i++) {
    const angle = (i * 2 * Math.PI) / teeth;
    const tooth = block(
      escapement,
      steel,
      [wheelRadius * Math.sin(angle), wheelRadius * Math.cos(angle), 0],
      [0.039, 0.053, 0.17],
      0.004,
    );
    tooth.rotation.z = -angle;
  }
  const springDrum = cylinder(
    root,
    brass,
    [-1.64, 0.57, -1.33],
    0.23,
    0.15,
    "z",
  );
  const winding: [number, number, number][] = [];
  for (let i = 0; i <= 90; i++) {
    const angle = (i * Math.PI) / 12,
      r = 0.03 + 0.0019 * i;
    winding.push([Math.cos(angle) * r, 0.084, Math.sin(angle) * r]);
  }
  tubing(springDrum, steel, winding, 0.009);
  const band = block(root, graphite, [0, 0.8, -1.33], [1, 0.018, 0.045], 0.004);
  function windBand() {
    const end = carriage.position.x + 1.79;
    band.scale.x = end + 1.64;
    band.position.x = (end - 1.64) / 2;
    springDrum.rotation.y = (homeX - carriage.position.x) / 0.23;
  }
  windBand();
  const rocker = new THREE.Group();
  root.add(rocker);
  rocker.position.set(wheelX + 0.29, wheelY - 0.24, rackZ);
  for (const dy of [0, 0.075])
    block(rocker, brass, [-0.08, dy, 0], [0.17, 0.026, 0.05], 0.003);
  const returnCoil: [number, number, number][] = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i * Math.PI) / 4;
    returnCoil.push([
      0.028 * Math.cos(a),
      -0.23 + i * 0.0035,
      0.028 * Math.sin(a),
    ]);
  }
  tubing(rocker, steel, returnCoil, 0.007);
  const universal = cylinder(root, brass, [0, 0.32, -0.79], 0.026, 2.48, "x");
  tubing(
    root,
    steel,
    [
      [0.91, 0.32, -0.79],
      [0.91, 0.46, -1.06],
      [wheelX + 0.29, wheelY - 0.24, rackZ],
    ],
    0.018,
  );
  const exterior = root.children.filter(
    (node) => node instanceof THREE.Mesh && node.material === housing,
  );
  const lines = [""];
  let shifted = false,
    activeBar = -1,
    strikeAge = 1;
  function drawPaper() {
    const { ctx, canvas, texture } = sheet;
    ctx.fillStyle = "#e4dfcf";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#122536";
    ctx.font = 'bold 33px "Courier New", monospace';
    const visible = lines.slice(-6);
    visible.forEach((line, row) =>
      [...line].forEach((letter, col) =>
        ctx.fillText(
          letter,
          (canvas.width - columns * advance) / 2 + col * advance,
          canvas.height - 3 - (visible.length - 1 - row) * 54,
        ),
      ),
    );
    texture.needsUpdate = true;
    status.value = lines.join("\n");
  }
  drawPaper();
  let pendingInk: string | null = null;
  function imprint() {
    if (pendingInk === null) return;
    if ([...lines[lines.length - 1]].length >= columns) lines.push("");
    lines[lines.length - 1] += pendingInk;
    pendingInk = null;
    drawPaper();
  }
  const shiftedDigits: Record<string, string> = {
    "1": "!",
    "2": "@",
    "3": "#",
    "4": "$",
    "5": "%",
    "6": "^",
    "7": "&",
    "8": "*",
    "9": "(",
    "0": ")",
    "-": "_",
    "'": '"',
    ";": ":",
    "/": "?",
    ",": "<",
    ".": ">",
  };
  function press(id: string, literal?: string) {
    imprint();
    keys.strike(id);
    const last = lines.length - 1;
    if (id === "shift") {
      shifted = !shifted;
      keyInk.get("shift")!.color.setHex(shifted ? 0x90b4ba : 0xffffff);
      status.value = shifted ? "Shift on" : "Shift off";
      return;
    }
    if (id === "return" || id === "enter") {
      lines.push("");
      platen.rotateY(Math.PI / 7);
    } else if (id === "tab") {
      const n = 4 - (lines[last].length % 4);
      for (let i = 0; i < n; i++) {
        if (lines[lines.length - 1].length >= columns) lines.push("");
        lines[lines.length - 1] += " ";
      }
    } else if (id === "backspace") {
      if (lines[last].length)
        lines[last] = [...lines[last]].slice(0, -1).join("");
      else if (last) lines.pop();
    } else {
      const letter =
        literal ??
        (id === "space"
          ? " "
          : shifted
            ? (shiftedDigits[id] ?? id)
            : id.toLowerCase());
      pendingInk = letter;
      shifted = false;
      keyInk.get("shift")!.color.setHex(0xffffff);
      if (id !== "space") {
        if (activeBar >= 0) {
          bars[activeBar].lever.quaternion.copy(bars[activeBar].rest);
          actions.get(keyOrder[activeBar])?.();
        }
        activeBar = Math.max(0, keyOrder.indexOf(id)) % bars.length;
        strikeAge = 0;
        return;
      }
      imprint();
      return;
    }
    drawPaper();
  }
  return {
    root,
    shell,
    inspect(open) {
      for (const part of exterior) part.visible = !open;
    },
    press,
    keyboard(event) {
      const key = event.key;
      if (key === "Enter") press("enter");
      else if (key === "Backspace") press("backspace");
      else if (key === " ") press("space");
      else if ([...key].length === 1) press(key.toUpperCase(), key);
      else return false;
      return true;
    },
    update(dt) {
      let changed = keys.update(dt);
      if (activeBar >= 0) {
        strikeAge = Math.min(1, strikeAge + dt / 0.22);
        const throwFraction =
          strikeAge < 0.25 ? strikeAge / 0.25 : ((1 - strikeAge) / 0.75) ** 2;
        ribbon.position.y = 0.075 * throwFraction;
        if (strikeAge >= 0.25 && pendingInk !== null) {
          imprint();
          spools.forEach((s) => (s.rotation.y += 0.075));
        }
        const bar = bars[activeBar];
        bar.lever.quaternion.slerpQuaternions(
          bar.rest,
          bar.contact,
          throwFraction,
        );
        universal.position.z = -0.79 - 0.045 * throwFraction;
        rocker.rotation.z = 0.22 * throwFraction;
        if (strikeAge === 1) activeBar = -1;
        changed = true;
      }
      if (changed) for (const pose of actions.values()) pose();
      const target = homeX - [...lines[lines.length - 1]].length * pitch;
      if (Math.abs(target - carriage.position.x) > 0.0005) {
        carriage.position.x = THREE.MathUtils.lerp(
          carriage.position.x,
          target,
          1 - Math.exp(-dt * 19),
        );
        windBand();
        escapement.rotation.z = (homeX - carriage.position.x) / wheelRadius;
        changed = true;
      }
      return changed;
    },
  };
}
