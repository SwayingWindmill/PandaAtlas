import { type Href, router } from "expo-router";

const TABS: ReadonlySet<string> = new Set(["/", "/guess", "/find", "/map", "/me"]);

/** Opens a page from one above the tabs. A tab is gone back to: pushing it would stack a second set of tabs. */
export function openRoute(href: Href): void {
  if (typeof href === "string" && TABS.has(href)) router.dismissTo(href);
  else router.push(href);
}
