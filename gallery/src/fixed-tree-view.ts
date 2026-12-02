export interface FixedTreeView {
  camera: [number, number, number];
  target: [number, number, number];
  fov: number;
  aspect: number;
  growth: number;
  relief: number;
  dotSize: number;
  cyanotype: boolean;
  halftone: boolean;
  wireframe: boolean;
  picture?: {
    toneStrength: number;
    illumination: number;
    colorOffset: number;
    highlightGlow: number;
    modelOpacity: number;
  };
  treeSpeed?: number;
}

// Parameters read from the user's live view on 2026-10-18.
// Camera reconstructed from its 773 × 827 screenshot with user approval.
export const fixedTreeView: FixedTreeView = {
  camera: [-4.440344, 0.737963, 10.702954],
  target: [-1.2, 2.8, 0],
  fov: 45,
  aspect: 773 / 827,
  growth: 80.8,
  relief: 65,
  dotSize: 5,
  cyanotype: true,
  halftone: true,
  wireframe: false,
};

export function readFixedView(hash: string): FixedTreeView {
  if (!hash) return fixedTreeView;
  const candidate = JSON.parse(
    decodeURIComponent(hash.slice(1)),
  ) as FixedTreeView;
  const vector = (v: unknown): v is [number, number, number] =>
    Array.isArray(v) &&
    v.length === 3 &&
    v.every(
      (n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 300,
    );
  const within = (n: unknown, min: number, max: number) =>
    typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
  if (
    !candidate ||
    typeof candidate !== "object" ||
    Array.isArray(candidate) ||
    !vector(candidate.camera) ||
    !vector(candidate.target) ||
    candidate.camera.every((n, i) => n === candidate.target[i]) ||
    !within(candidate.fov, 10, 100) ||
    !within(candidate.aspect, 0.2, 5) ||
    !within(candidate.growth, 0, 100) ||
    !within(candidate.relief, 0, 180) ||
    !within(candidate.dotSize, 3, 12) ||
    [candidate.cyanotype, candidate.halftone, candidate.wireframe].some(
      (v) => typeof v !== "boolean",
    ) ||
    (candidate.treeSpeed !== undefined &&
      !within(candidate.treeSpeed, 0.25, 3)) ||
    (candidate.picture !== undefined &&
      (!candidate.picture ||
        typeof candidate.picture !== "object" ||
        Array.isArray(candidate.picture) ||
        !within(candidate.picture.toneStrength, 0, 200) ||
        !within(candidate.picture.illumination, 0, 150) ||
        !within(candidate.picture.colorOffset, 0, 200) ||
        !within(candidate.picture.highlightGlow, 0, 150) ||
        !within(candidate.picture.modelOpacity, 0, 100)))
  ) {
    throw new Error("Invalid fixed tree view");
  }
  return candidate;
}
