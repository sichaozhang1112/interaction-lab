import * as THREE from "three";
import { cloudField } from "./cloud-field";

// Angular travel in radians per second across the tree study's sky dome.
export const cloudDriftRate = 0.012;

/** A distant sky dome, rendered through the same cyanotype and paper passes as the tree. */
export class PrintedSky {
  private readonly geometry = new THREE.SphereGeometry(140, 32, 20);
  private readonly material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      drift: { value: 0 },
      illumination: { value: 1 },
      domeClouds: { value: true },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float drift;
      uniform float illumination;
      uniform bool domeClouds;
      varying vec3 direction;
      ${cloudField}
      vec2 bankOffset(vec2 angular, vec2 center) {
        vec2 delta = angular - center;
        delta.x = mod(delta.x + 0.8, 1.6) - 0.8;
        return delta;
      }
      void main() {
        vec3 d = normalize(direction);
        float sky = mix(0.004, 0.010, pow(1.0 - max(d.y, 0.0), 2.0));
        if (!domeClouds) {
          gl_FragColor = vec4(vec3(sky * illumination), 1.0);
          return;
        }
        // Angular cloud banks sit in the sky, so their projection follows the frozen camera.
        vec2 angular = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
        angular.x += drift;
        vec2 a = bankOffset(angular, vec2(0.02, 0.25)) / vec2(0.16, 0.085);
        vec2 b = bankOffset(angular, vec2(0.66, 0.50)) / vec2(0.22, 0.11);
        vec2 c = bankOffset(angular, vec2(0.30, 0.85)) / vec2(0.25, 0.09);
        float envelope = exp(-dot(a,a)) + exp(-dot(b,b)) + 0.65 * exp(-dot(c,c));
        // Translate cloud detail with its silhouette; periodic coordinates avoid loop seams.
        float phase = angular.x * 6.2831853 / 1.6;
        vec3 p = vec3(sin(phase) * 3.3, angular.y * 18.0, cos(phase) * 3.3) + vec3(0.0, 1.8, 3.1);
        vec2 sampleCloud = cloudDensityLight(p, envelope);
        float density = sampleCloud.x * smoothstep(-0.2, 0.05, d.y);
        float volume = sampleCloud.y;
        float luminance = mix(sky, mix(0.040, 0.080, volume), density * 0.78);
        gl_FragColor = vec4(vec3(luminance * illumination), 1.0);
      }
    `,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);

  constructor(domeClouds = true) {
    this.material.uniforms.domeClouds.value = domeClouds;
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  setIllumination(value: number): void {
    this.material.uniforms.illumination.value = value;
  }

  update(seconds: number, camera: THREE.Camera): void {
    this.mesh.position.copy(camera.position);
    this.material.uniforms.drift.value = (seconds * cloudDriftRate) % 1.6;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
