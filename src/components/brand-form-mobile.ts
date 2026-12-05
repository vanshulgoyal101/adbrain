import type { FocusEvent } from "react";

export function keepFocusedFieldVisible(event: FocusEvent<HTMLFormElement>) {
  const field = event.target;
  if (!(field instanceof HTMLElement) || !field.matches("input:not([type=hidden]), select, textarea")) return;
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const bottom = top + (viewport?.height ?? window.innerHeight);
  const bounds = field.getBoundingClientRect();
  const hit = document.elementFromPoint?.((bounds.left + bounds.right) / 2, bounds.top + 1);
  if (bounds.top < top || bounds.bottom > bottom || (hit && !field.contains(hit))) {
    field.scrollIntoView({ block: "center", inline: "nearest" });
  }
}
