import * as THREE from "three";

/** A distant sky dome, rendered through the same cyanotype and paper passes as the tree. */
export class PrintedSky {
  private readonly geometry = new THREE.SphereGeometry(140, 32, 20);
  private readonly material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { drift: { value: 0 }, illumination: { value: 1 } },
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
      varying vec3 direction;
      float hash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
      }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float cloud(vec3 p) {
        float sum = 0.0, weight = 0.55;
        for (int i = 0; i < 5; i++) {
          sum += noise(p) * weight;
          p = p * 2.08 + vec3(9.2, 3.4, 5.7);
          weight *= 0.48;
        }
        return sum;
      }
      vec2 bankOffset(vec2 angular, vec2 center) {
        vec2 delta = angular - center;
        delta.x = mod(delta.x + 0.8, 1.6) - 0.8;
        return delta;
      }
      void main() {
        vec3 d = normalize(direction);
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
        float mass = cloud(p);
        float density = smoothstep(0.10, 0.72, envelope * (0.50 + mass));
        density *= smoothstep(-0.2, 0.05, d.y);
        float volume = clamp((mass - cloud(p + vec3(-0.15, 0.25, 0.05))) * 3.0 + 0.6, 0.0, 1.0);
        float sky = mix(0.004, 0.010, pow(1.0 - max(d.y, 0.0), 2.0));
        float luminance = mix(sky, mix(0.040, 0.080, volume), density * 0.78);
        gl_FragColor = vec4(vec3(luminance * illumination), 1.0);
      }
    `,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);

  constructor() {
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  setIllumination(value: number): void {
    this.material.uniforms.illumination.value = value;
  }

  update(seconds: number, camera: THREE.Camera): void {
    this.mesh.position.copy(camera.position);
    this.material.uniforms.drift.value = (seconds * 0.012) % 1.6;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
