import "server-only";

import { primaryName, pandaSex, pandaStatus, textFact, BIRTH_DATE_FIELD_KEYS } from "@zhipanda/my-panda";
import { connectFamily } from "@zhipanda/my-panda/family";
import { namesToFindBy } from "@zhipanda/my-panda/find";
import { faceFocus, photoGround, portraitFocus } from "@zhipanda/my-panda/photos";
import { placeWords } from "@zhipanda/my-panda/places";

import { loadIndexFaces } from "@/features/panda-index/load-index-faces";
import { creditIn, HEROES } from "@/features/portraits/heroes";
import type { PublicLocale } from "@/lib/locales";
import { requirePublicCollection, settlePublicRead } from "@/lib/server/public-read";
import { createServerV2Client } from "@/lib/server/v2-api";

import type { FindIndex, FindPanda } from "./find-index";
import { smallFaceName } from "./small-face";
import { SMALL_FACES } from "./small-faces";

/** About what the large picture is on a computer and on a phone, width over height. */
const TALL = 0.875;
const WIDE = 1.2;

/** Every published panda and every place one of them lives at, with what the search shows of them. */
export async function loadFindIndexFromApi(locale: PublicLocale): Promise<FindIndex> {
  const client = createServerV2Client();
  const [pandasRead, placesRead, lineageRead] = await Promise.all([
    settlePublicRead(client.GET("/api/v2/pandas")),
    settlePublicRead(client.GET("/api/v2/places")),
    settlePublicRead(client.GET("/api/v2/lineage")),
  ]);
  const records = requirePublicCollection(pandasRead).items;
  const faces = await loadIndexFaces(records.map((panda) => ({ id: panda.pandaId, slug: panda.canonicalSlug })));
  const other = locale === "zh" ? "en" : "zh";

  const pandas = records.map((record) => {
    const slug = record.canonicalSlug;
    const name = primaryName(record, locale) ?? primaryName(record, other) ?? slug;
    const status = pandaStatus(record);
    const face = faces.get(record.pandaId);
    const photo = face?.photo ?? null;
    const focus = face?.focus ?? (photo ? faceFocus(slug, photo) : null);
    const small = photo && smallFaceName(photo, focus);
    const hero = HEROES[slug];
    // Commercial use of Pandapia photos is not confirmed yet (issue #961), so none is shown large.
    const tall = photo && !hero && !/pandapia/iu.test(face?.credit ?? "") ? portraitFocus(slug, photo, TALL) : null;
    const wide = tall && portraitFocus(slug, photo!, WIDE);
    // A coarse location is only a country, so nobody can be said to live "there".
    const home = status === "alive" && record.currentPlace && record.currentPlace.placeType !== "coarse_location" ? record.currentPlace.slug : null;
    return {
      id: record.pandaId,
      slug,
      name,
      ...namesToFindBy(record, name, locale),
      sex: pandaSex(record),
      born: textFact(record, BIRTH_DATE_FIELD_KEYS),
      status,
      home,
      known: (status === "alive" ? 8 : status === "unknown" ? 3 : 0) + (hero ? 6 : 0) + (home ? 3 : 0) + (tall ? 2 : 0),
      photo,
      focus,
      face: small && SMALL_FACES.has(small) ? `/faces/small/${small}.webp` : null,
      ground: hero?.ground ?? (photo ? photoGround(photo) : null),
      credit: hero ? creditIn(hero.by, locale) : face?.credit ?? null,
      cutout: Boolean(hero),
      large: tall && wide ? { tall, wide } : null,
    };
  }).sort((left, right) => right.known - left.known);

  const members = connectFamily(pandas, requirePublicCollection(lineageRead).items);
  const memberOf = new Map(members.map((member) => [member.slug, member]));
  const at = new Map(pandas.map((panda, index) => [panda.slug, index]));
  // The links count within the family tree; here they count within all pandas.
  const linkOf = (link: FindPanda["father"]) => link && { at: at.get(members[link.at]!.slug)!, sure: link.sure };
  const homes = new Set(pandas.flatMap((panda) => panda.home ?? []));

  return {
    pandas: pandas.map((panda): FindPanda => {
      const member = memberOf.get(panda.slug);
      return { ...panda, sex: member?.sex ?? panda.sex, father: linkOf(member?.father ?? null), mother: linkOf(member?.mother ?? null) };
    }),
    places: requirePublicCollection(placesRead).items.filter((place) => homes.has(place.slug)).map((place) => {
      const published = (locale === "zh" ? place.nameZh ?? place.nameEn : place.nameEn ?? place.nameZh) ?? place.slug;
      const words = placeWords(place.slug, published, locale);
      const names = [words.mark, published, place.nameZh, place.nameEn, placeWords(place.slug, published, other).mark];
      return { slug: place.slug, name: words.name, names: [...new Set(names.flatMap((name) => name ?? []))] };
    }),
  };
}
