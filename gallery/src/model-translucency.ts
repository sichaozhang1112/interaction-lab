import * as THREE from "three";
import type { TreePrint } from "./tree-print";
import { vaporVertex } from "./cloud-field";

type ModelMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
export interface PrintSurface {
  mesh: ModelMesh;
  shrinkInner?: boolean;
  surfaceGeometry?: THREE.BufferGeometry;
}

function shellMaterials(
  front: THREE.MeshPhysicalMaterial,
  hasJoins: boolean,
  cloud: boolean,
  innerScale: number,
  depthUniforms: Record<string, THREE.IUniform> | null,
) {
  const joinVertex = hasJoins
    ? "attribute float joinVisibility; varying float shellJoin;\n"
    : "";
  const joinFragment = hasJoins ? "varying float shellJoin;\n" : "";
  const joinAssign = hasJoins ? "shellJoin = joinVisibility;" : "";
  const joinClip = hasJoins ? "if (shellJoin < 0.0) discard;" : "";
  const volumeVertex = cloud ? vaporVertex : "";
  const volumeAssign = cloud
    ? "vapor = cloudVolume(position, (inverse(modelMatrix) * vec4(cameraPosition,1.0)).xyz, dot(modelMatrix[3].xz, vec2(0.17,0.23)));"
    : "";
  const uniforms = {
    shellSurface: { value: 0.4 },
    shellEdge: { value: 0.64 },
    shellHighlight: { value: 0.43 },
    shellOverlap: { value: 0.66 },
    shellBack: { value: 0 },
  };
  function patch(material: THREE.MeshPhysicalMaterial, rear: boolean) {
    material.transparent = true;
    material.depthWrite = false;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, {
        shellBack: { value: rear ? 1 : 0 },
      });
      if (depthUniforms) {
        Object.assign(shader.uniforms, depthUniforms);
        shader.fragmentShader =
          "uniform sampler2D surfaceDepth; uniform vec2 printSize, printClip;\n" +
          shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `
          #include <clipping_planes_fragment>
          float nearestZ = texture2D(surfaceDepth, gl_FragCoord.xy / printSize).r;
          float nearest = printClip.x * printClip.y / (printClip.y - nearestZ * (printClip.y - printClip.x));
          // Hidden plants must not expose the same area of paper through dozens of shells.
          if (vViewPosition.z > nearest + max(0.12, nearest * 0.018)) discard;
        `,
        );
      }
      shader.vertexShader =
        joinVertex +
        volumeVertex +
        "varying vec3 shellLocalNormal; varying vec3 shellLocalPosition;\n" +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nshellLocalNormal = normal; shellLocalPosition = position;" +
          joinAssign +
          volumeAssign +
          (rear
            ? "\n#ifdef USE_INSTANCING\n transformed *= " +
              innerScale.toFixed(8) +
              ";\n#endif\n"
            : ""),
      );
      shader.fragmentShader =
        joinFragment +
        (cloud ? "varying vec2 vapor;\n" : "") +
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
        ${cloud ? "coat *= vapor.x; outgoingLight = 0.05 * outgoingLight + vec3(0.13 + 0.57 * vapor.y);" : ""}
        #include <opaque_fragment>
        gl_FragColor.a *= coat;
        ${hasJoins ? "gl_FragColor.a *= smoothstep(0.0, 1.0, shellJoin);" : ""}
      `,
      );
    };
    material.customProgramCacheKey = () =>
      `thin-shell-${rear}-${hasJoins}-${cloud}-${rear ? innerScale : 1}-${!!depthUniforms}`;
    material.needsUpdate = true;
  }
  const rear = front.clone();
  rear.side = THREE.BackSide;
  rear.thickness *= 0.35;
  patch(front, false);
  patch(rear, true);

  const mask = new THREE.ShaderMaterial({
    vertexColors: !!depthUniforms,
    depthWrite: !cloud,
    vertexShader:
      joinVertex +
      volumeVertex +
      `
      varying vec3 n, v, localNormal, pigment;
      void main() {
        ${joinAssign} ${volumeAssign}
        localNormal = normal;
        ${depthUniforms ? "pigment = color.rgb;\n#ifdef USE_INSTANCING_COLOR\n pigment *= instanceColor;\n#endif" : ""}
        vec4 local = vec4(position, 1.0);
        vec3 objectNormal = normal;
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          mat3 basis = mat3(instanceMatrix);
          objectNormal = basis * (objectNormal / vec3(dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2])));
        #endif
        n = normalize(normalMatrix * objectNormal);
        vec4 p = modelViewMatrix * local;
        v = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader:
      joinFragment +
      (cloud ? "varying vec2 vapor;\n" : "") +
      (depthUniforms ? "layout(location=1) out vec4 pigmentOutput;\n" : "") +
      `
      varying vec3 n, v, localNormal, pigment;
      void main() {
        ${joinClip}
        float facing = abs(dot(normalize(n),normalize(v)));
        float rim = pow(1.0-facing, 1.5);
        vec3 a = abs(normalize(localNormal));
        float rounded = smoothstep(0.005,0.18,1.0-max(max(a.x,a.y),a.z));
        float coverage = ${cloud ? "vapor.x" : "1.0"};
        if (coverage < 0.01) discard;
        gl_FragColor = vec4(max(rim,rounded*.75), coverage, 0.0, 1.0);
        ${depthUniforms ? `pigmentOutput = sRGBTransferOETF(vec4(pigment, ${cloud ? "0.0" : "1.0"}));` : ""}
      }`,
  });
  return { front, rear, mask };
}

// The two shell draws and the pigment pass use the same instance transforms as the artwork.
function surfaceCopy(
  mesh: ModelMesh,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
) {
  if (!(mesh instanceof THREE.InstancedMesh))
    return new THREE.Mesh(geometry, material);
  const copy = new THREE.InstancedMesh(geometry, material, 0);
  copy.instanceMatrix = mesh.instanceMatrix;
  copy.instanceColor = mesh.instanceColor;
  copy.count = mesh.count;
  return copy;
}

export function setupTranslucency(surfaces: PrintSurface[], print: TreePrint) {
  const colored = print.halftone.uniforms.pigmentStrength.value > 0;
  const target = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    count: colored ? 2 : 1,
  });
  const bufferSize = new THREE.Vector2();
  const clip = new THREE.Vector2();
  target.depthTexture = colored ? new THREE.DepthTexture(1, 1) : null;
  const depthUniforms = colored
    ? {
        surfaceDepth: { value: target.depthTexture },
        printSize: { value: bufferSize },
        printClip: { value: clip },
      }
    : null;
  if (colored) {
    print.halftone.uniforms.pigmentMap.value = target.textures[1];
    print.cyanotype.uniforms.usePigmentValues.value = true;
  }
  const maskScene = new THREE.Scene();
  maskScene.background = new THREE.Color(0);
  const materials = new Map<string, ReturnType<typeof shellMaterials>>();
  const patched = new Set<THREE.Material>();
  const layers = surfaces.map(
    ({ mesh, shrinkInner = true, surfaceGeometry = mesh.geometry }) => {
      const innerScale = shrinkInner
        ? 1 - THREE.MathUtils.clamp(mesh.material.thickness * 0.055, 0.018, 0.2)
        : 1;
      const joined = mesh.geometry.hasAttribute("joinVisibility");
      const cloud = mesh.geometry.userData.cloudBank === true;
      const key = [mesh.material.uuid, joined, cloud, innerScale].join("/");
      let pair = materials.get(key);
      if (!pair) {
        const front = patched.has(mesh.material)
          ? mesh.material.clone()
          : mesh.material;
        patched.add(mesh.material);
        pair = shellMaterials(front, joined, cloud, innerScale, depthUniforms);
        materials.set(key, pair);
      }
      mesh.material = pair.front;
      const back = surfaceCopy(mesh, mesh.geometry, pair.rear);
      const mask = surfaceCopy(mesh, surfaceGeometry, pair.mask);
      back.frustumCulled = mask.frustumCulled = mesh.frustumCulled;
      back.renderOrder = cloud ? -3 : 1;
      mesh.renderOrder = cloud ? -2 : 2;
      mask.renderOrder = cloud ? -1 : 0;
      mesh.parent!.add(back);
      mask.matrixAutoUpdate = false;
      maskScene.add(mask);
      return {
        mesh,
        back,
        mask,
        scale: mesh instanceof THREE.InstancedMesh ? 1 : innerScale,
      };
    },
  );

  print.halftone.uniforms.surfaceMask.value = target.texture;
  print.halftone.uniforms.surfaceAware.value = true;
  print.halftone.uniforms.surfaceCoverage.value = 0.61;
  print.halftone.uniforms.surfaceFollow.value = 0.75;
  return function renderMask(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
  ) {
    for (const { mesh, back, mask, scale } of layers) {
      back.position.copy(mesh.position);
      back.quaternion.copy(mesh.quaternion);
      back.scale.copy(mesh.scale).multiplyScalar(scale);
      back.visible = mesh.visible;
      mask.visible = mesh.visible;
      for (
        let parent = mesh.parent;
        mask.visible && parent;
        parent = parent.parent
      ) {
        mask.visible = parent.visible;
      }
      mesh.updateWorldMatrix(true, false);
      mask.matrix.copy(mesh.matrixWorld);
    }
    if (!colored && !print.halftone.enabled) return;
    clip.set(camera.near, camera.far);
    const size = renderer.getDrawingBufferSize(bufferSize);
    if (target.width !== size.x || target.height !== size.y)
      target.setSize(size.x, size.y);
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(maskScene, camera);
    renderer.setRenderTarget(previous);
  };
}
