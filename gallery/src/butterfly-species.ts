import * as THREE from "three";

export const butterflies = [
  { id: "morpho", name: "Blue morpho", latin: "Morpho peleides" },
  {
    id: "swallowtail",
    name: "Old World swallowtail",
    latin: "Papilio machaon",
  },
  { id: "monarch", name: "Monarch", latin: "Danaus plexippus" },
  { id: "peacock", name: "European peacock", latin: "Aglais io" },
  { id: "mormon", name: "Common Mormon (male)", latin: "Papilio polytes" },
  { id: "white", name: "Indian cabbage white", latin: "Pieris canidia" },
] as const;
export type ButterflyId = (typeof butterflies)[number]["id"];

// Stylized dorsal studies based on the six references in butterfly-art.html.
export function wingShape(id: ButterflyId, fore: boolean) {
  const s = new THREE.Shape();
  s.moveTo(0.1, fore ? 0.35 : 0.12);
  if (id === "swallowtail" || id === "mormon") {
    if (fore) {
      s.bezierCurveTo(0.6, 1.1, 1.9, 2.05, 2.55, 1.95);
      s.bezierCurveTo(2.4, 1.1, 2.05, 0.45, 1.65, 0.02);
      s.bezierCurveTo(0.9, -0.12, 0.3, 0, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.7, 0.3, 1.7, 0.15, 1.9, -0.15);
      s.bezierCurveTo(2.05, -0.6, 1.65, -0.95, 1.5, -1.16);
      s.lineTo(1.37, -2.05);
      s.quadraticCurveTo(1.17, -2.2, 1.13, -1.4);
      s.bezierCurveTo(0.5, -1.65, 0.15, -0.75, 0.1, 0.12);
    }
  } else if (id === "monarch") {
    if (fore) {
      s.bezierCurveTo(0.6, 1.15, 1.55, 2.1, 2.3, 2.05);
      s.bezierCurveTo(2.75, 1.35, 2.25, 0.45, 1.75, 0.02);
      s.bezierCurveTo(0.9, -0.1, 0.3, 0, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.7, 0.35, 1.65, 0.15, 1.9, -0.15);
      s.bezierCurveTo(2.05, -1.1, 1.3, -1.65, 0.7, -1.4);
      s.bezierCurveTo(0.25, -1.1, 0.12, -0.5, 0.1, 0.12);
    }
  } else if (id === "white") {
    if (fore) {
      s.bezierCurveTo(0.6, 1.1, 1.25, 1.65, 1.7, 1.4);
      s.bezierCurveTo(2.1, 0.95, 1.7, 0.2, 1.25, 0);
      s.bezierCurveTo(0.65, -0.1, 0.2, 0.05, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.6, 0.25, 1.35, 0.15, 1.5, -0.2);
      s.bezierCurveTo(1.8, -1.05, 0.95, -1.4, 0.5, -1.1);
      s.bezierCurveTo(0.2, -0.8, 0.12, -0.4, 0.1, 0.12);
    }
  } else if (fore) {
    s.bezierCurveTo(0.55, 0.9, 1.3, 1.72, 2.38, 1.62);
    s.bezierCurveTo(2.75, 1.4, 2.4, 0.48, 1.85, 0);
    s.bezierCurveTo(1.1, -0.18, 0.35, -0.02, 0.1, 0.35);
  } else {
    s.bezierCurveTo(0.6, 0.32, 1.6, 0.2, 1.94, -0.05);
    s.bezierCurveTo(2.12, -0.55, 1.75, -1.22, 1.13, -1.48);
    s.bezierCurveTo(0.45, -1.62, 0.14, -0.82, 0.1, 0.12);
  }
  const points = s.getPoints(80);
  points.pop();
  if (id === "peacock" || id === "swallowtail" || id === "mormon") {
    for (const p of points) {
      if (p.x > 0.7) {
        const wave = 0.045 * Math.sin(Math.atan2(p.y, p.x) * 28);
        p.x += wave;
        p.y += wave;
      }
      if (id === "peacock") {
        p.x *= 0.92;
        p.y *= 1.07;
      }
    }
  }
  return points;
}

export function wingColor(
  id: ButterflyId,
  fore: boolean,
  x: number,
  y: number,
  t: number,
  j: number,
) {
  const dark = 0x131c24;
  let color = 0x258dd0;
  if (id === "morpho") {
    const c = new THREE.Color(t > 0.88 ? dark : color);
    if (t <= 0.88)
      c.lerp(new THREE.Color(0x78d3ef), 0.3 + 0.23 * Math.sin(x * 3 + y * 4));
    if (t > 0.93 && j % 13 < 3) c.set(0xe4e1ca);
    return c;
  }
  if (id === "monarch") {
    color = t > 0.83 ? dark : 0xe38a24;
    if (t > 0.89 && j % 17 < 5) color = 0xfff0d0;
  } else if (id === "swallowtail") {
    color = 0xf1dc81;
    if (t > 0.78 || (fore && Math.sin(y * 10 + x * 4) > 0.65 && x < 1.65))
      color = dark;
    if (!fore && t > 0.78 && t < 0.9) color = 0x397cb3;
    if (!fore && Math.hypot((x - 0.6) / 0.18, (y + 1.05) / 0.22) < 1)
      color = 0xd84b30;
    if (t > 0.92 && j % 18 < 8 && y > -1.5) color = 0xf1dc81;
  } else if (id === "mormon") {
    color = dark;
    if (!fore && y < -0.28 && y > -0.64 && x > 0.35 && x < 1.85)
      color = 0xf0e9c9;
    if (!fore && t > 0.84 && t < 0.94 && j % 20 < 6 && y > -1.4)
      color = 0xd07561;
  } else if (id === "white") {
    color = 0xf4f0d7;
    if (fore && x > 1.35 && y > 0.75) color = dark;
    if (
      fore &&
      (Math.hypot(x - 1.02, y - 0.48) < 0.13 ||
        Math.hypot(x - 0.72, y - 0.13) < 0.1)
    )
      color = dark;
    if (!fore && t > 0.9 && j % 24 < 5) color = 0x566150;
  } else if (id === "peacock") {
    color = t > 0.85 ? 0x49352e : 0xa93624;
    const eye = fore
      ? Math.hypot((x - 1.8) / 0.38, (y - 1.12) / 0.35)
      : Math.hypot((x - 1.22) / 0.38, (y + 0.82) / 0.36);
    if (eye < 1.25) color = 0xe6cc7f;
    if (eye < 1) color = dark;
    if (eye < 0.65) color = 0x4f8fc1;
    if (eye < 0.34) color = 0x0c182b;
    if (fore && x < 1.65 && y > 1.0 && Math.sin(y * 22) > 0.35) color = dark;
  }
  return new THREE.Color(color);
}
