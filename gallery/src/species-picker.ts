export function setupSpeciesPicker<S extends { name: string }>(
  species: readonly S[],
  onSelect: (item: S) => void,
) {
  const root = document.querySelector<HTMLElement>(".species-picker")!;
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "species-trigger";
  trigger.setAttribute("aria-label", "Change species");
  trigger.title = "Change species";
  trigger.textContent = species[0].name;
  const panel = document.createElement("div");
  panel.id = "species-list";
  panel.popover = "auto";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "Species");
  trigger.popoverTargetElement = panel;
  root.prepend(trigger, panel);

  let current = 0;
  const options = species.map((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.name;
    button.setAttribute("aria-pressed", String(index === current));
    button.addEventListener("click", () => {
      options[current].setAttribute("aria-pressed", "false");
      current = index;
      button.setAttribute("aria-pressed", "true");
      trigger.textContent = item.name;
      panel.hidePopover();
      trigger.focus({ preventScroll: true });
      onSelect(item);
    });
    panel.append(button);
    return button;
  });
  panel.addEventListener("toggle", () => {
    if (panel.matches(":popover-open")) options[current].focus();
  });
  const source = root.querySelector(".specimen-source");
  if (source) panel.append(source);
}
