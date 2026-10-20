import { presets, type Preset, applyModelMaterial } from "./model-material";
import type { MeshPhysicalMaterial } from "three";

/** Uses the existing object material record, preserving object-only geometry fields. */
export function setupModelMaterialControls(
  material: MeshPhysicalMaterial,
  onChange: () => void = () => {},
) {
  const storageKey = "cyanotype-object-material-v1";
  let selected: Preset = "plastic";
  let values = {
    ...presets.plastic,
    transmission: 77,
    ior: 149,
    reflection: 0,
  };
  const specs = [
    ["transmission", "透光", 0, 100],
    ["roughness", "磨砂", 0, 100],
    ["ior", "折射率", 100, 200],
    ["thickness", "厚度", 0, 250],
    ["tint", "蓝色染色", 0, 100],
    ["reflection", "反光", 0, 200],
  ] as const;
  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (saved?.selected in presets) selected = saved.selected;
      for (const [key, , min, max] of specs)
        if (Number.isFinite(saved?.values?.[key]))
          values[key] = Math.max(min, Math.min(max, saved.values[key]));
    } catch {
      /* Use defaults. */
    }
  }
  function apply(persist = true) {
    for (const [key] of specs) {
      (document.getElementById(key) as HTMLInputElement).value = String(
        values[key],
      );
      document.getElementById(`${key}-value`)!.textContent =
        key === "ior" ? (values[key] / 100).toFixed(2) : `${values[key]}%`;
    }
    applyModelMaterial(material, values);
    onChange();
    document
      .querySelectorAll<HTMLButtonElement>("[data-material]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.material === selected)),
      );
    if (persist)
      try {
        const previous = JSON.parse(localStorage.getItem(storageKey) || "null");
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            selected,
            values: { ...previous?.values, ...values },
          }),
        );
      } catch {
        /* Optional persistence. */
      }
  }
  read();
  for (const [key, label, min, max] of specs) {
    document
      .getElementById("material-controls")!
      .insertAdjacentHTML(
        "beforeend",
        `<label for="${key}">${label}<output id="${key}-value"></output></label><input id="${key}" type="range" min="${min}" max="${max}">`,
      );
    document.getElementById(key)!.oninput = (e) => {
      values[key] = Number((e.target as HTMLInputElement).value);
      apply();
    };
  }
  document.querySelectorAll<HTMLButtonElement>("[data-material]").forEach(
    (b) =>
      (b.onclick = () => {
        selected = b.dataset.material as Preset;
        values = { ...presets[selected] };
        apply();
      }),
  );
  const sync = (event: StorageEvent) => {
    if (event.key === storageKey) {
      read();
      apply(false);
    }
  };
  window.addEventListener("storage", sync);
  apply(false);
  return {
    dispose() {
      window.removeEventListener("storage", sync);
    },
  };
}
