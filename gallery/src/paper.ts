import { createPaperRenderer } from "./cyanotype-paper-material";

const canvas = document.querySelector("canvas")!;
createPaperRenderer(canvas)({
  depth: 50,
  grain: 35,
  fiber: 12,
  wash: 30,
  spots: 18,
});
canvas.classList.add("ready");
