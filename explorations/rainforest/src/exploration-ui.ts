import "./exploration-ui.css";
const paths: Record<string, string> = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  camera:
    '<path d="M14 4h-4L8 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-4Z"/><circle cx="12" cy="13" r="4"/>',
  play: '<path d="m7 3 14 9-14 9Z"/>',
  pause: '<path d="M8 4v16M16 4v16"/>',
  reset: '<path d="M3 3v6h6M3 9a9 9 0 1 1 0 6"/>',
  settings:
    '<path d="M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M8 3v6m6 0v6m-4 0v6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  minus: '<path d="M4 12h16"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
};
export function setActionIcon(
  element: HTMLElement,
  icon: string,
  label: string,
): void {
  element.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[icon] ?? paths.settings}</svg>`;
  element.title = label;
  element.setAttribute("aria-label", label);
  element.classList.add("icon-button");
}
document
  .querySelectorAll<HTMLElement>("[data-action-icon]")
  .forEach((el) =>
    setActionIcon(
      el,
      el.dataset.actionIcon!,
      el.getAttribute("aria-label") || el.title,
    ),
  );
export function setupPanel(
  button: HTMLButtonElement,
  panel: HTMLElement,
  close?: HTMLButtonElement,
): void {
  const show = (open: boolean) => {
    panel.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  };
  show(false);
  button.onclick = () => show(panel.hidden);
  if (close)
    close.onclick = () => {
      show(false);
      button.focus();
    };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) {
      show(false);
      button.focus();
    }
  });
}

// Capture live artwork without interface overlays for gallery covers.
if (new URLSearchParams(location.search).has("cover")) {
  document.body.classList.add("cover-capture");
}
