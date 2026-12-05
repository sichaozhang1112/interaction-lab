import * as T from "three";
import { silkColors } from "./orb-weaver";

// The folded prey gives the package a fuller shoulder and a tapered, off-center tip.
function surface(height: number, angle: number, layer: number) {
  const section = Math.sqrt(Math.max(0, 1 - height * height));
  const radius =
    section *
      (0.17 - 0.033 * height) *
      (1 + 0.075 * Math.cos(3 * angle + height * 2)) +
    layer * section;
  return new T.Vector3(
    0.035 * height * height + radius * Math.cos(angle),
    0.42 * height,
    radius * 0.79 * Math.sin(angle),
  );
}
export function createSilkParcel() {
  const group = new T.Group();
  const skin = new T.SphereGeometry(1, 24, 20);
  const pos = skin.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const p = surface(pos.getY(i), Math.atan2(pos.getZ(i), pos.getX(i)), 0);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  skin.computeVertexNormals();
  const veil = new T.MeshStandardMaterial({
    color: silkColors.frame,
    roughness: 0.88,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  group.add(new T.Mesh(skin, veil));
  const positions: number[] = [],
    colors: number[] = [];
  const count = 1400;
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    // First bind the wings across the middle. Successive passes cross the
    // earlier loops and extend to the ends instead of forming a uniform coil.
    const spread = 0.36 + 0.62 * Math.min(1, u * 2.5);
    const h = spread * Math.sin(2 * Math.PI * (u * 3.4 + 0.18 * u * u));
    const angle = 2 * Math.PI * (29 * u + 2 * u * u) + 0.19 * Math.sin(61 * u);
    surface(h, angle, 0.004 + u * 0.009).toArray(positions, positions.length);
    new T.Color(i % 53 < 12 ? silkColors.frame : silkColors.capture).toArray(
      colors,
      colors.length,
    );
  }
  const strands = new T.BufferGeometry();
  const thread = new T.Float32BufferAttribute(positions, 3);
  strands.setAttribute("position", thread);
  strands.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const coil = new T.Line(
    strands,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.83,
    }),
  );
  coil.renderOrder = 1;
  group.add(coil);
  const tip = new T.Vector3();
  function wind(u: number) {
    const end = Math.floor(T.MathUtils.clamp(u, 0, 1) * count);
    strands.setDrawRange(0, end + 1);
    veil.opacity = 0.78 * T.MathUtils.smoothstep(u, 0.18, 0.98);
    return tip.fromBufferAttribute(thread, end);
  }
  wind(0);
  return { group, wind };
}
