import * as THREE from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import type { TreePrint } from "./tree-print";

/** Composite the developed butterfly silhouettes over an unchanged, flat photograph. */
export function addMeadowBackground(
  print: TreePrint,
  textures: THREE.TextureLoader,
): void {
  const photograph = textures.load(
    new URL("../assets/flower-v2.png", import.meta.url).href,
  );
  photograph.colorSpace = THREE.NoColorSpace;
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      photograph: { value: null },
      mask: { value: null },
      aspect: { value: 16 / 9 },
      opacity: { value: 1 },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse, photograph, mask;
      uniform float aspect, opacity;
      varying vec2 vUv;
      void main() {
        vec2 uv=vUv;
        float imageAspect=1448.0/1086.0;
        if(aspect>imageAspect) uv.y=(uv.y-.5)*imageAspect/aspect+.5;
        else uv.x=(uv.x-.5)*aspect/imageAspect+.5;
        vec3 background=texture2D(photograph,uv).rgb*vec3(.72,.83,.91);
        vec3 butterfly=texture2D(tDiffuse,vUv).rgb;
        float silhouette=texture2D(mask,vUv).g;
        gl_FragColor=vec4(mix(background,butterfly,silhouette*opacity*.9),1.0);
      }`,
  });
  pass.uniforms.photograph.value = photograph;
  pass.uniforms.mask = print.halftone.uniforms.surfaceMask;
  print.composer.addPass(pass);
}
