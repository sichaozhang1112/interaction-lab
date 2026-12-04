import type { createPrintStage } from "./print-stage";

export function setupMeadowControls(
  stage: ReturnType<typeof createPrintStage>,
) {
  const toggle = document.querySelector<HTMLButtonElement>("#picture-toggle")!;
  const panel = document.querySelector<HTMLElement>("#picture-panel")!;
  const reset = panel.querySelector<HTMLButtonElement>("#picture-reset")!;
  const defaults: (() => void)[] = [];
  const { print } = stage;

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

  bind("background", print.backgroundRatio.value, (value) => {
    print.backgroundRatio.value = value;
  });
  bind("translucency", 1 - print.surfaceOpacity.value, (value) => {
    print.surfaceOpacity.value = 1 - value;
  });
  bind("texture", print.paperTextureStrength.value, (value) => {
    print.paperTextureStrength.value = value;
  });
  bind("tone", print.cyanotypeTone.value, (value) => {
    print.cyanotypeTone.value = value;
  });
  const film = print.projectionOutput.uniforms;
  bind("saturation", film.saturation.value, (value) => {
    film.saturation.value = value;
  });
  const adjustments = panel.querySelector<HTMLFieldSetElement>(
    "#grade-control fieldset",
  )!;
  adjustments.disabled = film.filmGradeStrength.value === 0;
  bind("grade", film.filmGradeStrength.value, (value) => {
    film.filmGradeStrength.value = value;
    adjustments.disabled = value === 0;
  });
  bind(
    "warmth",
    film.filmWarmth.value,
    (value) => {
      film.filmWarmth.value = value;
    },
    (value) =>
      value === 0
        ? "Neutral"
        : `${Math.round(Math.abs(value) * 100)}% ${value < 0 ? "cooler" : "warmer"}`,
  );
  bind(
    "contrast",
    film.filmContrast.value,
    (value) => {
      film.filmContrast.value = value;
    },
    (value) => `${value > 0 ? "+" : ""}${Math.round(value * 100)}%`,
  );
  bind("grain", film.filmGrainStrength.value, (value) => {
    film.filmGrainStrength.value = value;
  });
  panel
    .querySelectorAll<HTMLButtonElement>(".picture-disclosure")
    .forEach((button) => {
      const control = document.getElementById(
        button.getAttribute("aria-controls")!,
      )!;
      button.addEventListener("click", () => {
        control.hidden = !control.hidden;
        button.setAttribute("aria-expanded", String(!control.hidden));
      });
    });

  reset.addEventListener("click", () => {
    defaults.forEach((restore) => restore());
    stage.invalidate();
  });

  function show(open: boolean) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.title = open ? "Close picture controls" : "Picture controls";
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
