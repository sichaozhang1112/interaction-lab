import * as THREE from "three";
import type { TreePrint } from "./tree-print";

const defaults = {
  surface: 40,
  edge: 64,
  highlight: 43,
  overlap: 66,
  coverage: 61,
  follow: 75,
};
const specs = [
  ["surface", "表面显影"],
  ["edge", "边缘显影"],
  ["highlight", "高光透底"],
  ["overlap", "叠层增白"],
  ["coverage", "表面半调覆盖"],
  ["follow", "半调随形强度"],
] as const;
const key = "cyanotype-object-translucency-v1";

/** Shared translucent material and surface mask for every cyanotype model. */
export function setupTranslucency(
  cube: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>,
  scene: THREE.Scene,
  print: TreePrint,
  options: { shrinkInner?: boolean; onChange?: () => void } = {},
) {
  const state = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    for (const [name] of specs)
      if (Number.isFinite(saved?.[name]))
        state[name] = THREE.MathUtils.clamp(saved[name], 0, 100);
  } catch {
    /* Defaults also work without storage. */
  }
  const hasJoins = cube.geometry.hasAttribute("joinVisibility");
  const joinVertex = hasJoins
    ? "attribute float joinVisibility; varying float shellJoin;\n"
    : "";
  const joinFragment = hasJoins ? "varying float shellJoin;\n" : "";
  const joinAssign = hasJoins ? "shellJoin = joinVisibility;" : "";
  const joinClip = hasJoins ? "if (shellJoin < 0.0) discard;" : "";
  const uniforms = {
    shellSurface: { value: 0.24 },
    shellEdge: { value: 0.75 },
    shellHighlight: { value: 0.65 },
    shellOverlap: { value: 0.35 },
    shellBack: { value: 0 },
  };
  const back = new THREE.Mesh(cube.geometry, cube.material.clone());
  back.material.side = THREE.BackSide;
  back.renderOrder = 1;
  back.scale.setScalar(0.94);
  cube.renderOrder = 2;
  cube.parent!.add(back);
  back.frustumCulled = false;
  function patch(material: THREE.MeshPhysicalMaterial, rear: boolean) {
    material.transparent = true;
    material.depthWrite = false;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, {
        shellBack: { value: rear ? 1 : 0 },
      });
      shader.vertexShader =
        joinVertex +
        "varying vec3 shellLocalNormal; varying vec3 shellLocalPosition;\n" +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nshellLocalNormal = normal; shellLocalPosition = position;" +
          joinAssign,
      );
      shader.fragmentShader =
        joinFragment +
        `varying vec3 shellLocalNormal; varying vec3 shellLocalPosition;\nuniform float shellSurface, shellEdge, shellHighlight, shellOverlap, shellBack;\n` +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        ${joinClip}
        float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
        float rim = pow(1.0 - facing, 2.1);
        float thicknessEdge = smoothstep(0.04, 0.32, 1.0 - max(max(abs(shellLocalNormal.x), abs(shellLocalNormal.y)), abs(shellLocalNormal.z)));
        float structure = max(rim, thicknessEdge * 0.32);
        float film = shellSurface * (0.88 + 0.12 * sin(shellLocalPosition.x * 12.0 + sin(shellLocalPosition.y * 9.0)));
        float highlightLevel = smoothstep(0.55, 1.7, max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b));
        float coat = clamp(film + structure * shellEdge, 0.0, 1.0);
        coat *= 1.0 - shellHighlight * highlightLevel * (1.0 - rim) * 0.65;
        outgoingLight += vec3(structure * shellEdge * 0.6);
        if (shellBack > 0.5) coat *= shellOverlap * 0.8;
        #include <opaque_fragment>
        gl_FragColor.a *= coat;
        ${hasJoins ? "gl_FragColor.a *= smoothstep(0.0, 1.0, shellJoin);" : ""}
      `,
      );
    };
    material.customProgramCacheKey = () => `thin-shell-${rear}-${hasJoins}`;
    material.needsUpdate = true;
  }
  patch(cube.material, false);
  patch(back.material, true);
  const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
  const maskMaterial = new THREE.ShaderMaterial({
    vertexShader:
      joinVertex +
      `varying vec3 n; varying vec3 v; varying vec3 localNormal;
      void main(){ ${joinAssign} localNormal=normal; n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.0); v=-p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader:
      joinFragment +
      `varying vec3 n; varying vec3 v; varying vec3 localNormal;
      void main(){ ${joinClip} float rim=pow(1.0-abs(dot(normalize(n),normalize(v))),1.5);
      vec3 a=abs(normalize(localNormal)); float rounded=smoothstep(0.005,0.18,1.0-max(max(a.x,a.y),a.z));
      gl_FragColor=vec4(max(rim,rounded*.75),1.0,0.0,1.0); }`,
  });
  const maskScene = new THREE.Scene();
  maskScene.background = new THREE.Color(0);
  const maskMesh = new THREE.Mesh(cube.geometry, maskMaterial);
  maskScene.add(maskMesh);
  print.halftone.uniforms.surfaceMask.value = target.texture;
  print.halftone.uniforms.surfaceAware.value = true;
  function apply(persist = true) {
    uniforms.shellSurface.value = state.surface / 100;
    uniforms.shellEdge.value = state.edge / 100;
    uniforms.shellHighlight.value = state.highlight / 100;
    uniforms.shellOverlap.value = state.overlap / 100;
    print.halftone.uniforms.surfaceCoverage.value = state.coverage / 100;
    print.halftone.uniforms.surfaceFollow.value = state.follow / 100;
    for (const [name] of specs) {
      (document.getElementById(`shell-${name}`) as HTMLInputElement).value =
        String(state[name]);
      document.getElementById(`shell-${name}-value`)!.textContent =
        `${state[name]}%`;
    }
    options.onChange?.();
    if (persist)
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        /* Optional persistence. */
      }
  }
  for (const [name, label] of specs) {
    document
      .getElementById("translucency-controls")!
      .insertAdjacentHTML(
        "beforeend",
        `<label for="shell-${name}">${label}<output id="shell-${name}-value"></output></label><input id="shell-${name}" type="range" min="0" max="100">`,
      );
    document.getElementById(`shell-${name}`)!.oninput = (event) => {
      state[name] = Number((event.target as HTMLInputElement).value);
      apply();
    };
  }
  document.getElementById("reset-translucency")!.onclick = () => {
    Object.assign(state, defaults);
    apply();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== key) return;
    try {
      const saved = JSON.parse(event.newValue || "null");
      for (const [name] of specs)
        if (Number.isFinite(saved?.[name]))
          state[name] = THREE.MathUtils.clamp(saved[name], 0, 100);
      apply(false);
    } catch {
      /* Ignore damaged settings. */
    }
  };
  window.addEventListener("storage", onStorage);
  apply(false);
  return {
    dispose() {
      window.removeEventListener("storage", onStorage);
      back.removeFromParent();
      back.material.dispose();
      target.dispose();
      maskMaterial.dispose();
    },
    syncMaterial() {
      const m = cube.material,
        b = back.material;
      b.color.copy(m.color);
      b.roughness = m.roughness;
      b.ior = m.ior;
      if (b.transmission > 0 !== m.transmission > 0) b.needsUpdate = true;
      b.transmission = m.transmission;
      b.thickness = m.thickness * 0.35;
      b.attenuationColor.copy(m.attenuationColor);
      b.envMapIntensity = m.envMapIntensity;
      b.wireframe = m.wireframe;
      back.geometry = cube.geometry;
      maskMesh.geometry = cube.geometry;
      // The inner wall follows the user-controlled thickness, never closes the cavity.
      back.position.copy(cube.position);
      back.quaternion.copy(cube.quaternion);
      back.scale
        .copy(cube.scale)
        .multiplyScalar(
          options.shrinkInner === false
            ? 1
            : 1 - THREE.MathUtils.clamp(m.thickness * 0.055, 0.018, 0.2),
        );
    },
    renderMask(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
      this.syncMaterial();
      cube.updateWorldMatrix(true, false);
      maskMesh.matrixAutoUpdate = false;
      maskMesh.matrix.copy(cube.matrixWorld);
      maskMesh.frustumCulled = false;
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      if (target.width !== size.x || target.height !== size.y)
        target.setSize(size.x, size.y);
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(maskScene, camera);
      renderer.setRenderTarget(previous);
    },
  };
}
