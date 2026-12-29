import "server-only";

import { placeWords } from "@zhipanda/my-panda/places";
import { type FacePanda, facePandas } from "@zhipanda/my-panda/questions";

import { pandaHomes } from "@/features/panda-index/panda-index";
import { loadV2PublicPandaList, loadV2PublicPlaceList } from "@/features/public-content/public-v2";
import type { PublicLocale } from "@/lib/locales";
import { requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";

/** The pandas one can be asked about. */
export async function loadAskedPandas(locale: PublicLocale): Promise<FacePanda[]> {
  const [{ pandas }, { places }, lineage] = await Promise.all([
    loadV2PublicPandaList(),
    loadV2PublicPlaceList(),
    settlePublicRead(createServerV2Client().GET("/api/v2/lineage")),
  ]);
  const homes = new Map(pandaHomes(pandas, places, locale).flatMap((home) => home.pandas.map((panda) => [panda.id, placeWords(home.slug, home.name, locale).name])));
  const published = pandas.map(({ id, slug, name_zh, name_en, gender, birth_date, status }) => ({
    id, slug, status, sex: gender, birthDate: birth_date, home: homes.get(id) ?? null,
    name: locale === "zh" ? name_zh : name_en ?? name_zh,
  }));
  return facePandas(published.filter((panda) => panda.status === "alive"), published, requirePublicCollection(lineage).items);
}
