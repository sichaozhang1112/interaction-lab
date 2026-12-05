import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createTypewriter } from "./typewriter";
import { createCamcorder } from "./camcorder";
import { createOscilloscope } from "./oscilloscope";
import { createPrintStage } from "./print-stage";

const work = document.body.dataset.work;
const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
const stage = createPrintStage(camera, { fitPortrait: true });
const { canvas, renderer } = stage;
stage.renderer.toneMappingExposure = 0.48;
stage.print.surfaceOpacity.value = 0.22;
if (work === "oscilloscope") stage.print.cyanotypeTone.value = 0.62;
stage.print.halftone.uniforms.screenEnabled.value = false;
const status = document.querySelector<HTMLOutputElement>(".device-status")!;
const device =
  work === "typewriter"
    ? createTypewriter(status)
    : work === "oscilloscope"
      ? createOscilloscope(status)
      : createCamcorder(renderer, status);
stage.scene.add(device.root);
const orbit = new OrbitControls(camera, canvas);
if (work === "typewriter") {
  // Include the full carriage stroke and return lever in a portrait viewport.
  orbit.target.set(-0.55, 0.83, -0.39);
  camera.position.set(-4.42, 6.31, 10.53);
} else if (work === "oscilloscope") {
  orbit.target.set(0, 0.08, 0);
  camera.position.set(4.45, 2.12, 8.9);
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
const originalSurfaces: THREE.Mesh[] = [];
device.root.traverse((node) => {
  if (node instanceof THREE.Mesh) originalSurfaces.push(node);
});
let surfaces = originalSurfaces.slice();
const outsidePosition = new THREE.Vector3(),
  outsideTarget = new THREE.Vector3();
const inspect = document.querySelector<HTMLButtonElement>(".inspect-device")!;
inspect.addEventListener("click", () => {
  const open = inspect.getAttribute("aria-pressed") !== "true";
  inspect.setAttribute("aria-pressed", String(open));
  document.querySelector<HTMLElement>(".mechanism-note")!.hidden = !open;
  device.inspect(open);
  if (open) {
    outsidePosition.copy(camera.position);
    outsideTarget.copy(orbit.target);
    if (work === "oscilloscope") {
      camera.position.set(7.8, 2.2, -3.8);
      orbit.target.set(0, 0.05, -0.16);
    } else if (work === "camera") {
      camera.position.set(-2.35, 2.65, 7.55);
      orbit.target.set(-0.28, 0.05, 0);
    } else {
      camera.position.set(-6.0, 3.3, 7.2);
      orbit.target.set(-0.15, 0.62, -0.1);
    }
  } else {
    camera.position.copy(outsidePosition);
    orbit.target.copy(outsideTarget);
  }
  orbit.update();
  surfaces = originalSurfaces.filter((part) => {
    for (let node: THREE.Object3D | null = part; node; node = node.parent)
      if (!node.visible) return false;
    return true;
  });
  canvas.focus({ preventScroll: true });
  invalidate();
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
