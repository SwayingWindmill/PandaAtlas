import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_ENTRIES = ["app", "components", "features", "lib", "styles", "worker", "proxy.ts", "next.config.ts"];
const SOURCE_FILE = /\.(?:ts|tsx|js|mjs|css)$/u;

const COMMENT = /^\s*(?:\/\/|\/?\*)/u;

const rules = [
  {
    // The repository address and compatibility identifiers keep the old name.
    pattern: /(?<!SwayingWindmill\/)Panda ?Atlas/u,
    fix: "The public name is 吱熊猫 / ZhiPanda.",
  },
  {
    pattern: /picsum\.photos|placehold\.co|placeholder\.com/u,
    fix: "Placeholder pictures cannot ship. Show a published photo of this panda, or say there is none.",
  },
  {
    pattern: new RegExp([
      "档案控制台", "结构化", "可信档案", "可信公开", "已审核档案", "熊猫档案", "公开档案", "机构实体", "场所实体", "账户贡献", "断言", "投影",
      "Archive console", "Structured (?:panda|entry point|map|contribution|assertions)", "Trusted (?:public|profile)",
      "versioned public archive", "Archive (?:releases|profile)", "projection service", "(?:Institution|Place) entity", "Account contributions",
      "parentage assertion",
    ].join("|"), "iu"),
    fix: "This is internal wording. Say it the way a panda fan would.",
  },
];

async function sourceFiles(entry) {
  const target = path.join(webRoot, entry);
  if (SOURCE_FILE.test(entry)) return [target];
  return (await readdir(target, { recursive: true, withFileTypes: true }))
    .filter((item) => item.isFile() && SOURCE_FILE.test(item.name))
    .map((item) => path.join(item.parentPath, item.name));
}

const failures = [];
for (const file of (await Promise.all(SOURCE_ENTRIES.map(sourceFiles))).flat()) {
  const lines = (await readFile(file, "utf8")).split("\n");
  for (const [index, line] of lines.entries()) {
    if (COMMENT.test(line)) continue;
    for (const { pattern, fix } of rules) {
      const found = pattern.exec(line)?.[0];
      if (found) failures.push(`${path.relative(webRoot, file)}:${index + 1} says "${found}". ${fix}`);
    }
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Public copy check passed.");
