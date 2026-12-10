import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import type { createPrintStage } from "./print-stage";

export type MeadowEffectMode = "normal" | "bsod" | "ascii" | "cyanotype";

export const meadowEffectModes: readonly {
  id: MeadowEffectMode;
  label: string;
  key: string;
}[] = [
  { id: "normal", label: "Normal", key: "0" },
  { id: "bsod", label: "BSOD", key: "1" },
  { id: "ascii", label: "ASCII", key: "2" },
  { id: "cyanotype", label: "Cyanotype", key: "3" },
];

export const defaultAsciiCellSize = 7;

export const asciiGlyphRamp = " .,:;-=+*x#%@8MW";

export interface PrintPreset {
  naturalSky: boolean;
  cyanotypeTone: number;
  paperTextureStrength: number;
  backgroundRatio: number;
  surfaceOpacity: number;
  screenEnabled: boolean;
  dotSize: number;
  toneStrength: number;
  colorOffset: number;
  pigmentStrength: number;
  filmGradeStrength: number;
  saturation: number;
  filmWarmth: number;
  filmContrast: number;
  filmGrainStrength: number;
  highlightGlow: number;
}

export const cyanotypePrintPreset: PrintPreset = {
  naturalSky: false,
  cyanotypeTone: 1,
  paperTextureStrength: 0.95,
  backgroundRatio: 1,
  surfaceOpacity: 0.56,
  screenEnabled: true,
  dotSize: 4,
  toneStrength: 1.65,
  colorOffset: 0.65,
  pigmentStrength: 0,
  filmGradeStrength: 0,
  saturation: 1,
  filmWarmth: 0,
  filmContrast: 0,
  filmGrainStrength: 0,
  highlightGlow: 0.22,
};

export function capturePrintPreset(
  stage: ReturnType<typeof createPrintStage>,
): PrintPreset {
  const { print } = stage;
  const film = print.projectionOutput.uniforms;
  const halftone = print.halftone.uniforms;
  return {
    naturalSky: print.naturalSky.value,
    cyanotypeTone: print.cyanotypeTone.value,
    paperTextureStrength: print.paperTextureStrength.value,
    backgroundRatio: print.backgroundRatio.value,
    surfaceOpacity: print.surfaceOpacity.value,
    screenEnabled: halftone.screenEnabled.value,
    dotSize: halftone.dotSize.value,
    toneStrength: halftone.toneStrength.value,
    colorOffset: halftone.colorOffset.value,
    pigmentStrength: halftone.pigmentStrength.value,
    filmGradeStrength: film.filmGradeStrength.value,
    saturation: film.saturation.value,
    filmWarmth: film.filmWarmth.value,
    filmContrast: film.filmContrast.value,
    filmGrainStrength: film.filmGrainStrength.value,
    highlightGlow: print.highlightGlow.strength,
  };
}

export function applyPrintPreset(
  stage: ReturnType<typeof createPrintStage>,
  preset: PrintPreset,
): void {
  const { print } = stage;
  const film = print.projectionOutput.uniforms;
  const halftone = print.halftone.uniforms;
  print.naturalSky.value = preset.naturalSky;
  print.cyanotypeTone.value = preset.cyanotypeTone;
  print.paperTextureStrength.value = preset.paperTextureStrength;
  print.backgroundRatio.value = preset.backgroundRatio;
  print.surfaceOpacity.value = preset.surfaceOpacity;
  halftone.screenEnabled.value = preset.screenEnabled;
  halftone.dotSize.value = preset.dotSize;
  halftone.toneStrength.value = preset.toneStrength;
  halftone.colorOffset.value = preset.colorOffset;
  halftone.pigmentStrength.value = preset.pigmentStrength;
  film.filmGradeStrength.value = preset.filmGradeStrength;
  film.saturation.value = preset.saturation;
  film.filmWarmth.value = preset.filmWarmth;
  film.filmContrast.value = preset.filmContrast;
  film.filmGrainStrength.value = preset.filmGrainStrength;
  print.highlightGlow.strength = preset.highlightGlow;
}

export function parseEffectMode(value: string | null): MeadowEffectMode | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  return meadowEffectModes.some((entry) => entry.id === normalized)
    ? (normalized as MeadowEffectMode)
    : null;
}

function createAsciiAtlasTexture(): THREE.CanvasTexture {
  const cell = 32;
  const count = asciiGlyphRamp.length;
  const canvas = document.createElement("canvas");
  canvas.width = cell * count;
  canvas.height = cell;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.35;
  ctx.lineJoin = "round";
  ctx.font = '900 29px "Courier New", Courier, ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < count; i++) {
    const ch = asciiGlyphRamp[i];
    if (ch !== " ") {
      const cx = i * cell + cell * 0.5;
      const cy = cell * 0.54;
      ctx.strokeText(ch, cx, cy);
      ctx.fillText(ch, cx, cy);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

const quadVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const webcoreFragmentShader = `
  uniform sampler2D tDiffuse;
  uniform sampler2D asciiMap;
  uniform sampler2D surfaceMask;
  uniform sampler2D pigmentMap;
  uniform vec2 resolution;
  uniform float time;
  uniform float strength;
  uniform float asciiCellSize;
  uniform float asciiGlyphCount;
  uniform float burst;
  uniform int mode; // 1 = bsod, 2 = ascii
  varying vec2 vUv;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * valueNoise(p);
      p = rot * p * 2.03 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  float luma(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
  }

  float bayer4(vec2 pixel) {
    vec2 p = mod(floor(pixel), 4.0);
    int x = int(p.x);
    int y = int(p.y);
    int idx = y * 4 + x;
    if (idx == 0) return 0.0 / 16.0;
    if (idx == 1) return 8.0 / 16.0;
    if (idx == 2) return 2.0 / 16.0;
    if (idx == 3) return 10.0 / 16.0;
    if (idx == 4) return 12.0 / 16.0;
    if (idx == 5) return 4.0 / 16.0;
    if (idx == 6) return 14.0 / 16.0;
    if (idx == 7) return 6.0 / 16.0;
    if (idx == 8) return 3.0 / 16.0;
    if (idx == 9) return 11.0 / 16.0;
    if (idx == 10) return 1.0 / 16.0;
    if (idx == 11) return 9.0 / 16.0;
    if (idx == 12) return 15.0 / 16.0;
    if (idx == 13) return 7.0 / 16.0;
    if (idx == 14) return 13.0 / 16.0;
    return 5.0 / 16.0;
  }

  // Separate solid landscape/butterflies, volumetric cumulus clouds, and open blue sky.
  void sampleSkyMasks(vec2 uv, vec3 color, out float solid, out float cloud, out float openSky) {
    vec4 surf = texture2D(surfaceMask, uv);
    float pigAlpha = texture2D(pigmentMap, uv).a;
    solid = clamp(surf.g * pigAlpha, 0.0, 1.0);
    float cloudDensity = surf.b * (1.0 - solid);
    float chromaSpan = max(max(color.r, color.g), color.b) - min(min(color.r, color.g), color.b);
    float cloudColor = smoothstep(0.62, 0.80, min(color.r, color.g)) * (1.0 - smoothstep(0.24, 0.42, chromaSpan));
    cloud = clamp(max(smoothstep(0.08, 0.36, cloudDensity), cloudColor * (1.0 - solid)), 0.0, 1.0);
    openSky = clamp((1.0 - solid) * (1.0 - cloud), 0.0, 1.0);
  }

  // Effect 1: Pure text-free BSOD blue/white binary dither glitch with CRT scanlines.
  vec3 renderBsod(vec2 uv, vec3 baseColor) {
    float tick = floor(time * 8.0);
    float bandId = floor(uv.y * 32.0);
    float bandRand = hash21(vec2(bandId, tick));
    float tearActive = step(0.87 - 0.22 * burst, bandRand);
    float tearShift = (hash21(vec2(bandId + 7.0, tick)) - 0.5) * (0.032 + 0.055 * burst) * tearActive;
    vec2 glitchUv = vec2(clamp(uv.x + tearShift, 0.001, 0.999), uv.y);

    vec3 sampled = texture2D(tDiffuse, glitchUv).rgb;
    vec4 surf = texture2D(surfaceMask, glitchUv);
    float solid, cloud, openSky;
    sampleSkyMasks(glitchUv, sampled, solid, cloud, openSky);
    vec2 texel = 1.0 / resolution;

    float lC = luma(sampled);
    float lR = luma(texture2D(tDiffuse, glitchUv + vec2(texel.x * 1.5, 0.0)).rgb);
    float lU = luma(texture2D(tDiffuse, glitchUv + vec2(0.0, texel.y * 1.5)).rgb);
    float edge = clamp((abs(lC - lR) + abs(lC - lU)) * 4.2 + surf.r * 0.72, 0.0, 1.0);

    vec3 bsodBlue = vec3(0.015, 0.11, 0.92);
    vec3 bsodDeep = vec3(0.004, 0.055, 0.72);
    vec3 bsodWhite = vec3(0.955, 0.98, 1.0);
    vec3 bsodCyan = vec3(0.45, 0.86, 1.0);

    vec2 crtPixel = floor(uv * resolution * 0.5);
    float dither = bayer4(crtPixel);
    float grain = (hash21(crtPixel + vec2(tick * 3.1, tick * 1.7)) - 0.5) * 0.11;
    float cloudTone = mix(0.08, 0.92, cloud) * smoothstep(0.45, 0.88, lC);
    float groundTone = smoothstep(0.20, 0.78, lC) * 0.78 + edge * 0.44;
    float tone = clamp(mix(cloudTone, groundTone, solid) + grain, 0.0, 1.0);
    float whiteMask = step(0.52 + (dither - 0.5) * 0.48, tone);

    vec3 outColor = mix(bsodBlue, bsodWhite, whiteMask);
    outColor = mix(outColor, bsodCyan, smoothstep(0.42, 0.92, edge) * (1.0 - whiteMask) * 0.48);

    // Subtle deep-blue horizontal crash bands across the open sky.
    float crashStrip = step(0.78 - 0.22 * burst, fbm(vec2(floor(uv.y * 18.0) * 0.7, floor(time * 2.2) * 0.9))) * openSky;
    outColor = mix(outColor, bsodDeep, crashStrip * 0.72);

    float scanline = 0.94 + 0.06 * sin(uv.y * resolution.y * 1.5);
    outColor *= scanline;
    return mix(baseColor, outColor, strength);
  }

  // Effect 2: Dense, crisp color-preserving ASCII print on a lightly tinted off-white paper ground.
  vec3 renderAscii(vec2 uv, vec3 baseColor) {
    float cell = max(asciiCellSize, 3.0);
    vec2 pixel = uv * resolution;
    vec2 cellOrigin = floor(pixel / cell) * cell;
    vec2 local = fract(pixel / cell);

    vec2 u0 = clamp((cellOrigin + cell * vec2(0.25, 0.25)) / resolution, vec2(0.001), vec2(0.999));
    vec2 u1 = clamp((cellOrigin + cell * vec2(0.75, 0.25)) / resolution, vec2(0.001), vec2(0.999));
    vec2 u2 = clamp((cellOrigin + cell * vec2(0.25, 0.75)) / resolution, vec2(0.001), vec2(0.999));
    vec2 u3 = clamp((cellOrigin + cell * vec2(0.75, 0.75)) / resolution, vec2(0.001), vec2(0.999));
    vec3 avgColor = 0.25 * (
      texture2D(tDiffuse, u0).rgb +
      texture2D(tDiffuse, u1).rgb +
      texture2D(tDiffuse, u2).rgb +
      texture2D(tDiffuse, u3).rgb
    );
    vec2 centerUv = clamp((cellOrigin + cell * 0.5) / resolution, vec2(0.001), vec2(0.999));
    vec2 stepUv = vec2(cell) / resolution;
    vec3 rightColor = texture2D(tDiffuse, clamp(centerUv + vec2(stepUv.x, 0.0), vec2(0.001), vec2(0.999))).rgb;
    vec3 upColor = texture2D(tDiffuse, clamp(centerUv + vec2(0.0, stepUv.y), vec2(0.001), vec2(0.999))).rgb;
    float colorEdge = clamp((length(avgColor - rightColor) + length(avgColor - upColor)) * 1.45, 0.0, 1.0);
    float edgeBoost = clamp(texture2D(surfaceMask, centerUv).r * 0.24 + colorEdge * 0.34, 0.0, 0.55);

    float cellLuma = luma(avgColor);
    float maxC = max(max(avgColor.r, avgColor.g), avgColor.b);
    float minC = min(min(avgColor.r, avgColor.g), avgColor.b);
    float chroma = maxC - minC;

    // Bright paper cell background softly tinted by the scene color so flowers, clouds and butterflies pop.
    vec3 paperBg = vec3(0.968, 0.966, 0.946);
    float tintAmount = mix(0.24, 0.44, smoothstep(0.08, 0.42, chroma));
    // Keep very bright white clouds close to clean bright paper while colored petals & foliage carry a pastel wash.
    tintAmount *= mix(1.0, 0.35, smoothstep(0.76, 0.94, cellLuma) * (1.0 - smoothstep(0.08, 0.26, chroma)));
    vec3 cellBg = mix(paperBg, clamp(mix(vec3(cellLuma), avgColor, 1.22), 0.0, 1.0), tintAmount);

    // Map darker tones, vivid petals and silhouette edges to denser, bolder ASCII glyphs.
    float contrastLuma = smoothstep(0.06, 0.94, cellLuma);
    float inkDensity = clamp(pow(1.0 - contrastLuma, 0.78) + chroma * 0.22 + edgeBoost + 0.04, 0.0, 1.0);
    float glyphIndex = floor(inkDensity * (asciiGlyphCount - 0.001));
    vec2 atlasUv = vec2((glyphIndex + local.x) / asciiGlyphCount, local.y);
    float glyphInk = smoothstep(0.18, 0.56, texture2D(asciiMap, atlasUv).r);

    // Rich, high-contrast deepened ink ensures every glyph reads sharply over the light paper wash.
    vec3 saturated = clamp(mix(vec3(cellLuma), avgColor, 1.65), 0.0, 1.0);
    vec3 inkColor = clamp(saturated * 0.46 + vec3(0.015, 0.025, 0.045), 0.0, 0.62);
    // Darken ink slightly further along strong blossom and butterfly contours for crisp definition.
    inkColor *= mix(1.0, 0.72, edgeBoost);
    vec3 asciiColor = mix(cellBg, inkColor, glyphInk);
    return mix(baseColor, asciiColor, strength);
  }

  void main() {
    vec4 source = texture2D(tDiffuse, vUv);
    vec3 result = source.rgb;
    if (mode == 1) {
      result = renderBsod(vUv, source.rgb);
    } else if (mode == 2) {
      result = renderAscii(vUv, source.rgb);
    }
    gl_FragColor = vec4(result, source.a);
  }
`;

class MeadowWebcorePass extends Pass {
  readonly material: THREE.ShaderMaterial;
  private readonly fsQuad: FullScreenQuad;
  private readonly asciiMap: THREE.CanvasTexture;

  constructor(stage: ReturnType<typeof createPrintStage>) {
    super();
    this.asciiMap = createAsciiAtlasTexture();
    const sky = stage.print.projectionOutput.uniforms;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        asciiMap: { value: this.asciiMap },
        surfaceMask: sky.surfaceMask,
        pigmentMap: sky.pigmentMap,
        resolution: sky.resolution,
        time: { value: 0 },
        strength: { value: 1 },
        asciiCellSize: { value: defaultAsciiCellSize },
        asciiGlyphCount: { value: asciiGlyphRamp.length },
        burst: { value: 0 },
        mode: { value: 0 },
      },
      vertexShader: quadVertexShader,
      fragmentShader: webcoreFragmentShader,
    });
    this.fsQuad = new FullScreenQuad(this.material);
    this.enabled = false;
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    this.material.uniforms.tDiffuse.value = readBuffer.texture;
    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
      this.fsQuad.render(renderer);
    } else {
      renderer.setRenderTarget(writeBuffer);
      if (this.clear) renderer.clear();
      this.fsQuad.render(renderer);
    }
  }

  override dispose(): void {
    this.material.dispose();
    this.fsQuad.dispose();
    this.asciiMap.dispose();
  }
}

export interface MeadowEffectsController {
  readonly mode: MeadowEffectMode;
  readonly strength: number;
  readonly asciiCellSize: number;
  setMode(mode: MeadowEffectMode): void;
  setStrength(value: number): void;
  setAsciiCellSize(value: number): void;
  triggerBurst(amount?: number): void;
  update(time: number, dt: number): void;
  reset(): void;
  onChange(listener: () => void): void;
  dispose(): void;
}

export function createMeadowEffects(
  stage: ReturnType<typeof createPrintStage>,
): MeadowEffectsController {
  const pass = new MeadowWebcorePass(stage);
  stage.print.composer.addPass(pass);

  let mode: MeadowEffectMode = "normal";
  let daylightSnapshot: PrintPreset = capturePrintPreset(stage);
  const listeners = new Set<() => void>();

  function notify() {
    listeners.forEach((fn) => fn());
  }

  function setMode(next: MeadowEffectMode) {
    if (next === mode) return;
    if (mode !== "cyanotype" && next === "cyanotype") {
      daylightSnapshot = capturePrintPreset(stage);
      applyPrintPreset(stage, cyanotypePrintPreset);
    } else if (mode === "cyanotype" && next !== "cyanotype") {
      applyPrintPreset(stage, daylightSnapshot);
    }
    mode = next;
    if (mode === "bsod") {
      pass.material.uniforms.mode.value = 1;
      pass.material.uniforms.burst.value = 0.85;
      pass.enabled = true;
    } else if (mode === "ascii") {
      pass.material.uniforms.mode.value = 2;
      pass.enabled = true;
    } else {
      pass.material.uniforms.mode.value = 0;
      pass.enabled = false;
    }
    stage.invalidate();
    notify();
  }

  function setStrength(value: number) {
    pass.material.uniforms.strength.value = THREE.MathUtils.clamp(value, 0, 1);
    stage.invalidate();
    notify();
  }

  function setAsciiCellSize(value: number) {
    pass.material.uniforms.asciiCellSize.value = THREE.MathUtils.clamp(
      value,
      4,
      12,
    );
    stage.invalidate();
    notify();
  }

  function triggerBurst(amount = 0.9) {
    if (mode === "bsod") {
      pass.material.uniforms.burst.value = Math.min(
        1,
        Math.max(pass.material.uniforms.burst.value, amount),
      );
      stage.invalidate();
    }
  }

  function update(time: number, dt: number) {
    pass.material.uniforms.time.value = time;
    const currentBurst = pass.material.uniforms.burst.value as number;
    if (currentBurst > 0.001) {
      pass.material.uniforms.burst.value = currentBurst * Math.exp(-2.2 * dt);
    } else if (currentBurst !== 0) {
      pass.material.uniforms.burst.value = 0;
    }
  }

  function reset() {
    setStrength(1);
    setAsciiCellSize(defaultAsciiCellSize);
    setMode("normal");
  }

  return {
    get mode() {
      return mode;
    },
    get strength() {
      return pass.material.uniforms.strength.value as number;
    },
    get asciiCellSize() {
      return pass.material.uniforms.asciiCellSize.value as number;
    },
    setMode,
    setStrength,
    setAsciiCellSize,
    triggerBurst,
    update,
    reset,
    onChange(listener) {
      listeners.add(listener);
    },
    dispose() {
      pass.dispose();
    },
  };
}
