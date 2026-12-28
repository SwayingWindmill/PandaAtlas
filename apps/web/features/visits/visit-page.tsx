/* eslint-disable @next/next/no-img-element -- licensed panda photos are served from the public media origin. */

import type { Route } from "next";
import Link from "next/link";

import page from "@/components/ui/full-page.module.css";
import section from "@/components/ui/page-section.module.css";
import { PandaFace } from "@/components/ui/panda-face";
import { heroStyles, PandaHero, type HeroPicture } from "@/components/ui/panda-hero";
import { PandaIcon, type PandaIconName } from "@/components/ui/panda-icon";
import type { InstitutionFacilityItem, VisitTipTopic } from "@/features/institutions/institution-page-view-model";
import { HEROES, heroCredit } from "@/features/portraits/heroes";
import type { PublicLocale } from "@/lib/locales";

import type { Visit } from "./load-visit";
import { VisitBeen } from "./visit-been";
import { visitCopy, type VisitCopy } from "./visit-copy";
import { VisitDay } from "./visit-day";
import { DoorLine, RestLine, WantButton } from "./visit-now";
import { VisitWall } from "./visit-wall";
import { VisitRoutes, VisitTaxi } from "./visit-way";
import styles from "./visit-page.module.css";

const KNOWN_TOPICS: ReadonlyArray<{ topic: VisitTipTopic; icon: PandaIconName }> = [{ topic: "best_time", icon: "eating" }, { topic: "finding_pandas", icon: "find" }, { topic: "good_to_know", icon: "eye" }];
/** Around China people open a map with Amap; it takes the same coordinates once it knows where they are from. */
const AMAP_COUNTRIES = new Set(["中国", "China"]);

function mapHref({ position, name }: InstitutionFacilityItem, country: string | null): string | null {
  if (!position) return null;
  const { latitude, longitude } = position;
  return country && AMAP_COUNTRIES.has(country)
    ? `https://uri.amap.com/marker?position=${longitude},${latitude}&name=${encodeURIComponent(name)}&coordinate=wgs84`
    : `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

/** The first sentence stands out when there is more after it. "David M. Rubenstein" does not end one. */
function TipText({ text }: { text: string }) {
  const [, first, rest] = /^(.{2,60}?(?:。|(?<![A-Z])\.(?=\s)))\s*(.+)$/su.exec(text) ?? [];
  return first ? <><b>{first.replace(/[。.]$/u, "")}</b><p>{rest}</p></> : <p>{text}</p>;
}

/** One icon for all there is to say about one thing. */
function Notes({ icon, tips }: { icon: PandaIconName; tips: ReadonlyArray<{ text: string }> }) {
  return tips.length ? (
    <li>
      <PandaIcon name={icon} className={styles.tipIcon} />
      <div>{tips.map((tip) => <TipText key={tip.text} text={tip.text} />)}</div>
    </li>
  ) : null;
}

function hrefTitle(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname.replace(/^www\./u, "") : url;
}

function Others({ visit, t, locale }: { visit: Visit; t: VisitCopy; locale: PublicLocale }) {
  return (
    <ul className={styles.others}>
      {visit.others.map((place) => (
        <li key={place.slug}>
          <Link href={`/${locale}/places/${place.slug}` as Route}>
            {place.photo
              ? <img src={place.photo.photo} alt="" loading="lazy" decoding="async" style={place.photo.focus ? { objectPosition: `${place.photo.focus.x}% ${place.photo.focus.y}%` } : undefined} />
              : <PandaFace src={null} focus={null} className={styles.noPhoto} />}
            <b>{place.name}</b>
            <span>{t.away(t.count(place.count), place.kilometres)}</span>
            {place.photo?.credit ? <small>{t.credit(place.photo.credit)}</small> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function VisitPage({ locale, visit, path }: { locale: PublicLocale; visit: Visit; path: string }) {
  const t = visitCopy[locale];
  const { view, facility, residents, hero, photo } = visit;
  const picture: HeroPicture | null = hero
    ? { kind: "cutout", slug: hero.slug, ground: HEROES[hero.slug]!.ground }
    : photo ? { kind: "photo", src: photo.photo, focus: photo.focus, ground: "#2b3134" } : null;
  const shown = hero ?? photo;
  const by = hero ? heroCredit(hero.slug, locale) : photo?.credit;
  const basic = (key: InstitutionFacilityItem["basics"][number]["key"]) => facility?.basics.find((item) => item.key === key)?.value ?? null;
  const [address, openingHours, admission, pandaArea] = [basic("address"), basic("openingHours"), basic("admission"), basic("pandaArea")];
  const tips = facility?.tips ?? [];
  const ways = facility?.routes.length ? [] : tips.filter((tip) => tip.topic === "getting_there");
  const known = tips.filter((tip) => tip.topic !== "getting_there");
  const hasWay = Boolean(facility && (address || facility.routes.length || ways.length || facility.taxis.length));
  // The big word is the full name, and there are no hours: all there is to say is that nobody lives here.
  const onlyNobody = Boolean(facility && !facility.hours && !residents.length && facility.name === visit.word);
  const map = facility ? mapHref(facility, view.country) : null;
  // One link for each site is enough to check by.
  const sources = new Map([...(facility?.sourceUrls ?? []), ...view.profileSourceUrls].reverse().map((url) => [hrefTitle(url), url]));
  const checkedOn = facility?.verifiedOn ?? view.profileVerifiedOn;

  return (
    <main id="main-content" className={page.page}>
      <PandaHero picture={picture} word={visit.word} credit={shown ? <>{t.inPhoto(shown.name)}{by ? t.credit(by) : null}</> : null}>
        <p className={heroStyles.lead}>
          {facility ? <DoorLine hours={facility.hours} timeZone={facility.timeZone} otherwise={residents.length ? t.invite(visit.name) : onlyNobody ? t.nobody : facility.name} locale={locale} /> : view.name}
        </p>
        {onlyNobody ? null : facility ? (
          <p>
            {facility.name === visit.word || !residents.length ? null : <>{facility.name}{locale === "zh" ? "。" : ". "}</>}
            {residents.length ? t.here(residents.slice(0, 2).map((panda) => panda.name), residents.length) : t.nobody}
          </p>
        ) : <p>{t.bases(view.name, view.facilities.length)}</p>}
        <div className={heroStyles.acts}>
          {facility ? <WantButton place={{ slug: facility.slug, ...visit.names }} locale={locale} /> : null}
          {hasWay ? <a href="#visit-way" className={page.quiet}><PandaIcon name="pin" />{t.way}</a> : null}
          {view.liveCamUrl ? <a href={view.liveCamUrl} rel="noopener" className={page.quiet}><PandaIcon name="eye" />{t.cam}</a> : null}
        </div>
      </PandaHero>

      {facility ? null : <section className={section.section}><Others visit={visit} t={t} locale={locale} /></section>}

      {facility && (facility.hours || openingHours || admission || pandaArea || known.length) ? (
        <section id="institution-visit" className={section.section} aria-labelledby="visit-when" data-testid="institution-visit-guide">
          <h2 id="visit-when">{t.when}</h2>
          {facility.hours && facility.timeZone ? (
            <>
              <p className={section.lede}>{t.whenLede}{locale === "zh" ? null : " "}<RestLine hours={facility.hours} timeZone={facility.timeZone} locale={locale} /></p>
              <VisitDay hours={facility.hours} timeZone={facility.timeZone} locale={locale} />
            </>
          ) : null}
          {openingHours ? <p className={facility.hours ? section.lede : styles.hours}>{openingHours}</p> : null}
          {admission || pandaArea || known.length ? (
            <ul className={styles.tips}>
              {admission ? <Notes icon="ticket" tips={[{ text: admission }]} /> : null}
              {pandaArea ? <Notes icon="pin" tips={[{ text: residents.length ? t.area(pandaArea) : pandaArea }]} /> : null}
              {KNOWN_TOPICS.map(({ topic, icon }) => <Notes key={topic} icon={icon} tips={tips.filter((tip) => tip.topic === topic)} />)}
            </ul>
          ) : null}
        </section>
      ) : null}

      {residents.length && facility ? (
        <section className={`${section.section} ${section.mist}`} aria-labelledby="visit-who">
          <VisitWall pandas={residents} locale={locale} />
          {visit.news.map((news) => (
            <div key={news.id} className={styles.news}>
              <span className={styles.newsFaces}>{news.pandas.map((panda) => <PandaFace key={panda.slug} src={panda.photo} focus={panda.focus} lazy className={styles.newsFace} />)}</span>
              <p lang={news.inChinese ? "zh-CN" : undefined}><b>{t.about(news.pandas.map((panda) => panda.name), news.title)}</b>{t.on(news.on)}{news.line}</p>
              <Link href={`/${locale}/news` as Route} className={page.quiet}>{t.allNews}</Link>
            </div>
          ))}
        </section>
      ) : null}

      {hasWay && facility ? (
        <section id="visit-way" className={`${section.section} ${section.ink} ${styles.way}`} aria-labelledby="visit-way-title">
          <h2 id="visit-way-title">{t.toHere}</h2>
          {facility.routes.length ? <VisitRoutes routes={facility.routes} locale={locale} /> : null}
          {ways.length ? <ul className={styles.tips}><Notes icon="train" tips={ways} /></ul> : null}
          {facility.taxis.length ? <VisitTaxi taxis={facility.taxis} locale={locale} /> : null}
          {address ? (
            <p className={styles.address}>
              <span>{address}</span>
              {map ? <a href={map} rel="noopener" className={page.quiet}><PandaIcon name="pin" />{t.map}</a> : null}
              {view.websiteUrl ? <a href={view.websiteUrl} rel="noopener" className={page.quiet}>{t.site}</a> : null}
            </p>
          ) : null}
        </section>
      ) : null}

      {facility ? <VisitBeen placeId={facility.placeId} path={path} name={visit.name} locale={locale} /> : null}

      {facility && visit.others.length ? (
        <section className={section.section} aria-labelledby="visit-more">
          <h2 id="visit-more">{t.more}</h2>
          <Others visit={visit} t={t} locale={locale} />
        </section>
      ) : null}

      {facility && view.formerResidents.length ? (
        <section className={`${section.section} ${section.mist}`} aria-labelledby="visit-former">
          <h2 id="visit-former">{t.former(view.formerResidents.length)}</h2>
          <ul className={styles.former}>
            {view.formerResidents.map((panda) => (
              <li key={panda.id}><Link href={`/${locale}/pandas/${panda.slug}` as Route}>{panda.name}</Link>{panda.stay ? <small>{panda.stay}</small> : null}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className={section.foot}>
        {view.summary ? <p>{view.summary}</p> : null}
        <p>
          {checkedOn ? t.checked(checkedOn) : null}
          {sources.size ? <> {t.sources}{locale === "zh" ? "：" : ": "}{[...sources].reverse().map(([title, url], index) => <span key={title}>{index ? (locale === "zh" ? "、" : ", ") : null}<a href={url} rel="noopener" className="pa-inline-link">{title}</a></span>)}{locale === "zh" ? "。" : "."}</> : null}
        </p>
      </div>
    </main>
  );
}
