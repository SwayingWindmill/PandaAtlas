import { DOUBT_WORDS, type Doubt } from "@zhipanda/my-panda";

import type { PublicLocale } from "@/lib/locales";

import styles from "./doubt-mark.module.css";

export function DoubtMark({ doubt, locale }: { doubt: Doubt; locale: PublicLocale }) {
  return doubt ? <small className={styles.doubt}>{DOUBT_WORDS[locale][doubt]}</small> : null;
}
