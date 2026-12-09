import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { Kysely } from "kysely";
import { createHash } from "node:crypto";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { assertVerifiedDatabase } from "./batch-database.js";
import { ConfigModule } from "./platform/config/config.module.js";
import { DatabaseModule } from "./platform/database/database.module.js";
import { DatabaseService } from "./platform/database/database.service.js";
import type { Database } from "./platform/database/database.types.js";

// Entry point of the media.import-photos batch adapter (contracts/batch-operations.v1.json):
//   BATCH_MANIFEST_PATH=data/curation/panda-enrichment/photos.json node services/api/dist/photo-import-command.js
// Each ledger photo becomes one 1200 px WebP in the HOME_MEDIA bucket under pandas/photos/<sha256>.webp and one
// media.assets row carrying its licence, linked to the panda. Asset ids derive from the source page, so a second
// run finds every photo already imported and changes nothing. Publish a release afterwards to show the photos.

export const LEDGER_PATH = "data/curation/panda-enrichment/photos.json";
export const MEDIA_BUCKET = "panda-atlas-media";
const REPORT_DIRECTORY = ".batch-work/photos";
const MAX_ORIGINAL_BYTES = 64 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 120_000;
const MAX_INPUT_PIXELS = 80_000_000;
const LONG_EDGE = 1200;
const ASSET_ID_NAMESPACE = "pandaatlas:media:photo-ledger:";
const SOURCE_HOST = "commons.wikimedia.org";
const ASSET_HOST = "upload.wikimedia.org";

// Mirrors scripts/curation/validate_panda_photos.py, which CI runs on every ledger change.
const LICENSES: Record<string, { url: string; commercialUse: boolean }> = {
  "CC0-1.0": { url: "https://creativecommons.org/publicdomain/zero/1.0/", commercialUse: true },
  "PDM-1.0": { url: "https://creativecommons.org/publicdomain/mark/1.0/", commercialUse: true },
  "PD-user": { url: "https://commons.wikimedia.org/wiki/Template:PD-user", commercialUse: true },
  "CC-BY-2.0": { url: "https://creativecommons.org/licenses/by/2.0/", commercialUse: true },
  "CC-BY-2.5": { url: "https://creativecommons.org/licenses/by/2.5/", commercialUse: true },
  "CC-BY-3.0": { url: "https://creativecommons.org/licenses/by/3.0/", commercialUse: true },
  "CC-BY-4.0": { url: "https://creativecommons.org/licenses/by/4.0/", commercialUse: true },
  "CC-BY-SA-2.0": { url: "https://creativecommons.org/licenses/by-sa/2.0/", commercialUse: true },
  "CC-BY-SA-2.5": { url: "https://creativecommons.org/licenses/by-sa/2.5/", commercialUse: true },
  "CC-BY-SA-3.0": { url: "https://creativecommons.org/licenses/by-sa/3.0/", commercialUse: true },
  "CC-BY-SA-4.0": { url: "https://creativecommons.org/licenses/by-sa/4.0/", commercialUse: true },
  "CC-BY-NC-2.0": { url: "https://creativecommons.org/licenses/by-nc/2.0/", commercialUse: false },
  "CC-BY-NC-4.0": { url: "https://creativecommons.org/licenses/by-nc/4.0/", commercialUse: false },
  "CC-BY-NC-SA-2.0": { url: "https://creativecommons.org/licenses/by-nc-sa/2.0/", commercialUse: false },
  "CC-BY-NC-SA-4.0": { url: "https://creativecommons.org/licenses/by-nc-sa/4.0/", commercialUse: false },
};

export interface LedgerPhoto {
  pandaSlug: string;
  sourceUrl: string;
  assetUrl: string;
  author: string;
  credit: string;
  licenseId: string;
  licenseUrl: string;
  commercialUse: boolean;
  checkedOn: string;
  identityEvidence: string;
  altZh: string;
  altEn: string;
}

export interface PhotoLedger {
  version: string;
  photos: LedgerPhoto[];
}

export interface PhotoStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
}

export interface PhotoImportDeps {
  fetchOriginal(url: string): Promise<Uint8Array>;
  storage: PhotoStorage;
}

export interface PhotoImportReport {
  version: string;
  photos: number;
  assetsCreated: number;
  assetsExisting: number;
  linksCreated: number;
  linksExisting: number;
  pandas: Array<{ slug: string; added: number }>;
}

function text(value: unknown, at: string): string {
  if (typeof value !== "string" || value.trim() === "") throw new Error(`${at} must be a non-empty string.`);
  return value;
}

function httpsOn(value: unknown, host: string, at: string): string {
  const url = new URL(text(value, at));
  if (url.protocol !== "https:" || url.hostname !== host) throw new Error(`${at} must be an https URL on ${host}.`);
  return url.toString();
}

export function parsePhotoLedger(raw: unknown): PhotoLedger {
  const document = raw as { version?: unknown; photos?: unknown } | null;
  const version = text(document?.version, "version");
  if (!Array.isArray(document?.photos)) throw new Error("photos must be a list.");
  const photos = document.photos.map((entry: unknown, index): LedgerPhoto => {
    const at = `photos[${index}]`;
    const photo = (entry ?? {}) as Record<string, unknown>;
    const licenseId = text(photo.licenseId, `${at}.licenseId`);
    const license = LICENSES[licenseId];
    if (!license) throw new Error(`${at}.licenseId ${licenseId} is not an accepted licence.`);
    if (photo.licenseUrl !== license.url) throw new Error(`${at}.licenseUrl must be ${license.url}.`);
    if (photo.commercialUse !== license.commercialUse) {
      throw new Error(`${at}.commercialUse must be ${license.commercialUse} for ${licenseId}.`);
    }
    return {
      pandaSlug: text(photo.pandaSlug, `${at}.pandaSlug`),
      sourceUrl: httpsOn(photo.sourceUrl, SOURCE_HOST, `${at}.sourceUrl`),
      assetUrl: httpsOn(photo.assetUrl, ASSET_HOST, `${at}.assetUrl`),
      author: text(photo.author, `${at}.author`),
      credit: text(photo.credit, `${at}.credit`),
      licenseId,
      licenseUrl: license.url,
      commercialUse: license.commercialUse,
      checkedOn: text(photo.checkedOn, `${at}.checkedOn`),
      identityEvidence: text(photo.identityEvidence, `${at}.identityEvidence`),
      altZh: text(photo.altZh, `${at}.altZh`),
      altEn: text(photo.altEn, `${at}.altEn`),
    };
  });
  return { version, photos };
}

// A name-based (version 5 style) UUID, so the same source page always maps to the same asset.
export function photoAssetId(sourceUrl: string): string {
  const hex = createHash("sha1").update(ASSET_ID_NAMESPACE + sourceUrl).digest("hex");
  const variant = ((Number.parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(18, 20)}-${hex.slice(20, 32)}`;
}

export async function encodeWebp(original: Uint8Array): Promise<Buffer> {
  if (original.byteLength > MAX_ORIGINAL_BYTES) throw new Error(`original is larger than ${MAX_ORIGINAL_BYTES} bytes.`);
  return sharp(original, { limitInputPixels: MAX_INPUT_PIXELS, animated: false })
    .rotate()
    .resize({ width: LONG_EDGE, height: LONG_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}

async function pandaIdsBySlug(db: Kysely<Database>, slugs: readonly string[]): Promise<Map<string, string>> {
  const rows = await db
    .selectFrom("panda.slugs")
    .select(["slug", "panda_id"])
    .where("slug", "in", [...slugs])
    .where("slug_kind", "=", "canonical")
    .where("valid_to", "is", null)
    .execute();
  const ids = new Map(rows.map((row) => [row.slug, row.panda_id]));
  const missing = slugs.filter((slug) => !ids.has(slug));
  if (missing.length > 0) throw new Error(`Unknown canonical panda slugs in the photo ledger: ${missing.join(", ")}.`);
  return ids;
}

export async function importPhotos(db: Kysely<Database>, ledger: PhotoLedger, deps: PhotoImportDeps): Promise<PhotoImportReport> {
  const pandaIds = await pandaIdsBySlug(db, [...new Set(ledger.photos.map((photo) => photo.pandaSlug))]);
  const bySource = new Map<string, LedgerPhoto>();
  for (const photo of ledger.photos) if (!bySource.has(photo.sourceUrl)) bySource.set(photo.sourceUrl, photo);
  const assetIds = [...bySource.keys()].map(photoAssetId);
  const existing = new Set(
    (await db.selectFrom("media.assets").select("asset_id").where("asset_id", "in", assetIds).execute()).map(
      (row) => row.asset_id,
    ),
  );

  // Uploads come first and are content-addressed, so a failed run leaves at most unreferenced objects that the
  // next run overwrites with the same bytes.
  // Two source pages whose images encode to the same bytes share one object key, which media.assets allows once,
  // so the later page links to the asset already holding that key.
  const assetIdBySource = new Map([...bySource.keys()].map((sourceUrl) => [sourceUrl, photoAssetId(sourceUrl)]));
  const newAssets: Array<{ assetId: string; photo: LedgerPhoto; key: string; sha256: string; bytes: number; originalSha256: string }> = [];
  for (const [sourceUrl, photo] of bySource) {
    if (existing.has(assetIdBySource.get(sourceUrl)!)) continue;
    const original = await deps.fetchOriginal(photo.assetUrl);
    const webp = await encodeWebp(original);
    const sha256 = createHash("sha256").update(webp).digest("hex");
    const key = `pandas/photos/${sha256}.webp`;
    const holder =
      newAssets.find((asset) => asset.key === key)?.assetId ??
      (
        await db
          .selectFrom("media.assets")
          .select("asset_id")
          .where("storage_bucket", "=", MEDIA_BUCKET)
          .where("storage_key", "=", key)
          .where("object_version", "is", null)
          .executeTakeFirst()
      )?.asset_id;
    if (holder) {
      assetIdBySource.set(sourceUrl, holder);
      continue;
    }
    await deps.storage.put(key, webp, "image/webp");
    newAssets.push({
      assetId: assetIdBySource.get(sourceUrl)!,
      photo,
      key,
      sha256,
      bytes: webp.byteLength,
      originalSha256: createHash("sha256").update(original).digest("hex"),
    });
  }

  const inTransaction = <T>(work: (trx: Kysely<Database>) => Promise<T>) =>
    db.isTransaction ? work(db) : db.transaction().execute(work);
  return inTransaction(async (trx) => {
    for (const asset of newAssets) {
      const { photo } = asset;
      await trx
        .insertInto("media.assets")
        .values({
          asset_id: asset.assetId,
          storage_bucket: MEDIA_BUCKET,
          storage_key: asset.key,
          content_sha256: asset.sha256,
          media_type: "image/webp",
          byte_size: asset.bytes,
          title: photo.altEn,
          creator: photo.author,
          license: photo.licenseId,
          attribution_text: photo.credit,
          rights_status: "cleared",
          eligibility_status: "eligible",
          metadata: {
            ledger: LEDGER_PATH,
            sourceUrl: photo.sourceUrl,
            assetUrl: photo.assetUrl,
            licenseUrl: photo.licenseUrl,
            commercialUse: photo.commercialUse,
            checkedOn: photo.checkedOn,
            identityEvidence: photo.identityEvidence,
            altZh: photo.altZh,
            originalSha256: asset.originalSha256,
          },
        })
        .onConflict((conflict) => conflict.column("asset_id").doNothing())
        .execute();
    }

    let linksCreated = 0;
    const added = new Map<string, number>();
    for (const photo of ledger.photos) {
      const pandaId = pandaIds.get(photo.pandaSlug)!;
      const assetId = assetIdBySource.get(photo.sourceUrl)!;
      const links = await trx
        .selectFrom("media.panda_assets")
        .select(["asset_id", "usage_role", "display_order"])
        .where("panda_id", "=", pandaId)
        .execute();
      if (links.some((link) => link.asset_id === assetId)) continue;
      const hasCover = links.some((link) => link.usage_role === "cover");
      await trx
        .insertInto("media.panda_assets")
        .values({
          panda_id: pandaId,
          asset_id: assetId,
          usage_role: hasCover ? "gallery" : "cover",
          display_order: links.reduce((max, link) => Math.max(max, link.display_order + 1), 0),
        })
        .execute();
      linksCreated += 1;
      added.set(photo.pandaSlug, (added.get(photo.pandaSlug) ?? 0) + 1);
    }

    return {
      version: ledger.version,
      photos: ledger.photos.length,
      assetsCreated: newAssets.length,
      assetsExisting: bySource.size - newAssets.length,
      linksCreated,
      linksExisting: ledger.photos.length - linksCreated,
      pandas: [...added].map(([slug, count]) => ({ slug, added: count })).sort((a, b) => a.slug.localeCompare(b.slug)),
    };
  });
}

export function renderPhotoImportReport(report: PhotoImportReport): string {
  return [
    `## Photo ledger ${report.version}`,
    "",
    "| | Count |",
    "|---|---:|",
    `| Ledger photos | ${report.photos} |`,
    `| Assets created | ${report.assetsCreated} |`,
    `| Assets already imported | ${report.assetsExisting} |`,
    `| Panda links created | ${report.linksCreated} |`,
    `| Panda links already present | ${report.linksExisting} |`,
    "",
    ...(report.pandas.length > 0
      ? ["| Panda | Photos added |", "|---|---:|", ...report.pandas.map((row) => `| ${row.slug} | ${row.added} |`), ""]
      : []),
    "Publish a release next (`release.publish`), then sync `apps/web/worker/published-photo-keys.json` from its export.",
    "",
  ].join("\n");
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

async function fetchOriginal(url: string): Promise<Uint8Array> {
  const response = await fetch(url, {
    headers: { "user-agent": "PandaAtlasMediaImport/1.0" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  if (new URL(response.url).hostname !== ASSET_HOST) throw new Error(`${url} redirected off ${ASSET_HOST}.`);
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_ORIGINAL_BYTES) throw new Error(`${url} is larger than ${MAX_ORIGINAL_BYTES} bytes.`);
  return new Uint8Array(await response.arrayBuffer());
}

// Cloudflare's R2 object API, authorised by an API token scoped to object writes on the media bucket.
function r2Storage(accountId: string, token: string): PhotoStorage {
  return {
    async put(key, body, contentType) {
      const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${MEDIA_BUCKET}/objects/${key}`;
      const response = await fetch(url, {
        method: "PUT",
        headers: { authorization: `Bearer ${token}`, "content-type": contentType },
        body: new Uint8Array(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`R2 upload of ${key} answered ${response.status}.`);
    },
  };
}

@Module({ imports: [ConfigModule, DatabaseModule] })
class PhotoImportCommandModule {}

async function main(): Promise<void> {
  const manifestPath = required("BATCH_MANIFEST_PATH").replaceAll("\\", "/").replace(/^\.\//, "");
  if (manifestPath !== LEDGER_PATH) throw new Error(`media.import-photos reads ${LEDGER_PATH}; not ${manifestPath}.`);
  const ledger = parsePhotoLedger(JSON.parse(await readFile(manifestPath, "utf8")));
  const storage = r2Storage(required("CLOUDFLARE_ACCOUNT_ID"), required("R2_MEDIA_WRITE_TOKEN"));
  assertVerifiedDatabase();

  const app = await NestFactory.createApplicationContext(PhotoImportCommandModule, { logger: ["error", "warn"] });
  try {
    const report = await importPhotos(app.get(DatabaseService).db, ledger, { fetchOriginal, storage });
    await mkdir(REPORT_DIRECTORY, { recursive: true });
    await writeFile(path.join(REPORT_DIRECTORY, "report.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    const markdown = renderPhotoImportReport(report);
    console.log(markdown);
    if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown, "utf8");
  } finally {
    await app.close();
  }
}

if (process.argv[1] && path.basename(process.argv[1]).startsWith("photo-import-command")) {
  main().catch((error: unknown) => {
    console.error(`[photos] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
