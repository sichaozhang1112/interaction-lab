import type { Light } from "three";
import type { TreePrint } from "./tree-print";
import { setActionIcon } from "./exploration-ui";
import {
  type CyanotypeParameters,
  defaultParameters,
  parameterStorageKey,
  parseParameters,
  readParameters,
  saveParameters,
} from "./cyanotype-parameters";

type ParameterKey = keyof CyanotypeParameters;
type Change = ParameterKey | "reset";
interface Options {
  closeId: string;
  onChange: (state: CyanotypeParameters, key: Change) => void;
  tree?: boolean;
  onToggleGrowth?: () => void;
  onReplay?: () => void;
}

const ranges = [
  ["dotSize", "dot-size", "dot-size-value", "网点大小", 3, 12, 1, " px"],
  ["toneStrength", "tone-strength", "tone-value", "灰度与高光", 0, 200, 1, "%"],
  ["illumination", "light-strength", "light-value", "整体光照", 0, 150, 1, "%"],
  ["colorOffset", "color-offset", "color-value", "色彩偏移", 0, 200, 1, "%"],
  ["highlightGlow", "highlight-glow", "glow-value", "高光光晕", 0, 150, 1, "%"],
  [
    "modelOpacity",
    "model-opacity",
    "opacity-value",
    "模型投影不透明度",
    0,
    100,
    1,
    "%",
  ],
  ["growth", "growth", "growth-value", "生长进度", 0, 100, 0.1, "%"],
  ["speed", "speed", "speed-value", "生长速度", 0.25, 3, 0.25, "×"],
  ["relief", "relief", "relief-value", "树皮凹凸", 0, 180, 1, "%"],
] as const;
const switches = [
  ["cyanotype", "cyanotype-filter", "蓝晒"],
  ["halftone", "halftone-filter", "半调"],
  ["wireframe", "wireframe", "线框"],
] as const;
const pictureKeys = new Set<Change>([
  "cyanotype",
  "halftone",
  "dotSize",
  "toneStrength",
  "illumination",
  "colorOffset",
  "highlightGlow",
  "modelOpacity",
  "reset",
]);
export const isPictureChange = (key: Change) => pictureKeys.has(key);

const rangeMarkup = ([
  ,
  id,
  output,
  label,
  min,
  max,
  step,
]: (typeof ranges)[number]) =>
  `<div class="parameter-row">
    <label for="${id}">${label}<output id="${output}" for="${id}"></output></label>
    <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" />
  </div>`;
const switchMarkup = ([, id, label]: (typeof switches)[number]) =>
  `<label class="checkbox"><input id="${id}" type="checkbox" />${label}</label>`;

/** Shared picture controls, with optional tree-specific controls. */
export class CyanotypeControls {
  readonly state: CyanotypeParameters;
  readonly closeButton: HTMLButtonElement;
  private readonly inputs = new Map<ParameterKey, HTMLInputElement>();
  private readonly outputs = new Map<ParameterKey, HTMLOutputElement>();
  private readonly playButton: HTMLButtonElement | null;
  private readonly branchCount: HTMLOutputElement | null;
  private growthTimer: ReturnType<typeof setTimeout> | undefined;
  private pendingGrowth: number | undefined;

  constructor(
    private readonly host: HTMLElement,
    private readonly options: Options,
  ) {
    this.state = readParameters();
    host.classList.add("parameter-panel");
    host.setAttribute("aria-label", "参数调节");
    host.innerHTML = `
      <div class="panel-heading"><span>参数调节</span>
        <button id="${options.closeId}" type="button"></button>
      </div>
      <details id="picture-controls" class="parameter-group" open>
        <summary><span class="group-title">画面</span><span class="group-caption">全局效果</span></summary>
        <div class="group-content">
          <div class="parameter-switches">${switches.slice(0, 2).map(switchMarkup).join("")}</div>
          ${ranges.slice(0, 6).map(rangeMarkup).join("")}
          <p class="parameter-help" id="picture-help">光晕 0% 关闭；不透明度 0% 仅保留底色。</p>
          <p class="parameter-help" id="halftone-help" hidden>开启半调后可调节网点、灰度与色彩偏移。</p>
        </div>
      </details>
      ${
        options.tree !== false
          ? `<details id="tree-controls" class="parameter-group">
        <summary><span class="group-title">树木</span><span class="group-caption">模型形态</span></summary>
        <div class="group-content">
          ${ranges.slice(6).map(rangeMarkup).join("")}
          <div class="parameter-switches">${switchMarkup(switches[2])}</div>
          <div class="tree-playback">
            <span class="branch-status">枝条 <output id="branch-count">0</output></span>
            <button id="tree-motion" type="button"></button>
            <button id="replay" type="button"></button>
          </div>
        </div>
      </details>
      `
          : ""
      }
      <div class="parameter-footer"><span>重置共享参数</span><button id="tone-reset" type="button"></button></div>`;
    this.closeButton = this.find(options.closeId);
    setActionIcon(this.closeButton, "close", "收起参数调节");
    this.playButton = this.find<HTMLButtonElement>("tree-motion");
    if (this.playButton)
      this.playButton.onclick = options.onToggleGrowth ?? null;
    this.setGrowing(false);
    const replay = this.find<HTMLButtonElement>("replay");
    if (replay) {
      setActionIcon(replay, "reset", "重新生长");
      replay.onclick = options.onReplay ?? null;
    }
    const reset = this.find<HTMLButtonElement>("tone-reset");
    setActionIcon(reset, "reset", "重置共享参数");
    reset.onclick = () => this.reset();
    this.branchCount = this.find<HTMLOutputElement>("branch-count");
    for (const [key, id, output] of ranges) {
      const input = this.find<HTMLInputElement>(id);
      if (!input) continue;
      this.inputs.set(key, input);
      this.outputs.set(key, this.find(output));
      input.oninput = () => {
        this.state[key] = Number(input.value);
        if (key === "growth") this.cancelGrowthSave();
        saveParameters({ [key]: this.state[key] });
        this.syncValue(key);
        options.onChange(this.state, key);
      };
    }
    for (const [key, id] of switches) {
      const input = this.find<HTMLInputElement>(id);
      if (!input) continue;
      this.inputs.set(key, input);
      input.onchange = () => {
        this.state[key] = input.checked;
        saveParameters({ [key]: this.state[key] });
        this.syncAvailability();
        options.onChange(this.state, key);
      };
    }
    this.find<HTMLInputElement>("model-opacity").setAttribute(
      "aria-describedby",
      "picture-help",
    );
    this.find<HTMLInputElement>("highlight-glow").setAttribute(
      "aria-describedby",
      "picture-help",
    );
    this.syncAll();
    const sync = (event: StorageEvent) => {
      if (
        event.storageArea !== localStorage ||
        (event.key !== parameterStorageKey && event.key !== null)
      )
        return;
      const previous = parseParameters(event.oldValue);
      const update = parseParameters(event.newValue);
      const next = readParameters();
      const changed = (Object.keys(next) as ParameterKey[]).filter(
        (key) =>
          (event.key === null || previous[key] !== update[key]) &&
          next[key] !== this.state[key],
      );
      if (changed.includes("growth")) this.cancelGrowthSave();
      // Apply only fields changed by the other page. A picture edit must not
      // rewind an in-progress local animation to its last persisted frame.
      Object.assign(
        this.state,
        Object.fromEntries(changed.map((key) => [key, next[key]])),
      );
      this.syncAll();
      // Apply the timeline first: scene rendering may refresh the growth display.
      if (changed.includes("growth")) options.onChange(this.state, "growth");
      for (const key of changed)
        if (key !== "growth") options.onChange(this.state, key);
    };
    window.addEventListener("storage", sync);
    // Flush the last animation frame before navigating to another page.
    window.addEventListener(
      "pagehide",
      () => {
        this.flushGrowth();
        window.removeEventListener("storage", sync);
      },
      { once: true },
    );
  }

  private find<T extends HTMLElement>(id: string): T {
    return this.host.querySelector<T>(`#${id}`)!;
  }

  private syncValue(key: ParameterKey): void {
    const range = ranges.find(([k]) => key === k);
    if (!range || !this.inputs.has(key)) return;
    const value = this.state[key] as number;
    this.inputs.get(key)!.value = String(value);
    this.outputs.get(key)!.textContent =
      `${Number(value.toFixed(key === "growth" ? 1 : 2))}${range[7]}`;
  }

  private syncAvailability(): void {
    for (const key of ["dotSize", "toneStrength", "colorOffset"] as const)
      this.inputs.get(key)!.disabled = !this.state.halftone;
    this.find("halftone-help").hidden = this.state.halftone;
  }

  private syncAll(): void {
    for (const [key] of ranges) this.syncValue(key);
    for (const [key] of switches)
      if (this.inputs.has(key)) this.inputs.get(key)!.checked = this.state[key];
    this.syncAvailability();
  }

  reset(): void {
    this.cancelGrowthSave();
    const resetValues =
      this.options.tree === false
        ? Object.fromEntries(
            Object.entries(defaultParameters).filter(([key]) =>
              pictureKeys.has(key as Change),
            ),
          )
        : defaultParameters;
    Object.assign(this.state, resetValues);
    saveParameters(resetValues);
    this.syncAll();
    this.options.onChange(this.state, "reset");
  }

  setGrowth(growth: number, branches: number, publish = false): void {
    this.state.growth = growth;
    this.syncValue("growth");
    if (this.branchCount) this.branchCount.textContent = String(branches);
    if (publish) {
      this.pendingGrowth = growth;
      if (this.growthTimer === undefined)
        this.growthTimer = setTimeout(() => this.flushGrowth(), 150);
    }
  }

  private cancelGrowthSave(): void {
    clearTimeout(this.growthTimer);
    this.growthTimer = undefined;
    this.pendingGrowth = undefined;
  }

  private flushGrowth(): void {
    if (this.pendingGrowth !== undefined)
      saveParameters({ growth: this.pendingGrowth });
    this.cancelGrowthSave();
  }

  setGrowing(growing: boolean): void {
    if (!this.playButton) return;
    setActionIcon(
      this.playButton,
      growing ? "pause" : "play",
      growing ? "暂停生长" : "继续生长",
    );
    this.playButton.setAttribute("aria-pressed", String(growing));
  }
}

export function applyPictureParameters(
  print: TreePrint,
  lights: [Light, Light, Light],
  state: CyanotypeParameters,
  sky?: { setIllumination: (power: number) => void },
): void {
  print.cyanotype.enabled = state.cyanotype;
  print.halftone.enabled = state.halftone;
  print.halftone.uniforms.blue.value = state.cyanotype;
  print.halftone.uniforms.dotSize.value = state.dotSize;
  print.halftone.uniforms.toneStrength.value = state.toneStrength / 100;
  print.halftone.uniforms.colorOffset.value = state.colorOffset / 100;
  print.highlightGlow.strength = state.highlightGlow / 100;
  print.highlightGlow.enabled = state.highlightGlow > 0;
  print.projectionOutput.uniforms.modelOpacity.value = state.modelOpacity / 100;
  const power = state.illumination / 100;
  lights.forEach((light, i) => {
    light.intensity = [1.3, 3, 1.8][i] * power;
  });
  sky?.setIllumination(power);
}
