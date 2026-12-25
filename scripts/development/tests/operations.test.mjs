import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  DEVELOPMENT_SCOPE_COMMAND_IDS,
  DEVELOPMENT_SCOPE_ORDER,
  commandsForDevelopmentScope,
  getDevelopmentCommand,
  listDevelopmentCommands,
} from "../catalog.mjs";
import {
  resolveCommandInvocation,
} from "../command-runner.mjs";
import {
  renderDevelopmentCommand,
  resolveDevelopmentInvocation,
} from "../operations.mjs";
import { formatSchemaSnapshot } from "../dump-db-schema.mjs";
import { classifyDevelopmentScopes, createPlanForScopes, developmentPlanOutputs } from "../verify.mjs";

const repoRoot = fileURLToPath(new URL("../../../", import.meta.url));

test("Development Operations catalog has unique, complete commands", () => {
  const commands = listDevelopmentCommands();
  assert.equal(new Set(commands.map((command) => command.id)).size, commands.length);
  for (const command of commands) {
    assert.ok(command.category);
    assert.ok(command.description);
    assert.ok(command.command);
    assert.ok(Array.isArray(command.args));
    assert.ok(Array.isArray(command.requires));
    assert.ok(command.effect);
  }
});

test("development verification scopes resolve through the shared catalog", () => {
  assert.deepEqual(Object.keys(DEVELOPMENT_SCOPE_COMMAND_IDS), DEVELOPMENT_SCOPE_ORDER);
  for (const scope of DEVELOPMENT_SCOPE_ORDER) {
    const commands = commandsForDevelopmentScope(scope);
    assert.deepEqual(
      commands.map((command) => command.id),
      DEVELOPMENT_SCOPE_COMMAND_IDS[scope],
    );
    for (const command of commands) {
      assert.deepEqual(command, getDevelopmentCommand(command.id));
    }
  }
});

test("command rendering exposes the executable interface", () => {
  assert.equal(renderDevelopmentCommand(getDevelopmentCommand("web.lint")), "npm run lint -w web");
  assert.equal(
    renderDevelopmentCommand(getDevelopmentCommand("api.test")),
    "npm run test -w @zhipanda/api",
  );
  assert.equal(
    renderDevelopmentCommand(getDevelopmentCommand("api.integration")),
    "npm run test:integration -w @zhipanda/api",
  );
  assert.equal(
    renderDevelopmentCommand(getDevelopmentCommand("api.contract")),
    "node scripts/development/check-api-contract.mjs",
  );
  assert.equal(
    renderDevelopmentCommand(getDevelopmentCommand("api.db-types")),
    "node scripts/development/check-api-db-types.mjs",
  );
});

test("API client and Supabase foundation changes select the API verification scope", () => {
  assert.deepEqual(classifyDevelopmentScopes(["packages/api-client/src/schema.generated.ts"]), ["api"]);
  assert.deepEqual(classifyDevelopmentScopes(["infra/supabase/migrations/20260101000000_example.sql"]), ["release", "api"]);
  assert.deepEqual(classifyDevelopmentScopes(["infra/supabase/schema.current.sql"]), ["release", "api"]);
  assert.deepEqual(classifyDevelopmentScopes(["scripts/development/check-api-db-types.mjs"]), ["release", "api"]);
  assert.deepEqual(classifyDevelopmentScopes(["scripts/development/dump-db-schema.mjs"]), ["release", "api"]);
});

test("changed-path routing stays centralized in the development scope classifier", () => {
  assert.deepEqual(classifyDevelopmentScopes([".github/workflows/example.yml"]), ["release"]);
  assert.deepEqual(classifyDevelopmentScopes([".agents/hooks.json"]), ["release"]);
  assert.deepEqual(classifyDevelopmentScopes([".claude/settings.json"]), ["release"]);
  assert.deepEqual(
    classifyDevelopmentScopes([".agents/skills/poteto-mode/scripts/resume.ts"]),
    ["release"],
  );
  assert.deepEqual(classifyDevelopmentScopes(["apps/web/app/page.tsx"]), ["web"]);
  assert.deepEqual(classifyDevelopmentScopes(["apps/mobile/src/app/daily.tsx"]), ["mobile"]);
  assert.deepEqual(classifyDevelopmentScopes(["packages/world-map/src/world-land.generated.ts"]), ["web", "mobile"]);
  assert.deepEqual(classifyDevelopmentScopes(["packages/my-panda/src/picks.ts"]), ["web", "mobile"]);
  assert.deepEqual(classifyDevelopmentScopes(["services/api/src/main.ts"]), ["api"]);
  assert.deepEqual(classifyDevelopmentScopes(["scripts/development/production-staff-admin.mjs"]), ["release", "api"]);
  assert.deepEqual(classifyDevelopmentScopes(["scripts/development/tests/first-admin-bootstrap.test.mjs"]), ["release", "api"]);
  assert.deepEqual(classifyDevelopmentScopes(["tools/panda-data/src/panda_data/cli.py"]), ["curation", "data"]);
  assert.deepEqual(classifyDevelopmentScopes(["contracts/panda-data/pipeline-job.v1.schema.json"]), ["curation", "data"]);
  assert.deepEqual(classifyDevelopmentScopes(["services/collector/src/collector/store.py"]), ["collector"]);
  assert.deepEqual(classifyDevelopmentScopes(["data/collector/targets.yaml"]), ["collector"]);
  assert.deepEqual(classifyDevelopmentScopes(["data/curation/learning/published-pandas.json"]), ["curation", "collector"]);
  // Documentation and ignore-rule changes run the release scope, whose verification checks doc references.
  assert.deepEqual(classifyDevelopmentScopes(["docs/architecture/example.md"]), ["release"]);
  assert.deepEqual(classifyDevelopmentScopes(["README.md"]), ["release"]);
  assert.deepEqual(classifyDevelopmentScopes(["services/api/.gitignore"]), ["release"]);
});

test("Windows npm and npx commands run through the Node CLI without a shell", () => {
  const npmExecPath = "C:\\node\\node_modules\\npm\\bin\\npm-cli.js";
  const nodeExecutable = "C:\\node\\node.exe";
  assert.deepEqual(
    resolveDevelopmentInvocation("npm", ["run", "typecheck", "-w", "web"], {
      platform: "win32",
      npmExecPath,
      nodeExecutable,
      shell: true,
    }),
    {
      executable: nodeExecutable,
      args: [npmExecPath, "run", "typecheck", "-w", "web"],
      shell: false,
    },
  );
  assert.deepEqual(
    resolveDevelopmentInvocation("npx", ["supabase", "--version"], {
      platform: "win32",
      npmExecPath,
      nodeExecutable,
    }),
    {
      executable: nodeExecutable,
      args: ["C:\\node\\node_modules\\npm\\bin\\npx-cli.js", "supabase", "--version"],
      shell: false,
    },
  );
  assert.throws(
    () =>
      resolveDevelopmentInvocation("npm", ["run", "lint"], {
        platform: "win32",
        npmExecPath: "",
        nodeExecutable,
      }),
    /requires npm_execpath/,
  );
  assert.deepEqual(
    resolveCommandInvocation("npm", ["run", "lint"], {
      platform: "win32",
      npmExecPath,
      nodeExecutable,
    }),
    {
      executable: nodeExecutable,
      args: [npmExecPath, "run", "lint"],
      shell: false,
    },
  );
  assert.deepEqual(
    resolveCommandInvocation("npm", ["run", "lint", "-w", "@zhipanda/api"], {
      platform: "win32",
      npmExecPath: "",
      comSpec: "C:\\Windows\\System32\\cmd.exe",
    }),
    {
      executable: "C:\\Windows\\System32\\cmd.exe",
      args: ["/d", "/s", "/c", "npm run lint -w @zhipanda/api"],
      shell: false,
    },
  );
});

test("operations CLI lists and describes catalog commands", () => {
  const cliPath = path.join(repoRoot, "scripts", "development", "operations.mjs");
  const listed = spawnSync(process.execPath, [cliPath, "list", "--category", "runtime"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  assert.equal(listed.status, 0, listed.stderr);
  assert.match(listed.stdout, /web\.dev/);
  assert.match(listed.stdout, /api\.dev/);
  assert.doesNotMatch(listed.stdout, /admin\.dev/);
  assert.doesNotMatch(listed.stdout, /admin\.status/);
  assert.doesNotMatch(listed.stdout, /admin\.stop/);
  assert.match(listed.stdout, /admin\.bootstrap/);
  assert.doesNotMatch(listed.stdout, /worker\./);

  const described = spawnSync(process.execPath, [cliPath, "describe", "verify.dev", "--json"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  assert.equal(described.status, 0, described.stderr);
  const payload = JSON.parse(described.stdout);
  assert.equal(payload.id, "verify.dev");
  assert.equal(payload.category, "verification");

  const verified = spawnSync(process.execPath, [cliPath, "run", "verify.plan"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  assert.equal(verified.status, 0, verified.stderr);
  assert.match(verified.stdout, /\[verify:dev\] fast development acceptance/);
});

test("root package exposes the current canonical development interface", async () => {
  const packageJson = JSON.parse(await readFile(path.join(repoRoot, "package.json"), "utf8"));
  assert.equal(packageJson.scripts.ops, "node scripts/development/operations.mjs");
  assert.equal(
    packageJson.scripts["dev:web"],
    "node scripts/development/operations.mjs run web.dev",
  );
  assert.equal(
    packageJson.scripts["dev:api"],
    "node scripts/development/operations.mjs run api.dev",
  );
  assert.equal(packageJson.scripts["dev:admin"], undefined);
  assert.equal(packageJson.scripts["status:admin"], undefined);
  assert.equal(packageJson.scripts["stop:admin"], undefined);
  assert.equal(
    packageJson.scripts["bootstrap:admin"],
    "node scripts/development/operations.mjs run admin.bootstrap",
  );
  assert.equal(
    packageJson.scripts["verify:dev"],
    "node scripts/development/operations.mjs run verify.dev",
  );
  assert.equal(
    packageJson.scripts["check:repository-hygiene"],
    "node scripts/development/operations.mjs run release.check-repository-hygiene",
  );
  assert.equal(
    packageJson.scripts["check:batch-workflow-interface"],
    "node scripts/development/operations.mjs run release.check-batch-workflow-interface",
  );
  assert.equal(packageJson.scripts["batch:plan"], "node scripts/batch/operations.mjs plan");
  assert.equal(packageJson.scripts["batch:run"], "node scripts/batch/operations.mjs run --execute");
  assert.equal(
    packageJson.scripts["infra:status"],
    "node scripts/development/operations.mjs run foundation.status",
  );
  assert.equal(packageJson.scripts["check:delivery-contract"], undefined);
  assert.equal(packageJson.scripts["check:repository-structure"], undefined);
  assert.equal(packageJson.scripts["check:api-runtime-boundary"], undefined);
  assert.equal(packageJson.scripts["deploy:api:cf"], undefined);
});

test("local Supabase enables native TOTP enrollment and verification for the staff MFA journey", async () => {
  const config = await readFile(path.join(repoRoot, "infra", "supabase", "config.toml"), "utf8");
  const totp = config.match(/^\[auth\.mfa\.totp\]\s*\n([^[]*)/m)?.[1];
  assert.ok(totp, "Supabase TOTP settings must be explicitly configured");
  assert.match(totp, /^enroll_enabled\s*=\s*true\s*$/m);
  assert.match(totp, /^verify_enabled\s*=\s*true\s*$/m);
});

test("the release scope installs workspace dependencies, because its tests load cloudflare.config.ts", () => {
  // A workflow-only pull request plans only the release scope (#572).
  assert.equal(developmentPlanOutputs(createPlanForScopes(["release"])).requires_node_modules, "true");
});

test("Python-only scopes still install workspace dependencies for documentation checks", () => {
  // tools/panda-data changes plan curation and data only. verify:dev still imports `ignore`.
  const outputs = developmentPlanOutputs(createPlanForScopes(["curation", "data"]));
  assert.equal(outputs.run_checks, "true");
  assert.equal(outputs.requires_node_modules, "true");
  assert.equal(outputs.requires_python, "true");
  assert.equal(outputs.requires_uv, "true");
  assert.equal(developmentPlanOutputs(createPlanForScopes([])).requires_node_modules, "false");
});

test("formatSchemaSnapshot strips undeclared public extension ACL noise while preserving user functions and grants", () => {
  const raw = [
    'CREATE SCHEMA IF NOT EXISTS "identity";\r',
    '\r',
    '\r',
    '\r',
    'CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger" AS $$ BEGIN RETURN NEW; END; $$ LANGUAGE plpgsql;\r',
    'REVOKE ALL ON FUNCTION "public"."set_updated_at"() FROM PUBLIC;\r',
    'GRANT ALL ON FUNCTION "public"."st_area"("geom" "public"."geometry") TO "anon";\r',
    'REVOKE ALL ON FUNCTION "public"."postgis_version"() FROM PUBLIC;\r',
    'GRANT ALL ON FUNCTION "identity"."auth_email_status"("requested_account_id" "uuid") TO "zhipanda_app";\r',
    '\r',
  ].join("\n");

  const formatted = formatSchemaSnapshot(raw);
  assert.doesNotMatch(formatted, /\r/u);
  assert.doesNotMatch(formatted, /\n{3,}/u);
  assert.doesNotMatch(formatted, /st_area|postgis_version/u);
  assert.match(formatted, /CREATE OR REPLACE FUNCTION "public"\."set_updated_at"/u);
  assert.match(formatted, /REVOKE ALL ON FUNCTION "public"\."set_updated_at"/u);
  assert.match(formatted, /GRANT ALL ON FUNCTION "identity"\."auth_email_status"/u);
});
