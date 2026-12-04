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

// The cloud asset is a density volume. Sample its chord once per hull vertex;
// front and mask draws then refine the silhouette with fine wispy cumulus detail.
export const vaporVertex = `
  varying vec2 vapor;
  varying vec3 vaporPoint;
  ${cloudField}
  float lobe(vec3 q, vec3 center, vec3 radii) {
    vec3 offset = (q-center)/radii;
    return exp(-dot(offset,offset));
  }
  vec2 cloudVolume(vec3 point, vec3 eye, float seed) {
    // Each bank starts at its composed shape. Its flanks and crest then billow at different rates.
    vec3 phase = seed * vec3(0.71, 1.09, 0.47) + vec3(0.4, 2.1, 4.0);
    float billowTime = cloudTime * 1.25;
    vec3 swell = sin(phase + billowTime * vec3(0.14, 0.102, 0.128)) - sin(phase);
    vec3 flow = vec3(-0.38 * swell.y, 0.34 * swell.z, 0.22 * swell.x);
    vaporPoint = point * vec3(9.4, 7.6, 8.0) + vec3(seed * 1.7, 1.3, seed * 0.9) + flow;
    vec3 ray = normalize(point-eye);
    vec3 closest = eye - dot(eye,ray)*ray;
    float halfChord = sqrt(max(0.0,1.0-dot(closest,closest)));
    float stride = 2.0*halfChord/12.0;
    vec3 q = closest + ray*(0.5*stride-halfChord);
    float transmission = 1.0, scattered = 0.0;
    float s1 = sin(seed * 1.37);
    float s2 = cos(seed * 2.13);
    float s3 = sin(seed * 3.07);
    vec3 leftCenter = vec3(-0.32 + 0.12 * s1, -0.02 + 0.08 * s3, 0.05) + vec3(-0.082, 0.11, 0.04) * swell.x;
    vec3 rightCenter = vec3(0.36 - 0.10 * s2, 0.02 + 0.09 * s1, -0.06) + vec3(0.09, 0.085, -0.03) * swell.y;
    vec3 crestCenter = vec3(-0.10 * s3, 0.36, -0.03) + vec3(0.06, 0.15, 0.035) * swell.z;
    vec3 leftRadii = vec3(0.28, 0.34, 0.34) * (1.0 + 0.22 * swell.x);
    vec3 rightRadii = vec3(0.27, 0.32, 0.34) * (1.0 + 0.20 * swell.y);
    vec3 crestRadii = vec3(0.24, 0.28, 0.26) * (1.0 + 0.24 * swell.z);
    vec3 mass = max(vec3(0.0), 1.0 + vec3(0.85, 0.72, 0.90) * swell);
    vec2 wisps = max(vec2(0.0), 1.0 + vec2(0.78 * swell.z - 0.32 * swell.x, -0.76 * swell.x + 0.26 * swell.y));
    // An eroding channel between the core and a shoulder lets wisps detach, then condense again.
    vec3 gapCenter = vec3(0.31 * sign(s1) + 0.06 * swell.y, 0.12 + 0.09 * s2, 0.0);
    float erosion = 0.94 * smoothstep(0.0, 1.3, abs(swell.x - swell.y));
    for (int i=0; i<12; i++) {
      // Multi-scale turbulent displacement breaks the smooth ellipsoid into craggy cumulus billows.
      vec3 warp = vec3(
        noise(q * 2.8 + seed + flow) - 0.5,
        noise(q * 3.1 + seed + 11.4 + flow) - 0.5,
        noise(q * 2.8 + seed + 23.7 + flow) - 0.5
      ) * vec3(0.36, 0.34, 0.28);
      vec3 billow = q + warp;
      float envelope = 0.85 * lobe(billow, vec3(0.0, -0.24, 0.0), vec3(0.68, 0.19, 0.52))
        + (0.88 + 0.18 * s2) * mass.x * lobe(billow, leftCenter, leftRadii)
        + (1.08 + 0.16 * s1) * lobe(billow, vec3(0.18 * s1, 0.18 + 0.10 * s2, 0.02), vec3(0.30, 0.42, 0.38))
        + (0.82 - 0.15 * s3) * mass.y * lobe(billow, rightCenter, rightRadii)
        + 0.62 * wisps.x * lobe(billow, vec3(-0.54 - 0.09 * swell.z, -0.14 + 0.06 * s2, -0.04), vec3(0.24, 0.20, 0.26))
        + 0.58 * wisps.y * lobe(billow, vec3(0.54 + 0.08 * swell.x, -0.12 - 0.05 * s1, 0.05), vec3(0.24, 0.20, 0.26))
        + 0.72 * mass.z * lobe(billow, crestCenter, crestRadii);
      envelope *= cloudDensity * (1.0 - erosion * lobe(billow, gapCenter, vec3(0.16, 0.28, 0.55)));
      // Fade density completely before the hull boundary so no ellipsoid rim ever appears.
      envelope *= 1.0 - smoothstep(0.30, 0.86, dot(q,q));
      if (envelope > 0.04) {
        vec2 field = cloudDensityLight(q*vec3(5.6,3.8,3.4)+vec3(seed,1.8,3.1)+flow, envelope);
        float absorb = 1.0-exp(-2.4*field.x*stride);
        // Sculpted cumulus self-shadowing: luminous upper-left billows, deep cyanotype undersides.
        float sun = smoothstep(0.06, 0.94, field.y * 0.82 + q.y * 0.84 - q.x * 0.22 - 0.02);
        scattered += transmission*absorb*sun;
        transmission *= 1.0-absorb;
      }
      q += ray*stride;
    }
    float opacity = 1.0-transmission;
    return vec2(opacity,scattered/max(0.001,opacity));
  }
`;

export const vaporFragment = `
  varying vec2 vapor;
  varying vec3 vaporPoint;
  float vaporHash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float vaporNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(vaporHash(i), vaporHash(i + vec3(1,0,0)), f.x),
          mix(vaporHash(i + vec3(0,1,0)), vaporHash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(vaporHash(i + vec3(0,0,1)), vaporHash(i + vec3(1,0,1)), f.x),
          mix(vaporHash(i + vec3(0,1,1)), vaporHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  vec2 cloudDetail() {
    float n1 = vaporNoise(vaporPoint);
    float n2 = vaporNoise(vaporPoint * 2.15 + 7.3);
    float n3 = vaporNoise(vaporPoint * 4.4 + 19.1);
    float n = n1 * 0.50 + n2 * 0.32 + n3 * 0.18;
    // Feathery cumulus edges and powdery internal puff modulation.
    float wisp = (n - 0.48) * 0.78 * smoothstep(0.0, 0.26, vapor.x);
    float alpha = smoothstep(0.10, 0.78, vapor.x + wisp);
    float shade = clamp(vapor.y * (0.72 + 0.44 * n) + (n2 - 0.5) * 0.26, 0.0, 1.0);
    return vec2(alpha, shade);
  }
`;
