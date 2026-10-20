import * as THREE from "three";
import { setupTranslucency } from "./model-translucency";
import { setupModelLighting } from "./model-lighting";
import { setupModelMaterialControls } from "./model-material-controls";
import { modelControlMarkup } from "./model-control-markup";
import { TreePrint } from "./tree-print";
import { GrowingTree } from "./growing-tree";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import "./cyanotype.css";
import { setActionIcon, setupPanel } from "./exploration-ui";
import {
  CyanotypeControls,
  applyPictureParameters,
  isPictureChange,
} from "./cyanotype-controls";

const element = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const host = element("scene");
const status = element("status");

async function start() {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 300);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xf0f5ed,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    attenuationDistance: 3,
    vertexColors: true,
  });
  scene.background = new THREE.Color(0x222629);
  const ambient = new THREE.HemisphereLight(0xe8efff, 0x49453c, 1.3);
  scene.add(ambient);
  const light = new THREE.DirectionalLight(0xfff2da, 3);
  light.position.set(-10, 12, 8);
  scene.add(light);
  const rim = new THREE.DirectionalLight(0xb6d5e8, 1.8);
  rim.position.set(7, 6, -8);
  scene.add(rim);
  const print = new TreePrint(renderer, scene, camera);
  print.halftone.uniforms.experiment.value = 2;
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 1.5;
  controls.maxDistance = 120;
  const tree = new GrowingTree(material);
  scene.add(tree.group);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = true,
    time = tree.endTime;
  let last = performance.now();
  const pause = element<HTMLButtonElement>("pause");
  function updatePause() {
    pause.setAttribute("aria-pressed", String(!paused));
    setActionIcon(
      pause,
      paused ? "play" : "pause",
      paused ? "继续生长" : "暂停生长",
    );
    parameters.setGrowing(!paused);
  }
  function toggleGrowth() {
    if (paused && time >= tree.endTime) time = 0;
    paused = !paused;
    updatePause();
  }
  pause.onclick = toggleGrowth;
  const panel = element("parameters");
  let modelLighting: ReturnType<typeof setupModelLighting> | undefined;
  const parameters = new CyanotypeControls(panel, {
    closeId: "close-parameters",
    onChange: (state, key) => {
      if (isPictureChange(key)) {
        applyPictureParameters(print, [ambient, light, rim], state);
        modelLighting?.setPower(state.illumination / 100);
      }
      if (key === "relief" || key === "reset")
        tree.setRelief(state.relief / 100);
      if (key === "wireframe" || key === "reset")
        material.wireframe = state.wireframe;
      if (key === "growth" || key === "reset") {
        time = (state.growth / 100) * tree.endTime;
        paused = true;
        updatePause();
      }
    },
    onToggleGrowth: toggleGrowth,
    onReplay: () => {
      time = 0;
      paused = false;
      updatePause();
    },
  });
  panel.insertAdjacentHTML("beforeend", modelControlMarkup);
  setActionIcon(element("reset-lighting"), "reset", "重置光源");
  setActionIcon(element("reset-translucency"), "reset", "重置通透显影");
  modelLighting = setupModelLighting(renderer, scene, ambient, light, rim);
  const modelMaterial = setupModelMaterialControls(material);
  const treeMesh = tree.group.children.find(
    (child) => child instanceof THREE.Mesh,
  ) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  const translucency = setupTranslucency(treeMesh, scene, print, {
    shrinkInner: false,
  });
  applyPictureParameters(print, [ambient, light, rim], parameters.state);
  modelLighting.setPower(parameters.state.illumination / 100);
  tree.setRelief(parameters.state.relief / 100);
  material.wireframe = parameters.state.wireframe;
  time = (parameters.state.growth / 100) * tree.endTime;
  element("freeze-view").onclick = () => {
    const state = parameters.state;
    const view = {
      camera: camera.position.toArray(),
      target: controls.target.toArray(),
      fov: camera.fov,
      aspect: camera.aspect,
      growth: (time / tree.endTime) * 100,
      relief: state.relief,
      dotSize: state.dotSize,
      cyanotype: print.cyanotype.enabled,
      halftone: print.halftone.enabled,
      wireframe: material.wireframe,
      treeSpeed: state.speed,
      picture: {
        toneStrength: state.toneStrength,
        illumination: state.illumination,
        colorOffset: state.colorOffset,
        highlightGlow: state.highlightGlow,
        modelOpacity: state.modelOpacity,
      },
    };
    location.href = `cyanotype-scene.html?study=combined#${encodeURIComponent(JSON.stringify(view))}`;
  };
  setupPanel(
    element<HTMLButtonElement>("settings"),
    panel,
    parameters.closeButton,
  );
  let homeDistance = 36;
  function updateZoom() {
    element("zoom-value").textContent =
      `${Math.round((homeDistance / controls.getDistance()) * 100)}%`;
  }
  function dolly(factor: number) {
    const offset = camera.position.clone().sub(controls.target);
    offset.setLength(
      THREE.MathUtils.clamp(
        offset.length() * factor,
        controls.minDistance,
        controls.maxDistance,
      ),
    );
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }
  element("zoom-in").onclick = () => {
    dolly(0.8);
  };
  element("zoom-out").onclick = () => {
    dolly(1.25);
  };
  function resetCamera() {
    controls.enableDamping = false;
    controls.update();
    controls.target.set(0, 2, 0);
    homeDistance = camera.aspect < 0.8 ? 47 : 34;
    camera.position
      .copy(controls.target)
      .add(
        new THREE.Vector3(0.15, 0.07, 1)
          .normalize()
          .multiplyScalar(homeDistance),
      );
    controls.update();
    controls.enableDamping = true;
  }
  element("reset").onclick = resetCamera;
  controls.addEventListener("change", updateZoom);
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    print.resize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize);
  reduced.addEventListener("change", () => {
    if (reduced.matches) {
      paused = true;
      updatePause();
    }
  });
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    renderer.setAnimationLoop(null);
    status.hidden = false;
    status.textContent = "图形上下文已中断，请刷新页面";
  });
  (window as unknown as { treeStudy: unknown }).treeStudy = {
    snapshot: () => ({
      time,
      endTime: tree.endTime,
      branches: tree.branches.length,
      visible: tree.visibleBranches,
      vertices: tree.vertexCount,
      meshes: tree.group.children.length,
      textures: renderer.info.memory.textures,
      drawCalls: renderer.info.render.calls,
      camera: camera.position.toArray(),
      distance: controls.getDistance(),
      paused,
      cyanotype: print.cyanotype.enabled,
      halftone: print.halftone.enabled,
      parameters: { ...parameters.state },
      toneStrength: print.halftone.uniforms.toneStrength.value,
      illumination: ambient.intensity / 1.3,
      colorOffset: print.halftone.uniforms.colorOffset.value,
      highlightGlow: print.highlightGlow.strength,
      modelOpacity: print.projectionOutput.uniforms.modelOpacity.value,
    }),
  };
  resize();
  resetCamera();
  updateZoom();
  updatePause();
  status.hidden = true;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden) return;
    const growing = !paused;
    if (growing) {
      time = Math.min(tree.endTime, time + dt * parameters.state.speed);
      if (time === tree.endTime) {
        paused = true;
        updatePause();
      }
    }
    tree.update(time);
    const percentage = (time / tree.endTime) * 100;
    parameters.setGrowth(percentage, tree.visibleBranches, growing);
    controls.update();
    translucency.renderMask(renderer, camera);
    print.composer.render();
  });
  window.addEventListener(
    "pagehide",
    () => {
      renderer.setAnimationLoop(null);
      tree.dispose();
      controls.dispose();
      modelLighting?.dispose();
      modelMaterial.dispose();
      translucency.dispose();
      material.dispose();
      print.dispose();
      renderer.dispose();
    },
    { once: true },
  );
}
start().catch((error) => {
  status.hidden = false;
  status.textContent = "场景未能启动，请检查浏览器 WebGL 支持";
  console.error(error);
});
