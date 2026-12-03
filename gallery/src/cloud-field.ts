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
// front, rear and mask draws then interpolate the same soft optical boundary.
export const vaporVertex = `
  varying vec2 vapor;
  ${cloudField}
  float lobe(vec3 q, vec3 center, vec3 radii) {
    vec3 offset = (q-center)/radii;
    return exp(-dot(offset,offset));
  }
  vec2 cloudVolume(vec3 point, vec3 eye, float seed) {
    vec3 ray = normalize(point-eye);
    vec3 closest = eye - dot(eye,ray)*ray;
    float halfChord = sqrt(max(0.0,1.0-dot(closest,closest)));
    float stride = 2.0*halfChord/10.0;
    vec3 q = closest + ray*(0.5*stride-halfChord);
    float transmission = 1.0, scattered = 0.0;
    for (int i=0; i<10; i++) {
      vec3 billow = q + (noise(q*3.4 + seed)-0.5)*vec3(0.24,0.32,0.18);
      float envelope = lobe(billow,vec3(0,-0.19,0),vec3(0.78,0.28,0.62))
        + 0.86*lobe(billow,vec3(-0.39,0.02,0.08),vec3(0.28,0.35,0.36))
        + lobe(billow,vec3(0.19*sin(seed),0.19,0),vec3(0.31,0.43,0.49))
        + 0.74*lobe(billow,vec3(0.43,0.03,-0.10),vec3(0.28,0.30,0.40));
      envelope *= 1.0 - smoothstep(0.60,1.0,dot(q,q));
      if (envelope > 0.06) {
        vec2 field = cloudDensityLight(q*vec3(6.7,3.4,3.3)+vec3(seed,1.8,3.1),envelope);
        float absorb = 1.0-exp(-2.3*field.x*stride);
        float sun = smoothstep(0.18,0.95,field.y+q.y*0.65);
        scattered += transmission*absorb*sun;
        transmission *= 1.0-absorb;
      }
      q += ray*stride;
    }
    float opacity = 1.0-transmission;
    return vec2(opacity,scattered/max(0.001,opacity));
  }
`;
