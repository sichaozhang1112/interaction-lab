import * as THREE from "three";

export async function createBarkMaterial() {
  const loader = new THREE.TextureLoader();
  const normal = await loader.loadAsync("/cyanotype/bark-normal.jpg");
  let height: THREE.Texture;
  try {
    height = await loader.loadAsync("/cyanotype/bark-height.jpg");
  } catch (error) {
    normal.dispose();
    throw error;
  }
  let density: THREE.Texture;
  try {
    density = await loader.loadAsync("/cyanotype/bark-density-v1.png");
  } catch (error) {
    normal.dispose();
    height.dispose();
    throw error;
  }
  for (const texture of [normal, height, density]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.colorSpace = THREE.NoColorSpace;
  }
  const mode = { value: 1 },
    relief = { value: 1 };
  const legacy = { value: 0 };
  // This scan's height values cluster around 0.65; compensate for its stored offset.
  const material = new THREE.MeshStandardMaterial({
    color: 0xd2d4ce,
    roughness: 0.95,
    normalMap: normal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    displacementMap: height,
    displacementScale: 0.45,
    displacementBias: -0.2925,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPrint = mode;
    shader.uniforms.uRelief = relief;
    shader.uniforms.uDensity = { value: density };
    shader.uniforms.uHeight = { value: height };
    shader.uniforms.uLegacy = legacy;
    shader.vertexShader =
      "attribute float barkWeight; uniform float uRelief; varying vec2 vBarkUv; varying float vBarkWeight;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      "#include <uv_vertex>\nvBarkUv=uv;vBarkWeight=barkWeight;",
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <displacementmap_vertex>",
      `
      #ifdef USE_DISPLACEMENTMAP
        transformed += normalize(objectNormal) * (texture2D(displacementMap,vDisplacementMapUv).x * displacementScale + displacementBias) * barkWeight * uRelief;
      #endif
    `,
    );
    shader.fragmentShader =
      "uniform float uPrint; uniform float uLegacy; uniform sampler2D uDensity; uniform sampler2D uHeight; varying vec2 vBarkUv; varying float vBarkWeight;\n" +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float luminance=dot(outgoingLight,vec3(.2126,.7152,.0722));
      // Pigment is independent of geometric height: dark marks are not deep pits.
      // Broad exposure regions organize the smaller bark marks, rather than
      // distributing equally sharp speckles across every surface.
      vec2 pigmentUv=vBarkUv*vec2(.32,.28);
      vec2 feather=vec2(.0015);
      float pigment=texture2D(uDensity,pigmentUv).r*.4;
      pigment+=texture2D(uDensity,pigmentUv+vec2(feather.x,0.)).r*.15;
      pigment+=texture2D(uDensity,pigmentUv-vec2(feather.x,0.)).r*.15;
      pigment+=texture2D(uDensity,pigmentUv+vec2(0.,feather.y)).r*.15;
      pigment+=texture2D(uDensity,pigmentUv-vec2(0.,feather.y)).r*.15;
      float field=texture2D(uDensity,vBarkUv*vec2(.043,.025)+vec2(.27,.41)).r;
      float facing=smoothstep(-.65,.7,normal.x);
      float paleRegion=smoothstep(.51,.87,field)*.25+facing*.65;
      float marks=smoothstep(.56,.92,pigment);
      float barkTone=mix(.015,.86,marks);
      barkTone=mix(barkTone,.87,smoothstep(.46,.83,paleRegion)*.92);
      float densityTone=mix(.86,barkTone,vBarkWeight);
      float exposure=(.90+.10*smoothstep(.1,1.2,luminance))*densityTone;
      float oldTone=mix(1.,smoothstep(.635,.661,texture2D(uHeight,vBarkUv).r),vBarkWeight);
      exposure=mix(exposure,(.65+.35*smoothstep(.1,1.2,luminance))*oldTone,uLegacy);
      vec3 paperWhite=mix(vec3(.60,.76,.76),vec3(.81,.90,.88),uLegacy);
      vec3 printColor=mix(vec3(.007,.055,.17),paperWhite,exposure);
      outgoingLight=mix(outgoingLight,printColor,uPrint);
      #include <opaque_fragment>
    `,
    );
  };
  return {
    material,
    mode,
    relief,
    legacy,
    dispose: () => {
      normal.dispose();
      height.dispose();
      density.dispose();
      material.dispose();
    },
  };
}
