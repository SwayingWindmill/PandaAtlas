/** Renders the generated block of `src/global.css`: scripts/design-tokens.mjs writes it, tokens.test.ts checks it. */
import { CSS_COLORS, groundAt, pageColors } from "./ground.ts";
import { CHENGDU } from "./sun.ts";
import { FONT_FAMILY, GUTTER, TEXT } from "./tokens.ts";

/** What a page looks like until the app knows the light: a noon and a night over Chengdu. */
const BEFORE = { light: Date.UTC(2026, 5, 21, 5), dark: Date.UTC(2026, 5, 21, 17) } as const;

export const CSS_START = "/* @generated design-tokens:start (edit src/design/tokens.ts, then npm run design:tokens) */";
export const CSS_END = "/* @generated design-tokens:end */";

export function renderCssBlock(): string {
  const lines = [CSS_START, "@theme {", "  --radius-pill: 999px;", `  --spacing-gutter: ${GUTTER}px;`];
  for (const [name, { size, lineHeight }] of Object.entries(TEXT)) lines.push(`  --text-${name}: ${size}px;`, `  --text-${name}--line-height: ${lineHeight}px;`);
  for (const [name, family] of Object.entries(FONT_FAMILY)) lines.push(`  --font-${name}: ${family};`);
  lines.push("}", "", "@layer theme {", "  :root {");
  for (const scheme of ["light", "dark"] as const) {
    lines.push(`    @variant ${scheme} {`);
    const colors = pageColors(groundAt(BEFORE[scheme], CHENGDU));
    for (const [cssName, role] of CSS_COLORS) lines.push(`      --color-${cssName}: ${colors[role]};`);
    lines.push("    }");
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
