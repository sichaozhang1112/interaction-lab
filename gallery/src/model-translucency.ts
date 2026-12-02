import * as THREE from "three";
import type { TreePrint } from "./tree-print";

/** Front and back shells develop the translucent form over the printed paper. */
export function setupTranslucency(
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>,
  print: TreePrint,
  shrinkInner: boolean,
  surfaceGeometry: THREE.BufferGeometry,
) {
  const hasJoins = mesh.geometry.hasAttribute("joinVisibility");
  const joinVertex = hasJoins
    ? "attribute float joinVisibility; varying float shellJoin;\n"
    : "";
  const joinFragment = hasJoins ? "varying float shellJoin;\n" : "";
  const joinAssign = hasJoins ? "shellJoin = joinVisibility;" : "";
  const joinClip = hasJoins ? "if (shellJoin < 0.0) discard;" : "";
  const uniforms = {
    shellSurface: { value: 0.4 },
    shellEdge: { value: 0.64 },
    shellHighlight: { value: 0.43 },
    shellOverlap: { value: 0.66 },
    shellBack: { value: 0 },
  };
  const back = new THREE.Mesh(mesh.geometry, mesh.material.clone());
  back.material.side = THREE.BackSide;
  back.renderOrder = 1;
  back.material.thickness *= 0.35;
  mesh.renderOrder = 2;
  mesh.parent!.add(back);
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
  patch(mesh.material, false);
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
  const maskMesh = new THREE.Mesh(surfaceGeometry, maskMaterial);
  maskMesh.matrixAutoUpdate = false;
  maskMesh.frustumCulled = false;
  maskScene.add(maskMesh);
  print.halftone.uniforms.surfaceMask.value = target.texture;
  print.halftone.uniforms.surfaceAware.value = true;
  print.halftone.uniforms.surfaceCoverage.value = 0.61;
  print.halftone.uniforms.surfaceFollow.value = 0.75;
  const innerScale = shrinkInner
    ? 1 - THREE.MathUtils.clamp(mesh.material.thickness * 0.055, 0.018, 0.2)
    : 1;
  const bufferSize = new THREE.Vector2();

  return function renderMask(
    renderer: THREE.WebGLRenderer,
    camera: THREE.Camera,
  ) {
    back.position.copy(mesh.position);
    back.quaternion.copy(mesh.quaternion);
    back.scale.copy(mesh.scale).multiplyScalar(innerScale);
    if (!print.halftone.enabled) return;
    mesh.updateWorldMatrix(true, false);
    maskMesh.matrix.copy(mesh.matrixWorld);
    const size = renderer.getDrawingBufferSize(bufferSize);
    if (target.width !== size.x || target.height !== size.y)
      target.setSize(size.x, size.y);
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(maskScene, camera);
    renderer.setRenderTarget(previous);
  };
}
