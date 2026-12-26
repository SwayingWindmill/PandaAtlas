import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ASSETS = path.resolve(import.meta.dirname, "../../../assets/pandas");
const source = readFileSync(path.join(import.meta.dirname, "pictures.ts"), "utf8");

describe("the pandas' pictures", () => {
  it("are exactly the files the list names", () => {
    const named = [...source.matchAll(/assets\/pandas\/([^"]+)"/g)].map((match) => match[1]!);
    expect([...named].sort()).toEqual(readdirSync(ASSETS).sort());
  });

  it("each keep a name of their own once Android has dropped the extension", () => {
    const names = readdirSync(ASSETS).map((file) => path.parse(file).name.replaceAll("-", "_"));
    expect(new Set(names).size).toBe(names.length);
  });
});
