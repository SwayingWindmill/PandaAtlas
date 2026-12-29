import { CHECKED_ON, CHENGDU_CAMERAS } from "@zhipanda/my-panda/live";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import section from "@/components/ui/page-section.module.css";
import type { NamedFace } from "@/features/panda-index/named-faces";
import type { PublicLocale } from "@/lib/locales";

import { LiveClock, LiveHero } from "./live-cams";
import { liveCopy } from "./live-copy";
import { TellApart } from "./tell-apart";
import styles from "./live-page.module.css";

export function LivePage({ faces, locale }: { faces: Readonly<Record<string, NamedFace>>; locale: PublicLocale }) {
  const t = liveCopy[locale];
  return (
    <main id="main-content" className={page.page}>
      <LiveHero faces={faces} locale={locale} />
      <LiveClock locale={locale} />
      <TellApart locale={locale} />
      <section className={`${section.section} ${section.mist} ${styles.cameras}`} aria-labelledby="live-cameras">
        <div>
          <h2 id="live-cameras">{t.cameras}</h2>
          <p className={section.lede}>{t.camerasText}</p>
        </div>
        <ul>
          {CHENGDU_CAMERAS.map((camera) => (
            <li key={camera.url}><a href={camera.url} rel="noopener"><b>{camera.name[locale]}</b><span>{t.cameraCount(camera.count)}<PandaIcon name="go" /></span></a></li>
          ))}
        </ul>
      </section>
      <p className={section.foot}>{t.foot(CHECKED_ON)}</p>
    </main>
  );
}
