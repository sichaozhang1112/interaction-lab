const params = new URLSearchParams(location.search);
const palette = params.get("palette");
if (params.get("scene") === "forest" || (palette && palette !== "living")) {
  void import("./forest");
} else if (params.get("scene") === "modeled") {
  void import("./botanical");
} else if (params.get("scene") === "painted") {
  void import("./painted-garden");
} else {
  void import("./model-garden");
}
export {};
