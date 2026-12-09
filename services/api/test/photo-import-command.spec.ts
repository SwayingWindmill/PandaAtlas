import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { encodeWebp, parsePhotoLedger, photoAssetId, renderPhotoImportReport } from "../src/photo-import-command.js";

const photo = {
  pandaSlug: "ya-lun",
  sourceUrl: "https://commons.wikimedia.org/wiki/File:Ya_Lun_at_Zoo_Atlanta.jpg",
  assetUrl: "https://upload.wikimedia.org/wikipedia/commons/1/1a/Ya_Lun_at_Zoo_Atlanta.jpg",
  author: "O01326",
  credit: "O01326 / Wikimedia Commons",
  licenseId: "CC-BY-SA-4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  commercialUse: true,
  checkedOn: "2026-12-09",
  identityEvidence: "Commons description names Ya Lun at Zoo Atlanta.",
  altZh: "雅伦",
  altEn: "Ya Lun",
};

describe("media.import-photos ledger", () => {
  it("accepts the shipped ledger", () => {
    const raw: unknown = JSON.parse(
      readFileSync(new URL("../../../data/curation/panda-enrichment/photos.json", import.meta.url), "utf8"),
    );
    expect(parsePhotoLedger(raw).photos.length).toBeGreaterThan(0);
  });

  it("refuses licences that do not allow reuse and commercial-use flags that do not match", () => {
    expect(() => parsePhotoLedger({ version: "v", photos: [{ ...photo, licenseId: "CC-BY-ND-4.0" }] })).toThrow(/accepted licence/);
    expect(() =>
      parsePhotoLedger({
        version: "v",
        photos: [{ ...photo, licenseId: "CC-BY-NC-4.0", licenseUrl: "https://creativecommons.org/licenses/by-nc/4.0/" }],
      }),
    ).toThrow(/commercialUse must be false/);
  });

  it("only downloads originals from Wikimedia over https", () => {
    expect(() => parsePhotoLedger({ version: "v", photos: [{ ...photo, assetUrl: "https://example.org/x.jpg" }] })).toThrow(
      /upload\.wikimedia\.org/,
    );
    expect(() =>
      parsePhotoLedger({ version: "v", photos: [{ ...photo, assetUrl: photo.assetUrl.replace("https:", "http:") }] }),
    ).toThrow(/https/);
  });

  it("derives one stable asset id per source page", () => {
    const id = photoAssetId(photo.sourceUrl);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(photoAssetId(photo.sourceUrl)).toBe(id);
    expect(photoAssetId(`${photo.sourceUrl}x`)).not.toBe(id);
  });

  it("encodes a WebP whose long edge is at most 1200 px and never upscales", async () => {
    const large = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#808080" } }).jpeg().toBuffer();
    const small = await sharp({ create: { width: 640, height: 480, channels: 3, background: "#808080" } }).png().toBuffer();
    expect(await sharp(await encodeWebp(large)).metadata()).toMatchObject({ format: "webp", width: 1200, height: 800 });
    expect(await sharp(await encodeWebp(small)).metadata()).toMatchObject({ format: "webp", width: 640, height: 480 });
  });

  it("reports what a run changed and the release step that follows", () => {
    const markdown = renderPhotoImportReport({
      version: "2026.12.09.1",
      photos: 2,
      assetsCreated: 1,
      assetsExisting: 1,
      linksCreated: 1,
      linksExisting: 1,
      pandas: [{ slug: "ya-lun", added: 1 }],
    });
    expect(markdown).toContain("| ya-lun | 1 |");
    expect(markdown).toContain("release.publish");
  });
});
