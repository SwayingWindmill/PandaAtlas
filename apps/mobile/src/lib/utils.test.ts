import { describe, expect, it } from "vitest";

import { TEXT } from "@/design/tokens";

import { cn } from "./utils";

describe("cn", () => {
  it.each(Object.keys(TEXT))("keeps the text colour beside text-%s, and lets it replace another size", (size) => {
    expect(cn("text-foreground", `text-${size}`)).toBe(`text-foreground text-${size}`);
    expect(cn("text-xs", `text-${size}`)).toBe(`text-${size}`);
  });
});
