import type { Doubt } from "@/components/ui/doubt-mark";
import type { PublicAtlasDataset } from "@/features/public-content/public-release";
import type { PandaCoverMedia } from "@/features/public-content/public-v2";
import type { PhotoFocus } from "@/lib/my-panda/my-panda-store";
import { fullDate, placeTimeZone } from "@/lib/my-panda/panda-day";
import type { PublicLocale } from "@/lib/locales";
import type { PandaDetail, PandaStatus, PublicFacilitySummary } from "@/lib/types";

/** What the home page and /api/my-panda know about one panda. */
export interface PandaCard {
  id: string;
  slug: string;
  name: string;
  nameZh: string;
  nameEn: string;
  href: string;
  /** Only a panda published as alive has a "today": its age, next birthday and local time. */
  status: PandaStatus;
  /** Only /api/my-panda reads the panda's own record, so only it can tell. */
  statusDoubt?: Doubt;
  birthDate: string | null;
  placeSlug: string | null;
  placeName: string | null;
  /** Where it was last written down to live, as a sentence, when no home is published. Only /api/my-panda can tell. */
  lastRecordLine?: string | null;
  /** The word in front of the local time: a city for curated picks, otherwise the place itself. */
  city: string | null;
  timeZone: string | null;
  /** Other living pandas born on the same day of the year. */
  birthdayMates: Array<{ slug: string; name: string }>;
  photo: PandaCoverMedia | null;
  focus: PhotoFocus | null;
  ground: string | null;
}

export function pandaName(panda: Pick<PandaDetail, "name_zh" | "name_en">, locale: PublicLocale): string {
  return locale === "zh" ? panda.name_zh : panda.name_en ?? panda.name_zh;
}

function facilityName(facility: PublicFacilitySummary, locale: PublicLocale): string | null {
  const inLocale = facility.names.find((name) => name.language.startsWith(locale));
  return (inLocale ?? facility.names[0])?.value ?? null;
}

export function buildPandaCard(
  panda: PandaDetail,
  dataset: Pick<PublicAtlasDataset, "pandas" | "facilities">,
  locale: PublicLocale,
): PandaCard {
  // A coarse location is only a country or region, so it names no place to live in.
  const facility = dataset.facilities.find((item) =>
    item.id === panda.current_place?.facility_id && item.facility_type !== "coarse_location");
  const birthDate = fullDate(panda.birth_date);
  const placeName = facility ? facilityName(facility, locale) : null;

  return {
    id: panda.id,
    slug: panda.slug,
    name: pandaName(panda, locale),
    nameZh: panda.name_zh,
    nameEn: panda.name_en ?? panda.name_zh,
    href: `/${locale}/pandas/${panda.slug}`,
    status: panda.status,
    birthDate,
    placeSlug: facility?.canonical_slug ?? null,
    placeName,
    city: placeName,
    timeZone: facility ? placeTimeZone(facility.country_code, facility.longitude) : null,
    birthdayMates: birthDate
      ? dataset.pandas
        .filter((other) => other.id !== panda.id
          && other.status === "alive"
          && fullDate(other.birth_date)?.slice(5) === birthDate.slice(5))
        .slice(0, 3)
        .map((other) => ({ slug: other.slug, name: pandaName(other, locale) }))
      : [],
    photo: null,
    focus: null,
    ground: null,
  };
}
