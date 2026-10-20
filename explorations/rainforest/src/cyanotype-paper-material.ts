export type Paper = {
  depth: number;
  grain: number;
  fiber: number;
  wash: number;
  spots: number;
};

export function createPaperRenderer(
  canvas: HTMLCanvasElement,
  variantSeed = 0,
): (parameters: Paper) => void {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const { width, height } = canvas;

  // Fixed noise fields keep the material still while a single layer is tuned.
  function hash(x: number, y: number, seed: number): number {
    let n =
      Math.imul(x, 374761393) ^
      Math.imul(y, 668265263) ^
      seed ^
      Math.imul(variantSeed, 0x9e3779b1);
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function noise(x: number, y: number, seed: number): number {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    let u = x - ix,
      v = y - iy;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const a = hash(ix, iy, seed),
      b = hash(ix + 1, iy, seed);
    const c = hash(ix, iy + 1, seed),
      d = hash(ix + 1, iy + 1, seed);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  const grain = new Float32Array(width * height);
  const fiber = new Float32Array(width * height);
  const wash = new Float32Array(width * height);
  // Short, randomly oriented strands avoid the woven grid of stretched noise.
  const fiberCanvas = document.createElement("canvas");
  fiberCanvas.width = width;
  fiberCanvas.height = height;
  const fiberCtx = fiberCanvas.getContext("2d")!;
  fiberCtx.fillStyle = "#808080";
  fiberCtx.fillRect(0, 0, width, height);
  fiberCtx.lineWidth = 0.65;
  for (let i = 0; i < 70000; i++) {
    const x = hash(i, 0, 41) * width;
    const y = hash(i, 1, 41) * height;
    const angle = hash(i, 2, 41) * Math.PI * 2;
    const length = 3 + hash(i, 3, 41) * 13;
    const dx = Math.cos(angle) * length,
      dy = Math.sin(angle) * length;
    fiberCtx.strokeStyle = i % 2 ? "#ffffff50" : "#00000040";
    fiberCtx.beginPath();
    fiberCtx.moveTo(x, y);
    fiberCtx.quadraticCurveTo(
      x + dx * 0.5 - dy * 0.15,
      y + dy * 0.5 + dx * 0.15,
      x + dx,
      y + dy,
    );
    fiberCtx.stroke();
  }
  const fiberPixels = fiberCtx.getImageData(0, 0, width, height).data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      grain[i] = hash(x, y, 31) - 0.5;
      fiber[i] = (fiberPixels[i * 4] - 128) / 128;
      const wx = x + (noise(x / 140, y / 140, 55) - 0.5) * 130;
      const wy = y + (noise(x / 140, y / 140, 59) - 0.5) * 130;
      wash[i] =
        (noise(wx / 190, wy / 220, 7) - 0.5) * 0.55 +
        (noise(wx / 65, wy / 72, 19) - 0.5) * 0.3 +
        (noise(wx / 19, wy / 24, 23) - 0.5) * 0.15;
    }
  }
  const pixels = ctx.createImageData(width, height);
  // Each mark has a fixed location, ragged outline and reveal threshold.
  // The slider reveals more marks without reshuffling the paper underneath.
  const spots = Array.from({ length: 650 }, (_, i) => {
    const x = hash(i, 0, 181) * width;
    const y = hash(i, 1, 181) * height;
    const clustered = hash(i, 2, 181) > 0.78;
    const fragments = clustered ? 5 + Math.floor(hash(i, 3, 181) * 9) : 1;
    const path = new Path2D();
    for (let j = 0; j < fragments; j++) {
      const n = i * 19 + j;
      const cx = x + (clustered ? (hash(n, 0, 193) - 0.5) * 34 : 0);
      const cy = y + (clustered ? (hash(n, 1, 193) - 0.5) * 14 : 0);
      const radius = 0.4 + Math.pow(hash(n, 2, 193), 3) * 2.8;
      const angle = hash(n, 3, 193) * Math.PI * 2;
      const stretch = 0.5 + hash(n, 4, 193) * 1.2;
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        const r = radius * (0.4 + hash(n, k, 197) * 0.8);
        const dx = Math.cos(a) * r;
        const dy = Math.sin(a) * r * stretch;
        const px = cx + dx * Math.cos(angle) - dy * Math.sin(angle);
        const py = cy + dx * Math.sin(angle) + dy * Math.cos(angle);
        if (k === 0) path.moveTo(px, py);
        else path.lineTo(px, py);
      }
      path.closePath();
    }
    return {
      path,
      threshold: hash(i, 5, 181) * 0.94,
      opacity: 0.45 + hash(i, 6, 181) * 0.5,
    };
  });
  function paint(p: Paper): void {
    const depth = (p.depth - 50) / 100;
    for (let i = 0; i < grain.length; i++) {
      const texture = grain[i] * p.grain * 0.65 + fiber[i] * p.fiber * 0.85;
      const exposure = wash[i] * p.wash;
      const j = i * 4;
      pixels.data[j] = 13 - depth * 14 + texture * 0.45 + exposure * 0.4;
      pixels.data[j + 1] = 83 - depth * 65 + texture * 0.85 + exposure * 0.95;
      pixels.data[j + 2] = 125 - depth * 85 + texture + exposure;
      pixels.data[j + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    ctx.fillStyle = "#f0f0dd";
    for (const spot of spots) {
      const reveal = Math.min(
        1,
        Math.max(0, (p.spots / 100 - spot.threshold) / 0.06),
      );
      if (reveal === 0) continue;
      ctx.globalAlpha = reveal * spot.opacity;
      ctx.fill(spot.path);
    }
    ctx.globalAlpha = 1;
  }
  return paint;
}
