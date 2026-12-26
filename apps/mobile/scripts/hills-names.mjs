// Writes names.json for scripts/hills-pictures.py: every published panda's slug and the Chinese name the app shows.
//   node apps/mobile/scripts/hills-names.mjs <cutouts>
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { displayName } from "../src/lib/panda.ts";

const response = await fetch("https://api.zhipanda.com/api/v2/pandas");
if (!response.ok) throw new Error(`Panda list: ${response.status}`);
const { items } = await response.json();
await writeFile(path.join(process.argv[2], "names.json"), JSON.stringify(Object.fromEntries(items.map((panda) => [panda.canonicalSlug, displayName(panda)]))));
console.log(items.length);
