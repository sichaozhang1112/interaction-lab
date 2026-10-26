import * as THREE from "three";
import { setupTranslucency } from "./model-translucency";
import { setupModelLighting } from "./model-lighting";
import { setupModelMaterialControls } from "./model-material-controls";
import { modelControlMarkup } from "./model-control-markup";
import { GrowingTree } from "./growing-tree";
import { TreePrint } from "./tree-print";
import { PrintedSky } from "./printed-sky";
import { readFixedView } from "./fixed-tree-view";
import "./cyanotype-scene.css";
import { setActionIcon, setupPanel } from "./exploration-ui";
import {
  CyanotypeControls,
  applyPictureParameters,
  isPictureChange,
} from "./cyanotype-controls";

function start(): void {
  const view = readFixedView(location.hash);
  const query = new URLSearchParams(location.search);
  const modes = { pixels: 1, combined: 2, highlights: 2, offset: 3 };
  const key = query.get("study") as keyof typeof modes;
  const experiment = modes[key] ?? 0;
  if (query.has("embed")) document.body.classList.add("embedded");
  const host = document.getElementById("fixed-scene")!;
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(view.fov, view.aspect, 0.05, 300);
  camera.position.fromArray(view.camera);
  camera.lookAt(new THREE.Vector3().fromArray(view.target));
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x928d80,
    roughness: 0.96,
    vertexColors: true,
    wireframe: view.wireframe,
  });
  const ambient = new THREE.HemisphereLight(0xe8efff, 0x49453c, 1.3);
  scene.add(ambient);
  const light = new THREE.DirectionalLight(0xfff2da, 3);
  light.position.set(-10, 12, 8);
  scene.add(light);
  const rim = new THREE.DirectionalLight(0xb6d5e8, 1.8);
  rim.position.set(7, 6, -8);
  scene.add(rim);
  const tree = new GrowingTree(material);
  tree.setRelief(view.relief / 100);
  tree.update((tree.endTime * view.growth) / 100);
  scene.add(tree.group);
  const sky = new PrintedSky();
  scene.add(sky.mesh);
  let needsRender = true;
  const print = new TreePrint(renderer, scene, camera, () => {
    needsRender = true;
  });
  print.cyanotype.enabled = view.cyanotype;
  print.halftone.enabled = view.halftone;
  print.halftone.uniforms.blue.value = view.cyanotype;
  print.halftone.uniforms.dotSize.value = view.dotSize;
  print.halftone.uniforms.experiment.value = experiment === 1 ? 1 : 2;
  let treeTime = (tree.endTime * view.growth) / 100;
  let treePaused = true;
  const tuner = document.getElementById("tone-tuner")!;
  let modelLighting: ReturnType<typeof setupModelLighting> | undefined;
  const parameters = new CyanotypeControls(tuner, {
    closeId: "tune-toggle",
    onChange: (state, key) => {
      // Older square-dot links keep their initial appearance until tonal editing.
      if (key === "toneStrength") print.halftone.uniforms.experiment.value = 2;
      if (key === "reset")
        print.halftone.uniforms.experiment.value = experiment === 1 ? 1 : 2;
      if (isPictureChange(key)) {
        applyPictureParameters(print, [ambient, light, rim], state, sky);
        modelLighting?.setPower(state.illumination / 100);
      }
      if (key === "relief" || key === "reset")
        tree.setRelief(state.relief / 100);
      if (key === "wireframe" || key === "reset")
        material.wireframe = state.wireframe;
      if (key === "growth" || key === "reset") {
        treeTime = (tree.endTime * state.growth) / 100;
        treePaused = true;
        parameters.setGrowing(false);
      }
      tree.update(treeTime);
      parameters.setGrowth(
        (treeTime / tree.endTime) * 100,
        tree.visibleBranches,
      );
      needsRender = true;
    },
    onToggleGrowth: () => {
      if (treePaused && treeTime >= tree.endTime) treeTime = 0;
      treePaused = !treePaused;
      parameters.setGrowing(!treePaused);
      resetClock();
      needsRender = true;
    },
    onReplay: () => {
      treeTime = 0;
      treePaused = false;
      parameters.setGrowing(true);
      resetClock();
      needsRender = true;
    },
  });
  tuner.insertAdjacentHTML("beforeend", modelControlMarkup);
  for (const id of ["reset-lighting", "reset-translucency"])
    setActionIcon(
      document.getElementById(id)!,
      "reset",
      id === "reset-lighting" ? "重置光源" : "重置通透显影",
    );
  const invalidate = () => {
    needsRender = true;
  };
  modelLighting = setupModelLighting(
    renderer,
    scene,
    ambient,
    light,
    rim,
    invalidate,
  );
  const modelMaterial = setupModelMaterialControls(material, invalidate);
  const treeMesh = tree.group.children.find(
    (child) => child instanceof THREE.Mesh,
  ) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  const translucency = setupTranslucency(treeMesh, scene, print, {
    shrinkInner: false,
    onChange: invalidate,
  });
  treeTime = (tree.endTime * parameters.state.growth) / 100;
  tree.setRelief(parameters.state.relief / 100);
  material.wireframe = parameters.state.wireframe;
  tree.update(treeTime);
  parameters.setGrowth(parameters.state.growth, tree.visibleBranches);
  applyPictureParameters(print, [ambient, light, rim], parameters.state, sky);
  modelLighting.setPower(parameters.state.illumination / 100);
  setupPanel(
    document.getElementById("scene-settings") as HTMLButtonElement,
    tuner,
    parameters.closeButton,
  );
  document.getElementById("reset-scene")!.onclick = () => parameters.reset();
  document.getElementById("capture-scene")!.onclick = () => {
    translucency.renderMask(renderer, camera);
    print.composer.render();
    const link = document.createElement("a");
    link.download = "cyanotype-tree-clouds.png";
    link.href = renderer.domElement.toDataURL("image/png");
    link.click();
  };
  const resize = () => {
    needsRender = true;
    const width = innerWidth;
    const height = innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    host.style.width = `${width}px`;
    host.style.height = `${height}px`;
    renderer.setSize(width, height);
    print.resize(width, height);
  };
  host.dataset.view = JSON.stringify(view);
  resize();
  window.addEventListener("resize", resize);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = reduced.matches || experiment > 0;
  let elapsed = 0;
  let last = performance.now();
  const resetClock = () => {
    last = performance.now();
  };
  document.addEventListener("visibilitychange", resetClock);
  const button = document.getElementById("cloud-motion") as HTMLButtonElement;
  function updateButton(): void {
    setActionIcon(
      button,
      paused ? "play" : "pause",
      paused ? "继续流云" : "暂停流云",
    );
    button.setAttribute("aria-pressed", String(!paused));
  }
  button.onclick = () => {
    resetClock();
    paused = !paused;
    updateButton();
  };
  const preference = () => {
    if (reduced.matches) {
      paused = true;
      treePaused = true;
      parameters.setGrowing(false);
      updateButton();
    }
  };
  reduced.addEventListener("change", preference);
  updateButton();
  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    renderer.setAnimationLoop(null);
    const status = document.getElementById("scene-status")!;
    status.hidden = false;
    status.textContent = "画面已中断，请刷新页面";
  });
  (window as unknown as { fixedTreeScene: unknown }).fixedTreeScene = {
    snapshot: () => ({
      experiment,
      modelOpacity: print.projectionOutput.uniforms.modelOpacity.value,
      highlightGlow: print.highlightGlow.strength,
      illumination: ambient.intensity / 1.3,
      colorOffset: print.halftone.uniforms.colorOffset.value,
      toneStrength: print.halftone.uniforms.toneStrength.value,
      view,
      camera: camera.position.toArray(),
      quaternion: camera.quaternion.toArray(),
      elapsed,
      paused,
      visible: tree.visibleBranches,
      treeTime,
      treePaused,
      endTime: tree.endTime,
      parameters: { ...parameters.state },
    }),
  };
  document.getElementById("scene-status")!.hidden = true;
  renderer.setAnimationLoop((now) => {
    const dt = (now - last) / 1000;
    last = now;
    if (document.hidden) return;
    if (paused && treePaused && !needsRender) return;
    needsRender = false;
    if (!paused) elapsed += dt;
    if (!treePaused) {
      treeTime = Math.min(
        tree.endTime,
        treeTime + Math.min(dt, 0.05) * parameters.state.speed,
      );
      if (treeTime === tree.endTime) {
        treePaused = true;
        parameters.setGrowing(false);
      }
      tree.update(treeTime);
      parameters.setGrowth(
        (treeTime / tree.endTime) * 100,
        tree.visibleBranches,
        true,
      );
    }
    sky.update(elapsed, camera);
    translucency.renderMask(renderer, camera);
    print.composer.render();
  });
  window.addEventListener(
    "pagehide",
    () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener("resize", resize);
      reduced.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", resetClock);
      modelLighting?.dispose();
      modelMaterial.dispose();
      translucency.dispose();
      sky.dispose();
      tree.dispose();
      material.dispose();
      print.dispose();
      renderer.dispose();
    },
    { once: true },
  );
}
try {
  start();
} catch (error) {
  document.getElementById("scene-status")!.textContent =
    "场景未能启动，请检查视角链接或 WebGL 支持";
  console.error(error);
}
