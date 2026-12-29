import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it.each([["RoundText", "round-text"], ["RoundStrong", "round-strong"], ["RoundName", "round-name"]])("%s goes by its own name inside the file", (name, file) => {
  // An iPhone tells fonts apart by it: with one name for all, all text was as thin as the first.
  const font = readFileSync(new URL(`../../assets/fonts/${file}.ttf`, import.meta.url));
  expect(font.includes(Buffer.from(name, "utf16le").swap16())).toBe(true);
});
