import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge has to know the text styles in src/design/tokens.ts: otherwise it reads `text-display` as a
// text colour and drops it when a colour follows.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["poster", "display", "heading", "telling", "figure", "title", "headline", "body", "footnote", "label", "reading-lead", "reading-body"] }],
      "font-family": [{ font: ["body", "strong", "display"] }],
      rounded: [{ rounded: ["pill"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
