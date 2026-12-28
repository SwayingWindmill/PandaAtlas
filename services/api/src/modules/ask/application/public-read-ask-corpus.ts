import { createHash } from "node:crypto";
import type { PublicLearningCatalog } from "../../catalog/application/learning-catalog.js";
import type {
  PublicLineageSummary,
  PublicPandaSummary,
  PublicReadPort,
  PublicResidencySummary,
} from "../../public-read/application/public-read.application.js";
import {
  type AskIndexedDocument,
  type AskPandaFacts,
  type AskSourceLink,
  learningDocuments,
  pandaDocument,
  withContentHash,
} from "./ask-corpus.js";
import type { AskCorpusSource } from "./ask.ports.js";

const CORPUS_FORMAT_VERSION = "v1";

// Only these facts are indexed. The many local.* facts carry curation notes, not answers.
const CORE_FACTS = new Set([
  "sex",
  "birth_date",
  "birth_date_precision",
  "birthplace",
  "life_status",
  "death_date",
  "current_facility",
  "current_coarse_location",
]);
const SHOWN_STATUSES = new Set(["confirmed", "provisional"]);

function primaryName(panda: Pick<PublicPandaSummary, "names">, language: "zh" | "en"): string | null {
  const names = panda.names.filter((name) => (language === "zh" ? name.languageTag.startsWith("zh") : name.languageTag === "en"));
  return (names.find((name) => name.isPrimary) ?? names[0])?.value ?? null;
}

function stringFact(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** Builds the 问问熊猫 corpus through owner ports without cross-schema queries. */
export class PublicReadAskCorpus implements AskCorpusSource {
  public constructor(
    private readonly learning: {
      published(): Promise<PublicLearningCatalog>;
      version?(): Promise<{ version: string; updatedAt: string } | null>;
    },
    private readonly publicRead: Pick<
      PublicReadPort,
      "listPandas" | "listLineage" | "listResidencies" | "listPlaces" | "getDeliverableCorpusSources"
    > &
      Partial<Pick<PublicReadPort, "corpusVersion">>,
  ) {}

  public async sourceVersion(): Promise<string | null> {
    if (this.learning.version === undefined || this.publicRead.corpusVersion === undefined) {
      return null;
    }
    const [learningVersion, publicVersion] = await Promise.all([
      this.learning.version(),
      this.publicRead.corpusVersion(),
    ]);
    const payload = JSON.stringify({
      format: CORPUS_FORMAT_VERSION,
      learning: learningVersion === null ? null : { version: learningVersion.version, updatedAt: learningVersion.updatedAt },
      publicRead:
        publicVersion.kind === "ok"
          ? {
              kind: "ok",
              releaseId: publicVersion.value.release.releaseId,
              version: publicVersion.value.release.version,
              controlsSha256: publicVersion.value.controlsSha256,
            }
          : { kind: publicVersion.kind },
    });
    return createHash("sha256").update(payload).digest("hex");
  }

  public async documents(): Promise<AskIndexedDocument[]> {
    const catalog = await this.learning.published();
    const documents = learningDocuments(catalog);
    documents.push(...(await this.pandaDocuments()));
    return documents.map(withContentHash);
  }

  private async pandaDocuments() {
    const [pandas, lineage, residencies, places, corpus] = await Promise.all([
      this.publicRead.listPandas(),
      this.publicRead.listLineage(),
      this.publicRead.listResidencies(),
      this.publicRead.listPlaces(),
      this.publicRead.getDeliverableCorpusSources(),
    ]);
    // A suspended or missing release leaves no panda passages; the sync then removes them.
    if (
      pandas.kind !== "ok" ||
      lineage.kind !== "ok" ||
      residencies.kind !== "ok" ||
      places.kind !== "ok" ||
      corpus.kind !== "ok"
    ) {
      return [];
    }
    const releaseId = pandas.value.release.releaseId;
    if (
      lineage.value.release.releaseId !== releaseId ||
      residencies.value.release.releaseId !== releaseId ||
      places.value.release.releaseId !== releaseId ||
      corpus.value.release.releaseId !== releaseId
    ) {
      return [];
    }

    const deliverable = new Map(pandas.value.items.map((panda) => [panda.pandaId, panda]));
    const placeById = new Map(places.value.items.map((place) => [place.placeId, place]));
    const evidence = new Map<string, AskSourceLink>(
      corpus.value.evidence
        .filter((source) => /^https?:\/\//u.test(source.url))
        .map((source) => [source.sourceId, { title: source.title, publisher: source.publisher, url: source.url }]),
    );

    const parentsByChildId = new Map<string, PublicLineageSummary[]>();
    const offspringByParentId = new Map<string, PublicLineageSummary[]>();
    for (const item of lineage.value.items) {
      // An answer states parents as facts, so it leaves out the ones no record confirms yet.
      if (item.status !== "confirmed") continue;
      let parents = parentsByChildId.get(item.childId);
      if (parents === undefined) {
        parents = [];
        parentsByChildId.set(item.childId, parents);
      }
      parents.push(item);

      let offspring = offspringByParentId.get(item.parentId);
      if (offspring === undefined) {
        offspring = [];
        offspringByParentId.set(item.parentId, offspring);
      }
      offspring.push(item);
    }

    const residenciesByPandaId = new Map<string, PublicResidencySummary[]>();
    for (const item of residencies.value.items) {
      let homes = residenciesByPandaId.get(item.pandaId);
      if (homes === undefined) {
        homes = [];
        residenciesByPandaId.set(item.pandaId, homes);
      }
      homes.push(item);
    }

    return corpus.value.pandas.flatMap((bundle) => {
      const panda = deliverable.get(bundle.pandaId);
      if (panda === undefined) return [];
      const facts = new Map<string, { value: unknown; status: string }>();
      for (const fact of bundle.facts) {
        if (!CORE_FACTS.has(fact.fieldKey) || !SHOWN_STATUSES.has(fact.status)) continue;
        facts.set(fact.fieldKey, { value: fact.value, status: fact.status });
      }
      const parents = parentsByChildId.get(bundle.pandaId) ?? [];
      const offspring = offspringByParentId.get(bundle.pandaId) ?? [];
      const homes = residenciesByPandaId.get(bundle.pandaId) ?? [];
      const sourceIds = new Set<string>(bundle.evidenceSourceIds);
      for (const item of [...parents, ...offspring]) for (const id of item.sourceIds) sourceIds.add(id);
      for (const item of homes) for (const id of item.sourceIds) sourceIds.add(id);
      const sources = [...sourceIds].flatMap((id) => {
        const source = evidence.get(id);
        return source === undefined ? [] : [source];
      });

      const facts_: AskPandaFacts = {
        slug: panda.canonicalSlug,
        nameZh: primaryName(panda, "zh"),
        nameEn: primaryName(panda, "en"),
        sex: stringFact(facts.get("sex")?.value),
        birthDate: stringFact(facts.get("birth_date")?.value),
        birthDatePrecision: stringFact(facts.get("birth_date_precision")?.value),
        birthplace: stringFact(facts.get("birthplace")?.value),
        lifeStatus: stringFact(facts.get("life_status")?.value),
        deathDate: stringFact(facts.get("death_date")?.value),
        currentFacility: stringFact(facts.get("current_facility")?.value),
        currentLocation: stringFact(facts.get("current_coarse_location")?.value),
        parents: parents.flatMap((item) => {
          const parent = deliverable.get(item.parentId);
          return parent === undefined ? [] : [{ role: item.parentRole, nameZh: primaryName(parent, "zh"), nameEn: primaryName(parent, "en") }];
        }),
        children: offspring.flatMap((item) => {
          const child = deliverable.get(item.childId);
          return child === undefined ? [] : [{ nameZh: primaryName(child, "zh"), nameEn: primaryName(child, "en") }];
        }),
        residencies: homes.flatMap((item) => {
          const place = placeById.get(item.placeId);
          return place === undefined
            ? []
            : [{ placeZh: place.nameZh ?? null, placeEn: place.nameEn ?? null, startOn: item.startOn ?? null, endOn: item.endOn ?? null }];
        }),
        provisional: [...facts.entries()].filter(([, fact]) => fact.status === "provisional").map(([key]) => key),
        sources,
      };
      const document = pandaDocument(facts_);
      return document === null ? [] : [document];
    });
  }
}
