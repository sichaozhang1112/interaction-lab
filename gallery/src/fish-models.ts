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

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export async function loadFishSpecimen(id: (typeof fishSpecies)[number]["id"]) {
  const url = new URL(`../assets/fish/${id}.glb`, import.meta.url);
  return (await loader.loadAsync(url.href)).scene;
}

// The scans share a one-unit snout-to-tail axis, with the snout at -X.
export function swimmingFish(template: T.Group, beat: T.Uniform<number>) {
  const fish = template.clone();
  fish.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    const material = (part.material as T.MeshStandardMaterial).clone();
    material.onBeforeCompile = (shader) => {
      shader.uniforms.beat = beat;
      shader.vertexShader =
        "uniform float beat;\n" +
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
            "#include <begin_vertex>\ntransformed.z+=bend*sin(wave);",
          );
    };
    part.material = material;
  });
  return fish;
}
