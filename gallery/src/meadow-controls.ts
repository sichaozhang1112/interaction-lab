import type { createPrintStage } from "./print-stage";

export function setupMeadowControls(
  stage: ReturnType<typeof createPrintStage>,
) {
  const toggle = document.querySelector<HTMLButtonElement>("#picture-toggle")!;
  const panel = document.querySelector<HTMLElement>("#picture-panel")!;
  const reset = panel.querySelector<HTMLButtonElement>("#picture-reset")!;
  const defaults: (() => void)[] = [];
  const { print, renderer } = stage;
  const tone = print.halftone.uniforms;

  function bind(
    name: string,
    initial: number,
    set: (value: number) => void,
    format = (value: number) => `${Math.round(value * 100)}%`,
  ) {
    const input = panel.querySelector<HTMLInputElement>(
      `input[name="${name}"]`,
    )!;
    const reading = input
      .closest("label")!
      .querySelector<HTMLElement>(".reading")!;
    function display() {
      const text = format(input.valueAsNumber);
      reading.textContent = text;
      input.setAttribute("aria-valuetext", text);
    }
    input.defaultValue = String(initial);
    input.value = input.defaultValue;
    display();
    input.addEventListener("input", () => {
      set(input.valueAsNumber);
      display();
      stage.invalidate();
    });
    defaults.push(() => {
      input.value = input.defaultValue;
      set(initial);
      display();
    });
  }

  bind(
    "exposure",
    renderer.toneMappingExposure,
    (v) => {
      renderer.toneMappingExposure = v;
    },
    (v) => `${v.toFixed(2)}×`,
  );
  bind("pigment", tone.pigmentStrength.value, (v) => {
    tone.pigmentStrength.value = v;
  });
  bind("translucency", 1 - print.surfaceOpacity.value, (v) => {
    print.surfaceOpacity.value = 1 - v;
  });
  bind(
    "dots",
    tone.dotSize.value,
    (v) => {
      tone.dotSize.value = v;
    },
    (v) => `${v} px`,
  );
  bind("contrast", tone.toneStrength.value, (v) => {
    tone.toneStrength.value = v;
  });
  bind("offset", tone.colorOffset.value, (v) => {
    tone.colorOffset.value = v;
  });
  bind("glow", print.highlightGlow.strength, (v) => {
    print.highlightGlow.strength = v;
    print.highlightGlow.enabled = v > 0;
  });

  reset.addEventListener("click", () => {
    defaults.forEach((restore) => restore());
    stage.invalidate();
  });

  function show(open: boolean) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.title = open ? "收起画面调节" : "画面调节";
    toggle.setAttribute("aria-label", toggle.title);
    document.body.classList.toggle("picture-open", open);
  }
  toggle.addEventListener("click", () => show(panel.hidden));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      show(false);
      toggle.focus();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (
      !panel.hidden &&
      event.target instanceof Node &&
      !panel.contains(event.target) &&
      !toggle.contains(event.target)
    ) {
      show(false);
    }
  });
  toggle.hidden = false;
}
