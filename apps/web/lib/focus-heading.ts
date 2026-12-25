/** A pressed button that goes away takes the keyboard focus with it, so the heading of its section gets it. */
export function focusHeading(inside: Element | null | undefined) {
  const heading = inside?.closest("section, main")?.querySelector<HTMLElement>("h1, h2");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus();
}
