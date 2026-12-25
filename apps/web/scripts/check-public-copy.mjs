import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_DIRECTORIES = ["app", "components", "features", "lib", "styles"];
const SOURCE_FILE = /\.(?:ts|tsx|js|mjs|css)$/u;

const rules = [
  {
    words: ["PandaAtlas", "Panda Atlas"],
    fix: "The public name is 吱熊猫 / ZhiPanda.",
  },
  {
    words: ["picsum.photos", "placehold.co", "placeholder.com"],
    fix: "Placeholder pictures cannot ship. Show a published photo of this panda, or say there is none.",
  },
  {
    words: [
      "档案控制台", "结构化", "可信档案", "可信公开", "已审核档案", "熊猫档案", "公开档案", "机构实体", "场所实体", "账户贡献",
      "Archive console", "Structured panda", "structured entry point", "structured map", "Structured contribution", "Structured assertions",
      "Trusted public", "trusted profile", "versioned public archive", "Archive releases", "Archive profile", "projection service",
      "Institution entity", "Place entity", "Account contributions",
    ],
    fix: "This is internal wording. Say it the way a panda fan would.",
  },
];

const failures = [];
for (const directory of SOURCE_DIRECTORIES) {
  for (const entry of await readdir(path.join(webRoot, directory), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !SOURCE_FILE.test(entry.name)) continue;
    const file = path.join(entry.parentPath, entry.name);
    const lines = (await readFile(file, "utf8")).split("\n");
    for (const [index, line] of lines.entries()) {
      for (const { words, fix } of rules) {
        const word = words.find((item) => line.includes(item));
        if (word) failures.push(`${path.relative(webRoot, file)}:${index + 1} says "${word}". ${fix}`);
      }
    }
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Public copy check passed.");
