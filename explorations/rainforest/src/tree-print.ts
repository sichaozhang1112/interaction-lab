import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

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

export class TreePrint {
  readonly composer: EffectComposer;
  readonly cyanotype: ShaderPass;
  readonly halftone: ShaderPass;
  private readonly renderPass: RenderPass;
  private readonly outputPass = new OutputPass();

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ) {
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.cyanotype = new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        varying vec2 vUv;
        ${palette}
        void main() {
          vec3 source = texture2D(tDiffuse, vUv).rgb;
          float light = dot(source, vec3(0.2126, 0.7152, 0.0722));
          float exposure = smoothstep(0.13, 0.82, light);
          gl_FragColor = vec4(mix(ink, paper, exposure), 1.0);
        }
      `,
    });
    this.halftone = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        resolution: { value: new THREE.Vector2(1, 1) },
        dotSize: { value: 5 },
        blue: { value: true },
      },
      vertexShader,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        uniform float dotSize;
        uniform bool blue;
        varying vec2 vUv;
        ${palette}
        void main() {
          vec3 source = texture2D(tDiffuse, vUv).rgb;
          vec3 dark = blue ? ink : vec3(0.04);
          vec3 light = blue ? paper : vec3(0.96);
          vec3 range = light - dark;
          float tone = clamp(dot(source - dark, range) / dot(range, range), 0.0, 1.0);
          vec2 pixel = vUv * resolution;
          vec2 rotated = mat2(0.7071, -0.7071, 0.7071, 0.7071) * pixel;
          vec2 cell = fract(rotated / dotSize) - 0.5;
          // Invert dots in shadows to keep both pale branches and blue fields legible.
          float coverage = min(tone, 1.0 - tone);
          float radius = sqrt(coverage / 3.14159265);
          float distance = length(cell);
          float aa = max(fwidth(distance), 0.001);
          float dots = 1.0 - smoothstep(radius - aa, radius + aa, distance);
          dots *= smoothstep(0.0, 0.02, coverage);
          float printed = tone < 0.5 ? dots : 1.0 - dots;
          gl_FragColor = vec4(mix(dark, light, printed), 1.0);
        }
      `,
    });
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.cyanotype);
    this.composer.addPass(this.halftone);
  }

  resize(width: number, height: number): void {
    this.composer.setSize(width, height);
    // CSS pixels keep the print scale consistent on Retina screens.
    this.halftone.uniforms.resolution.value.set(width, height);
  }

  dispose(): void {
    this.renderPass.dispose();
    this.outputPass.dispose();
    this.cyanotype.dispose();
    this.halftone.dispose();
    this.composer.dispose();
  }
}
