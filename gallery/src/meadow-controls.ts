import { defaultFlock, type FlockParameters } from "./butterfly-motion";
import {
  meadowEffectModes,
  parseEffectMode,
  type MeadowEffectsController,
} from "./meadow-effects";
import type { createPrintStage } from "./print-stage";

export function setupMeadowControls(
  stage: ReturnType<typeof createPrintStage>,
  flockSettings?: FlockParameters,
  effects?: MeadowEffectsController,
) {
  const toggle = document.querySelector<HTMLButtonElement>("#picture-toggle")!;
  const panel = document.querySelector<HTMLElement>("#picture-panel")!;
  const reset = panel.querySelector<HTMLButtonElement>("#picture-reset")!;
  const defaults: (() => void)[] = [];
  const syncers: (() => void)[] = [];
  const { print } = stage;

  function bind(
    name: string,
    initial: number,
    set: (value: number) => void,
    format = (value: number) => `${Math.round(value * 100)}%`,
    get?: () => number,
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
    if (get) {
      syncers.push(() => {
        input.value = String(get());
        display();
      });
    }
    defaults.push(() => {
      input.value = input.defaultValue;
      set(initial);
      display();
    });
  }

  bind(
    "background",
    print.backgroundRatio.value,
    (value) => {
      print.backgroundRatio.value = value;
    },
    undefined,
    () => print.backgroundRatio.value,
  );
  bind(
    "translucency",
    1 - print.surfaceOpacity.value,
    (value) => {
      print.surfaceOpacity.value = 1 - value;
    },
    undefined,
    () => 1 - print.surfaceOpacity.value,
  );
  bind(
    "texture",
    print.paperTextureStrength.value,
    (value) => {
      print.paperTextureStrength.value = value;
    },
    undefined,
    () => print.paperTextureStrength.value,
  );
  bind(
    "tone",
    print.cyanotypeTone.value,
    (value) => {
      print.cyanotypeTone.value = value;
    },
    undefined,
    () => print.cyanotypeTone.value,
  );
  const film = print.projectionOutput.uniforms;
  bind(
    "saturation",
    film.saturation.value,
    (value) => {
      film.saturation.value = value;
    },
    undefined,
    () => film.saturation.value,
  );
  const adjustments = panel.querySelector<HTMLFieldSetElement>(
    "#grade-control fieldset",
  )!;
  adjustments.disabled = film.filmGradeStrength.value === 0;
  bind(
    "grade",
    film.filmGradeStrength.value,
    (value) => {
      film.filmGradeStrength.value = value;
      adjustments.disabled = value === 0;
    },
    undefined,
    () => {
      adjustments.disabled = film.filmGradeStrength.value === 0;
      return film.filmGradeStrength.value;
    },
  );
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
    () => film.filmWarmth.value,
  );
  bind(
    "contrast",
    film.filmContrast.value,
    (value) => {
      film.filmContrast.value = value;
    },
    (value) => `${value > 0 ? "+" : ""}${Math.round(value * 100)}%`,
    () => film.filmContrast.value,
  );
  bind(
    "grain",
    film.filmGrainStrength.value,
    (value) => {
      film.filmGrainStrength.value = value;
    },
    undefined,
    () => film.filmGrainStrength.value,
  );
  if (effects) {
    bind(
      "effectStrength",
      effects.strength,
      (value) => effects.setStrength(value),
      undefined,
      () => effects.strength,
    );
    bind(
      "asciiCellSize",
      effects.asciiCellSize,
      (value) => effects.setAsciiCellSize(value),
      (value) => `${Math.round(value)} px`,
      () => effects.asciiCellSize,
    );

    const bar = document.querySelector<HTMLElement>("#effect-bar");
    if (bar) {
      const buttons = Array.from(
        bar.querySelectorAll<HTMLButtonElement>("button[data-effect]"),
      );
      const syncEffectBar = () => {
        for (const button of buttons) {
          button.setAttribute(
            "aria-pressed",
            String(button.dataset.effect === effects.mode),
          );
        }
        syncers.forEach((sync) => sync());
      };
      for (const button of buttons) {
        button.addEventListener("click", () => {
          const next = parseEffectMode(button.dataset.effect ?? null);
          if (next) effects.setMode(next);
        });
      }
      effects.onChange(syncEffectBar);
      document.addEventListener("keydown", (event) => {
        if (
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.target instanceof HTMLInputElement ||
          event.target instanceof HTMLTextAreaElement
        ) {
          return;
        }
        const match = meadowEffectModes.find(
          (entry) => entry.key === event.key,
        );
        if (match) effects.setMode(match.id);
      });
      syncEffectBar();
      bar.hidden = false;
    }
  }
  if (flockSettings) {
    bind(
      "flockSpeed",
      flockSettings.speed,
      (value) => {
        flockSettings.speed = value;
      },
      (value) => `${value.toFixed(2)}×`,
    );
    bind(
      "flockSeparation",
      flockSettings.separation,
      (value) => {
        flockSettings.separation = value;
      },
      (value) => value.toFixed(2),
    );
    bind(
      "flockAlignment",
      flockSettings.alignment,
      (value) => {
        flockSettings.alignment = value;
      },
      (value) => value.toFixed(2),
    );
    bind(
      "flockCohesion",
      flockSettings.cohesion,
      (value) => {
        flockSettings.cohesion = value;
      },
      (value) => value.toFixed(2),
    );
    bind(
      "flockNeighborRadius",
      flockSettings.neighborRadius ?? defaultFlock.neighborRadius!,
      (value) => {
        flockSettings.neighborRadius = value;
      },
      (value) => `${value.toFixed(1)} m`,
    );
    bind(
      "flockSeparationRadius",
      flockSettings.separationRadius ?? defaultFlock.separationRadius!,
      (value) => {
        flockSettings.separationRadius = value;
      },
      (value) => `${value.toFixed(1)} m`,
    );
  }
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
    effects?.reset();
    defaults.forEach((restore) => restore());
    stage.invalidate();
  });

  function show(open: boolean) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.title = open ? "Close meadow controls" : "Meadow controls";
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
