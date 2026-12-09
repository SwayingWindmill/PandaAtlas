import { Kysely, PostgresDialect, sql } from "kysely";
import pg from "pg";
import sharp from "sharp";
import { afterAll, describe, expect, it } from "vitest";
import { importPhotos, MEDIA_BUCKET, parsePhotoLedger, photoAssetId } from "../../src/photo-import-command.js";
import type { Database } from "../../src/platform/database/database.types.js";
import { DATABASE_URL } from "./api-source.js";

const database = new Kysely<Database>({ dialect: new PostgresDialect({ pool: new pg.Pool({ connectionString: DATABASE_URL }) }) });

class Rollback extends Error {}

afterAll(async () => {
  await database.destroy();
});

function ledgerPhoto(pandaSlug: string, file: string) {
  return {
    pandaSlug,
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}`,
    assetUrl: `https://upload.wikimedia.org/wikipedia/commons/0/00/${file}`,
    author: "Tester",
    credit: "Tester / Wikimedia Commons",
    licenseId: "CC-BY-4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    commercialUse: true,
    checkedOn: "2026-12-09",
    identityEvidence: "The caption names the panda.",
    altZh: "测试照片",
    altEn: "Test photo",
  };
}

describe("media.import-photos", () => {
  it("imports each photo once with its licence, links group photos to every panda, and changes nothing on a second run", async () => {
    const image = (background: string) =>
      sharp({ create: { width: 1600, height: 900, channels: 3, background } }).jpeg().toBuffer();
    const originals = new Map([
      ["Solo.jpg", await image("#204060")],
      ["Group.jpg", await image("#604020")],
      ["Group-copy.jpg", await image("#604020")],
    ]);
    const fetched: string[] = [];
    const uploaded = new Map<string, number>();
    const deps = {
      fetchOriginal: (url: string) => {
        fetched.push(url);
        return Promise.resolve(new Uint8Array(originals.get(url.split("/").at(-1)!)!));
      },
      storage: {
        put: (key: string, body: Buffer) => {
          uploaded.set(key, body.byteLength);
          return Promise.resolve();
        },
      },
    };

    await expect(
      database.transaction().execute(async (trx) => {
        const pandaIds = new Map<string, string>();
        for (const slug of ["photo-import-a", "photo-import-b"]) {
          const inserted = await sql<{ panda_id: string }>`insert into panda.pandas default values returning panda_id`.execute(trx);
          pandaIds.set(slug, inserted.rows[0]!.panda_id);
          await trx.insertInto("panda.slugs").values({ panda_id: inserted.rows[0]!.panda_id, slug, slug_kind: "canonical" }).execute();
        }
        const ledger = parsePhotoLedger({
          version: "2026.12.09.1",
          photos: [
            ledgerPhoto("photo-import-a", "Solo.jpg"),
            ledgerPhoto("photo-import-a", "Group.jpg"),
            ledgerPhoto("photo-import-b", "Group.jpg"),
            ledgerPhoto("photo-import-b", "Group-copy.jpg"),
          ],
        });

        const first = await importPhotos(trx, ledger, deps);
        expect(first).toMatchObject({ assetsCreated: 2, linksCreated: 3, linksExisting: 1 });
        expect(fetched).toHaveLength(3);
        expect(uploaded.size).toBe(2);
        expect([...uploaded.keys()].every((key) => /^pandas\/photos\/[0-9a-f]{64}\.webp$/.test(key))).toBe(true);

        const asset = await trx
          .selectFrom("media.assets")
          .selectAll()
          .where("asset_id", "=", photoAssetId(ledger.photos[0]!.sourceUrl))
          .executeTakeFirstOrThrow();
        expect(asset).toMatchObject({
          storage_bucket: MEDIA_BUCKET,
          media_type: "image/webp",
          license: "CC-BY-4.0",
          creator: "Tester",
          attribution_text: "Tester / Wikimedia Commons",
          rights_status: "cleared",
          eligibility_status: "eligible",
        });
        expect(asset.metadata).toMatchObject({
          sourceUrl: ledger.photos[0]!.sourceUrl,
          licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
          commercialUse: true,
          checkedOn: "2026-12-09",
          identityEvidence: "The caption names the panda.",
        });

        const links = await trx
          .selectFrom("media.panda_assets")
          .select(["panda_id", "usage_role", "display_order"])
          .where("panda_id", "in", [...pandaIds.values()])
          .orderBy("display_order")
          .execute();
        expect(links.filter((link) => link.panda_id === pandaIds.get("photo-import-a")).map((link) => link.usage_role)).toEqual([
          "cover",
          "gallery",
        ]);
        expect(links.filter((link) => link.panda_id === pandaIds.get("photo-import-b")).map((link) => link.usage_role)).toEqual(["cover"]);

        const second = await importPhotos(trx, ledger, deps);
        expect(second).toMatchObject({ assetsCreated: 0, linksCreated: 0, linksExisting: 4, pandas: [] });
        expect(uploaded.size).toBe(2);
        throw new Rollback();
      }),
    ).rejects.toBeInstanceOf(Rollback);
  });

  it("refuses a ledger that names a panda the database does not have", async () => {
    const ledger = parsePhotoLedger({ version: "v", photos: [ledgerPhoto("photo-import-missing", "X.jpg")] });
    const deps = { fetchOriginal: () => Promise.resolve(new Uint8Array()), storage: { put: () => Promise.resolve() } };
    await expect(importPhotos(database, ledger, deps)).rejects.toThrow(/photo-import-missing/);
  });
});
