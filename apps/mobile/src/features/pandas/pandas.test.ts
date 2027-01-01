import { afterEach, describe, expect, it, vi } from "vitest";

import { loadPandaIndex, toPandaListItem } from "@/features/pandas/pandas";
import { queryClient } from "@/lib/query-client";

const publicApi = vi.hoisted(() => ({ GET: vi.fn() }));

vi.mock("@/lib/api", () => ({
  api: publicApi,
}));

afterEach(() => {
  queryClient.clear();
  vi.resetAllMocks();
});

describe("loadPandaIndex", () => {
  it("builds the panda index from /api/v2/pandas alone without separate residency or place requests", async () => {
    publicApi.GET.mockResolvedValueOnce({
      data: {
        items: [
          {
            pandaId: "p-1",
            canonicalSlug: "bao-li",
            legacySlugs: ["baoli"],
            names: [
              { languageTag: "zh-Hans", nameKind: "official", value: "宝力", isPrimary: true },
              { languageTag: "en", nameKind: "official", value: "Bao Li", isPrimary: true },
            ],
            facts: [
              {
                fieldKey: "sex",
                value: "male",
                status: "confirmed",
                lastVerifiedOn: "2026-10-28",
                conclusionVersion: 1,
              },
              {
                fieldKey: "birth_date",
                value: "2021-08-04",
                status: "confirmed",
                lastVerifiedOn: "2026-10-28",
                conclusionVersion: 1,
              },
            ],
            currentPlace: {
              placeId: "pl-dc",
              slug: "smithsonian-national-zoo",
              placeType: "facility",
              nameZh: "史密森国家动物园",
              countryCode: "US",
              region: "Washington, DC",
            },
            hasFullBleedCover: true,
          },
          {
            pandaId: "p-2",
            canonicalSlug: "fu-bao",
            legacySlugs: [],
            names: [{ languageTag: "zh-Hans", nameKind: "official", value: "福宝", isPrimary: true }],
            facts: [],
          },
        ],
      },
    });

    const items = await loadPandaIndex();

    expect(publicApi.GET).toHaveBeenCalledTimes(1);
    expect(publicApi.GET).toHaveBeenCalledWith("/api/v2/pandas");
    expect(items).toHaveLength(2);
    expect(items.find((item) => item.id === "p-1")).toMatchObject({
      id: "p-1",
      slug: "bao-li",
      name: "宝力",
      sex: "male",
      birthDate: "2021-08-04",
      deceased: false,
      place: "史密森国家动物园",
      placeId: "pl-dc",
      hasFullBleedCover: true,
    });
    expect(items.find((item) => item.id === "p-1")).toMatchObject({ latin: "Bao Li", nicknames: [], also: [] });
    expect(items.find((item) => item.id === "p-2")?.hasFullBleedCover).toBe(false);
    expect(items.find((item) => item.id === "p-2")?.placeId).toBeNull();
  });
});

describe("studbook parsing", () => {
  const withFacts = (
    slug: string,
    zhName: string,
    facts: Parameters<typeof toPandaListItem>[0]["facts"],
  ) =>
    toPandaListItem({
      pandaId: slug,
      canonicalSlug: slug,
      legacySlugs: [],
      names: [{ languageTag: "zh-Hans", nameKind: "official", value: zhName, isPrimary: true }],
      facts,
    } as Parameters<typeof toPandaListItem>[0]);

  it("parses studbook numbers from canonical and local keys while skipping disputed or empty values", () => {
    const heHua = withFacts("he-hua", "和花", [
      { fieldKey: "studbook_number", value: 1237, status: "confirmed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
    ]);
    const localOnly = withFacts("bao-mei", "宝妹", [
      { fieldKey: "studbook_number", value: "999", status: "disputed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
      { fieldKey: "local.studbook_number", value: "#1186", status: "provisional", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
    ]);
    const intlFallback = withFacts("lun-lun", "伦伦", [
      { fieldKey: "international_studbook_number", value: " 453 ", status: "confirmed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
    ]);
    const localIntlFallback = withFacts("mei-lun", "美伦", [
      { fieldKey: "local.international_studbook_number", value: "828", status: "confirmed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
    ]);
    const none = withFacts("no-studbook", "无谱系", [
      { fieldKey: "studbook_number", value: "", status: "confirmed", lastVerifiedOn: "2026-10-28", conclusionVersion: 1 },
    ]);

    expect(heHua.studbookNumber).toBe("#1237");
    expect(localOnly.studbookNumber).toBe("#1186");
    expect(intlFallback.studbookNumber).toBe("#453");
    expect(localIntlFallback.studbookNumber).toBe("#828");
    expect(none.studbookNumber).toBeNull();
  });
});
