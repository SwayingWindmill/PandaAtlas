import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

import {
  DEVELOPMENT_SCOPE_ORDER,
  commandsForDevelopmentScope,
} from "./catalog.mjs";
import { checkRepositoryHygiene } from "../release/check-repository-hygiene.mjs";
import { repoRoot, runCommand } from "./command-runner.mjs";

export { DEVELOPMENT_SCOPE_ORDER } from "./catalog.mjs";

const IGNORED_PREFIXES = [
  ".ai-bridge/",
  ".next/",
  ".release-gate/",
  ".worktrees/",
  "apps/web/.next/",
  "apps/web/node_modules/",
  "apps/web/playwright-report/",
  "apps/web/test-results/",
  "apps/mobile/.expo/",
  "apps/mobile/node_modules/",
  "node_modules/",
  "test-results/",
];

export function normalizeChangedPath(value) {
  return String(value ?? "")
    .trim()
    .replaceAll("\\", "/")
    .replace(/^\.\/+/, "");
}

function isIgnoredChangedPath(changedPath) {
  return (
    IGNORED_PREFIXES.some((prefix) => changedPath.startsWith(prefix)) ||
    changedPath.includes("/__pycache__/") ||
    changedPath.includes("/.pytest_cache/") ||
    changedPath.endsWith(".pyc")
  );
}

function addScope(scopes, scope) {
  if (!DEVELOPMENT_SCOPE_ORDER.includes(scope)) {
    throw new Error(`Unknown development verification scope: ${scope}`);
  }
  scopes.add(scope);
}

function isDocumentationPath(changedPath) {
  return (
    changedPath === "AGENTS.md" ||
    changedPath === "GLOSSARY-MAP.md" ||
    changedPath === "README.md" ||
    changedPath.startsWith("docs/") ||
    changedPath.endsWith("/GLOSSARY.md") ||
    changedPath.endsWith(".md")
  );
}

function isDeliveryMetadataPath(changedPath) {
  return (
    changedPath === ".github/README.md" ||
    changedPath === ".github/PULL_REQUEST_TEMPLATE.md" ||
    changedPath.startsWith(".github/ISSUE_TEMPLATE/")
  );
}

export function classifyDevelopmentScopes(paths) {
  const scopes = new Set();

  for (const value of paths) {
    const changedPath = normalizeChangedPath(value);
    if (!changedPath || isIgnoredChangedPath(changedPath)) continue;
    if (isDeliveryMetadataPath(changedPath)) {
      addScope(scopes, "release");
      continue;
    }
    // Documents and ignore rules can break documentation references, which release verification checks.
    if (isDocumentationPath(changedPath) || changedPath === ".gitignore" || changedPath.endsWith("/.gitignore")) {
      addScope(scopes, "release");
      continue;
    }

    if (changedPath === "package.json") {
      addScope(scopes, "release");
      continue;
    }

    if (changedPath === "package-lock.json") {
      addScope(scopes, "release");
      addScope(scopes, "web");
      addScope(scopes, "mobile");
      addScope(scopes, "api");
      continue;
    }

    if (
      changedPath.startsWith(".agents/") ||
      changedPath.startsWith(".claude/") ||
      changedPath.startsWith(".github/workflows/") ||
      changedPath.startsWith("scripts/release/") ||
      changedPath.startsWith("scripts/development/") ||
      changedPath.startsWith("scripts/batch/") ||
      changedPath === "contracts/batch-operations.v1.json" ||
      changedPath === "apps/web/cloudflare.config.ts" ||
      changedPath === "services/api/cloudflare.config.ts"
    ) addScope(scopes, "release");

    if (changedPath.startsWith("apps/web/")) addScope(scopes, "web");
    if (changedPath.startsWith("apps/mobile/")) addScope(scopes, "mobile");
    if (changedPath.startsWith("services/api/")) addScope(scopes, "api");
    if (changedPath.startsWith("packages/api-client/")) addScope(scopes, "api");
    // The website and the app both use these.
    if (changedPath.startsWith("packages/world-map/") || changedPath.startsWith("packages/my-panda/")) {
      addScope(scopes, "web");
      addScope(scopes, "mobile");
    }
    if (
      changedPath === "scripts/development/check-api-contract.mjs" ||
      changedPath === "scripts/development/check-api-db-types.mjs" ||
      changedPath === "scripts/development/dump-db-schema.mjs" ||
      changedPath === "scripts/development/generated-output-drift.mjs" ||
      // services/api's integration suite runs these administrator scripts and their tests.
      /^scripts\/development\/(tests\/)?(first-admin-bootstrap|production-staff-admin)[.\w]*\.mjs$/u.test(changedPath)
    ) addScope(scopes, "api");
    if (changedPath.startsWith("tools/panda-data/") || changedPath.startsWith("contracts/panda-data/")) {
      addScope(scopes, "curation");
      addScope(scopes, "data");
    }

    if (changedPath.startsWith("infra/supabase/")) {
      addScope(scopes, "release");
      addScope(scopes, "api");
    }
    if (changedPath.startsWith("infra/cloudflare/")) addScope(scopes, "release");

    if (
      changedPath.startsWith("scripts/curation/") ||
      changedPath.startsWith("data/curation/")
    ) addScope(scopes, "curation");

    if (
      changedPath.startsWith("services/collector/") ||
      changedPath.startsWith("data/collector/") ||
      changedPath.startsWith("infra/collector/") ||
      // The collector tags items with names from the published panda release snapshot.
      changedPath === "data/curation/learning/published-pandas.json"
    ) addScope(scopes, "collector");

    if (
      changedPath.startsWith("scripts/golden-dataset/") ||
      changedPath.startsWith("contracts/golden-dataset/")
    ) addScope(scopes, "data");
  }

  return DEVELOPMENT_SCOPE_ORDER.filter((scope) => scopes.has(scope));
}

export function createPlanForScopes(scopes) {
  const selected = new Set(scopes);
  const orderedScopes = DEVELOPMENT_SCOPE_ORDER.filter((scope) => selected.has(scope));

  for (const scope of selected) {
    if (!DEVELOPMENT_SCOPE_ORDER.includes(scope)) {
      throw new Error(`Unknown development verification scope: ${scope}`);
    }
  }

  return {
    scopes: orderedScopes,
    groups: orderedScopes.map((scope) => ({
      scope,
      commands: commandsForDevelopmentScope(scope),
    })),
  };
}

export function createDevelopmentPlan(paths) {
  return createPlanForScopes(classifyDevelopmentScopes(paths));
}

export function developmentPlanOutputs(plan) {
  const requirements = new Set(
    plan.groups.flatMap((group) => group.commands.flatMap((command) => command.requires)),
  );
  const executes = plan.groups.length > 0;
  return {
    run_checks: executes ? "true" : "false",
    // Documentation checks run before every executed scope and import workspace packages.
    requires_node_modules: executes || requirements.has("node_modules") ? "true" : "false",
    requires_python: requirements.has("python") ? "true" : "false",
    requires_uv: requirements.has("uv") ? "true" : "false",
    scopes: plan.scopes.join(","),
  };
}

function gitOutput(args, { allowFailure = false } = {}) {
  const result = spawnSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error) {
    if (allowFailure) return null;
    throw new Error(`Unable to run git ${args.join(" ")}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    if (allowFailure) return null;
    throw new Error(
      `git ${args.join(" ")} failed with code ${result.status}: ${(result.stderr ?? "").trim()}`,
    );
  }
  return result.stdout ?? "";
}

function outputPaths(output) {
  return String(output ?? "")
    .split(/\r?\n/u)
    .map(normalizeChangedPath)
    .filter(Boolean);
}

function addOutputPaths(changed, output) {
  for (const changedPath of outputPaths(output)) {
    if (!isIgnoredChangedPath(changedPath)) changed.add(changedPath);
  }
}

function resolveBase(explicitBase) {
  const candidate = explicitBase ?? process.env.DEV_GATE_BASE;
  if (!candidate) return null;
  const resolved = gitOutput(["rev-parse", "--verify", "--quiet", `${candidate}^{commit}`], {
    allowFailure: true,
  });
  if (!resolved) {
    throw new Error(
      `Development verification base does not resolve: ${candidate}. ` +
        "Omit --base to inspect only the current worktree, or provide a valid branch or commit.",
    );
  }
  return candidate;
}

export function collectChangedPaths({ base } = {}) {
  const changed = new Set();
  const resolvedBase = resolveBase(base);
  if (resolvedBase) {
    addOutputPaths(
      changed,
      gitOutput(["diff", "--name-only", "--diff-filter=ACDMRT", `${resolvedBase}...HEAD`]),
    );
  }
  const commands = [
    ["diff", "--name-only", "--diff-filter=ACDMRT"],
    ["diff", "--cached", "--name-only", "--diff-filter=ACDMRT"],
    ["ls-files", "--others", "--exclude-standard"],
  ];
  for (const args of commands) addOutputPaths(changed, gitOutput(args));
  return { base: resolvedBase, paths: [...changed].sort() };
}

function parseArgs(argv) {
  const options = {
    all: false,
    base: undefined,
    githubOutput: false,
    list: false,
    paths: [],
    scopes: [],
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--all") options.all = true;
    else if (argument === "--github-output") options.githubOutput = true;
    else if (argument === "--list") options.list = true;
    else if (argument === "--base") {
      options.base = argv[index + 1];
      index += 1;
    } else if (argument.startsWith("--base=")) options.base = argument.slice("--base=".length);
    else if (argument === "--scope") {
      options.scopes.push(argv[index + 1]);
      index += 1;
    } else if (argument.startsWith("--scope=")) options.scopes.push(argument.slice("--scope=".length));
    else if (argument === "--paths") {
      options.paths.push(...String(argv[index + 1] ?? "").split(/[\n,]/u));
      index += 1;
    } else if (argument.startsWith("--paths=")) {
      options.paths.push(...argument.slice("--paths=".length).split(/[\n,]/u));
    } else throw new Error(`Unknown verify:dev argument: ${argument}`);
  }
  return options;
}

function writeGithubOutputs(plan) {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) throw new Error("--github-output requires the GITHUB_OUTPUT environment variable");
  const outputs = developmentPlanOutputs(plan);
  const body = Object.entries(outputs).map(([name, value]) => `${name}=${value}`).join("\n");
  appendFileSync(outputPath, `${body}\n`, "utf8");
  console.log(`[verify:dev] wrote GitHub outputs: ${Object.keys(outputs).join(", ")}`);
}

function printPlan(plan, metadata) {
  console.log("[verify:dev] fast development acceptance");
  if (metadata.base) console.log(`[verify:dev] comparison base: ${metadata.base}`);
  if (metadata.pathCount !== undefined) {
    console.log(`[verify:dev] changed paths considered: ${metadata.pathCount}`);
  }
  console.log(`[verify:dev] scopes: ${plan.scopes.length > 0 ? plan.scopes.join(", ") : "none"}`);
  for (const group of plan.groups) {
    for (const command of group.commands) {
      console.log(`[verify:dev] ${group.scope}/${command.id}: ${command.command} ${command.args.join(" ")}`);
    }
  }
}

async function runPlan(plan) {
  await Promise.all(
    plan.groups.map(async (group) => {
      console.log(`\n[verify:dev] starting scope=${group.scope}`);
      for (const command of group.commands) {
        await runCommand(command.command, command.args);
      }
      console.log(`[verify:dev] passed scope=${group.scope}`);
    }),
  );
}

export async function runDevelopmentVerification(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  checkRepositoryHygiene({ quiet: options.githubOutput });
  let plan;
  let metadata = {};
  if (options.all) plan = createPlanForScopes(DEVELOPMENT_SCOPE_ORDER);
  else if (options.scopes.length > 0) plan = createPlanForScopes(options.scopes);
  else if (options.paths.length > 0) {
    const paths = options.paths.map(normalizeChangedPath).filter(Boolean);
    plan = createDevelopmentPlan(paths);
    metadata = { pathCount: paths.length };
  } else {
    const changed = collectChangedPaths({ base: options.base });
    plan = createDevelopmentPlan(changed.paths);
    metadata = { base: changed.base, pathCount: changed.paths.length };
  }
  printPlan(plan, metadata);
  if (options.githubOutput) writeGithubOutputs(plan);
  if (options.list || plan.groups.length === 0) {
    if (plan.groups.length === 0) {
      console.log(
        "[verify:dev] no executable code checks selected; changes are documentation-only, generated, or outside a governed development scope.",
      );
    }
    return plan;
  }
  // Loaded here, not at the top: planning (--list) runs before CI installs dependencies.
  const { checkDocReferences } = await import("../release/check-doc-references.mjs");
  checkDocReferences();
  await runPlan(plan);
  console.log("\n[verify:dev] all selected development scopes passed");
  return plan;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runDevelopmentVerification().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
