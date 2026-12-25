#!/usr/bin/env node
// Writes the generated block of src/global.css from src/design/tokens.ts. `--check` exits 1 instead
// of writing when it is stale.
// Needs Node 22.18+ (TypeScript type stripping).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { applyCssBlock } from "../src/design/generate.ts";

const app = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const file = resolve(app, "src/global.css");
const current = readFileSync(file, "utf8");
const next = applyCssBlock(current);
if (next === current) console.log("design tokens are in sync");
else if (process.argv.includes("--check")) {
  console.error(`${file} is out of date. Run: npm run design:tokens -w @zhipanda/mobile`);
  process.exit(1);
} else {
  writeFileSync(file, next);
  console.log(`wrote ${file}`);
}
