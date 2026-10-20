import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
export function setupModelLighting(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  ambient: THREE.Light,
  keyLight: THREE.DirectionalLight,
  rim: THREE.DirectionalLight,
  onChange: () => void = () => {},
) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  const diffuseEnvironment = pmrem.fromScene(room, 0.6);
  scene.environment = environment.texture;
  room.dispose();
  pmrem.dispose();
  const hemisphere = new THREE.HemisphereLight(0xe5f4ff, 0x507893, 0);
  scene.add(hemisphere);
  const lightingDefaults = {
    main: 145,
    fill: 67,
    environment: 100,
    azimuth: 42,
    elevation: 45,
  };
  let lighting = { ...lightingDefaults };
  let lightMode: "directional" | "diffuse" = "diffuse";
  function readLighting() {
    try {
      const saved = JSON.parse(
        localStorage.getItem("cyanotype-object-lighting-v1") || "null",
      );
      if (saved?.mode === "diffuse" || saved?.mode === "directional")
        lightMode = saved.mode;
      for (const key of Object.keys(lighting) as (keyof typeof lighting)[]) {
        if (Number.isFinite(saved?.values?.[key]))
          lighting[key] = saved.values[key];
      }
    } catch {
      /* Fall back to the original lighting. */
    }
  }
  readLighting();
  let picturePower = 1.5;
  function applyLighting() {
    const soft = lightMode === "diffuse";
    keyLight.intensity = soft ? 0 : ((3 * lighting.main) / 100) * picturePower;
    rim.intensity = soft ? 0 : ((1.8 * lighting.fill) / 100) * picturePower;
    ambient.intensity = soft
      ? 0
      : ((1.3 * lighting.environment) / 100) * picturePower;
    hemisphere.intensity = soft
      ? ((2.5 * lighting.fill) / 100) * picturePower
      : 0;
    scene.environment = soft ? diffuseEnvironment.texture : environment.texture;
    scene.environmentIntensity = (lighting.environment / 100) * picturePower;
    // In diffuse mode the broad environment supplies the main light.
    if (soft) scene.environmentIntensity *= lighting.main / 100;
    const azimuth = THREE.MathUtils.degToRad(lighting.azimuth);
    const elevation = THREE.MathUtils.degToRad(lighting.elevation);
    keyLight.position.set(
      5 * Math.sin(azimuth) * Math.cos(elevation),
      5 * Math.sin(elevation),
      5 * Math.cos(azimuth) * Math.cos(elevation),
    );
    scene.environmentRotation.set(0, azimuth, 0);
    document
      .querySelectorAll<HTMLButtonElement>("[data-light-mode]")
      .forEach((button) =>
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.lightMode === lightMode),
        ),
      );
    const heightInput = document.getElementById(
      "light-elevation",
    ) as HTMLInputElement | null;
    if (heightInput) heightInput.disabled = soft;
    onChange();
  }
  const lightSpecs: [keyof typeof lighting, string, number, number, string][] =
    [
      ["main", "主光", 0, 200, "%"],
      ["fill", "补光", 0, 200, "%"],
      ["environment", "环境照明", 0, 200, "%"],
      ["azimuth", "光源方向", -180, 180, "°"],
      ["elevation", "主光高度", 0, 90, "°"],
    ];
  function syncLighting(persist = true) {
    for (const [key, , min, max, suffix] of lightSpecs) {
      lighting[key] = THREE.MathUtils.clamp(lighting[key], min, max);
      (document.getElementById(`light-${key}`) as HTMLInputElement).value =
        String(lighting[key]);
      document.getElementById(`light-${key}-value`)!.textContent =
        `${lighting[key]}${suffix}`;
    }
    applyLighting();
    if (persist)
      try {
        localStorage.setItem(
          "cyanotype-object-lighting-v1",
          JSON.stringify({ mode: lightMode, values: lighting }),
        );
      } catch {
        /* Optional persistence. */
      }
  }
  for (const [key, label, min, max] of lightSpecs) {
    document
      .getElementById("lighting-controls")!
      .insertAdjacentHTML(
        "beforeend",
        `<label for="light-${key}">${label}<output id="light-${key}-value"></output></label><input id="light-${key}" type="range" min="${min}" max="${max}">`,
      );
    document.getElementById(`light-${key}`)!.oninput = (event) => {
      lighting[key] = Number((event.target as HTMLInputElement).value);
      syncLighting();
    };
  }
  document.querySelectorAll<HTMLButtonElement>("[data-light-mode]").forEach(
    (button) =>
      (button.onclick = () => {
        lightMode = button.dataset.lightMode as typeof lightMode;
        syncLighting();
      }),
  );
  document.getElementById("reset-lighting")!.onclick = () => {
    lighting = { ...lightingDefaults };
    syncLighting();
  };
  syncLighting();

  const sync = (event: StorageEvent) => {
    if (event.key !== "cyanotype-object-lighting-v1") return;
    lighting = { ...lightingDefaults };
    lightMode = "diffuse";
    readLighting();
    syncLighting(false);
  };
  window.addEventListener("storage", sync);
  return {
    setPower(power: number) {
      picturePower = power;
      applyLighting();
    },
    dispose() {
      window.removeEventListener("storage", sync);
      environment.dispose();
      diffuseEnvironment.dispose();
    },
  };
}
