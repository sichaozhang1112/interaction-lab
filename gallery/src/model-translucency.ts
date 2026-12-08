import * as THREE from "three";
import type { TreePrint } from "./tree-print";
import { vaporFragment, vaporVertex } from "./cloud-field";
import { windVertex } from "./meadow-wind";
import { treeWindVertex } from "./growing-tree";

type ModelMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
export interface PrintSurface {
  mesh: ModelMesh;
  shrinkInner?: boolean;
  surfaceGeometry?: THREE.BufferGeometry;
}

const plateDepth = `
  uniform vec2 printSize, printClip;
  float plateDistance(float depth) {
    return printClip.x * printClip.y / (printClip.y - depth * (printClip.y - printClip.x));
  }
`;

// The pigment plates and the visible shells use the same face and edge coverage.
const opticalFilm = `
  uniform float shellSurface, shellEdge;
  float shellStructure(vec3 n, float facing) {
    float thickness = smoothstep(0.04, 0.32, 1.0 - max(max(abs(n.x),abs(n.y)),abs(n.z)));
    return max(pow(1.0-facing, 2.1), thickness * 0.32);
  }
  float shellOpacity(vec3 point, float structure) {
    float film = shellSurface * (0.88 + 0.12 * sin(point.x * 12.0 + sin(point.y * 9.0)));
    return clamp(film + structure * shellEdge, 0.0, 1.0);
  }
`;

function shellMaterials(
  front: THREE.MeshPhysicalMaterial,
  geometry: THREE.BufferGeometry,
  innerScale: number,
  depthUniforms: Record<string, THREE.IUniform> | null,
  surfaceOpacity: THREE.IUniform<number>,
  cloudSeed: number | null,
) {
  const hasJoins = geometry.hasAttribute("joinVisibility");
  const cloud = cloudSeed !== null;
  const terrainBed = geometry.userData.terrainBed === true;
  const foliageMass = geometry.userData.foliageMass === true;
  const grassTuft = geometry.userData.grassTuft === true;
  const wind = geometry.userData.windTime as THREE.IUniform<number> | undefined;
  const treeWind =
    geometry.hasAttribute("treeSway") &&
    (geometry.userData.treeWindTime as THREE.IUniform<number> | undefined);
  const petals = geometry.hasAttribute("petalTint");
  const wings = !!depthUniforms && geometry.hasAttribute("wingSide");
  const edgeWeight = terrainBed
    ? 0.16
    : foliageMass
      ? 0.36
      : grassTuft
        ? 0.56
        : 1.0;
  const backWeight = terrainBed ? 0.0 : foliageMass ? 0.45 : 1.0;
  const plantInputs =
    (wind ? windVertex : "") +
    (treeWind ? treeWindVertex : "") +
    (petals ? "attribute float petalTint;\n" : "");
  const instanceInk = petals
    ? "mix(vec3(1.0), instanceColor.rgb, petalTint)"
    : "instanceColor.rgb";
  const joinVertex = hasJoins
    ? "attribute float joinVisibility; varying float shellJoin;\n"
    : "";
  const joinFragment = hasJoins ? "varying float shellJoin;\n" : "";
  const joinAssign = hasJoins ? "shellJoin = joinVisibility;" : "";
  const joinClip = hasJoins ? "if (shellJoin < 0.0) discard;" : "";
  const volumeVertex = cloud
    ? "uniform float cloudSeed, cloudTime, cloudDensity;\n" + vaporVertex
    : "";
  const volumeAssign = cloud
    ? "vapor = cloudVolume(position, (inverse(modelMatrix) * vec4(cameraPosition,1.0)).xyz, cloudSeed);"
    : "";
  const uniforms = {
    ...(cloud
      ? {
          cloudSeed: { value: cloudSeed },
          cloudTime: geometry.userData.cloudTime ?? { value: 0 },
          cloudDensity: front.userData.cloudDensity ?? { value: 1 },
        }
      : {}),
    shellSurface: surfaceOpacity,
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
      if (wind) {
        shader.uniforms.meadowTime = wind;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <beginnormal_vertex>",
          `
          #include <beginnormal_vertex>
          vec2 bend = stemBend();
          objectNormal = bendNormal(objectNormal, position.y, bend);
        `,
        );
      }
      if (treeWind) {
        shader.uniforms.treeWindTime = treeWind;
      }
      if (petals) {
        shader.vertexShader = shader.vertexShader.replace(
          "#include <color_vertex>",
          `
          #include <color_vertex>
          #ifdef USE_INSTANCING_COLOR
            vColor.rgb = color.rgb * ${instanceInk};
          #endif
        `,
        );
      }
      if (depthUniforms) {
        Object.assign(shader.uniforms, depthUniforms);
        shader.fragmentShader =
          "uniform sampler2D surfaceDepth, behindDepth;\n" +
          plateDepth +
          shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `
          #include <clipping_planes_fragment>
          vec2 plateUv = gl_FragCoord.xy / printSize;
          float nearest = plateDistance(texture2D(surfaceDepth, plateUv).r);
          float behind = plateDistance(texture2D(behindDepth, plateUv).r);
          // Develop the next surface through the first. Fade deeper layers so dense beds retain detail.
          float gap = vViewPosition.z - nearest;
          float layerTransmission = mix(1.0, 0.70, smoothstep(0.08, max(0.35, nearest * 0.025), gap));
          layerTransmission *= 1.0 - smoothstep(behind + 0.25, behind + max(1.0, behind * 0.045), vViewPosition.z);
          if (layerTransmission < 0.005) discard;
        `,
        );
      }
      shader.vertexShader =
        plantInputs +
        joinVertex +
        volumeVertex +
        "varying vec3 shellLocalNormal; varying vec3 shellLocalPosition;\n" +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n" +
          (wind
            ? "transformed = bendPosition(transformed, bend); shellLocalNormal = objectNormal; shellLocalPosition = transformed;"
            : treeWind
              ? "transformed += treeWindOffset(position, treeSway, treeWindTime); shellLocalNormal = normal; shellLocalPosition = transformed;"
              : "shellLocalNormal = normal; shellLocalPosition = position;") +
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
        (cloud ? vaporFragment : "") +
        opticalFilm +
        `varying vec3 shellLocalNormal; varying vec3 shellLocalPosition;\nuniform float shellHighlight, shellOverlap, shellBack;\n` +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        ${joinClip}
        ${cloud ? "if (shellBack > 0.5) discard; vec2 cloudSample = cloudDetail(); if (cloudSample.x < 0.005) discard;" : ""}
        ${terrainBed ? "if (shellBack > 0.5) discard;" : ""}
        float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
        float rim = pow(1.0 - facing, 2.1);
        float structure = shellStructure(shellLocalNormal, facing) * ${edgeWeight.toFixed(3)};
        float highlightLevel = smoothstep(0.55, 1.7, max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b));
        float coat = shellOpacity(shellLocalPosition, structure);
        coat *= 1.0 - shellHighlight * highlightLevel * (1.0 - rim) * 0.65;
        outgoingLight += vec3(structure * shellEdge * 0.6);
        if (shellBack > 0.5) coat *= shellOverlap * ${(0.8 * backWeight).toFixed(3)};
        ${cloud ? "coat = cloudSample.x * 0.89; outgoingLight = vec3(mix(0.055, 0.64, pow(cloudSample.y, 1.12)));" : ""}
        #include <opaque_fragment>
        gl_FragColor.a *= coat;
        ${depthUniforms ? "gl_FragColor.a *= layerTransmission;" : ""}
        ${hasJoins ? "gl_FragColor.a *= smoothstep(0.0, 1.0, shellJoin);" : ""}
      `,
      );
    };
    material.customProgramCacheKey = () =>
      `thin-shell-${rear}-${hasJoins}-${cloud}-${terrainBed}-${foliageMass}-${grassTuft}-${!!wind}-${!!treeWind}-${petals}-${rear ? innerScale : 1}-${!!depthUniforms}`;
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
    uniforms: {
      ...uniforms,
      ...depthUniforms,
      ...(wind ? { meadowTime: wind } : {}),
      ...(treeWind ? { treeWindTime: treeWind } : {}),
    },
    vertexShader:
      (cloud && depthUniforms ? "uniform bool peel;\n" : "") +
      (wings ? "attribute float wingSide; varying float matteWing;\n" : "") +
      plantInputs +
      joinVertex +
      volumeVertex +
      `
      varying vec3 n, v, localNormal, localPosition, pigment;
      void main() {
        ${cloud && depthUniforms ? "if (peel) { gl_Position=vec4(2.0,2.0,2.0,1.0); return; }" : ""}
        ${joinAssign} ${volumeAssign}
        ${wings ? "matteWing = abs(wingSide);" : ""}
        ${depthUniforms ? `pigment = color.rgb;\n#ifdef USE_INSTANCING_COLOR\n pigment *= ${instanceInk};\n#endif` : ""}
        vec4 local = vec4(position, 1.0);
        vec3 objectNormal = normal;
        ${wind ? "vec2 bend = stemBend(); local.xyz = bendPosition(position, bend); objectNormal = bendNormal(normal, position.y, bend);" : ""}
        ${treeWind ? "local.xyz += treeWindOffset(position, treeSway, treeWindTime);" : ""}
        localNormal = objectNormal;
        localPosition = local.xyz;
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
      opticalFilm +
      (cloud ? vaporFragment : "") +
      (wings ? "varying float matteWing;\n" : "") +
      (depthUniforms
        ? `layout(location=1) out vec4 pigmentOutput;
        uniform bool peel;
        uniform sampler2D peelFront;
        ${plateDepth}
      `
        : "") +
      `
      varying vec3 n, v, localNormal, localPosition, pigment;
      void main() {
        ${joinClip}
        float facing = abs(dot(normalize(n),normalize(v)));
        ${
          depthUniforms
            ? `if (peel) {
          float d = texture2D(peelFront, gl_FragCoord.xy / printSize).r;
          float first = plateDistance(d);
          if (v.z <= first + max(0.012, first * 0.0008)) discard;
        }`
            : ""
        }
        float rim = pow(1.0-facing, 1.5);
        vec3 a = abs(normalize(localNormal));
        float rounded = smoothstep(0.005,0.18,1.0-max(max(a.x,a.y),a.z));
        ${cloud ? "vec2 cloudSample = cloudDetail(); float coverage = cloudSample.x;" : "float coverage = 1.0;"}
        if (coverage < 0.01) discard;
        float structure = shellStructure(localNormal, facing) * ${edgeWeight.toFixed(3)};
        float film = shellOpacity(localPosition, structure);
        ${wings ? "film = mix(film, 0.82, matteWing);" : ""}
        float edgeMask = ${cloud ? "0.0" : `max(rim, rounded * 0.75) * ${edgeWeight.toFixed(3)}`};
        gl_FragColor = vec4(edgeMask, ${cloud ? "coverage * 0.72" : "coverage"}, ${cloud ? "coverage" : "film"}, 1.0);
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
  const behind = colored ? target.clone() : null;
  const depthUniforms = behind
    ? {
        surfaceDepth: { value: target.depthTexture },
        behindDepth: { value: behind.depthTexture },
        peel: { value: false },
        peelFront: { value: null as THREE.DepthTexture | null },
        printSize: { value: bufferSize },
        printClip: { value: clip },
      }
    : null;
  if (behind) {
    print.projectionOutput.uniforms.landscapeDepth.value = target.depthTexture;
    print.halftone.uniforms.pigmentMap.value = target.textures[1];
    print.halftone.uniforms.behindMask.value = behind.texture;
    print.halftone.uniforms.behindPigment.value = behind.textures[1];
    print.cyanotype.uniforms.usePigmentValues.value = true;
  }
  const maskScene = new THREE.Scene();
  maskScene.background = new THREE.Color(0);
  const materials = new Map<string, ReturnType<typeof shellMaterials>>();
  const patched = new Set<THREE.Material>();
  const cloudSeedAxis = new THREE.Vector3(0.17, 0, 0.23);
  const layers = surfaces.map(
    ({ mesh, shrinkInner = true, surfaceGeometry = mesh.geometry }) => {
      const innerScale = shrinkInner
        ? 1 - THREE.MathUtils.clamp(mesh.material.thickness * 0.055, 0.018, 0.2)
        : 1;
      const joined = mesh.geometry.hasAttribute("joinVisibility");
      const cloud = mesh.geometry.userData.cloudBank === true;
      // Keep each bank's density field attached to the moving hull in both render passes.
      const cloudSeed = cloud
        ? mesh.getWorldPosition(new THREE.Vector3()).dot(cloudSeedAxis)
        : null;
      const terrainBed = mesh.geometry.userData.terrainBed === true;
      const foliageMass = mesh.geometry.userData.foliageMass === true;
      const grassTuft = mesh.geometry.userData.grassTuft === true;
      const key = [
        mesh.material.uuid,
        joined,
        cloudSeed,
        terrainBed,
        foliageMass,
        grassTuft,
        !!mesh.geometry.userData.windTime,
        !!mesh.geometry.userData.treeWindTime,
        mesh.geometry.hasAttribute("petalTint"),
        mesh.geometry.hasAttribute("wingSide"),
        innerScale,
      ].join("/");
      let pair = materials.get(key);
      if (!pair) {
        const front = patched.has(mesh.material)
          ? mesh.material.clone()
          : mesh.material;
        patched.add(mesh.material);
        pair = shellMaterials(
          front,
          mesh.geometry,
          innerScale,
          depthUniforms,
          print.surfaceOpacity,
          cloudSeed,
        );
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
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y);
      behind?.setSize(size.x, size.y);
    }
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(maskScene, camera);
    if (behind && depthUniforms) {
      depthUniforms.peel.value = true;
      depthUniforms.peelFront.value = target.depthTexture;
      renderer.setRenderTarget(behind);
      renderer.render(maskScene, camera);
      depthUniforms.peel.value = false;
      depthUniforms.peelFront.value = null;
    }
    renderer.setRenderTarget(previous);
  };
}
