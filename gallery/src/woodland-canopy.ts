import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { createBranches } from "./growing-tree";

// The same branching curves as the specimen, with fewer bark sections at a distance.
export function forestTree(seed: number, distant = false) {
  const wood: T.BufferGeometry[] = [];
  const leaves: number[] = [],
    tints: number[] = [],
    indices: number[] = [];
  const tint = new T.Color(),
    p = new T.Vector3(),
    leaf = new T.Object3D();
  const blade = [
    0, 0, 0, -0.32, 0.42, 0.05, 0, 0.56, 0.18, 0.39, 0.5, 0.02, 0, 1, 0.07,
  ];
  const branches = createBranches(seed);
  for (const b of branches) {
    if (b.level > 3) continue;
    const n = distant ? (b.level < 2 ? 7 : 2) : b.level < 2 ? 20 : 5;
    const sides = distant ? 3 : b.level < 2 ? 8 : 4;
    const g = new T.TubeGeometry(b.curve, n, b.radius * 0.69, sides, false);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let j = 0; j <= n; j++) {
      const u = j / n,
        center = b.curve.getPointAt(u);
      for (let k = 0; k <= sides; k++) {
        const i = j * (sides + 1) + k;
        const ridge = Math.cos(
          ((2 * Math.PI * k) / sides) * 3 + b.phase + u * 4,
        );
        p.fromBufferAttribute(pos, i)
          .sub(center)
          .multiplyScalar((1 - 0.94 * u) * (1 + 0.055 * ridge))
          .add(center);
        pos.setXYZ(i, p.x, p.y, p.z);
        tint
          .setHex(0x655a49)
          .multiplyScalar(0.85 + 0.2 * ridge)
          .toArray(colors, i * 3);
      }
    }
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    wood.push(g);
    if (
      b.level !== 3 ||
      (b.curve.getPointAt(1).y < 2.3 && Math.sin(b.phase) > -0.5)
    )
      continue;
    // Fan leaves around the end of each twig. Gaps between sprays transmit sunlight.
    const sprays = distant ? 5 : 13;
    for (let j = 0; j < sprays; j++) {
      leaf.position.copy(b.curve.getPointAt(0.45 + (0.55 * j) / (sprays - 1)));
      leaf.rotation.set(
        Math.sin(b.phase + j) * 1.28,
        b.phase + j * 2.4,
        1.32 * Math.cos(j * 2.4 + b.phase),
      );
      const length = 0.22 + 0.13 * (1 + Math.sin(j * 4.9 + b.phase));
      leaf.scale.set(length * 0.82, length, length * 0.72);
      if (distant) leaf.scale.multiplyScalar(1.4);
      leaf.updateMatrix();
      const first = leaves.length / 3;
      tint
        .setHex(0x293e23)
        .lerp(
          new T.Color(0x929c58),
          0.5 + 0.46 * Math.sin(b.phase * 7 + j * 3.2),
        );
      for (let k = 0; k < blade.length; k += 3) {
        p.fromArray(blade, k)
          .applyMatrix4(leaf.matrix)
          .toArray(leaves, leaves.length);
        tint.toArray(tints, tints.length);
      }
      for (const k of [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3])
        indices.push(first + k);
    }
  }
  const crown = new T.BufferGeometry();
  crown.setAttribute("position", new T.Float32BufferAttribute(leaves, 3));
  crown.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  crown.setIndex(indices);
  crown.computeVertexNormals();
  const trunk = mergeGeometries(wood);
  wood.forEach((g) => g.dispose());
  return { trunk, crown };
}

export function createWoodlandCanopy(
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
) {
  const forest = new T.Scene();
  const sky = new T.Color(0x85b9e2);
  forest.background = sky;
  forest.fog = new T.FogExp2(0x8d9983, 0.019);
  forest.add(new T.HemisphereLight(0xe4edc4, 0x6d8052, 1.6));
  const light = new T.DirectionalLight(0xffe4a6, 3.4);
  light.target.position.set(1, 7, -10);
  const lightDir = new T.Vector3(-0.41, 0.7, -0.58).normalize();
  light.position.copy(light.target.position).addScaledVector(lightDir, 38);
  light.castShadow = true;
  Object.assign(light.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 0.1,
    far: 85,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.normalBias = 0.04;
  light.shadow.autoUpdate = false;
  light.shadow.needsUpdate = true;
  forest.add(light, light.target);
  const bark = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const foliage = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  // The clearing is narrow at the near canopy and opens up towards the sun.
  // Clip distant leaf sprays in the same space for the view and the shadow pass.
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    side: T.DoubleSide,
  });
  for (const mat of [foliage, depth]) {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 canopyPoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncanopyPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;",
        );
      shader.fragmentShader =
        "varying vec3 canopyPoint;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `
        #include <clipping_planes_fragment>
        vec3 gapDirection=normalize(vec3(-0.43,0.70,-0.57));
        vec3 fromGap=canopyPoint-vec3(1.5,-0.95,5.72);
        float alongGap=dot(fromGap,gapDirection);
        float offAxis=length(fromGap-gapDirection*alongGap);
        float edge=0.48*sin(canopyPoint.y*2.7)+0.32*cos(canopyPoint.x*3.1);
        if(alongGap>4. && offAxis<0.65+0.043*alongGap+edge)discard;
      `,
        );
    };
  }
  const transform = new T.Object3D();
  for (let variant = 0; variant < 2; variant++) {
    const { trunk, crown } = forestTree(521 + variant * 313);
    const trunks = new T.InstancedMesh(trunk, bark, 12);
    const crowns = new T.InstancedMesh(crown, foliage, 12);
    for (let i = 0; i < 12; i++) {
      const row = Math.floor(i / 4),
        col = i % 4;
      const size = 1.05 + 0.32 * row + 0.27 * Math.cos(i * 3.7 + variant);
      transform.position.set(
        (col - 1.6) * 8.2 + variant * 3.1 + Math.sin(i * 2.8),
        1.5 + size * 2.1 + Math.cos(i),
        -10 - row * 6.2 - variant * 3.2 + Math.sin(i * 4),
      );
      transform.rotation.set(
        0.13 * Math.sin(i + variant),
        i * 2.4 + variant,
        0.18 * Math.cos(i * 3 + variant),
      );
      transform.scale.set(size, size * (1.42 + row * 0.18), size);
      transform.updateMatrix();
      trunks.setMatrixAt(i, transform.matrix);
      crowns.setMatrixAt(i, transform.matrix);
    }
    trunks.castShadow =
      trunks.receiveShadow =
      crowns.castShadow =
      crowns.receiveShadow =
        true;
    crowns.customDepthMaterial = depth;
    forest.add(trunks, crowns);
  }
  const color = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
  color.depthTexture = new T.DepthTexture(1, 1);
  const air = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const haze = new T.ShaderMaterial({
    uniforms: {
      forestColor: { value: color.texture },
      forestDepth: { value: color.depthTexture },
      sunDepth: { value: null },
      lightMatrix: { value: light.shadow.matrix },
      viewToWorld: { value: camera.matrixWorld },
      clipToView: { value: camera.projectionMatrixInverse },
      sunDir: { value: lightDir },
      texel: { value: new T.Vector2() },
    },
    vertexShader:
      "varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `
      #include <packing>
      varying vec2 st;
      uniform sampler2D forestColor,forestDepth,sunDepth;
      uniform mat4 lightMatrix,viewToWorld,clipToView;
      uniform vec3 sunDir;
      uniform vec2 texel;
      void main(){
        vec4 endView=clipToView*vec4(st*2.-1.,texture2D(forestDepth,st).r*2.-1.,1.);
        vec3 sight=endView.xyz/endView.w;
        vec3 ray=normalize(mat3(viewToWorld)*sight);
        float extent=min(length(sight),47.);
        vec3 eye=viewToWorld[3].xyz;
        float sum=0.;
        float shafts=0.;

        // Shafts from adjacent gaps share the sun direction. The light-space
        // depth test breaks them wherever real branches or leaves block the sun.
        vec3 across=normalize(cross(sunDir,vec3(0.,1.,0.)));
        vec3 upAcross=cross(across,sunDir);

        for(int j=0;j<32;j++){
          float d=(float(j)+0.5)*extent/32.;
          vec3 point=eye+ray*d;
          vec4 coord=lightMatrix*vec4(eye+ray*d,1.);
          vec3 uvz=coord.xyz/coord.w;
          float lit=step(uvz.z-0.0005,unpackRGBAToDepth(texture2D(sunDepth,uvz.xy)));
          float stepLight=lit*exp(-0.045*d)*extent/32.;
          sum+=stepLight;
          vec3 gap=point-vec3(-0.1,2.5,1.3);
          vec2 uv=vec2(dot(across,gap),dot(upAcross,gap));
          float dust=exp(-dot(uv*vec2(0.38,0.21),uv*vec2(0.38,0.21)));
          float streak=0.45+0.55*pow(0.5+0.5*cos(uv.x*5.7+uv.y*0.68),2.);
          shafts+=stepLight*dust*streak;
        }
        float facing=max(0.,dot(ray,sunDir));
        vec3 daylight=vec3(1.0,0.82,0.51)*sum*(0.001+0.017*pow(facing,20.));
        daylight+=vec3(1.0,0.77,0.40)*0.055*shafts;
        float skyVisible=step(0.99999,texture2D(forestDepth,st).r);
        daylight+=skyVisible*vec3(1.0,0.85,0.58)*(1.15*pow(facing,80.)+2.1*pow(facing,1600.));
        vec3 base=texture2D(forestColor,st).rgb*2.;
        for(int i=0;i<8;i++){
          float n=float(i)+0.5;
          base+=texture2D(forestColor,st+vec2(cos(n*2.4),sin(n*2.4))*sqrt(n/8.)*texel*3.5).rgb;
        }
        gl_FragColor=vec4(base*0.1+daylight,1.);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const scatter = new FullScreenQuad(haze);
  // A fixed camera and static distant geometry need a new render only on reframing.
  // Both depth buffers come from the tree meshes seen by the camera and by the sun.
  function render(width: number, height: number) {
    const w = Math.max(1, Math.round(width * 0.8)),
      h = Math.max(1, Math.round(height * 0.8));
    color.setSize(w, h);
    air.setSize(w, h);
    haze.uniforms.texel.value.set(1 / w, 1 / h);
    renderer.setRenderTarget(color);
    renderer.render(forest, camera);
    haze.uniforms.sunDepth.value = light.shadow.map!.texture;
    renderer.setRenderTarget(air);
    scatter.render(renderer);
    renderer.setRenderTarget(null);
  }
  return { texture: air.texture, render };
}
