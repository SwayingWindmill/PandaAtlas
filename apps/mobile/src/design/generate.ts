/**
 * Renders the generated block of `src/global.css` from `tokens.ts`.
 * Pure functions: `scripts/design-tokens.mjs` writes the output, `tokens.test.ts` checks it.
 */
import { type ColorRole, primitive, semantic } from "./tokens.ts";

export const CSS_START = "/* @generated design-tokens:start (edit src/design/tokens.ts, then npm run design:tokens) */";
export const CSS_END = "/* @generated design-tokens:end */";

const kebab = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

/**
 * CSS color variables. The shadcn names (`primary`, `muted`, `accent` = pressed) stay because the
 * React Native Reusables components use them; new roles get their own names.
 */
const CSS_COLORS: [cssName: string, role: ColorRole, note?: string][] = [
  ["background", "groupedBackground", "systemGroupedBackground"],
  ["foreground", "label", "label"],
  ["card", "card", "secondarySystemGroupedBackground"],
  ["card-foreground", "label"],
  ["popover", "card"],
  ["popover-foreground", "label"],
  ["primary", "tint", "tint"],
  ["primary-foreground", "buttonLabel", "label on a filled button or a tint fill"],
  ["button", "button", "the filled button"],
  ["graphic", "graphic", "strokes and fills: rings, rails, bars. Not text"],
  ["pink", "pink", "the brand pink. Not text"],
  ["secondary", "fill", "fill"],
  ["secondary-foreground", "label"],
  ["muted", "fill"],
  ["muted-foreground", "secondaryLabel", "secondary label"],
  ["accent", "pressed", "pressed (shadcn name, not a brand color)"],
  ["accent-foreground", "label"],
  ["destructive", "destructive"],
  ["border", "separator", "opaqueSeparator"],
  ["input", "fill"],
  ["ring", "tint"],
  ["highlight", "tint"],
  ["highlight-foreground", "tint"],
  ["highlight-soft", "highlightSoft", "tinted-button fill"],
  ["warning", "warning"],
  ["paper", "background", "systemBackground, the reading column"],
  ["tertiary-foreground", "tertiaryLabel", "tertiary label: chevrons, not text"],
  ["switch-knob", "switchKnob", "the thumb of a switch"],
  ["on-media", "onMedia", "over a scrim"],
  ["media-placeholder", "mediaPlaceholder"],
  ["photo-stroke", "photoStroke"],
  ["glass-fallback", "glassFallback"],
  ["bar-material", "barMaterial"],
  ["map-water", "mapWater"],
  ["map-land", "mapLand"],
  ["map-wild", "mapWild"],
  ["map-wild-ink", "mapWildInk"],
];

function textVars(name: string, style: { size: number; lineHeight: number }) {
  return [`  --text-${name}: ${style.size}px;`, `  --text-${name}--line-height: ${style.lineHeight}px;`];
}

export function renderCssBlock(): string {
  const lines: string[] = [CSS_START, "@theme {"];

  lines.push("  /* Radius. sm–xl are the React Native Reusables scale; the named roles are for screens. */");
  for (const key of ["sm", "md", "lg", "xl"] as const) {
    lines.push(`  --radius-${key}: ${primitive.radius[key]}px;`);
  }
  for (const [name, { value }] of Object.entries(semantic.radius)) {
    lines.push(`  --radius-${kebab(name)}: ${value}px;`);
  }

  lines.push("", "  /* Spacing roles on the 4pt scale (numbers like p-4 still work: 4 × 4px). */");
  for (const [name, { value }] of Object.entries(semantic.spacing)) {
    lines.push(`  --spacing-${kebab(name)}: ${value}px;`);
  }

  lines.push("", "  /* Text styles. Weight comes from the <Text> variant, not the size class. */");
  for (const [name, style] of Object.entries(semantic.text)) lines.push(...textVars(name, style));
  lines.push("", "  /* 科普 reading column. */");
  for (const [name, style] of Object.entries(semantic.reading)) lines.push(...textVars(name, style));

  lines.push("", "  /* The heading font (`font-display`), loaded in app/_layout.tsx. */", `  --font-display: ${primitive.fontFamily.display};`);

  lines.push("", "  /* Motion. */");
  for (const [name, ms] of Object.entries(primitive.duration)) lines.push(`  --duration-${name}: ${ms}ms;`);
  for (const [name, points] of Object.entries(primitive.easing)) {
    lines.push(`  --ease-${kebab(name)}: cubic-bezier(${points.join(", ")});`);
  }
  lines.push("}", "");

  lines.push("@layer theme {", "  :root {");
  for (const scheme of ["light", "dark"] as const) {
    lines.push(`    @variant ${scheme} {`);
    for (const [cssName, role, note] of CSS_COLORS) {
      const value = semantic.color[scheme][role].toLowerCase();
      lines.push(`      --color-${cssName}: ${value};${note ? ` /* ${note} */` : ""}`);
    }
    lines.push("    }");
    if (scheme === "light") lines.push("");
  }
  lines.push("  }", "}", CSS_END);
  return lines.join("\n");
}

/** Replaces the generated block in a CSS file, keeping everything around it. */
export function applyCssBlock(css: string): string {
  const start = css.indexOf(CSS_START);
  const end = css.indexOf(CSS_END);
  if (start === -1 || end === -1) throw new Error("global.css is missing the @generated design-tokens markers");
  return css.slice(0, start) + renderCssBlock() + css.slice(end + CSS_END.length);
}
