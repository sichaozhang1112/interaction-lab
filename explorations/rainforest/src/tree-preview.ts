import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import "./tree-preview.css";
import { setupPanel } from "./exploration-ui";
setupPanel(
  document.getElementById("legacy-settings") as HTMLButtonElement,
  document.getElementById("legacy-parameters")!,
  document.getElementById("legacy-close") as HTMLButtonElement,
);

const host = document.querySelector<HTMLElement>("#tree-preview")!;
const status = document.querySelector<HTMLElement>("#tree-status")!;
const toggle = document.querySelector<HTMLInputElement>("#chromatic-toggle")!;
const strength = document.querySelector<HTMLInputElement>(
  "#chromatic-strength",
)!;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#000000");
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.prepend(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 9;
controls.maxDistance = 38;
controls.maxPolarAngle = Math.PI * 0.58;
controls.target.set(0, 5.45, 0);
let loaded = false;
let modelWidth = 8.5,
  modelHeight = 11.1;
function fitDistance(): number {
  const span = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.max(
    23.5,
    (modelWidth * 1.17) / (span * camera.aspect),
    (modelHeight * 1.17) / span,
  );
}
function reset(): void {
  camera.position.set(0, 6.15, fitDistance());
  controls.maxDistance = Math.max(38, fitDistance() * 1.5);
  controls.target.set(0, 5.45, 0);
  controls.update();
}
reset();
document.querySelector<HTMLButtonElement>("#reset-view")!.onclick = reset;
scene.add(new THREE.HemisphereLight("#ffffff", "#777980", 0.7));
const key = new THREE.DirectionalLight("#ffffff", 2.4);
key.position.set(-4, 12, 8);
key.target.position.set(0, 5, 0);
scene.add(key, key.target);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, {
  left: -7,
  right: 7,
  top: 8,
  bottom: -8,
  near: 0.1,
  far: 30,
});
key.shadow.bias = -0.00025;
key.shadow.normalBias = 0.035;
key.shadow.radius = 3;
const fill = new THREE.DirectionalLight("#e5e8ef", 0.35);
fill.position.set(6, 5, 5);
scene.add(fill);
const rim = new THREE.DirectionalLight("#ffffff", 1.1);
rim.position.set(3, 10, -7);
scene.add(rim);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshBasicMaterial({ color: "#000000" }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.012;
floor.receiveShadow = true;
scene.add(floor);
const renderTarget = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
});
renderTarget.samples = Math.min(4, renderer.capabilities.maxSamples);
const composer = new EffectComposer(renderer, renderTarget);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
// Screen-space color separation is preview-only. The GLB contains neutral PBR
// materials and real mesh leaves; no false claim of an embedded postprocess.
const chromatic = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    pixel: { value: new THREE.Vector2(1, 1) },
    strength: { value: 0.7 },
  },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 pixel;uniform float strength;varying vec2 vUv;
  float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  void main(){vec4 base=texture2D(tDiffuse,vUv);float edge=abs(luma(texture2D(tDiffuse,vUv+pixel).rgb)-luma(texture2D(tDiffuse,vUv-pixel).rgb));
  vec2 offset=vec2(pixel.x,0.15*pixel.y)*strength*smoothstep(.025,.18,edge);
  gl_FragColor=vec4(texture2D(tDiffuse,vUv-offset).r,texture2D(tDiffuse,vUv+offset).g,texture2D(tDiffuse,vUv+offset).b,base.a);}`,
});
composer.addPass(chromatic);
function updateChromatic(): void {
  chromatic.uniforms.strength.value = toggle.checked
    ? Number(strength.value)
    : 0;
  strength.disabled = !toggle.checked;
}
toggle.onchange = updateChromatic;
strength.oninput = updateChromatic;
function resize(): void {
  const width = host.clientWidth,
    height = host.clientHeight;
  renderer.setSize(width, height);
  composer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  chromatic.uniforms.pixel.value.set(1 / width, 1 / height);
  if (!loaded) reset();
}
new ResizeObserver(resize).observe(host);
resize();
new GLTFLoader().load(
  "/models/dream-tree.glb",
  (gltf) => {
    gltf.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = !object.name.startsWith("Crown_");
      }
    });
    scene.add(gltf.scene);
    loaded = true;
    status.hidden = true;
    host.dataset.modelState = "ready";
    const bounds = new THREE.Box3().setFromObject(gltf.scene);
    modelWidth = bounds.getSize(new THREE.Vector3()).x;
    modelHeight = bounds.getSize(new THREE.Vector3()).y;
    reset();
    host.dataset.modelHeight = bounds.getSize(new THREE.Vector3()).y.toFixed(3);
  },
  undefined,
  (error) => {
    status.textContent = "模型未能载入，请刷新重试。";
    status.setAttribute("role", "alert");
    console.error(error);
  },
);
renderer.domElement.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  status.hidden = false;
  status.textContent = "画面已中断，请刷新恢复。";
});
renderer.setAnimationLoop(() => {
  controls.update();
  composer.render();
});
