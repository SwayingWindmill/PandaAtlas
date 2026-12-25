/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import {
  HOME_PICKS,
  RELATION_WORDS,
  type BirthDetails,
  type LifeMoment,
  type PandaProfile,
  type ProfilePhoto,
  type ProfilePlace,
  type Relative,
  birthLine,
  dateLabel,
  identityLines,
  momentTitle,
} from "@zhipanda/my-panda";
import type { Route } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { StructuredDataScript } from "@/components/structured-data-script";
import { DoubtMark } from "@/components/ui/doubt-mark";
import page from "@/components/ui/full-page.module.css";
import { FaceGrid, FaceItem } from "@/components/ui/face-grid";
import { PandaIcon } from "@/components/ui/panda-icon";
import { PublicPandaActivity } from "@/features/feed/public-panda-activity";
import type { ActivityPageData } from "@/features/feed/types";
import { MyPandaButton } from "@/features/my-panda/my-panda-button";
import { PandaToday } from "@/features/my-panda/panda-today";
import { ProfileVisitRecorder } from "@/features/preferences/profile-visit-recorder";
import { familyStoriesForPanda, localizedEditorial } from "@/features/public-experiences/stories";
import type { PublicLocale } from "@/lib/locales";

import { PandaFavoriteControl } from "./panda-favorite-control";
import styles from "./panda-profile-page.module.css";
import { PandaSeenControl } from "./panda-seen-control";
import { buildPandaStructuredData } from "./panda-structured-data";

const copy = {
  zh: {
    photo: (name: string, number: number) => `${name}的照片 ${number}`,
    credit: (name: string) => `照片来自 ${name}`,
    source: "看原图出处",
    noPhoto: (name: string) => `还没有${name}的照片`,
    family: (name: string) => `${name}的一家`,
    tree: "看完整家谱",
    life: (name: string) => `${name}的一生`,
    lifeSoFar: (name: string) => `${name}的经历`,
    now: "现在",
    stillHere: "现在还住在这里",
    place: "看看这个地方",
    photos: "更多照片",
    birthday: "还有谁在这天生日？",
    openBirthday: "看这一天",
    sources: (count: number) => `资料来自 ${count} 处`,
    checked: (date: string) => `最近一次核对：${date}`,
  },
  en: {
    photo: (name: string, number: number) => `Photo ${number} of ${name}`,
    credit: (name: string) => `Photo: ${name}`,
    source: "Where this photo is from",
    noPhoto: (name: string) => `No photo of ${name} yet`,
    family: (name: string) => `${name}’s family`,
    tree: "See the whole family tree",
    life: (name: string) => `${name}’s life`,
    lifeSoFar: (name: string) => `${name}’s life so far`,
    now: "Now",
    stillHere: "Still lives here",
    place: "See this place",
    photos: "More photos",
    birthday: "Who else has this birthday?",
    openBirthday: "See this day",
    sources: (count: number) => `From ${count} ${count === 1 ? "source" : "sources"}`,
    checked: (date: string) => `Last checked: ${date}`,
  },
} as const;

type Copy = (typeof copy)[PublicLocale];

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

function Family({ relatives, locale }: { relatives: Relative[]; locale: PublicLocale }) {
  return (
    <FaceGrid testId="panda-family">
      {relatives.map((relative) => (
        <FaceItem
          key={relative.slug}
          href={`/${locale}/pandas/${relative.slug}`}
          name={relative.name}
          photo={relative.photo}
          focus={HOME_PICKS.find((pick) => pick.slug === relative.slug && !pick.photoId)?.focus ?? null}
          note={RELATION_WORDS[locale][relative.relation]}
        >
          <DoubtMark doubt={relative.doubt} locale={locale} />
        </FaceItem>
      ))}
    </FaceGrid>
  );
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
              <h3>{momentTitle(moment, locale)}<DoubtMark doubt={moment.doubt} locale={locale} /></h3>
              {moment.date && moment.precision !== "year" ? (
                <p><time dateTime={moment.date}>{dateLabel(moment.date, moment.precision, locale, false)}</time></p>
              ) : null}
              {moment.kind === "birth" && birth ? <p>{birthLine(birth, locale)}<DoubtMark doubt={birth.doubt} locale={locale} /></p> : null}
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
      <ProfileVisitRecorder pandaId={profile.id} />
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
              {identityLines(profile, locale).map(({ text, doubt }) => <span key={text}>{text}<DoubtMark doubt={doubt} locale={locale} />{stop}</span>)}
            </p>
            <PandaToday
              locale={locale}
              status={profile.status}
              statusDoubt={profile.statusDoubt}
              birthDate={profile.birthDate}
              birthDoubt={profile.birthDoubt}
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
            {profile.relatives.length ? <Family relatives={profile.relatives} locale={locale} /> : null}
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

        {profile.birthDate && !profile.birthDoubt ? (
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
