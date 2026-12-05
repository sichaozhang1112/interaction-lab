import * as T from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  blade,
  farmhouse,
  mergeParts,
  tint,
  woodlandTree,
} from "./meadow-landscape";
import {
  bankShrub,
  cloverTuft,
  farmhouseTerrace,
  fernRosette,
  fieldstone,
  firewoodRack,
  grassSeedhead,
  lilyPad,
  pondLanding,
  rainBarrel,
  shoreIris,
  splitRailFence,
  woodenBench,
  woodenSkiff,
} from "./pond-props";
import { windVertex, windblown } from "./meadow-wind";
import { vaporVertex, vaporFragment } from "./cloud-field";

function createSwayMaterial(
  clock: T.IUniform<number>,
  strength: number,
  flutter = 0,
  baseY = 0,
  reach = 0,
) {
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  material.userData.windTime = clock;
  material.userData.windStrength = strength;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.meadowTime = clock;
    shader.uniforms.windStrength = { value: strength };
    shader.uniforms.windFlutter = { value: flutter };
    shader.uniforms.windBase = { value: baseY };
    shader.uniforms.windReach = { value: reach };
    shader.vertexShader =
      windVertex +
      `
      uniform float windStrength, windFlutter, windBase, windReach;
      vec2 pondBend(vec3 p) {
        vec2 b = stemBend() * windStrength;
        if (windFlutter > 0.0) {
          float gate = min(1.0, meadowTime);
          float phase = dot(p.xz, vec2(5.4, -4.7));
          b += gate * windFlutter * vec2(
            0.045 * sin(2.1 * meadowTime + phase),
            0.032 * cos(1.75 * meadowTime - phase * 1.15)
          );
        }
        return b;
      }
      ` +
      shader.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          `
          #include <beginnormal_vertex>
          vec2 pBend = pondBend(position);
          float pHeight = max(position.y - windBase, 0.0);
          objectNormal = bendNormal(objectNormal, pHeight, pBend);
          `,
        )
        .replace(
          "#include <begin_vertex>",
          `
          #include <begin_vertex>
          float pFlex = pHeight * (pHeight + windReach * length(position.xz));
          transformed.xz += pBend * pFlex;
          `,
        );
  };
  material.customProgramCacheKey = () =>
    `pond-sway-${strength}-${flutter}-${baseY}-${reach}`;
  return material;
}

export function createPondCamera() {
  const camera = new T.PerspectiveCamera(47, 16 / 9, 0.05, 190);
  camera.position.set(0, 1.65, 4.8);
  camera.lookAt(0, 0.65, 0);
  camera.updateMatrixWorld();
  return camera;
}

const noise = new ImprovedNoise();
const leftBank = (z: number) =>
  -1.7 + 0.78 * (z - 2.5) + 0.24 * Math.sin(z * 0.91);
// The bank turns away beyond the left headland, then opens into the far right reach.
function farBank(x: number) {
  const along = Math.max(0, x + 15);
  return (
    -62 +
    18 * Math.exp(-0.32 * along) +
    29 * Math.exp(-0.038 * along) +
    0.65 * Math.sin(0.28 * x)
  );
}

function bedHeight(x: number, z: number) {
  const inland = Math.max(leftBank(z) - x, farBank(x) - z);
  const undulation = noise.noise(x * 0.63, z * 0.72, 1.42);
  const shore = T.MathUtils.smoothstep(inland, -2.9, 1.9);
  const hills = T.MathUtils.smoothstep(inland, 3, 25);
  return (
    -1.03 +
    1.62 * shore +
    0.2 * undulation +
    hills * (2.8 + 3.8 * noise.noise(x * 0.055, z * 0.047, 5.8))
  );
}

function addClouds(scene: T.Scene) {
  const hull = new T.SphereGeometry(1, 48, 30);
  // Push clouds past the furthest hill trees along camera rays so their framing stays unchanged.
  const camY = 1.65,
    camZ = 4.8;
  for (const [x, y, z, width, height, seed, push] of [
    [5, 10.5, -63, 14, 6.8, 1.1, 1.48],
    [19, 7.5, -75, 12, 4.8, 3.8, 1.35],
    [-20, 10, -68, 15, 4.1, 7.2, 1.38],
    [47, 16, -79, 20, 8, 5.7, 1.24],
  ]) {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { cloudSeed: { value: seed } },
      vertexShader: `
        uniform float cloudSeed;
        const float cloudTime=0.0, cloudDensity=1.45;
        ${vaporVertex}
        void main(){
          vapor=cloudVolume(position,(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz,cloudSeed);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        ${vaporFragment}
        void main(){
          vec2 cloud=cloudDetail();
          if(cloud.x<0.007) discard;
          gl_FragColor=vec4(mix(vec3(0.53,0.65,0.71),vec3(1.65),cloud.y),cloud.x);
        }`,
    });
    const cloud = new T.Mesh(hull, material);
    cloud.name = "Cumulus";
    cloud.position.set(
      x * push,
      camY + (y - camY) * push,
      camZ + (z - camZ) * push,
    );
    cloud.scale.set(width * push, height * push, height * push);
    cloud.renderOrder = -2;
    scene.add(cloud);
  }
}

// Cattails carry a compact brown spike above basal leaves; reeds branch into a loose panicle.
function marshStalk(cattail: boolean) {
  const height = cattail ? 2.3 : 2.75;
  const parts = [
    tint(
      new T.CylinderGeometry(0.017, 0.028, height, 6).translate(
        0,
        height / 2,
        0,
      ),
      cattail ? 0x79864c : 0x97925a,
    ),
  ];
  for (let i = 0; i < 6; i++) {
    const base = cattail ? 0 : 0.24 + i * 0.22;
    const length = cattail ? 1.36 + 0.16 * (i % 4) : 0.48 + 0.11 * (i % 3);
    const leaf = blade(
      length,
      cattail ? 0.048 : 0.058,
      cattail ? 0.24 + 0.1 * (i % 3) : 0.42,
      i % 2 ? 0x6c864b : 0x85975b,
    );
    parts.push(
      leaf
        .rotateX(0.1 + (i % 3) * 0.14)
        .rotateY(i * 2.4)
        .translate(0, base, 0),
    );
  }
  if (cattail) {
    parts.push(
      tint(
        new T.CapsuleGeometry(0.059, 0.34, 3, 8).translate(0, height - 0.29, 0),
        0x654329,
      ),
    );
  } else {
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const spikelet = blade(
        0.26 - 0.1 * t,
        0.022,
        0.21 * (1 - t) + 0.035,
        i % 3 ? 0xd5c396 : 0xc0a770,
      );
      parts.push(
        spikelet
          .rotateX(0.55 - 0.3 * t)
          .rotateY(i * 2.4)
          .translate(0, height - 0.42 + 0.43 * t, 0),
      );
    }
  }
  return mergeParts(parts);
}

export function addPondLandscape(scene: T.Scene) {
  let seed = 6745;
  function random(min: number, max: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return min + ((max - min) * seed) / 4294967296;
  }
  scene.background = new T.Color(0x91b9da);
  scene.fog = new T.FogExp2(0xa9bfbc, 0.0095);
  scene.add(new T.HemisphereLight(0xf4f8ff, 0x8a958e, 1.1));
  const sun = new T.DirectionalLight(0xfff1d2, 2.65);
  // Keep the sun direction constant while widening shadow coverage over the left headland and house.
  sun.target.position.set(-8, 0, -24);
  sun.position.set(-19, 13, -30);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -32,
    right: 32,
    top: 24,
    bottom: -24,
    far: 80,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.018;
  scene.add(sun, sun.target);
  const dome = new T.SphereGeometry(162, 40, 24);
  const skyTint = new T.Color(),
    horizon = new T.Color(0xd4dfdc),
    zenith = new T.Color(0x397ac0);
  const skyColors = new Float32Array(dome.attributes.position.count * 3);
  for (let i = 0; i < dome.attributes.position.count; i++) {
    const elevation = dome.attributes.position.getY(i) / 162;
    skyTint
      .lerpColors(
        horizon,
        zenith,
        Math.pow(T.MathUtils.clamp(elevation / 0.34, 0, 1), 0.75),
      )
      .toArray(skyColors, i * 3);
  }
  dome.setAttribute("color", new T.BufferAttribute(skyColors, 3));
  const sky = new T.Mesh(
    dome,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
  addClouds(scene);

  const clock = { value: 0 };
  const terrain = new T.PlaneGeometry(166, 112, 285, 215);
  terrain.rotateX(-Math.PI / 2).translate(0, 0, -46);
  const points = terrain.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const swatch = new T.Color(),
    sand = new T.Color(0x8e8968),
    grass = new T.Color(0x78894c);
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    const y = bedHeight(x, z);
    points.setY(i, y);
    swatch.lerpColors(sand, grass, T.MathUtils.smoothstep(y, -0.25, 0.3));
    swatch
      .multiplyScalar(0.92 + 0.71 * noise.noise(x * 1.4, z * 1.4, 6))
      .toArray(colors, i * 3);
  }
  terrain.setAttribute("color", new T.BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  const groundMaterial = new T.MeshLambertMaterial({ vertexColors: true });
  groundMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.pondTime = clock;
    shader.vertexShader =
      "varying vec3 bedPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n bedPoint=position;",
      );
    shader.fragmentShader =
      `
      varying vec3 bedPoint; uniform float pondTime;
      float grit(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        vec4 h=fract(sin(dot(i,vec2(127.1,311.7))+vec4(0,127.1,311.7,438.8))*43758.5453);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }
      ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        vec2 p=bedPoint.xz;
        float grain=0.55*grit(p*4.)+0.30*grit(p*17.)+0.15*grit(p*63.);
        diffuseColor.rgb *= 0.28 + 1.5*grain;
        vec2 q=p*10. + 2.7*vec2(grit(p*3.+pondTime*.15),grit(p*3.4-pondTime*.12));
        float crest=abs(sin(q.x+sin(q.y)) + .83*cos(q.y+sin(q.x*.87)));
        float caustic=(1.-smoothstep(.025,.15,crest))*(.22+.78*(1.-smoothstep(-1.,2.4,p.x)));
        diffuseColor.rgb *= 1. + (0.22+grain)*caustic*(1.-smoothstep(-.24,0.,bedPoint.y));
      `,
      );
  };
  const bed = new T.Mesh(terrain, groundMaterial);
  bed.name = "Pond bed and banks";
  bed.receiveShadow = true;
  scene.add(bed);

  const matte = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const grassWind = createSwayMaterial(clock, 0.78, 0.45, 0, 0.2);
  const reedLeafWind = createSwayMaterial(clock, 0.82, 0.58, 0, 0.55);
  const seedheadWind = createSwayMaterial(clock, 0.58, 0.4, 0, 0.12);
  const marshWind = createSwayMaterial(clock, 0.18, 0.24, 0, 0);
  const shrubWind = createSwayMaterial(clock, 0.08, 0, 0.12, 0);
  const canopyWind = createSwayMaterial(clock, 0.075, 0, 0.42, 0);

  const house = new T.Mesh(farmhouse(), matte);
  house.name = "Farmhouse";
  const houseX = -11.6,
    houseZ = farBank(houseX) - 4.8;
  house.position.set(houseX, bedHeight(houseX, houseZ), houseZ);
  house.scale.setScalar(1.65);
  house.rotation.y = 1.12;
  house.castShadow = house.receiveShadow = true;
  scene.add(house);

  // Dressed stone quay, timber veranda, window planters, climbing ivy, seating, and door hood.
  const terrace = new T.Mesh(farmhouseTerrace(), matte);
  terrace.name = "Farmhouse terrace";
  terrace.castShadow = terrace.receiveShadow = true;
  house.add(terrace);

  // Half-round clay tiles follow each pitch of the farmhouse roof.
  const tile = new T.CylinderGeometry(
    0.054,
    0.064,
    1.72,
    7,
    1,
    true,
    0,
    Math.PI,
  );
  tile.rotateZ(-Math.PI / 2);
  const tiles = new T.InstancedMesh(
    tile,
    new T.MeshLambertMaterial({ color: 0x857766, side: T.DoubleSide }),
    68,
  );
  const pose = new T.Object3D();
  for (let i = 0; i < tiles.count; i++) {
    const side = i < 34 ? -1 : 1;
    pose.position.set(side * 0.754, 1.87, ((i % 34) - 16.5) * 0.135);
    pose.rotation.set(0, 0, -side * 0.477);
    pose.updateMatrix();
    tiles.setMatrixAt(i, pose.matrix);
  }
  tiles.receiveShadow = true;
  house.add(tiles);

  // The left headland is steep enough for the sampled triangles to differ from bedHeight.
  function waterlineRootY(x: number, z: number) {
    const { width, height, widthSegments, heightSegments } = terrain.parameters;
    const col = T.MathUtils.clamp(
      ((x - points.getX(0)) * widthSegments) / width,
      0,
      widthSegments - 1e-4,
    );
    const row = T.MathUtils.clamp(
      ((z - points.getZ(0)) * heightSegments) / height,
      0,
      heightSegments - 1e-4,
    );
    const stride = widthSegments + 1,
      i = Math.floor(row) * stride + Math.floor(col);
    const u = col - Math.floor(col),
      v = row - Math.floor(row);
    const a = points.getY(i),
      b = points.getY(i + 1);
    const c = points.getY(i + stride),
      d = points.getY(i + stride + 1);
    return u + v <= 1
      ? a + (b - a) * u + (c - a) * v
      : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  function place(x: number, z: number, size: number, yaw: number) {
    pose.position.set(x, waterlineRootY(x, z), z);
    pose.rotation.set(0, yaw, 0);
    pose.scale.setScalar(size);
  }

  // All trees share the meadow scene's sculpted lobe-and-spray woodlandTree geometry.
  const broadleafGeo = windblown(woodlandTree(false), clock);
  const poplarGeo = windblown(woodlandTree(true), clock);
  // Gently lift the backlit foreground alder's shadow tones so its sculpted leaf lobes stay readable.
  const alderGeo = broadleafGeo.clone();
  alderGeo.userData.windTime = clock;
  const alderColors = alderGeo.getAttribute("color");
  const lift = new T.Color();
  for (let i = 0; i < alderColors.count; i++) {
    lift.fromBufferAttribute(alderColors, i);
    const isLeaf = lift.g >= lift.r * 0.96;
    if (isLeaf) {
      lift.multiplyScalar(1.48).add(new T.Color(0x0f1c14));
      lift.toArray(alderColors.array, i * 3);
    }
  }
  alderColors.needsUpdate = true;

  const alderGroup = new T.Group();
  alderGroup.name = "Waterside alder";
  const ax = -15.3,
    az = farBank(ax) - 1.5;
  const mainAlder = new T.Mesh(alderGeo, canopyWind);
  mainAlder.position.set(ax, waterlineRootY(ax, az) - 0.25, az);
  mainAlder.scale.set(11.4, 12.6, 10.8);
  mainAlder.rotation.set(0.02, 1.35, -0.16);
  mainAlder.castShadow = mainAlder.receiveShadow = true;
  alderGroup.add(mainAlder);

  const sideX = -17.3,
    sideZ = farBank(sideX) - 2.6;
  const sideAlder = new T.Mesh(alderGeo, canopyWind);
  sideAlder.position.set(sideX, waterlineRootY(sideX, sideZ) - 0.25, sideZ);
  sideAlder.scale.set(8.2, 10.2, 8.0);
  sideAlder.rotation.set(-0.02, 2.85, 0.08);
  sideAlder.castShadow = sideAlder.receiveShadow = true;
  alderGroup.add(sideAlder);
  scene.add(alderGroup);

  for (let variant = 0; variant < 2; variant++) {
    const grove = new T.InstancedMesh(
      variant ? poplarGeo : broadleafGeo,
      canopyWind,
      29,
    );
    grove.name = variant ? "Poplars" : "Broadleaf trees";
    for (let i = 0; i < grove.count; i++) {
      const x = random(-46, 67);
      let z = farBank(x) - random(8.8, 24);
      if (x > -15.5 && x < -6.5 && z > -38) z -= 7;
      const height = random(3.3, 6.5) + 3.5 * (1 + Math.sin(x * 0.24)) * 0.5;
      place(x, z, height, random(0, 2 * Math.PI));
      pose.scale.y *= random(0.77, 1.08);
      pose.position.y -= height * 0.04;
      pose.updateMatrix();
      grove.setMatrixAt(i, pose.matrix);
      grove.setColorAt(i, swatch.setScalar(random(0.86, 1.08)));
    }
    grove.castShadow = grove.receiveShadow = true;
    scene.add(grove);
  }

  // Clustered young broadleaf and poplar trees replace sparse twigs along the far shore.
  const copseClusters: Array<
    [number, number, number, number, number, boolean]
  > = [
    [-5.6, -4.4, 4.6, 0.96, 0.6, false],
    [-3.8, -5.8, 5.4, 1.05, 1.9, false],
    [-1.7, -4.7, 3.8, 0.92, 3.4, true],
    [0.4, -6.2, 4.3, 1.0, 4.8, false],
    [2.6, -5.0, 3.1, 0.88, 0.3, true],
    [9.4, -5.6, 3.7, 0.95, 2.2, true],
    [11.8, -4.8, 4.6, 1.04, 3.9, false],
    [14.2, -6.1, 5.1, 1.02, 5.4, false],
    [16.8, -5.2, 3.6, 0.94, 1.2, true],
    [20.2, -5.9, 4.2, 1.0, 2.8, false],
    [23.5, -4.7, 3.3, 0.9, 4.4, true],
    [29.8, -5.5, 4.8, 1.02, 0.9, false],
    [32.6, -4.6, 5.6, 1.08, 2.5, false],
    [35.8, -5.8, 4.5, 0.96, 4.1, true],
    [39.2, -4.9, 5.2, 1.04, 5.6, false],
    [42.8, -5.6, 4.4, 0.98, 1.5, false],
    [46.5, -5.0, 4.9, 1.0, 3.1, true],
    [50.4, -5.8, 5.4, 1.05, 4.7, false],
    [-23.2, -5.6, 5.2, 1.02, 2.1, false],
    [-19.8, -7.0, 4.4, 0.96, 3.7, true],
  ];
  for (const slender of [false, true]) {
    const entries = copseClusters.filter((entry) => entry[5] === slender);
    const copse = new T.InstancedMesh(
      slender ? poplarGeo : broadleafGeo,
      canopyWind,
      entries.length,
    );
    copse.name = slender ? "Riparian poplars" : "Riparian copse";
    entries.forEach(([x, dz, height, widthMul, yaw], i) => {
      const z = farBank(x) + dz;
      place(x, z, height, yaw);
      pose.scale.set(height * widthMul, height, height * widthMul);
      pose.position.y -= height * 0.05;
      pose.updateMatrix();
      copse.setMatrixAt(i, pose.matrix);
      copse.setColorAt(i, swatch.setScalar(0.86 + (0.18 * ((i * 3) % 5)) / 4));
    });
    copse.castShadow = copse.receiveShadow = true;
    scene.add(copse);
  }

  // Meadow-style rounded shrubs weave an understory along the far bank, headland, and yard.
  const shrubGeo = windblown(bankShrub(1.3), clock);
  const shrubSpecs: Array<[number, number, number, number, number, number]> =
    [];
  for (let i = 0; i < 68; i++) {
    const x = -30 + i * 1.42 + 0.7 * Math.sin(i * 2.4);
    if (x > -13.6 && x < -5.2) continue;
    const z = farBank(x) - 4.0 - 2.6 * Math.cos(i * 1.83);
    const base = 1.45 + 0.65 * Math.sin(i * 0.57);
    const sx = base * (1.28 + 0.32 * Math.cos(i * 1.9));
    const sy = base * (0.9 + 0.32 * Math.sin(i * 2.7));
    shrubSpecs.push([x, z, sx, sy, i * 2.4, random(0.95, 1.18)]);
  }
  // Low accent shrubs anchor the alder trunk, headland fence bends, and farmhouse corners.
  const accentShrubs: Array<[number, number, number, number, number]> = [
    [-16.4, -17.2, 1.35, 0.96, 0.5],
    [-18.1, -19.1, 1.85, 1.25, 2.1],
    [-19.5, -21.0, 1.7, 1.15, 1.4],
    [-22.6, -27.5, 1.95, 1.35, 4.2],
    [-19.5, -27.4, 1.3, 0.9, 0.9],
    [-15.7, -29.8, 1.1, 0.78, 2.7],
    [-16.2, -35.6, 1.5, 1.18, 1.1],
    [-14.8, -38.0, 1.65, 1.28, 3.3],
    [-4.6, farBank(-4.6) - 3.6, 1.45, 1.08, 5.1],
    [-3.1, farBank(-3.1) - 4.2, 1.65, 1.22, 2.3],
    [-7.1, farBank(-7.1) - 2.3, 1.15, 0.92, 0.8],
    [-13.4, farBank(-13.4) - 2.0, 0.95, 0.72, 3.6],
    [-21.2, -33.2, 2.1, 1.45, 4.6],
    [-18.1, -33.0, 1.5, 1.08, 1.8],
  ];
  for (const [x, z, sx, sy, yaw] of accentShrubs) {
    shrubSpecs.push([x, z, sx, sy, yaw, random(0.94, 1.15)]);
  }
  const brush = new T.InstancedMesh(shrubGeo, shrubWind, shrubSpecs.length);
  brush.name = "Bank thickets";
  shrubSpecs.forEach(([x, z, sx, sy, yaw, shade], i) => {
    place(x, z, 1, yaw);
    pose.scale.set(sx, sy, sx * 0.85);
    pose.position.y -= sy * 0.14;
    pose.updateMatrix();
    brush.setMatrixAt(i, pose.matrix);
    brush.setColorAt(i, swatch.setScalar(shade));
  });
  brush.castShadow = brush.receiveShadow = true;
  scene.add(brush);

  // Rustic split-rail fence tracing the open left headland ridge and right yard margin.
  const fenceGeo = mergeParts([
    splitRailFence(
      [
        [-24.2, -28.2],
        [-21.4, -26.2],
        [-18.8, -24.7],
        [-16.7, -25.1],
        [-15.0, -26.9],
        [-13.9, -29.4],
      ],
      waterlineRootY,
    ),
    splitRailFence(
      [
        [-6.6, farBank(-6.6) - 2.3],
        [-3.7, farBank(-3.7) - 2.6],
        [-0.7, farBank(-0.7) - 2.8],
        [2.5, farBank(2.5) - 3.0],
      ],
      waterlineRootY,
    ),
  ]);
  const fence = new T.Mesh(fenceGeo, matte);
  fence.name = "Farmhouse fence";
  fence.castShadow = fence.receiveShadow = true;
  scene.add(fence);

  // Weathered timber bench set in the clear sunlit headland opening overlooking the pond.
  const benchX = -14.2,
    benchZ = -26.4;
  const bench = new T.Mesh(woodenBench(), matte);
  bench.name = "Lakeside bench";
  bench.position.set(benchX, waterlineRootY(benchX, benchZ) + 0.04, benchZ);
  bench.rotation.y = 0.92;
  bench.scale.setScalar(1.26);
  bench.castShadow = bench.receiveShadow = true;
  scene.add(bench);

  // Low timber landing aligned with the right-hand veranda steps and the moored skiff.
  const dockX = -6.5,
    dockZ = farBank(dockX) - 0.9;
  const dock = new T.Mesh(pondLanding(), matte);
  dock.name = "Pond landing";
  dock.position.set(dockX, 0.05, dockZ);
  dock.rotation.y = 0.24;
  dock.scale.setScalar(1.12);
  dock.castShadow = dock.receiveShadow = true;
  scene.add(dock);

  // Small weathered wooden skiff moored quietly beside the farmhouse landing.
  const boat = new T.Mesh(woodenSkiff(), matte);
  boat.name = "Moored rowboat";
  boat.position.set(dockX + 2.85, 0.03, dockZ + 3.8);
  boat.rotation.set(0.015, 0.88, -0.02);
  boat.scale.setScalar(1.25);
  boat.castShadow = boat.receiveShadow = true;
  scene.add(boat);

  // Flat flagstone stepping path curving across the trimmed headland lawn from the bench toward the yard.
  const pathPoints: Array<[number, number, number, number]> = [
    [-15.1, -21.2, 0.48, 0.3],
    [-14.6, -22.2, 0.44, 1.4],
    [-14.3, -23.3, 0.5, 0.7],
    [-14.0, -24.5, 0.46, 2.1],
    [-13.7, -25.7, 0.5, 0.5],
    [-13.4, -26.9, 0.45, 1.6],
    [-13.1, -28.1, 0.48, 0.9],
    [-12.8, -29.3, 0.46, 2.3],
    [-12.4, -30.5, 0.45, 0.4],
    [-7.6, farBank(-7.6) - 1.5, 0.48, 0.2],
    [-8.0, farBank(-8.0) - 2.4, 0.44, 1.2],
  ];
  const slabGeo = tint(new T.CylinderGeometry(1, 1.06, 0.16, 7), 0xa8a494);
  const steppingPath = new T.InstancedMesh(slabGeo, matte, pathPoints.length);
  steppingPath.name = "Stepping path";
  pathPoints.forEach(([px, pz, r, yaw], i) => {
    place(px, pz, 1, yaw);
    pose.scale.set(r * 1.22, 0.85, r * 0.9);
    pose.position.y += 0.01;
    pose.updateMatrix();
    steppingPath.setMatrixAt(i, pose.matrix);
    steppingPath.setColorAt(i, swatch.setScalar(random(0.88, 1.08)));
  });
  steppingPath.receiveShadow = true;
  scene.add(steppingPath);

  // Firewood shelter on the sunny headland beside the fence and rain barrel near the side yard.
  const yardGroup = new T.Group();
  yardGroup.name = "Farmhouse yard";
  const woodX = -5.7,
    woodZ = farBank(-5.7) - 3.6;
  const wood = new T.Mesh(firewoodRack(), matte);
  wood.position.set(woodX, waterlineRootY(woodX, woodZ) - 0.02, woodZ);
  wood.rotation.y = 0.22;
  wood.scale.setScalar(1.22);
  wood.castShadow = wood.receiveShadow = true;
  yardGroup.add(wood);

  const barrelX = -14.2,
    barrelZ = -31.1;
  const barrel = new T.Mesh(rainBarrel(), matte);
  barrel.position.set(
    barrelX,
    waterlineRootY(barrelX, barrelZ) - 0.02,
    barrelZ,
  );
  barrel.scale.setScalar(1.18);
  barrel.castShadow = barrel.receiveShadow = true;
  yardGroup.add(barrel);
  scene.add(yardGroup);

  // Mossy fieldstone boulder clusters break up the steep embankment and shoreline edges.
  const boulderSeeds: Array<[number, number, number, number]> = [
    [-14.6, -20.2, 0.64, 3],
    [-13.7, -24.1, 0.58, 3],
    [-12.9, -27.2, 0.56, 3],
    [-15.9, -24.6, 0.46, 2],
    [-17.8, -21.8, 0.68, 3],
    [-19.8, -23.6, 0.54, 2],
    [-14.7, farBank(-14.7) - 0.15, 0.56, 3],
    [-13.9, farBank(-13.9) - 0.2, 0.48, 2],
    [-12.8, farBank(-12.8) - 0.12, 0.46, 2],
    [-14.9, -28.8, 0.5, 2],
    [-11.8, farBank(-11.8) - 0.35, 0.44, 2],
    [-6.6, farBank(-6.6) - 0.45, 0.48, 2],
    [-4.2, farBank(-4.2) - 0.6, 0.52, 2],
    [4.6, farBank(4.6) - 0.9, 0.54, 2],
    [16.5, farBank(16.5) - 1.0, 0.58, 2],
    [29.5, farBank(29.5) - 0.8, 0.56, 2],
    [leftBank(-6.2) - 0.15, -6.2, 0.36, 2],
    [leftBank(-10.0) - 0.2, -10.0, 0.44, 2],
  ];
  const boulderMatrices: T.Matrix4[] = [];
  const boulderTints: number[] = [];
  for (const [cx, cz, baseR, count] of boulderSeeds) {
    for (let k = 0; k < count; k++) {
      const a = k * 2.3 + cx * 0.7;
      const dist = k === 0 ? 0 : baseR * random(0.9, 1.9);
      const bx = cx + Math.cos(a) * dist;
      const bz = cz + Math.sin(a) * dist;
      const r = baseR * (k === 0 ? 1 : random(0.38, 0.68));
      place(bx, bz, r, random(0, Math.PI * 2));
      pose.scale.set(
        r * random(0.85, 1.3),
        r * random(0.75, 1.15),
        r * random(0.82, 1.22),
      );
      pose.rotation.set(
        random(-0.18, 0.18),
        random(0, 6.28),
        random(-0.18, 0.18),
      );
      pose.position.y -= r * 0.22;
      pose.updateMatrix();
      boulderMatrices.push(pose.matrix.clone());
      boulderTints.push(random(0.78, 1.1));
    }
  }
  const boulders = new T.InstancedMesh(
    fieldstone(2.4),
    matte,
    boulderMatrices.length,
  );
  boulders.name = "Bank boulders";
  boulderMatrices.forEach((m, i) => {
    boulders.setMatrixAt(i, m);
    boulders.setColorAt(i, swatch.setScalar(boulderTints[i]));
  });
  boulders.castShadow = boulders.receiveShadow = true;
  scene.add(boulders);

  const houseInverse = new T.Matrix4();
  house.updateMatrixWorld(true);
  houseInverse.copy(house.matrixWorld).invert();
  const localCheck = new T.Vector3();
  function clearForFoliage(x: number, z: number) {
    localCheck.set(x, house.position.y, z).applyMatrix4(houseInverse);
    if (
      localCheck.x > -2.65 &&
      localCheck.x < 1.95 &&
      localCheck.z > -2.5 &&
      localCheck.z < 3.45
    )
      return false;
    if (Math.hypot(x - benchX, z - benchZ) < 1.85) return false;
    if (Math.hypot(x - woodX, z - woodZ) < 1.65) return false;
    if (Math.hypot(x - barrelX, z - barrelZ) < 0.75) return false;
    for (const [px, pz, r] of pathPoints) {
      if (Math.hypot(x - px, z - pz) < r + 0.55) return false;
    }
    return true;
  }

  // Keep turf shorter on the sunny headland clearing so the bench, fence, and path read cleanly.
  function turfTrim(x: number, z: number) {
    const inBenchFront =
      x > -19.2 && x < -12.6 && z > -29.5 && z < -20.2 ? 0.56 : 1;
    const nearBench = T.MathUtils.smoothstep(
      Math.hypot(x - benchX, z - benchZ),
      1.8,
      3.8,
    );
    return inBenchFront * (0.62 + 0.38 * nearBench);
  }

  // Lush grass carpet covering the open left headland slope, yard margins, and far-bank terrace.
  const slopeBlades = Array.from({ length: 10 }, (_, i) => {
    const tone = i % 4 === 0 ? 0xa3b06d : i % 2 ? 0x6f8942 : 0x56703a;
    return blade(
      random(0.38, 0.78),
      random(0.013, 0.026),
      random(0.14, 0.38),
      tone,
    )
      .rotateX(random(0.06, 0.4))
      .rotateY(i * 2.4)
      .translate(random(-0.11, 0.11), 0, random(-0.11, 0.11));
  });
  const slopeTuft = mergeParts(slopeBlades);
  const grassMatrices: T.Matrix4[] = [];
  const grassShades: number[] = [];
  for (
    let attempt = 0;
    attempt < 3400 && grassMatrices.length < 1450;
    attempt++
  ) {
    const x = random(-29.5, -5.0);
    const z = random(-46, -14.5);
    const y = waterlineRootY(x, z);
    if (y < 0.08 || !clearForFoliage(x, z)) continue;
    const size = random(0.52, 1.24) * (z > -28 ? 0.96 : 1.15) * turfTrim(x, z);
    place(x, z, size, random(0, Math.PI * 2));
    pose.position.y -= 0.03;
    pose.updateMatrix();
    grassMatrices.push(pose.matrix.clone());
    grassShades.push(random(0.76, 1.16));
  }
  for (let i = 0; i < 1050; i++) {
    const x = random(-8, 62);
    const z = farBank(x) - random(0.9, 18.5);
    const y = waterlineRootY(x, z);
    if (y < 0.12) continue;
    if (Math.hypot(x - woodX, z - woodZ) < 1.8) continue;
    const size = random(0.8, 1.75);
    place(x, z, size, random(0, Math.PI * 2));
    pose.position.y -= 0.04;
    pose.updateMatrix();
    grassMatrices.push(pose.matrix.clone());
    grassShades.push(random(0.8, 1.16));
  }
  const hillsideGrass = new T.InstancedMesh(
    windblown(slopeTuft, clock),
    grassWind,
    grassMatrices.length,
  );
  hillsideGrass.name = "Hillside grass";
  grassMatrices.forEach((m, i) => {
    hillsideGrass.setMatrixAt(i, m);
    hillsideGrass.setColorAt(i, swatch.setScalar(grassShades[i]));
  });
  hillsideGrass.castShadow = hillsideGrass.receiveShadow = true;
  scene.add(hillsideGrass);

  // Sunlit golden grass seedheads frame the embankment edges, fence line, and far bank.
  const seedMatrices: T.Matrix4[] = [];
  const seedShades: number[] = [];
  const seedDrifts: Array<[number, number, number, number, number]> = [
    [-15.2, -18.5, 2.0, 2.0, 38],
    [-19.2, -21.8, 2.4, 2.2, 34],
    [-13.5, -26.8, 1.5, 2.2, 26],
    [-17.2, -27.8, 2.8, 2.0, 34],
    [-21.8, -26.8, 3.2, 2.4, 44],
    [-19.6, -32.2, 3.2, 2.8, 38],
    [-12.6, -29.8, 1.4, 1.5, 20],
    [-3.6, farBank(-3.6) - 2.4, 3.2, 2.0, 32],
    [4.0, farBank(4.0) - 3.0, 5.0, 2.6, 38],
    [16.5, farBank(16.5) - 3.2, 6.0, 2.8, 40],
    [31.0, farBank(31.0) - 3.0, 6.5, 2.8, 38],
  ];
  for (const [cx, cz, rx, rz, count] of seedDrifts) {
    for (let i = 0; i < count; i++) {
      const rad = Math.sqrt(random(0, 1));
      const ang = random(0, Math.PI * 2);
      const x = cx + Math.cos(ang) * rx * rad;
      const z = cz + Math.sin(ang) * rz * rad;
      if (waterlineRootY(x, z) < 0.14 || !clearForFoliage(x, z)) continue;
      if (Math.hypot(x - benchX, z - benchZ) < 2.5) continue;
      const size = random(0.62, 1.08) * (cx > -10 ? 1.28 : 0.94);
      place(x, z, size, random(0, Math.PI * 2));
      pose.rotation.z = random(-0.14, 0.14);
      pose.position.y -= 0.025;
      pose.updateMatrix();
      seedMatrices.push(pose.matrix.clone());
      seedShades.push(random(0.88, 1.18));
    }
  }
  const seedheads = new T.InstancedMesh(
    windblown(grassSeedhead(), clock),
    seedheadWind,
    seedMatrices.length,
  );
  seedheads.name = "Bank seedheads";
  seedMatrices.forEach((m, i) => {
    seedheads.setMatrixAt(i, m);
    seedheads.setColorAt(i, swatch.setScalar(seedShades[i]));
  });
  seedheads.receiveShadow = true;
  scene.add(seedheads);

  // Woodland ferns cluster in the dappled shade beneath the alder, boulders, and fence.
  const fernSpots: Array<[number, number, number]> = [
    [-15.2, -18.0, 1.18],
    [-16.4, -18.8, 1.05],
    [-14.3, -18.4, 0.92],
    [-17.2, -20.5, 1.22],
    [-15.4, -20.8, 1.02],
    [-18.6, -21.8, 1.15],
    [-17.5, -22.5, 0.96],
    [-14.2, -23.5, 0.94],
    [-15.1, -24.5, 1.08],
    [-13.6, -25.1, 0.88],
    [-18.9, -25.0, 1.12],
    [-20.8, -26.0, 1.24],
    [-22.6, -26.9, 1.16],
    [-16.4, -26.4, 0.98],
    [-15.1, -28.0, 1.04],
    [-13.5, -27.8, 0.9],
    [-14.8, -30.1, 0.96],
    [leftBank(-11.0) - 0.5, -11.0, 0.85],
    [leftBank(-7.2) - 0.45, -7.2, 0.78],
    [leftBank(-3.9) - 0.45, -3.9, 0.82],
    [-15.8, -15.6, 1.06],
    [-17.8, -24.0, 1.02],
    [-19.8, -28.2, 1.18],
    [-17.4, -28.9, 1.1],
  ];
  const ferns = new T.InstancedMesh(
    windblown(fernRosette(), clock),
    reedLeafWind,
    fernSpots.length,
  );
  ferns.name = "Bank ferns";
  fernSpots.forEach(([fx, fz, scale], i) => {
    place(fx, fz, scale, i * 2.4);
    pose.position.y -= 0.02;
    pose.updateMatrix();
    ferns.setMatrixAt(i, pose.matrix);
    ferns.setColorAt(i, swatch.setScalar(random(0.8, 1.1)));
  });
  ferns.castShadow = ferns.receiveShadow = true;
  scene.add(ferns);

  // Restrained yellow flag iris clumps along the damp shoreline margins (without petalTint).
  const irisSpots: Array<[number, number, number]> = [
    [-14.8, farBank(-14.8) - 0.3, 1.08],
    [-14.4, farBank(-14.4) - 0.4, 0.94],
    [-13.9, farBank(-13.9) - 0.45, 1.05],
    [-13.5, farBank(-13.5) - 0.5, 0.94],
    [-13.0, farBank(-13.0) - 0.4, 1.02],
    [-12.5, farBank(-12.5) - 0.5, 0.9],
    [-12.0, farBank(-12.0) - 0.45, 1.04],
    [-11.5, farBank(-11.5) - 0.6, 0.92],
    [-6.6, farBank(-6.6) - 0.35, 1.06],
    [-6.1, farBank(-6.1) - 0.45, 0.95],
    [-5.0, farBank(-5.0) - 0.3, 1.12],
    [-4.3, farBank(-4.3) - 0.4, 1.0],
    [leftBank(0.4) - 0.2, 0.4, 0.76],
    [leftBank(-0.8) - 0.25, -0.8, 0.84],
    [leftBank(-2.1) - 0.25, -2.1, 0.8],
  ];
  const irises = new T.InstancedMesh(
    windblown(shoreIris(), clock),
    grassWind,
    irisSpots.length,
  );
  irises.name = "Shore irises";
  irisSpots.forEach(([ix, iz, scale], i) => {
    place(ix, iz, scale, i * 1.9);
    pose.position.y -= 0.025;
    pose.updateMatrix();
    irises.setMatrixAt(i, pose.matrix);
    irises.setColorAt(i, swatch.setScalar(random(0.88, 1.08)));
  });
  irises.castShadow = irises.receiveShadow = true;
  scene.add(irises);

  // Delicate cream-and-straw clover flecks scattered lightly on the sunlit headland lawn.
  const cloverMatrices: T.Matrix4[] = [];
  const cloverPatches: Array<[number, number, number, number]> = [
    [-15.6, -21.8, 2.2, 16],
    [-17.4, -24.2, 2.6, 18],
    [-14.4, -26.2, 2.0, 15],
    [-19.8, -26.2, 2.8, 16],
    [-16.2, -28.6, 2.2, 14],
    [-12.6, -30.8, 1.8, 12],
  ];
  for (const [cx, cz, radMax, count] of cloverPatches) {
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(random(0, 1)) * radMax;
      const a = random(0, Math.PI * 2);
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (waterlineRootY(x, z) < 0.2 || !clearForFoliage(x, z)) continue;
      place(x, z, random(0.8, 1.35), random(0, Math.PI * 2));
      pose.position.y -= 0.015;
      pose.updateMatrix();
      cloverMatrices.push(pose.matrix.clone());
    }
  }
  const clover = new T.InstancedMesh(
    windblown(cloverTuft(), clock),
    grassWind,
    cloverMatrices.length,
  );
  clover.name = "Bank clover";
  cloverMatrices.forEach((m, i) => {
    clover.setMatrixAt(i, m);
    clover.setColorAt(i, swatch.setScalar(random(0.95, 1.16)));
  });
  scene.add(clover);

  // Two small floating lily-pad pockets hug the quiet left reed margins, keeping the pond center open.
  const padSpots: Array<[number, number, number, number, boolean]> = [
    [-3.22, -0.72, 0.21, 0.4, false],
    [-2.94, -1.06, 0.16, 2.1, false],
    [-2.74, -1.24, 0.11, 3.6, false],
    [-3.42, -1.28, 0.24, 4.0, true],
    [-3.74, -1.78, 0.19, 1.3, false],
    [-3.32, -2.02, 0.15, 5.2, false],
    [-11.9, -19.2, 0.42, 0.9, false],
    [-11.2, -19.8, 0.36, 2.7, true],
    [-12.4, -20.3, 0.46, 4.4, false],
    [-11.6, -21.0, 0.34, 1.6, false],
    [-10.8, -20.6, 0.3, 5.1, false],
    [-12.1, -21.8, 0.38, 3.2, false],
    // Small quiet lily-pad drift off the front-left corner of the farmhouse stone quay.
    [-11.8, -28.0, 0.38, 0.7, false],
    [-11.1, -28.6, 0.34, 2.4, true],
    [-10.4, -28.2, 0.3, 4.1, false],
    [-11.5, -27.2, 0.28, 5.4, false],
    [-9.8, -29.0, 0.36, 1.5, false],
    [-12.4, -28.8, 0.32, 3.2, false],
  ];
  for (const bloom of [false, true]) {
    const entries = padSpots.filter((p) => p[4] === bloom);
    const pads = new T.InstancedMesh(lilyPad(bloom), matte, entries.length);
    pads.name = bloom ? "Water lilies" : "Lily pads";
    entries.forEach(([lx, lz, radius, yaw], i) => {
      pose.position.set(lx, 0.012, lz);
      pose.rotation.set(0, yaw, 0);
      pose.scale.set(radius, 1, radius * (0.88 + 0.18 * (i % 2)));
      pose.updateMatrix();
      pads.setMatrixAt(i, pose.matrix);
      pads.setColorAt(i, swatch.setScalar(0.86 + (0.2 * ((i * 2) % 3)) / 2));
    });
    pads.receiveShadow = true;
    scene.add(pads);
  }

  const blades = Array.from({ length: 9 }, (_, i) => {
    const leaf = blade(
      random(0.36, 0.76),
      random(0.011, 0.024),
      random(0.12, 0.38),
      i % 3 ? 0x718941 : 0xa5b178,
    );
    return leaf
      .rotateX(random(0.05, 0.4))
      .rotateY(i * 2.4)
      .translate(random(-0.09, 0.09), 0, random(-0.09, 0.09));
  });
  const tuft = windblown(mergeGeometries(blades)!, clock);
  const reeds = new T.InstancedMesh(tuft, grassWind, 1700);
  reeds.name = "Shore reeds";
  for (let i = 0; i < reeds.count; i++) {
    let x, z;
    if (i < 720) {
      z = random(-17, 6);
      x = leftBank(z) + random(-1.7, 0.75);
    } else {
      x = random(-27, 66);
      z = farBank(x) + random(-2.3, 0.85);
    }
    place(x, z, random(0.35, 1.32), random(0, Math.PI * 2));
    pose.updateMatrix();
    reeds.setMatrixAt(i, pose.matrix);
  }
  reeds.castShadow = reeds.receiveShadow = true;
  scene.add(reeds);

  // Long folded leaves arch beyond the fine grass along the near bank.
  const stems: T.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const reach = random(0.28, 0.77),
      height = random(0.5, 1.0);
    const g = new T.PlaneGeometry(1, 1, 2, 10);
    const pos = g.attributes.position,
      colors = [];
    const base = new T.Color(i % 3 ? 0x91a774 : 0x536d42);
    for (let j = 0; j < pos.count; j++) {
      const t = 0.5 - pos.getY(j),
        rib = pos.getX(j);
      const width = 0.012 + 0.055 * Math.sin(Math.PI * t) ** 0.8;
      pos.setXYZ(
        j,
        rib * width * (1 - t * t),
        height * (1.95 * t - 1.29 * t * t) +
          (1 - Math.abs(rib) * 2) * width * 0.19,
        reach * t * t + 0.026 * Math.sin(t * 6 + i),
      );
      const shade = 0.5 + 0.67 * t + (rib === 0 ? 0.22 : 0);
      colors.push(base.r * shade, base.g * shade, base.b * shade);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    g.rotateY(i * 2.4);
    stems.push(g);
  }
  const reedLeaf = new T.InstancedMesh(
    windblown(mergeGeometries(stems)!, clock),
    reedLeafWind,
    90,
  );
  reedLeaf.name = "Arching reed leaves";
  for (let i = 0; i < reedLeaf.count; i++) {
    const z = random(-2, 4.7);
    place(
      leftBank(z) + random(-0.5, 0.45),
      z,
      random(0.55, 1.14),
      random(0, 6.28),
    );
    pose.updateMatrix();
    reedLeaf.setMatrixAt(i, pose.matrix);
  }
  reedLeaf.castShadow = reedLeaf.receiveShadow = true;
  scene.add(reedLeaf);

  const stones = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshLambertMaterial({ color: 0xa3a395 }),
    2150,
  );
  stones.name = "Shallow gravel";
  for (let i = 0; i < stones.count; i++) {
    const z = random(-7, 4.7);
    const x = random(leftBank(z) - 0.8, 5.5);
    const radius = random(0.009, 0.046) * (i % 36 === 0 ? 1.8 : 1);
    place(x, z, radius, random(0, 6.28));
    pose.scale.multiply(new T.Vector3(1.42, 0.52, 0.86));
    pose.updateMatrix();
    stones.setMatrixAt(i, pose.matrix);
    stones.setColorAt(i, swatch.setScalar(random(0.33, 0.89)));
  }
  scene.add(stones);

  // Separate stands follow the opposite waterline, leaving a gap in front of the farmhouse.
  for (const cattail of [false, true]) {
    const stands = cattail
      ? [
          [-6.4, 1.15, 22],
          [12.8, 1.8, 34],
          [36, 1.7, 25],
        ]
      : [
          [-13.9, 0.36, 25],
          [-2.4, 2.0, 45],
          [8.1, 2.1, 36],
          [26.7, 3.4, 52],
          [46, 1.6, 21],
        ];
    const plants = new T.InstancedMesh(
      windblown(marshStalk(cattail), clock),
      marshWind,
      stands.reduce((sum, stand) => sum + stand[2], 0),
    );
    plants.name = cattail ? "Far-bank cattails" : "Far-bank reed plumes";
    let index = 0;
    for (const [center, width, count] of stands) {
      for (let i = 0; i < count; i++) {
        const radius = Math.sqrt(random(0, 1)),
          angle = random(0, 2 * Math.PI);
        const x = center + width * radius * Math.cos(angle);
        const z =
          farBank(x) +
          (cattail ? 0.32 : -0.24) +
          0.62 * radius * Math.sin(angle);
        place(
          x,
          z,
          random(0.86, 1.17) * (1 - 0.2 * radius),
          random(0, 2 * Math.PI),
        );
        pose.rotation.z = random(-0.15, 0.15);
        pose.position.y = waterlineRootY(x, z) - 0.035;
        pose.updateMatrix();
        plants.setMatrixAt(index, pose.matrix);
        plants.setColorAt(index, swatch.setScalar(random(0.74, 1.12)));
        index++;
      }
    }
    plants.castShadow = plants.receiveShadow = true;
    scene.add(plants);
  }
  return { bed, clock };
}
