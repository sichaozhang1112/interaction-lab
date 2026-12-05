import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { printScreen } from "./print-screen";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
// These print passes operate on display colors, after OutputPass.
const palette = `
  const vec3 ink = vec3(0.025, 0.21, 0.36);
  const vec3 paper = vec3(0.94, 0.95, 0.89);
`;

// Carry cloud luminance below the paper bloom threshold until the sky is composed.
const cloudSignalScale = 0.66;

// Fixed screen-space paper: no time term, so a paused print never shimmers.
const paperTexture = `
  uniform sampler2D paperMap;
  uniform float backgroundRatio, paperTextureStrength;
  ${printScreen}
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  vec3 pigment(vec2 p) {
    // Match the documents' centered background-size: cover mapping.
    vec2 uv = p / resolution;
    float aspect = resolution.x / resolution.y;
    float paperAspect = 4.0 / 3.0;
    if (aspect > paperAspect) uv.y = (uv.y - 0.5) * paperAspect / aspect + 0.5;
    else uv.x = (uv.x - 0.5) * aspect / paperAspect + 0.5;
    // Keep the average pigment density when the fibers are smoothed away.
    vec3 blue = mix(vec3(0.05473,0.32827,0.49291), texture2D(paperMap, uv).rgb, paperTextureStrength);
    float grain = dot(blue, vec3(0.2126,0.7152,0.0722));
    vec3 neutralPaper = vec3(0.94,0.92,0.86) * (0.68 + 0.32 * grain);
    return mix(neutralPaper, blue, backgroundRatio);
  }
  vec3 paperColor(vec2 p) {
    return paper - vec3(0.035, 0.030, 0.020) * noise(p / 34.0) * paperTextureStrength;
  }
`;

const layeredPigment = `
  uniform sampler2D behindMask, behindPigment;
  struct InkLayers { vec3 color; float opacity; float transmittedLight; };
  InkLayers pigmentThroughShell(vec2 uv, vec4 surface) {
    vec4 front = texture2D(pigmentMap, uv);
    vec4 next = texture2D(behindPigment, uv);
    vec4 nextSurface = texture2D(behindMask, uv);
    float first = surface.g * surface.b * front.a;
    float through = (1.0-first) * nextSurface.g * next.a;
    float second = through * nextSurface.b;
    float ink = first + second;
    // The rear silhouette and its lit edge remain visible through a thin front face.
    float contrast = dot(next.rgb - front.rgb, vec3(0.2126,0.7152,0.0722));
    return InkLayers((front.rgb * first + next.rgb * second) / max(ink,0.0001),
      ink, through * (0.26 * contrast + 0.14 * nextSurface.r));
  }
`;

export class TreePrint {
  readonly naturalSky = new THREE.Uniform(false);
  readonly cyanotypeTone = new THREE.Uniform(1);
  readonly paperTextureStrength = new THREE.Uniform(1);
  readonly backgroundRatio = new THREE.Uniform(1);
  readonly surfaceOpacity = new THREE.Uniform(0.4);
  private readonly paperMap?: THREE.Texture;
  readonly composer: EffectComposer;
  readonly cyanotype: ShaderPass;
  readonly halftone: ShaderPass;
  readonly highlightGlow = new UnrealBloomPass(
    new THREE.Vector2(1, 1),
    0,
    0.8,
    0.78,
  );
  readonly projectionOutput = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      paperMap: { value: null },
      resolution: { value: new THREE.Vector2(1, 1) },
      modelOpacity: { value: 1 },
      landscapeDepth: { value: null },
      saturation: { value: 1 },
      filmGradeStrength: { value: 0 },
      filmWarmth: { value: 0 },
      filmContrast: { value: 0 },
      filmGrainStrength: { value: 0 },
      filmFrame: { value: 0 },
      dotSize: { value: 5 },
      blue: { value: true },
    },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 resolution;
      uniform float modelOpacity;
      uniform float saturation;
      uniform float filmGradeStrength, filmWarmth, filmContrast;
      uniform float filmGrainStrength, filmFrame;
      uniform bool naturalSky;
      uniform sampler2D surfaceMask, pigmentMap;
      uniform sampler2D landscapeDepth;
      uniform mat4 cameraWorld, clipToView;
      uniform float dotSize;
      uniform bool blue;
      varying vec2 vUv;
      ${palette}
      ${paperTexture}
      void main() {
        vec4 source = texture2D(tDiffuse, vUv);
        if (naturalSky) {
          vec4 surface = texture2D(surfaceMask, vUv);
          float solid = surface.g * texture2D(pigmentMap, vUv).a;
          vec4 viewRay = clipToView * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
          float elevation = normalize(mat3(cameraWorld) * viewRay.xyz).y;
          float altitude = pow(clamp(elevation / 0.53, 0.0, 1.0), 0.78);
          vec3 sky = mix(vec3(0.80,0.87,0.92), vec3(0.155,0.375,0.655), altitude);
          // The scene has already composited all overlapping cloud volumes in depth order.
          float brightness = source.r / ${cloudSignalScale};
          vec3 cloud = mix(vec3(0.60,0.68,0.75), vec3(0.975,0.969,0.94), smoothstep(0.28,0.93,brightness));
          float cloudContrast = mix(0.30, 1.0, smoothstep(0.025,0.24,elevation));
          sky = mix(sky, cloud, cloudContrast * smoothstep(0.09,0.56,brightness));
          sky = mix(sky, pigment(vUv * resolution), 0.065);
          if (solid > 0.0) {
            float depth = texture2D(landscapeDepth, vUv).r;
            vec4 position = clipToView * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
            float distanceToLens = -position.z / position.w;
            // A close blossom falls in front of the focal plane. The film grain is added after the lens blur.
            float blur = 3.2 * (1.0 - smoothstep(3.8, 11.0, distanceToLens)) * resolution.y / 720.0;
            if (blur > 0.15) {
              vec3 sum = 2.0 * source.rgb;
              for (int i = 0; i < 8; i++) {
                float n = float(i) + 0.5;
                vec2 disc = vec2(cos(n*2.39996), sin(n*2.39996)) * sqrt(n/8.0);
                sum += texture2D(tDiffuse, vUv + disc * blur / resolution).rgb;
              }
              source.rgb = sum * 0.1;
            }
            float air = 0.52 * smoothstep(35.0, 145.0, distanceToLens);
            source.rgb = mix(source.rgb, vec3(0.64,0.72,0.75), air);
          }
          source.rgb = mix(sky, source.rgb, solid);
        }
        if (filmGradeStrength > 0.0) {
          // Lift the toe, roll pale petals into the shoulder, and keep the shadow dye slightly cool.
          float value = max(dot(source.rgb, vec3(0.2126,0.7152,0.0722)), 0.0);
          float shoulder = max(value - 0.69, 0.0);
          float filmValue = min(value, 0.69) + 0.38 * (1.0-exp(-shoulder/0.38)) + 0.025 * exp(-7.5*value);
          float highlights = smoothstep(0.42, 0.95, value);
          filmValue -= 0.032 * exp(-25.0*(value-0.32)*(value-0.32));
          vec3 color = (source.rgb-value) * mix(0.99,0.77,highlights);
          vec3 balance = mix(vec3(-0.004,0.001,0.015),vec3(0.024,0.011,-0.008),highlights);
          float tone = clamp(filmValue, 0.0, 1.0);
          filmValue += filmContrast * (smoothstep(0.0, 1.0, tone) - tone);
          balance += filmWarmth * vec3(0.095,-0.012,-0.155) * (0.15 + 3.4*tone*(1.0-tone));
          vec3 graded = clamp(filmValue + color + balance, 0.0, 1.0);
          source.rgb = mix(clamp(source.rgb, 0.0, 1.0), graded, filmGradeStrength);
        }
        if (saturation != 1.0) {
          vec3 color = clamp(source.rgb, 0.0, 1.0);
          float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
          source.rgb = clamp(mix(vec3(luma), color, saturation), 0.0, 1.0);
        }
        if (filmGrainStrength > 0.0) {
          vec2 p = mat2(0.8, 0.6, -0.6, 0.8) * (vUv * resolution);
          vec2 offset = mod(filmFrame * vec2(37.0, 61.0), vec2(233.0, 251.0));
          float fine = noise(p * 1.17 + offset);
          float clusters = noise(p * 0.52 - offset + 19.7);
          float grain = mix(fine, clusters, 0.22) - 0.5;
          // Grain varies in density across the finished image and tapers at the tonal extremes.
          float luma = clamp(dot(source.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
          float midtones = 4.0 * luma * (1.0 - luma);
          source.rgb += 0.32 * filmGrainStrength * midtones * grain;
        }
        if (modelOpacity >= 1.0) { gl_FragColor = source; return; }
        // The same paper used by the documents, independent of scene lighting.
        vec2 pixel = vUv * resolution;
        vec3 background = blue ? pigment(pixel) : vec3(0.04);
        // Fade the entire developed projection, including clouds, color fringes and glow.
        gl_FragColor = vec4(mix(background, clamp(source.rgb, 0.0, 1.0), modelOpacity), source.a);
      }`,
  });
  private readonly renderPass: RenderPass;
  private readonly outputPass = new OutputPass();

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    textures?: THREE.TextureLoader,
  ) {
    this.paperMap = textures?.load(
      new URL("../assets/fiber-paper-01.jpg", import.meta.url).href,
    );
    // Print passes run after OutputPass and expect display-encoded paper colors.
    if (this.paperMap) {
      this.paperMap.colorSpace = THREE.NoColorSpace;
      this.paperMap.minFilter = THREE.LinearFilter;
      this.paperMap.generateMipmaps = false;
    }
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.cyanotype = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        paperMap: { value: null },
        resolution: { value: new THREE.Vector2(1, 1) },
        surfaceMask: { value: null },
        pigmentMap: { value: null },
        behindMask: { value: null },
        behindPigment: { value: null },
        usePigmentValues: { value: false },
      },
      vertexShader,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        uniform sampler2D surfaceMask, pigmentMap;
        ${layeredPigment}
        uniform bool usePigmentValues, naturalSky;
        uniform float cyanotypeTone;
        varying vec2 vUv;
        ${palette}
        ${paperTexture}
        void main() {
          vec2 pixel = vUv * resolution;
          vec2 drag = vec2(noise(pixel / 2.4), noise(pixel / 2.4 + 41.0)) - 0.5;
          vec2 sampleUv = clamp(vUv + drag * paperTextureStrength * 1.8 / resolution, vec2(0.0), vec2(1.0));
          vec3 source = texture2D(tDiffuse, sampleUv).rgb;
          float light = dot(source, vec3(0.2126, 0.7152, 0.0722));
          float skyLight = light;
          float solid = 0.0;
          vec3 daylight = source;
          if (usePigmentValues) {
            vec4 surface = texture2D(surfaceMask, sampleUv);
            InkLayers dye = pigmentThroughShell(sampleUv, surface);
            float coverage = surface.g * texture2D(pigmentMap, sampleUv).a;
            solid = coverage;
            // Combine the model pigment with the relief and transmitted light of its shell.
            daylight = mix(source, dye.color * (0.52 + 0.55 * light) + dye.transmittedLight,
                           coverage * smoothstep(0.0, 0.62, dye.opacity));
            float value = dot(dye.color, vec3(0.2126,0.7152,0.0722));
            float peak = max(max(dye.color.r, dye.color.g), dye.color.b);
            float span = peak - min(min(dye.color.r, dye.color.g), dye.color.b);
            // Lift vivid blossoms and wings without washing out dark turf and foliage shadows.
            float floralLift = smoothstep(0.15, 0.48, span) * smoothstep(0.24, 0.78, peak);
            float toneVal = mix(value, max(value, peak * 0.86), floralLift * 0.72);
            // The pigment sets the diffuse value; the library shell supplies relief and highlights.
            float diffuse = (0.014 + 0.56 * pow(toneVal, 2.05)) * dye.opacity;
            float reflected = light * (0.12 + 0.82 * toneVal);
            light = mix(light, diffuse + (1.0 - diffuse) * reflected * 0.78 + dye.transmittedLight, coverage);
          }
          float exposure = smoothstep(0.13, 0.82, light);
          float tooth = noise(pixel / 1.6);
          // Small local losses in the emulsion soften silhouettes without a uniform halo.
          exposure *= mix(1.0, 0.80 + 0.20 * smoothstep(0.20, 0.65, tooth), paperTextureStrength);
          vec3 developed = mix(pigment(pixel), paperColor(pixel), exposure);
          vec3 result = mix(daylight, developed, cyanotypeTone);
          if (naturalSky) result = mix(vec3(${cloudSignalScale} * skyLight), result, solid);
          gl_FragColor = vec4(result, 1.0);
        }
      `,
    });
    this.halftone = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        paperMap: { value: null },
        resolution: { value: new THREE.Vector2(1, 1) },
        screenEnabled: { value: true },
        dotSize: { value: 5 },
        blue: { value: true },
        experiment: { value: 2 },
        toneStrength: { value: 1.65 },
        colorOffset: { value: 0.75 },
        surfaceMask: { value: null },
        surfaceAware: { value: false },
        surfaceCoverage: { value: 1 },
        surfaceFollow: { value: 0 },
        pigmentStrength: { value: 0 },
        pigmentMap: { value: null },
        behindMask: { value: null },
        behindPigment: { value: null },
      },
      vertexShader,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        uniform bool screenEnabled;
        uniform float dotSize;
        uniform bool blue;
        uniform int experiment;
        uniform float toneStrength;
        uniform float colorOffset;
        uniform sampler2D surfaceMask;
        uniform bool surfaceAware;
        uniform float surfaceCoverage;
        uniform float surfaceFollow;
        uniform float pigmentStrength, cyanotypeTone;
        uniform sampler2D pigmentMap;
        ${layeredPigment}
        varying vec2 vUv;
        ${palette}
        ${paperTexture}
        vec3 screenPrint(vec3 source, vec4 surface) {
          if (!screenEnabled) return source;
          vec2 pixel = vUv * resolution;
          vec3 dark = blue ? pigment(pixel) : vec3(0.04);
          vec3 light = blue ? paperColor(pixel) : vec3(0.96);
          vec3 range = light - dark;
          float tone = clamp(dot(source - dark, range) / max(dot(range, range), 0.0001), 0.0, 1.0);
          vec2 grid, jitter;
          float seed, radius, aa;
          screenCell(pixel, dotSize, experiment == 1, grid, seed, jitter);
          // Lift the paper body of the tree; keep the fine silhouette from the source.
          // Anchor the blue field, including its paper flecks, before shaping midtones.
          float toneWeight = smoothstep(0.10, 0.30, tone);
          float paperTone = experiment == 2
            ? clamp(mix(pow(tone, 0.48), smoothstep(0.035, 0.88, tone), toneStrength * toneWeight), 0.0, 1.0) : pow(tone, 0.48);
          float coverage = 1.0 - paperTone;
          // Continuous blue ink dots, merging in shadows instead of flipping polarity.
          float inkDot = screenInk(grid, seed, jitter, coverage, experiment == 1, radius, aa);
          float printed = 1.0 - inkDot;
          // Shared paper tooth breaks both ink-dot edges and pale botanical contours.
          float tooth = noise(pixel / 1.25);
          printed *= mix(1.0, mix(0.60, 1.0, smoothstep(0.20, 0.55, tooth)), paperTextureStrength);
          // Empty areas show the source paper, including its irregular white flecks.
          printed *= smoothstep(0.005, 0.10, tone);
          if (experiment == 2) {
            // Retain tonal modeling inside the print; reserve near-white for highlights.
            // Change paper coverage, never the pigment endpoint: the darkest blue stays fixed.
            float modeled = mix(paperTone * 0.55, 1.0, printed);
            printed = mix(printed, modeled, clamp(toneStrength * toneWeight, 0.0, 1.0));
            light = mix(light, vec3(1.0, 0.995, 0.97), clamp(smoothstep(0.6, 0.95, tone) * toneStrength, 0.0, 1.0));
            printed = mix(printed, 1.0, clamp(smoothstep(0.65, 0.94, tone) * toneStrength, 0.0, 1.0));
          }
          float grain = (hash(floor(pixel * 1.4)) - 0.5) * paperTextureStrength * 0.025 * smoothstep(0.005, 0.10, tone);
          vec3 result = mix(dark, light, clamp(printed + grain, 0.0, 1.0));
          if (colorOffset > 0.0) {
            // Two offset spot-ink screens: registration error in the dots, not a full-image tint.
            vec2 shift = vec2(0.22, 0.06) * colorOffset;
            vec2 first = fract(grid + shift) - 0.5 + jitter * 0.24;
            vec2 second = fract(grid - shift) - 0.5 + jitter * 0.24;
            float cyanMask = 1.0 - smoothstep(radius - aa, radius + aa, length(first));
            float roseMask = 1.0 - smoothstep(radius - aa, radius + aa, length(second));
            float strength = smoothstep(0.02, 0.18, tone) * (1.0 - smoothstep(0.9, 1.0, tone));
            result = mix(result, result * vec3(0.30, 0.86, 0.96), cyanMask * (1.0 - roseMask) * strength * 0.85);
            result = mix(result, mix(result, vec3(0.65, 0.26, 0.43), 0.65), roseMask * (1.0 - cyanMask) * strength * 0.85);
          }
          if (surfaceAware) {
            vec2 shape = surface.rg;
            float coverageByShape = mix(surfaceCoverage, mix(surfaceCoverage * 0.25, 1.0, shape.r), surfaceFollow);
            // Highest highlights become continuous thin lines; clear faces keep a faint wash.
            coverageByShape *= 1.0 - smoothstep(0.72, 0.98, tone) * surfaceFollow;
            result = mix(source, result, mix(1.0, coverageByShape, shape.g));
          }
          return result;
        }
        void main() {
          vec3 source = texture2D(tDiffuse, vUv).rgb;
          vec4 surface = surfaceAware ? texture2D(surfaceMask, vUv) : vec4(0.0);
          vec3 result = screenPrint(source, surface);
          if (surfaceAware) {
            if (pigmentStrength > 0.0) {
              // Tint the developed ink at its existing luminance, keeping paper and highlights.
              InkLayers dye = pigmentThroughShell(vUv, surface);
              vec3 chroma = dye.color - dot(dye.color, vec3(0.2126,0.7152,0.0722));
              float saturation = max(max(chroma.r,chroma.g),chroma.b) - min(min(chroma.r,chroma.g),chroma.b);
              float luminance = dot(result, vec3(0.2126,0.7152,0.0722));
              float wash = cyanotypeTone * pigmentStrength * dye.opacity * smoothstep(0.03,0.22,saturation);
              wash *= smoothstep(0.06,0.26,luminance) * (1.0-smoothstep(0.84,1.04,luminance));
              result = clamp(result + wash * (chroma * 1.28 - (result - luminance) * 0.68), 0.0, 1.0);
            }
          }
          gl_FragColor = vec4(result, 1.0);
        }
      `,
    });
    for (const key of [
      "surfaceMask",
      "pigmentMap",
      "behindMask",
      "behindPigment",
    ]) {
      this.cyanotype.uniforms[key] = this.halftone.uniforms[key];
    }
    for (const pass of [this.cyanotype, this.halftone, this.projectionOutput]) {
      pass.uniforms.paperMap.value = this.paperMap ?? null;
      pass.uniforms.backgroundRatio = this.backgroundRatio;
      pass.uniforms.paperTextureStrength = this.paperTextureStrength;
    }
    this.cyanotype.uniforms.cyanotypeTone = this.cyanotypeTone;
    this.halftone.uniforms.cyanotypeTone = this.cyanotypeTone;
    const sky = this.projectionOutput.uniforms;
    this.cyanotype.uniforms.naturalSky = this.naturalSky;
    sky.naturalSky = this.naturalSky;
    sky.surfaceMask = this.halftone.uniforms.surfaceMask;
    sky.pigmentMap = this.halftone.uniforms.pigmentMap;
    sky.cameraWorld = new THREE.Uniform(camera.matrixWorld);
    sky.clipToView = new THREE.Uniform(camera.projectionMatrixInverse);
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.cyanotype);
    this.composer.addPass(this.halftone);
    // Only the pale printed highlights seed the blur; blue paper stays below threshold.
    this.highlightGlow.strength = 0.2;
    this.composer.addPass(this.highlightGlow);
    // Keep bloom offscreen: its screen copy would convert our display colors twice.
    this.projectionOutput.uniforms.dotSize = this.halftone.uniforms.dotSize;
    this.projectionOutput.uniforms.blue = this.halftone.uniforms.blue;
    this.composer.addPass(this.projectionOutput);
  }

  resize(width: number, height: number): void {
    this.composer.setSize(width, height);
    // CSS pixels keep the print scale consistent on Retina screens.
    this.cyanotype.uniforms.resolution.value.set(width, height);
    this.halftone.uniforms.resolution.value.set(width, height);
    this.projectionOutput.uniforms.resolution.value.set(width, height);
  }

  dispose(): void {
    this.renderPass.dispose();
    this.outputPass.dispose();
    this.cyanotype.dispose();
    this.halftone.dispose();
    this.highlightGlow.dispose();
    this.projectionOutput.dispose();
    this.paperMap?.dispose();
    this.composer.dispose();
  }
}
