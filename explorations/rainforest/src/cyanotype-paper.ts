import "./exploration-ui";
import "./cyanotype-paper.css";

import { createPaperRenderer, type Paper } from "./cyanotype-paper-material";

const presets: Paper[] = [
  { depth: 50, grain: 35, fiber: 12, wash: 30, spots: 18 },
  { depth: 50, grain: 25, fiber: 85, wash: 20, spots: 18 },
  { depth: 50, grain: 30, fiber: 20, wash: 90, spots: 18 },
];
const keys = ["depth", "grain", "fiber", "wash", "spots"] as const;
let selected = 0;
let values = { ...presets[0] };
const canvas = document.querySelector<HTMLCanvasElement>("#paper")!;
const paint = createPaperRenderer(canvas);
document
  .querySelectorAll<HTMLButtonElement>("[data-preset]")
  .forEach((button, i) => {
    paint(presets[i]);
    const swatch = button.querySelector("canvas")!;
    swatch
      .getContext("2d")!
      .drawImage(canvas, 0, 0, swatch.width, swatch.height);
    button.addEventListener("click", () => {
      selected = i;
      values = { ...presets[i] };
      sync();
    });
  });
function sync(): void {
  for (const key of keys) {
    document.querySelector<HTMLInputElement>(`#${key}`)!.value = String(
      values[key],
    );
    document.querySelector<HTMLOutputElement>(`#${key}-value`)!.value =
      `${values[key]}%`;
  }
  document.querySelectorAll("[data-preset]").forEach((button, i) => {
    button.setAttribute(
      "aria-pressed",
      String(keys.every((key) => values[key] === presets[i][key])),
    );
  });
  paint(values);
}
let frame = 0;
for (const key of keys) {
  document
    .querySelector<HTMLInputElement>(`#${key}`)!
    .addEventListener("input", (event) => {
      values[key] = Number((event.target as HTMLInputElement).value);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    });
}
document.querySelector("#reset-paper")!.addEventListener("click", () => {
  values = { ...presets[selected] };
  sync();
});
document.querySelector("#export-paper")!.addEventListener("click", () => {
  // Flush pending slider input so the downloaded material matches the controls.
  paint(values);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `blue-paper-${keys.map((key) => `${key}-${values[key]}`).join("-")}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
});
sync();
