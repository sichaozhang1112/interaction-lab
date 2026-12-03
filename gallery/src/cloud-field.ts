// The tree sky and the meadow volumes share the same five-octave cloud field.
export const cloudField = `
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
  vec2 cloudDensityLight(vec3 p, float envelope) {
    float mass = cloud(p);
    float density = smoothstep(0.10, 0.72, envelope * (0.50 + mass));
    float light = clamp((mass - cloud(p + vec3(-0.15, 0.25, 0.05))) * 3.0 + 0.6, 0.0, 1.0);
    return vec2(density, light);
  }
`;
