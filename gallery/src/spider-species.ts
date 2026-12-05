import * as THREE from "three";

export const spiders = [
  {
    id: "clavata",
    name: "Joro spider (female)",
    latin: "Trichonephila clavata",
  },
  {
    id: "plumipes",
    name: "Australian golden orb-weaver",
    latin: "Trichonephila plumipes",
  },
  {
    id: "argiope",
    name: "St Andrew's cross spider",
    latin: "Argiope keyserlingi",
  },
  {
    id: "spiny",
    name: "Spiny-backed orb-weaver",
    latin: "Gasteracantha cancriformis",
  },
  { id: "peacock", name: "Peacock spider (male)", latin: "Maratus volans" },
  { id: "araneus", name: "Humped orb-weaver", latin: "Araneus ventricosus" },
] as const;
export type SpiderId = (typeof spiders)[number]["id"];
type Primitives = {
  oval: (
    p: number[],
    scale: number[],
    color: THREE.ColorRepresentation,
  ) => THREE.BufferGeometry;
  tube: (
    points: THREE.Vector3[],
    radius: number,
    color: THREE.ColorRepresentation,
  ) => THREE.BufferGeometry;
  add: (
    g: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
  ) => THREE.BufferGeometry;
};

/** Stylized proportion and dorsal-pattern studies from spider-art.html. */
export function buildSpider(
  id: SpiderId,
  pose: number,
  { oval, tube, add }: Primitives,
  includeLegs = true,
) {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const jumper = id === "peacock",
    spiny = id === "spiny";
  const size: Record<SpiderId, number[]> = {
    clavata: [0.35, 0.82, 0.3],
    plumipes: [0.43, 0.74, 0.34],
    argiope: [0.59, 0.76, 0.36],
    spiny: [1.02, 0.52, 0.22],
    peacock: [0.69, 0.7, 0.17],
    araneus: [0.78, 0.88, 0.65],
  };
  const scale = size[id];
  const abdomen = oval([0, 0.53, 0.13], scale, 0xe8ce50);
  const p = abdomen.getAttribute("position"),
    c = abdomen.getAttribute("color");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / scale[0],
      y = (p.getY(i) - 0.53) / scale[1],
      z = p.getZ(i);
    let col = 0xead667;
    if (id === "clavata")
      col =
        Math.sin(p.getY(i) * 24 + p.getX(i) * 4) > 0.3 ? 0x263037 : 0xead667;
    if (id === "plumipes") {
      col = 0x9d9563;
      if (Math.abs(x) > 0.55) col = 0xe2cf80;
      if (Math.sin(y * 15) > 0.5 && Math.abs(x) < 0.5) col = 0x403b2c;
    }
    if (id === "argiope") {
      col = Math.sin(y * 16) > 0.05 ? 0xede5b8 : 0x382c28;
      if (y > 0.7 || y < -0.7) col = 0xb79555;
    }
    if (spiny) {
      const band = Math.abs(y - 0.22 * Math.cos(3.8 * x));
      col = band < 0.45 ? 0xdf392c : 0xeee3ba;
      for (const [sx, sy] of [
        [-0.65, 0.4],
        [0, 0.55],
        [0.65, 0.4],
        [-0.5, -0.1],
        [0.5, -0.1],
        [-0.65, -0.55],
        [0, -0.45],
        [0.65, -0.55],
      ]) {
        if (Math.hypot((x - sx) / 0.12, (y - sy) / 0.18) < 1) col = 0x23282b;
      }
    }
    if (jumper) {
      col = 0x227eac;
      if (Math.sin(x * 12 + y * 3) > 0.35) col = 0xc45532;
      if (Math.abs(x) > 0.83 || Math.abs(y) > 0.9) col = 0xdbd3ad;
      if (Math.abs(x) < 0.14) col = 0x113b5d;
    }
    if (id === "araneus") {
      col = 0xa18b6a;
      const edge = 0.45 + 0.13 * Math.cos(y * 14);
      if (Math.abs(x) < edge) col = 0x4d4235;
      if (Math.abs(Math.abs(x) - edge) < 0.07) col = 0xe0d2af;
      if (Math.abs(x) < 0.12 && y > 0.15) col = 0xd2c2a1;
    }
    if (id === "clavata" && z < 0 && y > 0 && Math.abs(x) < 0.65)
      col = 0xb74737;
    const color = new THREE.Color(col);
    c.setXYZ(i, color.r, color.g, color.b);
  }
  if (spiny) {
    // Three paired tapered spines, six in total, around the broad abdominal shield.
    for (const side of [-1, 1])
      for (const [sx, sy, ex, ey] of [
        [0.65, 0.85, 1.04, 1.43],
        [0.9, 0.53, 1.6, 0.5],
        [0.65, 0.2, 1.12, -0.38],
      ]) {
        const a = v(side * sx, sy, 0.14),
          b = v(side * ex, ey, 0.22),
          direction = b.clone().sub(a);
        const cone = new THREE.ConeGeometry(0.14, direction.length(), 16);
        cone.applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(
            v(0, 1, 0),
            direction.clone().normalize(),
          ),
        );
        cone.translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
        add(cone, 0xb9402d);
      }
  }
  // Narrow pedicel joins the abdominal shield to the cephalothorax.
  oval([0, -0.1, 0.1], [0.085, 0.24, 0.09], 0x756957);
  oval(
    [0, -0.44, 0.1],
    jumper ? [0.4, 0.38, 0.3] : [0.25, 0.3, 0.2],
    jumper ? 0x8b7560 : 0x9eaaa0,
  );
  oval(
    [0, -0.68, 0.12],
    jumper ? [0.32, 0.19, 0.24] : [0.18, 0.14, 0.16],
    0x35322c,
  );
  const legScale = spiny ? 0.56 : jumper ? 0.57 : id === "araneus" ? 0.72 : 1;
  const thickness = jumper
    ? 0.065
    : id === "araneus"
      ? 0.058
      : spiny
        ? 0.045
        : 0.036;
  for (const side of [-1, 1]) {
    if (includeLegs)
      for (let i = 0; i < 4; i++) {
        const spread = pose / 100;
        let ky = [1.6, 0.65, -1, -1.55][i],
          ey = [2.6, 1.05, -1.8, -2.6][i];
        let kx = 1 + (i < 2 ? 0.2 : 0) + spread * 0.35,
          ex = [2, 2.25, 1.9, 1.25][i] + spread * 0.5;
        if (id === "argiope") {
          ky = [1.45, 1.25, -1.3, -1.5][i];
          ey = [2.5, 2.25, -2.3, -2.55][i];
          ex = [1.9, 2.15, 2.1, 1.85][i] + spread * 0.4;
        }
        if (jumper && i === 2) {
          kx = 1.45;
          ky = 0.65 + spread;
          ex = 1.8;
          ey = 2.4 + spread;
        }
        const start = v(side * (jumper ? 0.3 : 0.18), -0.35 - i * 0.11, 0.1);
        const knee = v(side * kx * legScale, ky * legScale, 0.28);
        const end = v(side * ex * legScale, ey * legScale, -0.18);
        const bend = knee.clone().lerp(end, 0.55);
        bend.z = 0.12;
        const points = [start, knee, bend, end];
        for (let j = 0; j < 3; j++) {
          const a = points[j],
            b = points[j + 1],
            radius = thickness * (1 - j * 0.2);
          tube([a, a.clone().lerp(b, 0.5), b], radius, 0x292a27);
          const bandA = a.clone().lerp(b, 0.58),
            bandB = a.clone().lerp(b, 0.72);
          tube(
            [bandA, bandA.clone().lerp(bandB, 0.5), bandB],
            radius * 1.08,
            id === "clavata" ? 0xe4c953 : 0xcdbb92,
          );
        }
        if (id === "plumipes" && i < 3) {
          // Compact dark tibial brushes distinguish this long-legged study.
          const brush = knee.clone().lerp(end, 0.28);
          oval(brush.toArray(), [0.09, 0.16, 0.09], 0x242520);
        }
        oval(
          knee.toArray(),
          [thickness * 1.5, thickness * 1.5, thickness * 1.5],
          0x38332a,
        );
      }
    tube(
      [
        v(side * 0.1, -0.72, 0.1),
        v(side * 0.23, -0.91, 0.19),
        v(side * 0.13, -1.02, 0.18),
      ],
      jumper ? 0.065 : 0.035,
      0xb8a78c,
    );
    for (let i = 0; i < 4; i++) {
      const big = jumper && i === 0;
      oval(
        [
          side * (0.055 + i * 0.065),
          -0.76 + (i > 1 ? 0.1 : 0),
          jumper ? 0.31 : 0.23,
        ],
        big ? [0.085, 0.085, 0.065] : [0.023, 0.025, 0.02],
        0x10191c,
      );
    }
  }
}
