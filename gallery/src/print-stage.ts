import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { setupTranslucency } from "./model-translucency";
import { TreePrint } from "./tree-print";

export function createModelMaterial(
  options: THREE.MeshPhysicalMaterialParameters = {},
) {
  const color = new THREE.Color(0xf0f5ed).lerp(new THREE.Color(0x368ac0), 0.13);
  return new THREE.MeshPhysicalMaterial({
    color,
    attenuationColor: color,
    attenuationDistance: 3,
    envMapIntensity: 0,
    roughness: 0.32,
    transmission: 0.77,
    thickness: 0.65,
    ior: 1.49,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    vertexColors: true,
    ...options,
  });
}

export function createPrintStage(
  camera: THREE.PerspectiveCamera,
  {
    toneMapping = THREE.ACESFilmicToneMapping,
    pixelRatioLimit = 2,
    fitPortrait = false,
  }: {
    toneMapping?: THREE.ToneMapping;
    pixelRatioLimit?: number;
    fitPortrait?: boolean;
  } = {},
) {
  const canvas = document.querySelector("canvas")!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, pixelRatioLimit));
  renderer.toneMapping = toneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050505);
  // The gallery studies all used the same diffuse room and paper exposure.
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0.6);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.45 * 1.5;
  scene.environmentRotation.y = THREE.MathUtils.degToRad(42);
  scene.add(new THREE.HemisphereLight(0xe5f4ff, 0x507893, 2.5 * 0.67 * 1.5));
  room.dispose();
  pmrem.dispose();

  let dirty = true;
  const invalidate = () => {
    dirty = true;
  };
  let texturesReady = false;
  const textures = new THREE.TextureLoader(
    new THREE.LoadingManager(() => {
      texturesReady = true;
    }),
  );
  const print = new TreePrint(renderer, scene, camera, textures);
  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect();
    renderer.setSize(width, height, false);
    print.resize(width, height);
    camera.aspect = width / height;
    if (fitPortrait) camera.zoom = Math.min(1, camera.aspect);
    camera.updateProjectionMatrix();
    invalidate();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  function start(
    mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>,
    update: (dt: number) => boolean,
    shrinkInner = true,
    surfaceGeometry = mesh.geometry,
  ) {
    const renderMask = setupTranslucency(
      mesh,
      print,
      shrinkInner,
      surfaceGeometry,
    );
    let previous = performance.now();
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.1, Math.max(0, (now - previous) / 1000));
      previous = now;
      if (
        document.hidden ||
        !texturesReady ||
        renderer.getContext().isContextLost()
      )
        return;
      const changed = update(dt);
      if (!dirty && !changed) return;
      renderMask(renderer, camera);
      print.composer.render();
      dirty = false;
      canvas.classList.add("ready");
    });
    canvas.addEventListener("webglcontextlost", () =>
      canvas.classList.remove("ready"),
    );
    canvas.addEventListener("webglcontextrestored", invalidate);
    window.addEventListener("pageshow", invalidate);
  }
  return { canvas, renderer, scene, print, invalidate, start };
}
