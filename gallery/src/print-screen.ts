/** The rotated, jittered halftone screen shared by both cloud studies. */
export const printScreen = `
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  void screenCell(vec2 pixel, float dotSize, bool square, out vec2 grid, out float seed, out vec2 jitter) {
    vec2 rotated = mat2(0.7071, -0.7071, 0.7071, 0.7071) * pixel;
    grid = (square ? pixel : rotated) / dotSize;
    vec2 id = floor(grid);
    seed = hash(id);
    jitter = vec2(seed, hash(id + 19.7)) - 0.5;
  }
  float screenInk(vec2 grid, float seed, vec2 jitter, float coverage, bool square, out float radius, out float aa) {
    vec2 cell = fract(grid) - 0.5 + jitter * (square ? 0.0 : 0.24);
    radius = coverage < 0.7854
      ? sqrt(coverage / 3.14159265)
      : mix(0.5, 0.71, (coverage - 0.7854) / 0.2146);
    radius *= 0.65 + 0.70 * seed;
    if (square) radius = 0.5 * sqrt(coverage);
    float angle = atan(cell.y, cell.x);
    float distance = length(cell) * (1.0 + 0.055 * sin(angle * 5.0 + seed * 6.28));
    if (square) distance = max(abs(cell.x), abs(cell.y));
    aa = max(fwidth(distance) * 0.65, 0.001);
    return 1.0 - smoothstep(radius - aa, radius + aa, distance);
  }
`;
