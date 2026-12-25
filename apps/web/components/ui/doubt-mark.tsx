import type { PublicLocale } from "@/lib/locales";

import styles from "./doubt-mark.module.css";

/** How sure the record is. Only what is not settled gets a mark. */
export type Doubt = "provisional" | "disputed" | null;

const copy = {
  zh: { provisional: "待确认", disputed: "有争议" },
  en: { provisional: "Unconfirmed", disputed: "Disputed" },
} as const;

export function DoubtMark({ doubt, locale }: { doubt: Doubt; locale: PublicLocale }) {
  return doubt ? <small className={styles.doubt}>{copy[locale][doubt]}</small> : null;
}
