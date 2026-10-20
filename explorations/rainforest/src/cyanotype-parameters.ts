export interface CyanotypeParameters {
  cyanotype: boolean;
  halftone: boolean;
  dotSize: number;
  toneStrength: number;
  illumination: number;
  colorOffset: number;
  highlightGlow: number;
  modelOpacity: number;
  growth: number;
  speed: number;
  relief: number;
  wireframe: boolean;
}

export const parameterStorageKey = "cyanotype.parameters.v1";
export const defaultParameters: Readonly<CyanotypeParameters> = Object.freeze({
  cyanotype: true,
  halftone: true,
  dotSize: 5,
  toneStrength: 165,
  illumination: 150,
  colorOffset: 75,
  highlightGlow: 20,
  modelOpacity: 100,
  growth: 80.8,
  speed: 1,
  relief: 65,
  wireframe: false,
});

const limits = {
  dotSize: [3, 12],
  toneStrength: [0, 200],
  illumination: [0, 150],
  colorOffset: [0, 200],
  highlightGlow: [0, 150],
  modelOpacity: [0, 100],
  growth: [0, 100],
  speed: [0.25, 3],
  relief: [0, 180],
} as const;

export function parseParameters(value: string | null): CyanotypeParameters {
  const result = { ...defaultParameters };
  if (!value) return result;
  try {
    const data = JSON.parse(value);
    if (!data || typeof data !== "object" || Array.isArray(data)) return result;
    for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
      const [min, max] = limits[key];
      if (
        typeof data[key] === "number" &&
        Number.isFinite(data[key]) &&
        data[key] >= min &&
        data[key] <= max
      )
        result[key] = data[key];
    }
    for (const key of ["cyanotype", "halftone", "wireframe"] as const)
      if (typeof data[key] === "boolean") result[key] = data[key];
  } catch {
    // A damaged or older stored value must not prevent the scene from loading.
  }
  return result;
}

export function readParameters(): CyanotypeParameters {
  return parseParameters(localStorage.getItem(parameterStorageKey));
}

/** Merge only edited fields, so another page's unrelated edits are retained. */
export function saveParameters(patch: Partial<CyanotypeParameters>): void {
  localStorage.setItem(
    parameterStorageKey,
    JSON.stringify({ ...readParameters(), ...patch }),
  );
}
