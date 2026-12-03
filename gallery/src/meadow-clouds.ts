import * as THREE from "three";
import { cloudField } from "./cloud-field";
import { printScreen } from "./print-screen";

/** Integrate the tree scene's cloud density through each three-dimensional bank. */
export function createMeadowCloudMaterial() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: { dotSize: { value: 5 } },
    vertexShader: `
      varying vec3 point, eye;
      varying float seed;
      void main() {
        mat4 world = modelMatrix;
        eye = (inverse(world) * vec4(cameraPosition, 1.0)).xyz;
        point = position;
        seed = dot(world[3].xz, vec2(0.17, 0.23));
        gl_Position = projectionMatrix * viewMatrix * world * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 point, eye;
      varying float seed;
      uniform float dotSize;
      ${cloudField}
      ${printScreen}
      float lobe(vec3 q, vec3 center, vec3 radii) {
        vec3 offset = (q - center) / radii;
        return exp(-dot(offset, offset));
      }
      void main() {
        vec3 ray = normalize(point - eye);
        float along = -dot(eye, ray);
        vec3 closest = eye + along * ray;
        float halfChord = sqrt(max(0.0, 1.0 - dot(closest, closest)));
        float stride = 2.0 * halfChord / 10.0;
        vec3 q = closest + ray * (0.5 * stride - halfChord);
        vec3 radiance = vec3(0.0);
        float transmission = 1.0;
        for (int i = 0; i < 10; i++) {
          vec3 billow = q + (noise(q * 3.4 + seed) - 0.5) * vec3(0.24,0.32,0.18);
          float envelope = lobe(billow, vec3(0.0,-0.19,0.0), vec3(0.78,0.28,0.62))
            + 0.86 * lobe(billow, vec3(-0.39,0.02,0.08), vec3(0.28,0.35,0.36))
            + lobe(billow, vec3(0.19*sin(seed),0.19,0.0), vec3(0.31,0.43,0.49))
            + 0.74 * lobe(billow, vec3(0.43,0.03,-0.10), vec3(0.28,0.30,0.40));
          envelope *= 1.0 - smoothstep(0.60, 1.0, dot(q,q));
          if (envelope > 0.06) {
            vec3 p = q * vec3(6.7, 3.4, 3.3) + vec3(seed, 1.8, 3.1);
            vec2 field = cloudDensityLight(p, envelope);
            float scatter = 1.0 - exp(-2.3 * field.x * stride);
            float sun = smoothstep(0.18, 0.95, field.y + q.y * 0.65);
            vec3 light = mix(vec3(0.24,0.34,0.49), vec3(1.55,1.51,1.39), sun);
            radiance += transmission * scatter * light;
            transmission *= 1.0 - scatter;
          }
          q += ray * stride;
        }
        float opacity = 1.0 - transmission;
        if (opacity < 0.005) discard;
        vec2 grid, jitter;
        float dotSeed, radius, aa;
        screenCell(gl_FragCoord.xy, dotSize, false, grid, dotSeed, jitter);
        float coverage = mix(0.58, 0.08, opacity);
        float ink = screenInk(grid, dotSeed, jitter, coverage, false, radius, aa);
        // Modulate vapor density at the edges while leaving daylight colors intact.
        gl_FragColor = vec4(radiance / opacity, opacity * (1.0 - ink * 0.48));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  material.onBeforeRender = (renderer) => {
    material.uniforms.dotSize.value = 5 * renderer.getPixelRatio();
  };
  return material;
}
