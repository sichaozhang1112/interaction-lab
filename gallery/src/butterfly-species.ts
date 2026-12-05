import * as THREE from "three";

export const butterflies = [
  {
    id: "morpho",
    name: "Blue morpho",
    latin: "Morpho peleides",
    scale: 1.15,
  },
  {
    id: "swallowtail",
    name: "Old World swallowtail",
    latin: "Papilio machaon",
    scale: 1.12,
  },
  {
    id: "monarch",
    name: "Monarch",
    latin: "Danaus plexippus",
    scale: 1.06,
  },
  {
    id: "peacock",
    name: "European peacock",
    latin: "Aglais io",
    scale: 1.0,
  },
  {
    id: "mormon",
    name: "Common Mormon (male)",
    latin: "Papilio polytes",
    scale: 1.08,
  },
  {
    id: "white",
    name: "Indian cabbage white",
    latin: "Pieris canidia",
    scale: 0.86,
  },
  {
    id: "ulysses",
    name: "Blue Mountain swallowtail",
    latin: "Papilio ulysses",
    scale: 1.18,
  },
  {
    id: "birdwing",
    name: "Cairns birdwing",
    latin: "Ornithoptera priamus",
    scale: 1.24,
  },
  {
    id: "sulphur",
    name: "Orange-barred sulphur",
    latin: "Phoebis philea",
    scale: 0.96,
  },
  {
    id: "longwing",
    name: "Postman longwing",
    latin: "Heliconius melpomene",
    scale: 1.04,
  },
  {
    id: "admiral",
    name: "Red admiral",
    latin: "Vanessa atalanta",
    scale: 0.98,
  },
  {
    id: "jezebel",
    name: "Common Jezebel",
    latin: "Delias eucharis",
    scale: 0.94,
  },
] as const;
export type ButterflyId = (typeof butterflies)[number]["id"];

// Stylized dorsal studies covering varied wing silhouettes and vivid natural markings.
export function wingShape(id: ButterflyId, fore: boolean) {
  const s = new THREE.Shape();
  s.moveTo(0.1, fore ? 0.35 : 0.12);
  if (id === "swallowtail" || id === "mormon" || id === "ulysses") {
    const reach = id === "ulysses" ? 2.66 : 2.55;
    const tipY = id === "ulysses" ? 2.04 : 1.95;
    const tailY = id === "ulysses" ? -2.18 : -2.05;
    if (fore) {
      s.bezierCurveTo(0.6, 1.12, 1.92, tipY + 0.1, reach, tipY);
      s.bezierCurveTo(reach - 0.14, 1.1, 2.05, 0.45, 1.65, 0.02);
      s.bezierCurveTo(0.9, -0.12, 0.3, 0, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.7, 0.3, 1.72, 0.15, 1.92, -0.15);
      s.bezierCurveTo(2.05, -0.6, 1.65, -0.95, 1.5, -1.16);
      s.lineTo(1.36, tailY);
      s.quadraticCurveTo(1.16, tailY - 0.14, 1.13, -1.4);
      s.bezierCurveTo(0.5, -1.65, 0.15, -0.75, 0.1, 0.12);
    }
  } else if (id === "birdwing") {
    if (fore) {
      s.bezierCurveTo(0.7, 1.15, 2.0, 1.98, 2.94, 1.84);
      s.bezierCurveTo(2.74, 1.1, 2.32, 0.44, 1.82, 0.04);
      s.bezierCurveTo(1.05, -0.08, 0.34, 0.02, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.68, 0.28, 1.58, 0.12, 1.84, -0.18);
      s.bezierCurveTo(1.94, -0.82, 1.48, -1.5, 0.9, -1.46);
      s.bezierCurveTo(0.36, -1.36, 0.15, -0.66, 0.1, 0.12);
    }
  } else if (id === "longwing") {
    if (fore) {
      s.bezierCurveTo(0.7, 0.96, 1.95, 1.42, 2.72, 1.18);
      s.bezierCurveTo(2.78, 0.72, 2.24, 0.24, 1.64, 0.08);
      s.bezierCurveTo(0.95, -0.02, 0.32, 0.08, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.62, 0.26, 1.44, 0.14, 1.72, -0.14);
      s.bezierCurveTo(1.86, -0.72, 1.24, -1.16, 0.68, -1.04);
      s.bezierCurveTo(0.28, -0.9, 0.14, -0.44, 0.1, 0.12);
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
  } else if (id === "sulphur") {
    if (fore) {
      s.bezierCurveTo(0.6, 1.18, 1.52, 1.92, 2.18, 1.76);
      s.bezierCurveTo(2.38, 1.12, 1.98, 0.36, 1.54, -0.02);
      s.bezierCurveTo(0.84, -0.12, 0.28, 0.02, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.66, 0.34, 1.55, 0.18, 1.82, -0.16);
      s.bezierCurveTo(1.98, -0.92, 1.34, -1.52, 0.68, -1.32);
      s.bezierCurveTo(0.26, -1.08, 0.13, -0.48, 0.1, 0.12);
    }
  } else if (id === "admiral") {
    if (fore) {
      s.bezierCurveTo(0.6, 1.08, 1.48, 1.86, 2.36, 1.7);
      s.bezierCurveTo(2.44, 1.16, 2.04, 0.48, 1.66, 0.02);
      s.bezierCurveTo(0.94, -0.14, 0.32, 0, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.64, 0.3, 1.54, 0.16, 1.84, -0.12);
      s.bezierCurveTo(1.96, -0.76, 1.44, -1.42, 0.86, -1.4);
      s.bezierCurveTo(0.32, -1.24, 0.14, -0.62, 0.1, 0.12);
    }
  } else if (id === "jezebel") {
    if (fore) {
      s.bezierCurveTo(0.58, 1.04, 1.42, 1.74, 2.14, 1.58);
      s.bezierCurveTo(2.32, 0.96, 1.88, 0.32, 1.46, 0.02);
      s.bezierCurveTo(0.82, -0.08, 0.26, 0.04, 0.1, 0.35);
    } else {
      s.bezierCurveTo(0.62, 0.28, 1.48, 0.14, 1.74, -0.18);
      s.bezierCurveTo(1.88, -0.96, 1.24, -1.46, 0.66, -1.28);
      s.bezierCurveTo(0.24, -1.0, 0.12, -0.44, 0.1, 0.12);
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
  if (
    id === "peacock" ||
    id === "swallowtail" ||
    id === "mormon" ||
    id === "ulysses" ||
    id === "admiral" ||
    id === "birdwing"
  ) {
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
  const dark = 0x131c26;
  let color = 0x1b9cf0;
  if (id === "morpho") {
    const c = new THREE.Color(t > 0.86 ? dark : color);
    if (t <= 0.86)
      c.lerp(
        new THREE.Color(0x7beeff),
        0.34 + 0.28 * Math.sin(x * 3.1 + y * 4.2),
      );
    if (t > 0.92 && j % 13 < 4) c.set(0xf7f4dc);
    return c;
  }
  if (id === "monarch") {
    const c = new THREE.Color(t > 0.83 ? dark : 0xff8218);
    if (t <= 0.83) {
      c.lerp(new THREE.Color(0xffb42e), Math.max(0, 0.45 - t * 0.45));
      if (
        Math.abs(Math.sin(Math.atan2(y - (fore ? 0.3 : -0.1), x) * 14)) > 0.92
      )
        c.lerp(new THREE.Color(dark), 0.75);
    }
    if (t > 0.89 && j % 16 < 5) c.set(0xfff7e2);
    return c;
  }
  if (id === "swallowtail") {
    color = 0xffe44d;
    if (t > 0.78 || (fore && Math.sin(y * 10 + x * 4) > 0.65 && x < 1.65))
      color = dark;
    if (!fore && t > 0.76 && t < 0.9) color = 0x3ba2f5;
    if (!fore && Math.hypot((x - 0.6) / 0.2, (y + 1.05) / 0.24) < 1)
      color = 0xf24629;
    if (t > 0.91 && j % 16 < 7 && y > -1.55) color = 0xffe44d;
  } else if (id === "mormon") {
    color = 0x182330;
    if (!fore && y < -0.22 && y > -0.7 && x > 0.3 && x < 1.9) color = 0xfff1ba;
    if (!fore && t > 0.82 && t < 0.95 && j % 18 < 7 && y > -1.45)
      color = 0xf26754;
    if (fore && t > 0.88 && j % 14 < 4) color = 0xefe3ba;
  } else if (id === "white") {
    const c = new THREE.Color(0xfffbe6);
    if (t < 0.42) c.lerp(new THREE.Color(0xf8ef9e), (0.42 - t) * 1.1);
    if (fore && x > 1.32 && y > 0.72) c.set(dark);
    if (
      fore &&
      (Math.hypot(x - 1.02, y - 0.48) < 0.14 ||
        Math.hypot(x - 0.72, y - 0.13) < 0.11)
    )
      c.set(dark);
    if (!fore && t > 0.9 && j % 20 < 5) c.set(0x526150);
    return c;
  } else if (id === "peacock") {
    color = t > 0.84 ? 0x4d2d28 : 0xde3428;
    const eye = fore
      ? Math.hypot((x - 1.76) / 0.42, (y - 1.1) / 0.38)
      : Math.hypot((x - 1.2) / 0.42, (y + 0.8) / 0.38);
    if (eye < 1.25) color = 0xfce17a;
    if (eye < 0.98) color = dark;
    if (eye < 0.66) color = 0x49a8f5;
    if (eye < 0.34) color = 0x0c182b;
    if (fore && x < 1.65 && y > 1.0 && Math.sin(y * 22) > 0.35) color = dark;
  } else if (id === "ulysses") {
    const c = new THREE.Color(t > 0.68 ? 0x101722 : 0x059cf5);
    if (t <= 0.68)
      c.lerp(
        new THREE.Color(0x45e0ff),
        0.35 + 0.3 * Math.cos(x * 2.6 - y * 3.1),
      );
    return c;
  } else if (id === "birdwing") {
    const c = new THREE.Color(0x111f1a);
    if (fore) {
      const upperBand = y > 0.48 * x + 0.12 && t < 0.88;
      const lowerBand = y < 0.16 * x + 0.2 && x > 0.35 && t < 0.84;
      if (upperBand || lowerBand) {
        c.set(0x22e072).lerp(
          new THREE.Color(0x6dfca0),
          0.25 + 0.25 * Math.sin(x * 3.2),
        );
      }
    } else {
      if (t < 0.8) {
        c.set(0x28e476).lerp(new THREE.Color(0x64f796), 0.3 * (1 - t));
      }
      if (t > 0.42 && t < 0.72 && j % 16 < 5) c.set(0xffd23f);
    }
    return c;
  } else if (id === "sulphur") {
    const c = new THREE.Color(0xffee3b);
    if (fore) {
      const band = Math.exp(
        -(((x - 1.2) / 0.55) ** 2 + ((y - 0.8) / 0.48) ** 2),
      );
      c.lerp(new THREE.Color(0xff841c), Math.min(1, band * 1.15));
      if (t > 0.9 && x > 1.65 && y > 0.85) c.set(0x3a2a1e);
    } else {
      if (t > 0.55) {
        c.lerp(new THREE.Color(0xff8c1f), Math.min(1, (t - 0.55) * 2.2));
      }
    }
    return c;
  } else if (id === "longwing") {
    color = 0x1d1726;
    if (fore) {
      const slash = Math.abs(x * 0.62 + y * 0.78 - 1.24);
      if (slash < 0.34 && x > 0.65 && x < 2.25) color = 0xff2e66;
      else if (slash < 0.42 && x > 0.75 && x < 2.15) color = 0xff5a7a;
    } else if (y < -0.22 && y > -0.68 && x > 0.24 && x < 1.52) {
      color = 0xffe44d;
    }
  } else if (id === "admiral") {
    color = 0x1c1a24;
    if (fore) {
      const band = Math.abs(x * 0.72 + y * 0.68 - 1.12);
      if (band < 0.27 && t < 0.94) color = 0xff3d2e;
      if (
        (x > 1.6 && y > 1.05 && t < 0.88) ||
        Math.hypot(x - 1.98, y - 1.38) < 0.22
      )
        color = 0xffffff;
    } else {
      if (t > 0.66 && t < 0.94) color = 0xff3d2e;
      if (t > 0.82 && j % 18 < 4 && y < -0.75) color = 0x4bb6ff;
    }
  } else if (id === "jezebel") {
    const c = new THREE.Color(0xfff9e2);
    if (!fore && t < 0.66) c.lerp(new THREE.Color(0xffe047), 0.75 * (1 - t));
    if (fore && t < 0.45) c.lerp(new THREE.Color(0xffe96b), 0.5 * (1 - t));
    if (t > 0.78) c.set(0x1f252e);
    if (t > 0.8 && t < 0.96 && j % 13 < 7) c.set(0xf23838);
    return c;
  }
  return new THREE.Color(color);
}
