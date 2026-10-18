import * as THREE from "three";
import { TreePrint } from "./tree-print";
import { GrowingTree } from "./growing-tree";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import "./cyanotype.css";

const element = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const input = (id: string) => element<HTMLInputElement>(id);
const host = element("scene");
const status = element("status");
const icons = () =>
  (
    window as unknown as { lucide?: { createIcons: () => void } }
  ).lucide?.createIcons();

async function start() {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 300);
  const material = new THREE.MeshStandardMaterial({
    color: 0x928d80,
    roughness: 0.96,
    vertexColors: true,
  });
  scene.background = new THREE.Color(0x222629);
  scene.add(new THREE.HemisphereLight(0xe8efff, 0x49453c, 1.3));
  const light = new THREE.DirectionalLight(0xfff2da, 3);
  light.position.set(-10, 12, 8);
  scene.add(light);
  const rim = new THREE.DirectionalLight(0xb6d5e8, 1.8);
  rim.position.set(7, 6, -8);
  scene.add(rim);
  const print = new TreePrint(renderer, scene, camera);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 1.5;
  controls.maxDistance = 120;
  const tree = new GrowingTree(material);
  scene.add(tree.group);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = true,
    time = tree.endTime,
    speed = 1;
  let last = performance.now();
  const pause = element<HTMLButtonElement>("pause");
  function updatePause() {
    pause.setAttribute("aria-pressed", String(paused));
    pause.title = paused ? "继续生长" : "暂停生长";
    pause.setAttribute("aria-label", pause.title);
    pause.innerHTML = `<i data-lucide="${paused ? "play" : "pause"}"></i>`;
    icons();
  }
  pause.onclick = () => {
    if (time >= tree.endTime) time = 0;
    paused = !paused;
    updatePause();
  };
  element("replay").onclick = () => {
    time = 0;
    paused = false;
    updatePause();
  };
  input("growth").oninput = () => {
    time = (Number(input("growth").value) / 100) * tree.endTime;
    paused = true;
    updatePause();
  };
  input("speed").oninput = () => {
    speed = Number(input("speed").value);
    element("speed-value").textContent = `${speed}×`;
  };
  const updateRelief = () => {
    const amount = Number(input("relief").value) / 100;
    tree.setRelief(amount);
    element("relief-value").textContent = `${Math.round(amount * 100)}%`;
  };
  input("relief").oninput = updateRelief;
  input("wireframe").onchange = () => {
    material.wireframe = input("wireframe").checked;
  };
  input("cyanotype-filter").onchange = () => {
    print.cyanotype.enabled = input("cyanotype-filter").checked;
    print.halftone.uniforms.blue.value = print.cyanotype.enabled;
  };
  input("halftone-filter").onchange = () => {
    print.halftone.enabled = input("halftone-filter").checked;
  };
  input("dot-size").oninput = () => {
    print.halftone.uniforms.dotSize.value = Number(input("dot-size").value);
    element("dot-size-value").textContent = `${input("dot-size").value} px`;
  };
  const settings = element("settings"),
    parameters = element("parameters");
  settings.onclick = () => {
    parameters.hidden = !parameters.hidden;
    settings.setAttribute("aria-expanded", String(!parameters.hidden));
  };
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      parameters.hidden = true;
      settings.setAttribute("aria-expanded", "false");
    }
  });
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
    if (!paused) {
      time = Math.min(tree.endTime, time + dt * speed);
      if (time === tree.endTime) {
        paused = true;
        updatePause();
      }
    }
    tree.update(time);
    const percentage = (time / tree.endTime) * 100;
    input("growth").value = String(percentage);
    element("growth-value").textContent = `${Math.round(percentage)}%`;
    element("branch-count").textContent = String(tree.visibleBranches);
    controls.update();
    print.composer.render();
  });
  window.addEventListener(
    "pagehide",
    () => {
      renderer.setAnimationLoop(null);
      tree.dispose();
      controls.dispose();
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
