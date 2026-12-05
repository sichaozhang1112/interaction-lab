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
import { forestTree } from "./woodland-canopy";
import { vaporVertex, vaporFragment } from "./cloud-field";

export function createPondCamera() {
  const camera = new T.PerspectiveCamera(47, 16 / 9, 0.05, 160);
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
  for (const [x, y, z, width, height, seed] of [
    [5, 10.5, -63, 14, 6.8, 1.1],
    [19, 7.5, -75, 12, 4.8, 3.8],
    [-20, 10, -68, 15, 4.1, 7.2],
    [47, 16, -79, 20, 8, 5.7],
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
    cloud.position.set(x, y, z);
    cloud.scale.set(width, height, height);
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
  sun.position.set(-13, 13, -13);
  sun.target.position.set(-2, 0, -7);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -20,
    right: 20,
    top: 16,
    bottom: -16,
    far: 60,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.018;
  scene.add(sun, sun.target);
  const dome = new T.SphereGeometry(137, 40, 24);
  const skyTint = new T.Color(),
    horizon = new T.Color(0xd4dfdc),
    zenith = new T.Color(0x397ac0);
  const skyColors = new Float32Array(dome.attributes.position.count * 3);
  for (let i = 0; i < dome.attributes.position.count; i++) {
    const elevation = dome.attributes.position.getY(i) / 137;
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
  const tint = new T.Color(),
    sand = new T.Color(0x8e8968),
    grass = new T.Color(0x78894c);
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    const y = bedHeight(x, z);
    points.setY(i, y);
    tint.lerpColors(sand, grass, T.MathUtils.smoothstep(y, -0.25, 0.3));
    tint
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
  const house = new T.Mesh(farmhouse(), matte);
  house.name = "Farmhouse";
  const houseX = -11.6,
    houseZ = farBank(houseX) - 4.8;
  house.position.set(houseX, bedHeight(houseX, houseZ), houseZ);
  house.scale.setScalar(1.65);
  house.rotation.y = 1.12;
  house.castShadow = house.receiveShadow = true;
  scene.add(house);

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

  function place(x: number, z: number, size: number, yaw: number) {
    pose.position.set(x, bedHeight(x, z), z);
    pose.rotation.set(0, yaw, 0);
    pose.scale.setScalar(size);
  }

  // The near alder has individually branched twigs and open sprays of leaves.
  const alder = forestTree(521);
  const alderGroup = new T.Group();
  for (const g of [alder.trunk, alder.crown]) {
    const part = new T.Mesh(g, matte);
    part.castShadow = part.receiveShadow = true;
    alderGroup.add(part);
  }
  alderGroup.name = "Waterside alder";
  alderGroup.scale.setScalar(0.65);
  const ax = -14.5,
    az = farBank(ax) - 1.2;
  alderGroup.position.set(ax, bedHeight(ax, az) + 6.6 * 0.65, az);
  alderGroup.rotation.y = 1.2;
  scene.add(alderGroup);

  for (let variant = 0; variant < 2; variant++) {
    const grove = new T.InstancedMesh(
      woodlandTree(Boolean(variant)),
      matte,
      29,
    );
    grove.name = variant ? "Poplars" : "Broadleaf trees";
    for (let i = 0; i < grove.count; i++) {
      const x = random(-46, 67);
      const z = farBank(x) - random(8.8, 26);
      const height = random(3.3, 6.5) + 3.5 * (1 + Math.sin(x * 0.24)) * 0.5;
      place(x, z, height, random(0, 2 * Math.PI));
      pose.scale.y *= random(0.77, 1.08);
      pose.updateMatrix();
      grove.setMatrixAt(i, pose.matrix);
    }
    if (variant === 0) {
      const brush = new T.InstancedMesh(grove.geometry, matte, 63);
      brush.name = "Bank thickets";
      for (let i = 0; i < brush.count; i++) {
        const x = -30 + i * 1.48 + 0.8 * Math.sin(i * 2.4);
        const z = farBank(x) - 4.6 - 2.8 * Math.cos(i * 1.83);
        const size =
          Math.abs(x - houseX) < 5 ? 0.52 : 1.6 + 0.8 * Math.sin(i * 0.53);
        place(x, z, size, i * 2.4);
        pose.scale.x *= 1.65;
        pose.position.y -= size * 0.25;
        pose.updateMatrix();
        brush.setMatrixAt(i, pose.matrix);
      }
      brush.receiveShadow = true;
      scene.add(brush);
    }
    grove.castShadow = grove.receiveShadow = true;
    scene.add(grove);
  }

  // Broken stands of young trees grow right down to the shore.
  const sapling = forestTree(834, true);
  for (const geometry of [sapling.trunk, sapling.crown]) {
    const copse = new T.InstancedMesh(geometry, matte, 19);
    copse.name = "Riparian copse";
    for (let i = 0; i < copse.count; i++) {
      const x = -20 + i * 4.1 + Math.sin(i * 5.1) * 1.8;
      const z = farBank(x) - 3.6 - 1.9 * Math.sin(i * 1.9);
      const size =
        (Math.abs(x - houseX) < 4.5 ? 0.065 : 0.23) *
        (1.22 + 0.52 * Math.sin(i * 2.37));
      place(x, z, size, i * 2.4);
      pose.scale.x *= 1.4;
      pose.position.y += 6.6 * size;
      pose.updateMatrix();
      copse.setMatrixAt(i, pose.matrix);
    }
    copse.castShadow = copse.receiveShadow = true;
    scene.add(copse);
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
  const tuft = mergeGeometries(blades)!;
  const reeds = new T.InstancedMesh(tuft, matte, 1700);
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
  const reedLeaf = new T.InstancedMesh(mergeGeometries(stems)!, matte, 90);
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
    stones.setColorAt(i, tint.setScalar(random(0.33, 0.89)));
  }
  scene.add(stones);

  // The left headland is steep enough for the sampled triangles to differ from bedHeight.
  function waterlineRootY(x: number, z: number) {
    const { width, height, widthSegments, heightSegments } = terrain.parameters;
    const col = ((x - points.getX(0)) * widthSegments) / width;
    const row = ((z - points.getZ(0)) * heightSegments) / height;
    const stride = widthSegments + 1,
      i = Math.floor(row) * stride + Math.floor(col);
    const u = col % 1,
      v = row % 1;
    const a = points.getY(i),
      b = points.getY(i + 1);
    const c = points.getY(i + stride),
      d = points.getY(i + stride + 1);
    return u + v <= 1
      ? a + (b - a) * u + (c - a) * v
      : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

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
      marshStalk(cattail),
      matte,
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
        plants.setColorAt(index, tint.setScalar(random(0.74, 1.12)));
        index++;
      }
    }
    plants.castShadow = plants.receiveShadow = true;
    scene.add(plants);
  }
  return { bed, clock };
}
