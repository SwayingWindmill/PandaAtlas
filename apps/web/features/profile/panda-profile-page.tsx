/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import type { Route } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { StructuredDataScript } from "@/components/structured-data-script";
import { DoubtMark, type Doubt } from "@/components/ui/doubt-mark";
import page from "@/components/ui/full-page.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { PandaIcon } from "@/components/ui/panda-icon";
import { PublicPandaActivity } from "@/features/feed/public-panda-activity";
import type { ActivityPageData } from "@/features/feed/types";
import { HOME_PICKS } from "@/features/home/home-picks";
import { MyPandaButton } from "@/features/my-panda/my-panda-button";
import { PandaToday } from "@/features/my-panda/panda-today";
import { ProfileVisitRecorder } from "@/features/preferences/profile-visit-recorder";
import { familyStoriesForPanda, localizedEditorial } from "@/features/public-experiences/stories";
import type { PublicLocale } from "@/lib/locales";

import { PandaFavoriteControl } from "./panda-favorite-control";
import type { BirthDetails, DatePrecision, LifeMoment, PandaProfile, ProfilePhoto, ProfilePlace, Relative } from "./panda-profile";
import styles from "./panda-profile-page.module.css";
import { PandaSeenControl } from "./panda-seen-control";
import { buildPandaStructuredData } from "./panda-structured-data";

const copy = {
  zh: {
    sex: { female: "雌性", male: "雄性", unknown: null },
    livesAt: (place: string) => `住在${place}`,
    lastSeenAt: (place: string) => `最近的记录里住在${place}`,
    livesIn: (country: string) => `在${country}，具体住处暂无记录`,
    noHome: "住在哪里暂无记录",
    meaning: (text: string) => `名字的意思是“${text}”`,
    nicknames: (names: string[]) => `也叫${names.join("、")}`,
    photo: (name: string, number: number) => `${name}的照片 ${number}`,
    credit: (name: string) => `摄影 ${name}`,
    source: "看原图出处",
    noPhoto: (name: string) => `还没有${name}的照片`,
    family: (name: string) => `${name}的一家`,
    tree: "看完整家谱",
    relation: {
      father: "爸爸", mother: "妈妈", twin: "双胞胎",
      "elder-brother": "哥哥", "elder-sister": "姐姐", "younger-brother": "弟弟", "younger-sister": "妹妹",
      brother: "兄弟", sister: "姐妹", sibling: "兄弟姐妹",
      son: "儿子", daughter: "女儿", child: "孩子",
      "fathers-father": "爷爷", "fathers-mother": "奶奶", "mothers-father": "外公", "mothers-mother": "外婆",
    },
    life: (name: string) => `${name}的一生`,
    lifeSoFar: (name: string) => `${name}的经历`,
    moment: {
      birth: (place: string | null) => (place ? `在${place}出生` : "出生"),
      moved: (place: string | null) => `搬到${place}`,
      left: (place: string | null) => `离开${place}`,
      naming: () => "有了名字",
      debut: (place: string | null) => (place ? `在${place}第一次和大家见面` : "第一次和大家见面"),
      death: () => "离世",
      lives: (place: string | null) => `住在${place}`,
    },
    now: "现在",
    stillHere: "现在还住在这里",
    place: "看看这个地方",
    bornAtTime: (time: string) => `当地时间 ${time} 出生`,
    weight: (grams: number, about: boolean) => `体重${about ? "约" : ""} ${grams} 克`,
    length: (cm: number, about: boolean) => `身长${about ? "约" : ""} ${cm} 厘米`,
    photos: "更多照片",
    birthday: "还有谁在这天生日？",
    openBirthday: "看这一天",
    sources: (count: number) => `资料来自 ${count} 处`,
    checked: (date: string) => `最近一次核对：${date}`,
  },
  en: {
    sex: { female: "Female", male: "Male", unknown: null },
    livesAt: (place: string) => `Lives at ${place}`,
    lastSeenAt: (place: string) => `Last recorded at ${place}`,
    livesIn: (country: string) => `In ${country}; the exact home is not on record`,
    noHome: "Its home is not on record",
    meaning: (text: string) => `The name means "${text}"`,
    nicknames: (names: string[]) => `Also called ${names.join(", ")}`,
    photo: (name: string, number: number) => `Photo ${number} of ${name}`,
    credit: (name: string) => `Photo: ${name}`,
    source: "Where this photo is from",
    noPhoto: (name: string) => `No photo of ${name} yet`,
    family: (name: string) => `${name}’s family`,
    tree: "See the whole family tree",
    relation: {
      father: "Father", mother: "Mother", twin: "Twin",
      "elder-brother": "Older brother", "elder-sister": "Older sister", "younger-brother": "Younger brother", "younger-sister": "Younger sister",
      brother: "Brother", sister: "Sister", sibling: "Sibling",
      son: "Son", daughter: "Daughter", child: "Cub",
      "fathers-father": "Father's father", "fathers-mother": "Father's mother", "mothers-father": "Mother's father", "mothers-mother": "Mother's mother",
    },
    life: (name: string) => `${name}’s life`,
    lifeSoFar: (name: string) => `${name}’s life so far`,
    moment: {
      birth: (place: string | null) => (place ? `Born at ${place}` : "Born"),
      moved: (place: string | null) => `Moved to ${place}`,
      left: (place: string | null) => `Left ${place}`,
      naming: () => "Got a name",
      debut: (place: string | null) => (place ? `Met the public for the first time at ${place}` : "Met the public for the first time"),
      death: () => "Died",
      lives: (place: string | null) => `Lives at ${place}`,
    },
    now: "Now",
    stillHere: "Still lives here",
    place: "See this place",
    bornAtTime: (time: string) => `Born at ${time} local time`,
    weight: (grams: number, about: boolean) => `Weighed ${about ? "about " : ""}${grams} g`,
    length: (cm: number, about: boolean) => `${about ? "About " : ""}${cm} cm long`,
    photos: "More photos",
    birthday: "Who else has this birthday?",
    openBirthday: "See this day",
    sources: (count: number) => `From ${count} ${count === 1 ? "source" : "sources"}`,
    checked: (date: string) => `Last checked: ${date}`,
  },
} as const;

type Copy = (typeof copy)[PublicLocale];

function dateLabel(date: string, precision: DatePrecision, locale: PublicLocale, withYear = true): string {
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en", {
    year: withYear ? "numeric" : undefined,
    month: precision === "year" ? undefined : "long",
    day: precision === "day" ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(`${date.padEnd(10, "-01")}T00:00:00Z`));
}

function PlaceLink({ place, locale, t }: { place: ProfilePlace | null; locale: PublicLocale; t: Copy }) {
  return place?.slug ? <Link href={`/${locale}/places/${place.slug}` as Route} className={styles.placeLink}>{t.place}</Link> : null;
}

function Credit({ photo, t }: { photo: ProfilePhoto; t: Copy }) {
  if (!photo.credit && !photo.sourceUrl) return null;
  return (
    <figcaption>
      {photo.credit ? t.credit(photo.credit) : null}
      {photo.sourceUrl ? <a href={photo.sourceUrl} target="_blank" rel="noreferrer">{t.source}</a> : null}
    </figcaption>
  );
}

function Family({ relatives, locale, t }: { relatives: Relative[]; locale: PublicLocale; t: Copy }) {
  return (
    <ul className={styles.family} data-testid="panda-family">
      {relatives.map((relative) => (
        <li key={relative.slug}>
          <Link href={`/${locale}/pandas/${relative.slug}` as Route}>
            {relative.photo
              ? <PandaFace src={relative.photo} focus={HOME_PICKS.find((pick) => pick.slug === relative.slug && !pick.photoId)?.focus ?? null} className={styles.face} />
              : <span className={`${styles.face} ${styles.noFace}`}><ZhiPandaMark className="w-3/5" /></span>}
            <b>{relative.name}</b>
            <span>{t.relation[relative.relation]}</span>
          </Link>
          <DoubtMark doubt={relative.doubt} locale={locale} />
        </li>
      ))}
    </ul>
  );
}

function birthLine(birth: BirthDetails, locale: PublicLocale, t: Copy): string {
  return [
    birth.time ? t.bornAtTime(birth.time) : null,
    birth.weightGrams === null ? null : t.weight(birth.weightGrams, birth.approximate),
    birth.lengthCm === null ? null : t.length(birth.lengthCm, birth.approximate),
  ].filter(Boolean).join(locale === "zh" ? "，" : ". ");
}

function Life({ moments, birth, locale, t }: { moments: LifeMoment[]; birth: BirthDetails | null; locale: PublicLocale; t: Copy }) {
  return (
    <ol className={styles.life} data-testid="panda-life">
      {moments.map((moment, index) => {
        const year = moment.date?.slice(0, 4) ?? null;
        const yearShown = year !== null && moments[index - 1]?.date?.slice(0, 4) === year;
        return (
          <li key={moment.id}>
            <p className={styles.year} aria-hidden={yearShown || undefined}>{yearShown ? null : year ?? t.now}</p>
            <div>
              <h3>{t.moment[moment.kind](moment.place?.name ?? null)}<DoubtMark doubt={moment.doubt} locale={locale} /></h3>
              {moment.date && moment.precision !== "year" ? (
                <p><time dateTime={moment.date}>{dateLabel(moment.date, moment.precision, locale, false)}</time></p>
              ) : null}
              {moment.kind === "birth" && birth ? <p>{birthLine(birth, locale, t)}<DoubtMark doubt={birth.doubt} locale={locale} /></p> : null}
              {moment.current && moment.kind !== "lives" ? <p>{t.stillHere}</p> : null}
              {moment.kind !== "left" ? <PlaceLink place={moment.place} locale={locale} t={t} /> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function PandaProfilePage({ locale, profile, activity, activityUnavailable }: {
  locale: PublicLocale;
  profile: PandaProfile;
  activity?: ActivityPageData;
  activityUnavailable: boolean;
}) {
  const t = copy[locale];
  const { name } = profile;
  const pick = HOME_PICKS.find((item) => item.slug === profile.slug);
  const cover = profile.photos.find((photo) => photo.id === pick?.photoId) ?? profile.photos[0] ?? null;
  const morePhotos = profile.photos.filter((photo) => photo !== cover);
  const focus = pick && cover && (!pick.photoId || cover.id === pick.photoId) ? pick.focus : null;
  const home = profile.home;
  const stories = familyStoriesForPanda(profile.id);
  const stop = locale === "zh" ? "。" : ". ";
  const homeLine = profile.status === "unknown" ? home && t.lastSeenAt(home.name)
    : profile.status === "deceased" ? null
    : !home ? t.noHome : home.countryOnly ? t.livesIn(home.name) : t.livesAt(home.name);
  // Each sentence keeps its own mark: a settled home says nothing about the sex.
  const lines: Array<[string | null, Doubt]> = [
    [t.sex[profile.sex], profile.sexDoubt],
    [homeLine, home?.doubt ?? null],
    [profile.nicknames.length ? t.nicknames(profile.nicknames) : null, null],
    [profile.nameMeaning && t.meaning(profile.nameMeaning.text), profile.nameMeaning?.doubt ?? null],
  ];
  const nameLanguage = locale === "en" && !/[a-z]/iu.test(name) ? "zh-CN" : undefined;

  return (
    <>
      <StructuredDataScript
        testId="panda-structured-data"
        data={buildPandaStructuredData({
          locale,
          stableId: profile.id,
          canonicalSlug: profile.slug,
          displayName: name,
          alternateNames: profile.alsoWritten,
          coverImageUrl: cover?.src ?? null,
        })}
      />
      <ProfileVisitRecorder stableId={profile.id} slug={profile.slug} />
      <main id="main-content" lang={locale === "zh" ? "zh-CN" : "en"} className={page.page} data-testid="panda-profile">
        <section
          className={styles.hero}
          style={pick ? { "--ground": pick.ground } as CSSProperties : undefined}
          aria-labelledby="panda-name"
        >
          <figure className={styles.heroPhoto} data-testid="panda-photo">
            {cover ? (
              <>
                <img
                  src={cover.src}
                  alt={t.photo(name, 1)}
                  fetchPriority="high"
                  decoding="async"
                  style={focus ? { objectPosition: `${focus.x}% ${focus.y}%` } : undefined}
                />
                <Credit photo={cover} t={t} />
              </>
            ) : (
              <div className={styles.noPhoto}><ZhiPandaMark className="w-40" /><p>{t.noPhoto(name)}</p></div>
            )}
          </figure>
          <div className={styles.heroBody}>
            <h1 id="panda-name" lang={nameLanguage} data-long={name.length > 4 ? "" : undefined}>{name}</h1>
            {profile.alsoWritten.length ? <p className={styles.alsoWritten}>{profile.alsoWritten.map((item) => <span key={item}>{item}</span>)}</p> : null}
            <p className={styles.line}>
              {lines.map(([line, doubt]) => (line ? <span key={line}>{line}<DoubtMark doubt={doubt} locale={locale} />{stop}</span> : null))}
            </p>
            <PandaToday
              locale={locale}
              status={profile.status}
              statusDoubt={profile.statusDoubt}
              birthDate={profile.birthDate}
              deathDate={profile.deathDate}
              timeZone={home?.timeZone ?? null}
            />
            <div className={styles.actions}>
              {profile.status === "alive" ? (
                <MyPandaButton
                  locale={locale}
                  panda={{ slug: profile.slug, nameZh: profile.nameZh, nameEn: profile.nameEn, photo: cover?.src ?? null, focus }}
                />
              ) : null}
              <PandaFavoriteControl stableId={profile.id} slug={profile.slug} name={name} locale={locale} />
              <PandaSeenControl stableId={profile.id} slug={profile.slug} name={name} locale={locale} />
            </div>
          </div>
        </section>

        {profile.relatives.length || stories.length ? (
          <section className={`${styles.section} ${styles.split}`} aria-labelledby="panda-family-title">
            <div>
              <h2 id="panda-family-title">{t.family(name)}</h2>
              {profile.inFamilyTree ? (
                <Link href={`/${locale}/families?view=lineage&focus=${profile.slug}` as Route} className={page.solid}>{t.tree}</Link>
              ) : null}
              {stories.map((story) => (
                <Link key={story.id} href={`/${locale}/families/${story.slug}` as Route} className={styles.story}>
                  {localizedEditorial(story.localized_content, locale).title}
                </Link>
              ))}
            </div>
            {profile.relatives.length ? <Family relatives={profile.relatives} locale={locale} t={t} /> : null}
          </section>
        ) : null}

        {profile.life.length > 1 || (profile.life.length && profile.birth) ? (
          <section className={`${styles.section} ${styles.split} ${styles.mist}`} aria-labelledby="panda-life-title">
            <h2 id="panda-life-title">{profile.status === "deceased" ? t.life(name) : t.lifeSoFar(name)}</h2>
            <Life moments={profile.life} birth={profile.birth} locale={locale} t={t} />
          </section>
        ) : null}

        {morePhotos.length ? (
          <section className={styles.section} aria-labelledby="panda-photos-title">
            <h2 id="panda-photos-title">{t.photos}</h2>
            <div className={styles.photos} data-testid="panda-photos">
              {morePhotos.map((photo, index) => (
                <figure key={photo.id}>
                  <img src={photo.src} alt={t.photo(name, index + 2)} loading="lazy" decoding="async" />
                  <Credit photo={photo} t={t} />
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {activityUnavailable || activity?.items.length ? (
          <div className={styles.section}>
            <PublicPandaActivity
              locale={locale}
              slug={profile.slug}
              activity={activity}
              unavailable={activityUnavailable}
            />
          </div>
        ) : null}

        {profile.sources.length ? (
          <section className={styles.sources}>
            <details>
              <summary>{t.sources(profile.sources.length)}</summary>
              <ul>
                {profile.sources.map((source) => (
                  <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a> {source.publisher}</li>
                ))}
              </ul>
            </details>
            {profile.checkedOn ? <p>{t.checked(dateLabel(profile.checkedOn, "day", locale))}</p> : null}
          </section>
        ) : null}

        {profile.birthDate ? (
          <section className={styles.birthday} aria-labelledby="panda-birthday-title">
            <p className={styles.birthdayDate} aria-hidden="true">{dateLabel(profile.birthDate, "day", locale, false)}</p>
            <div>
              <h2 id="panda-birthday-title">{t.birthday}</h2>
              <Link href={`/${locale}/birthdays#${profile.birthDate.slice(5)}` as Route} className={page.solid}><PandaIcon name="cake" />{t.openBirthday}</Link>
            </div>
          </section>
        ) : null}
      </main>
    </>
  );
}
