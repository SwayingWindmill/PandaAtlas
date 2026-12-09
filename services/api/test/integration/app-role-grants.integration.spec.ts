import { Kysely, PostgresDialect, sql } from "kysely";
import { readFileSync } from "node:fs";
import pg from "pg";
import { afterAll, describe, expect, it } from "vitest";
import { apiSourceFiles, DATABASE_URL } from "./api-source.js";

type Privilege = "select" | "insert" | "update" | "delete" | "execute";

// Statements the API source issues against "schema.relation", through Kysely or raw SQL.
const ACCESS_PATTERNS: Array<[RegExp, Privilege]> = [
  [/\.(?:selectFrom|innerJoin|leftJoin|rightJoin|fullJoin)\(\s*"([a-z_]+\.[a-z_]+)/gu, "select"],
  [/\.insertInto\(\s*"([a-z_]+\.[a-z_]+)/gu, "insert"],
  [/\.updateTable\(\s*"([a-z_]+\.[a-z_]+)/gu, "update"],
  [/\.deleteFrom\(\s*"([a-z_]+\.[a-z_]+)/gu, "delete"],
  [/\b(?:from|join)\s+([a-z_]+\.[a-z_]+)\b(?!\s*\()/giu, "select"],
  [/\binsert\s+into\s+([a-z_]+\.[a-z_]+)/giu, "insert"],
  [/\bupdate\s+([a-z_]+\.[a-z_]+)\s+set\b/giu, "update"],
  [/\bdelete\s+from\s+([a-z_]+\.[a-z_]+)/giu, "delete"],
  // Schema-qualified calls; TypeScript calls such as database.transaction( resolve to no function.
  [/\b([a-z_]+\.[a-z_]+)\(/gu, "execute"],
];

// Batch entry points (src/*-command.ts) run only in the protected batch job, which connects as the
// schema owner rather than the application role.
const BATCH_ENTRY = /[\\/]src[\\/][a-z-]+-command\.ts$/u;
// The e2e fixture server (src/e2e-fixture-server.ts, src/e2e-fixture/) runs only locally and on CI against local
// Supabase as postgres; production never imports it, so its SQL needs no application-role grant.
const E2E_FIXTURE = /[\\/]src[\\/]e2e-fixture(?:-server\.ts$|[\\/])/u;

function requiredAccess(): string[] {
  const access = new Set<string>();
  for (const file of apiSourceFiles().filter((file) => !BATCH_ENTRY.test(file) && !E2E_FIXTURE.test(file))) {
    const source = readFileSync(file, "utf8");
    for (const [pattern, privilege] of ACCESS_PATTERNS) {
      for (const match of source.matchAll(pattern)) access.add(`${privilege} ${match[1]!.toLowerCase()}`);
    }
  }
  return [...access].sort();
}

const database = new Kysely<unknown>({ dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: DATABASE_URL }) }) });

afterAll(async () => {
  await database.destroy();
});

describe("application role grants", () => {
  // Integration tests connect as postgres, so a migration that forgets a grant passes every other
  // suite and fails only in production (#547, #571).
  it("grants the application role every table and function privilege the API source uses", async () => {
    const access = requiredAccess().map((entry) => {
      const [privilege, relation] = entry.split(" ") as [Privilege, string];
      return { entry, privilege, relation };
    });
    expect(access.length).toBeGreaterThan(100);

    const result = await sql<{ entry: string; granted: boolean }>`
      with required as (
        select * from jsonb_to_recordset(${JSON.stringify(access)}::jsonb)
          as required(entry text, privilege text, relation text)
      )
      select required.entry,
        has_schema_privilege('zhipanda_app', c.relnamespace, 'usage')
          and has_table_privilege('zhipanda_app', c.oid, required.privilege) as granted
      from required join pg_class c on c.oid = to_regclass(required.relation)
      where required.privilege <> 'execute'
      union all
      select required.entry,
        has_schema_privilege('zhipanda_app', p.pronamespace, 'usage')
          and has_function_privilege('zhipanda_app', p.oid, 'execute') as granted
      from required join pg_proc p on p.oid = to_regproc(required.relation)
      where required.privilege = 'execute'
      order by 1
    `.execute(database);

    const missing = result.rows.filter((row) => !row.granted).map((row) => row.entry);
    expect(missing).toEqual([]);
  });

  it("grants anon, authenticated, and public zero privileges on legacy public compatibility tables", async () => {
    const tables = [
      "public.distribution_cells",
      "public.distribution_snapshots",
      "public.habitats",
      "public.sightings",
    ];
    const tableGrants = await sql<{ role_name: string; relation: string; granted: boolean }>`
      select role_name, relation,
        has_table_privilege(
          role_name,
          to_regclass(relation),
          'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'
        ) as granted
      from unnest(array['anon', 'authenticated', 'public']) as role_name
      cross join unnest(${tables}::text[]) as relation
    `.execute(database);

    const leakedTableGrants = tableGrants.rows.filter((row) => row.granted);
    expect(leakedTableGrants).toEqual([]);

    const sequenceGrants = await sql<{ role_name: string; granted: boolean }>`
      select role_name,
        has_sequence_privilege(
          role_name,
          to_regclass('public.distribution_cells_id_seq'),
          'USAGE, SELECT, UPDATE'
        ) as granted
      from unnest(array['anon', 'authenticated', 'public']) as role_name
    `.execute(database);

    const leakedSeqGrants = sequenceGrants.rows.filter((row) => row.granted);
    expect(leakedSeqGrants).toEqual([]);
  });
});
