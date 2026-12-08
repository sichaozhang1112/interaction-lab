import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const fishSpecies = [
  {
    id: "common-carp",
    name: "Common carp",
    scientific: "Cyprinus carpio",
    source: "744c5a1c3a4d4a73aeed6c19fa94c4a0",
  },
  {
    id: "crucian-carp",
    name: "Crucian carp",
    scientific: "Carassius auratus langsdorfii",
    source: "1059a32b057c43c28c00433df832c1f2",
  },
  {
    id: "amur-catfish",
    name: "Amur catfish",
    scientific: "Silurus asotus",
    source: "833719cd0870456b9c51ca5e5ec4352d",
  },
  {
    id: "stickleback",
    name: "Japanese threespine stickleback",
    scientific: "Gasterosteus nipponicus",
    source: "2796699a8a6e4195b7c27b39bc0e8804",
  },
] as const;

export type FishSpeciesId = (typeof fishSpecies)[number]["id"];

export interface FishPalette {
  back: T.ColorRepresentation;
  belly: T.ColorRepresentation;
  patch?: T.ColorRepresentation;
  patchStrength?: number;
  patchSeed?: number;
  scanGain?: number;
  paintMix?: number;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function loadFishSpecimen(id: FishSpeciesId) {
  const url = new URL(`../assets/fish/${id}.glb`, import.meta.url);
  return (await loader.loadAsync(url.href)).scene;
}

// The scans share a one-unit snout-to-tail axis, with the snout at -X.
export function swimmingFish(
  template: T.Group,
  beat: T.Uniform<number>,
  palette?: FishPalette,
) {
  const fish = template.clone();
  fish.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    const material = (part.material as T.MeshStandardMaterial).clone();
    material.onBeforeCompile = (shader) => {
      shader.uniforms.beat = beat;
      shader.vertexShader =
        "uniform float beat;\n" +
        (palette ? "varying vec3 fishLocal;\n" : "") +
        shader.vertexShader
          .replace(
            "#include <beginnormal_vertex>",
            `
          #include <beginnormal_vertex>
          float along=clamp(position.x+.5,0.,1.);
          float wave=beat-along*4.1;
          float bend=.13*along*along;
          objectNormal.x-=objectNormal.z*(.26*along*sin(wave)-4.1*bend*cos(wave));
        `,
          )
          .replace(
            "#include <begin_vertex>",
            palette
              ? "#include <begin_vertex>\nfishLocal=position;\ntransformed.z+=bend*sin(wave);"
              : "#include <begin_vertex>\ntransformed.z+=bend*sin(wave);",
          );
      if (palette) {
        Object.assign(shader.uniforms, {
          fishBack: { value: new T.Color(palette.back) },
          fishBelly: { value: new T.Color(palette.belly) },
          fishPatch: { value: new T.Color(palette.patch ?? palette.back) },
          patchStrength: { value: palette.patchStrength ?? 0 },
          patchSeed: { value: palette.patchSeed ?? 0 },
          scanGain: { value: palette.scanGain ?? 2.5 },
          paintMix: { value: palette.paintMix ?? 0.88 },
        });
        shader.fragmentShader =
          `
          uniform vec3 fishBack, fishBelly, fishPatch;
          uniform float patchStrength, patchSeed, scanGain, paintMix;
          varying vec3 fishLocal;
        ` +
          shader.fragmentShader.replace(
            "#include <map_fragment>",
            `
          #include <map_fragment>
          float rawLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
          // Preserve dark eyes, gill creases, scale shading, and delicate fin rays from the scan.
          float eyeMask=smoothstep(.006,.030,rawLuma);
          float detail=clamp(pow(max(rawLuma*scanGain,.0001),.45),.52,1.42);
          float dorsal=smoothstep(-.04,.09,fishLocal.y);
          vec3 coat=mix(fishBelly,fishBack,dorsal);
          if(patchStrength>0.){
            vec2 q=fishLocal.xz*vec2(6.8,10.5)+vec2(patchSeed,patchSeed*1.37);
            float blotch=sin(q.x+1.25*sin(q.y*1.35))*cos(q.y-1.05*sin(q.x*.92));
            float spot=smoothstep(.12,.30,blotch)*smoothstep(-.03,.05,fishLocal.y);
            coat=mix(coat,fishPatch,spot*patchStrength);
          }
          vec3 painted=coat*detail*mix(.18,1.,eyeMask);
          diffuseColor.rgb=mix(diffuseColor.rgb*scanGain*.7,painted,paintMix);
        `,
          );
      }
    };
    material.customProgramCacheKey = () =>
      palette ? "swimming-fish-painted" : "swimming-fish";
    material.needsUpdate = true;
    part.material = material;
  });
  return fish;
}
