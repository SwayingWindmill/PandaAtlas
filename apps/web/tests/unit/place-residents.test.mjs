import assert from "node:assert/strict";
import module from "node:module";
import test from "node:test";

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith("@/")) return nextResolve(specifier, context);
    return { url: new URL(`../../${specifier.slice(2)}.ts`, import.meta.url).href, shortCircuit: true };
  },
});

const { buildCorePandas, pandaIdsForPlace } = await import("../../features/public-content/public-v2-hydration.ts");
const { buildInstitutionPageViewModel } = await import("../../features/institutions/institution-page-view-model.ts");
const { buildPlacePageViewModel } = await import("../../features/places/place-page-view-model.ts");

test("a panda that lives here since an unknown day is on the page of the place and of its institution", () => {
  const place = { placeId: "zoo", slug: "zoo", placeType: "facility", nameZh: "重庆动物园", nameEn: "Chongqing Zoo", countryCode: "CN" };
  const core = {
    release: { id: "r", version: "1", publishedAt: "2026-08-01T00:00:00Z", checksum: "c" },
    pandas: [{ pandaId: "p", canonicalSlug: "chen-chen", legacySlugs: [], names: [{ languageTag: "zh-Hans", nameKind: "official", value: "辰辰", isPrimary: true }], facts: [] }],
    places: [place],
    residencies: [{ residencyId: "s", pandaId: "p", placeId: "zoo", residencyType: "primary", startPrecision: "unknown", status: "confirmed", sourceIds: [] }],
    events: [],
    lineage: [],
  };
  const pandas = buildCorePandas(core, pandaIdsForPlace(core, "zoo"));

  const institution = buildInstitutionPageViewModel({ institution: { institutionId: "i", slug: "zoo", nameZh: "重庆动物园", countryCode: "CN" }, places: [place], pandas }, "zh");
  assert.deepEqual(institution.residents.map(({ name, stay }) => ({ name, stay })), [{ name: "辰辰", stay: null }]);
  assert.deepEqual(institution.formerResidents, []);

  const page = JSON.stringify(buildPlacePageViewModel({
    data: { place: { id: "zoo", names: [{ language: "zh-CN", value: "重庆动物园" }], facility_ids: ["zoo"], source_ids: [], revision_summaries: [] }, institutions: [], pandas },
    release: { id: "r" },
    sources: [],
  }, "zh"));
  assert.match(page, /"name":"辰辰","href":"\/zh\/pandas\/chen-chen","detail":"当前"/);
});
