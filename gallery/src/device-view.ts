import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createTypewriter } from "./typewriter";
import { createCamcorder } from "./camcorder";
import { createPrintStage } from "./print-stage";

const typewriter = document.body.dataset.work === "typewriter";
const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
const stage = createPrintStage(camera, { fitPortrait: true });
const { canvas, renderer } = stage;
stage.renderer.toneMappingExposure = 0.48;
stage.print.halftone.uniforms.screenEnabled.value = false;
const status = document.querySelector<HTMLOutputElement>(".device-status")!;
const device = typewriter
  ? createTypewriter(status)
  : createCamcorder(renderer, status);
stage.scene.add(device.root);
const orbit = new OrbitControls(camera, canvas);
if (typewriter) {
  // Include the full carriage stroke and return lever in a portrait viewport.
  orbit.target.set(-0.55, 0.83, -0.39);
  camera.position.set(-4.42, 6.31, 10.53);
} else {
  orbit.target.set(-0.35, 0.35, -0.07);
  camera.position.set(-6.45, 3.78, 6.08);
}
orbit.maxPolarAngle = Math.PI * 0.49;
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.minDistance = 4;
orbit.maxDistance = 15;
const invalidate = stage.invalidate;
orbit.addEventListener("change", invalidate);
orbit.update();
canvas.classList.add("orbit");
const surfaces: THREE.Mesh[] = [];
device.root.traverse((part) => {
  if (part instanceof THREE.Mesh) surfaces.push(part);
});
const ray = new THREE.Raycaster(),
  point = new THREE.Vector2();
function controlAt(event: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  point.set(
    (2 * (event.clientX - r.left)) / r.width - 1,
    1 - (2 * (event.clientY - r.top)) / r.height,
  );
  ray.setFromCamera(point, camera);
  const [first] = ray.intersectObjects(surfaces, false);
  for (
    let node: THREE.Object3D | null = first?.object ?? null;
    node;
    node = node.parent
  ) {
    if (typeof node.userData.control === "string")
      return node.userData.control as string;
  }
  return null;
}
let contact: { pointer: number; x: number; y: number; control: string } | null =
  null;
canvas.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button !== 0) {
    contact = null;
    return;
  }
  const control = controlAt(e);
  contact = control
    ? { pointer: e.pointerId, x: e.clientX, y: e.clientY, control }
    : null;
  canvas.focus({ preventScroll: true });
});
canvas.addEventListener("pointermove", (e) => {
  if (contact && Math.hypot(e.clientX - contact.x, e.clientY - contact.y) > 6)
    contact = null;
  if (e.pointerType === "mouse" && !e.buttons)
    canvas.style.cursor = controlAt(e) ? "pointer" : "";
});
canvas.addEventListener("pointerup", (e) => {
  const down = contact;
  contact = null;
  if (
    down?.pointer === e.pointerId &&
    down.control === controlAt(e) &&
    Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 6
  ) {
    device.press(down.control);
    invalidate();
  }
});
canvas.addEventListener("pointercancel", () => {
  contact = null;
});
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing)
    return;
  if (event.target !== canvas && event.target !== document.body) return;
  if (device.keyboard(event)) {
    event.preventDefault();
    invalidate();
  }
});
stage.start(device.shell, (dt) => {
  const moved = orbit.update();
  return device.update(dt) || moved;
});
