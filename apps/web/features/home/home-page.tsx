import type { Route } from "next";
import Link from "next/link";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { PublicLocale } from "@/lib/locales";

import { BirthdayRing } from "./birthday-ring";
import { FaceQuiz } from "./face-quiz";
import type { HomeViewModel } from "./home-view-model";
import { MyPandaHero } from "./my-panda-hero";
import { NowLine } from "./now-line";
import styles from "./home-page.module.css";

const copy = {
  zh: {
    find: (total: number) => `${total} 只熊猫，你想找谁？`,
    searchLabel: "搜索熊猫",
    searchPlaceholder: "输入熊猫的名字",
    search: "搜索",
    all: "全部熊猫",
  },
  en: {
    find: (total: number) => `${total} pandas. Who are you looking for?`,
    searchLabel: "Search pandas",
    searchPlaceholder: "Type a panda's name",
    search: "Search",
    all: "All pandas",
  },
} as const;

export function HomePage({ locale, model }: { locale: PublicLocale; model: HomeViewModel }) {
  const t = copy[locale];
  return (
    <div className={`${page.page} ${styles.page}`}>
      <MyPandaHero locale={locale} picks={model.picks} pickOfTheDay={model.pickOfTheDay} />
      <NowLine locale={locale} pandas={model.picks} />
      <FaceQuiz locale={locale} />
      <BirthdayRing locale={locale} birthdays={model.birthdays} />
      <section className={styles.find} aria-labelledby="home-find">
        <h2 id="home-find">{t.find(model.totalPublished)}</h2>
        <form action={`/${locale}/pandas`} method="get" role="search" className={styles.search}>
          <label htmlFor="home-search" className="sr-only">{t.searchLabel}</label>
          <input id="home-search" name="q" type="search" placeholder={t.searchPlaceholder} autoComplete="off" />
          <button type="submit"><PandaIcon name="find" />{t.search}</button>
        </form>
        <ul className={styles.names}>
          {model.names.map((panda) => (
            <li key={panda.slug}><Link href={`/${locale}/pandas/${panda.slug}` as Route}>{panda.name}</Link></li>
          ))}
        </ul>
        <Link href={`/${locale}/pandas` as Route} className={page.solid}>{t.all}</Link>
      </section>
    </div>
  );
}
