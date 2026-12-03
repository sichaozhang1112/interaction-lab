import type { BufferGeometry, IUniform } from "three";

// World-space gusts travel across patches. The same waves drive a blossom and its landing site.
const waves = [
  { amplitude: 0.125, rate: 1.48, x: 0.25, z: 0.13 },
  { amplitude: 0.055, rate: 2.33, x: 0.49, z: -0.21 },
];
export const crosswind = 0.32;

export function windblown(geometry: BufferGeometry, time: IUniform<number>) {
  geometry.userData.windTime = time;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const amplitude = waves.reduce((total, wave) => total + wave.amplitude, 0);
  geometry.boundingSphere!.radius +=
    amplitude * Math.hypot(1, crosswind) * geometry.boundingBox!.max.y ** 2;
  return geometry;
}

export function meadowBreeze(x: number, z: number, seconds: number): number {
  let bend = 0;
  for (const wave of waves) {
    bend +=
      wave.amplitude * Math.sin(wave.rate * seconds - wave.x * x - wave.z * z);
  }
  return Math.min(1, seconds) * bend;
}

export const windVertex = `
  uniform float meadowTime;
  vec2 stemBend() {
    mat4 plant = modelMatrix;
    #ifdef USE_INSTANCING
      plant = plant * instanceMatrix;
    #endif
    vec2 root = plant[3].xz;
    float bend = min(1.0, meadowTime) * (${waves
      .map(
        (w) =>
          `${w.amplitude} * sin(${w.rate} * meadowTime - dot(root, vec2(${w.x}, ${w.z})))`,
      )
      .join(" + ")});
    vec2 direction = vec2(1.0, ${crosswind}) * bend;
    return vec2(dot(direction, normalize(plant[0].xz)), dot(direction, normalize(plant[2].xz)));
  }
  vec3 bendPosition(vec3 p, vec2 bend) {
    float height = max(p.y, 0.0);
    p.xz += bend * height * height;
    return p;
  }
  vec3 bendNormal(vec3 n, float height, vec2 bend) {
    n.y -= 2.0 * max(height, 0.0) * dot(n.xz, bend);
    return normalize(n);
  }
`;
