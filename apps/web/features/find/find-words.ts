import { fullDate, yearsOld } from "@zhipanda/my-panda";

import type { PublicLocale } from "@/lib/locales";

import type { FindCopy } from "./find-copy";
import type { FindPanda } from "./find-index";

const upper = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);

/** Who a panda is in one line: "6 岁，住在成都基地". */
export function aboutPanda(panda: FindPanda, home: string | null, today: number, t: FindCopy): string {
  const birthday = fullDate(panda.born);
  const year = panda.born?.slice(0, 4);
  const age = panda.status === "alive" && birthday ? t.age(yearsOld(birthday, today)) : year ? t.bornIn(year) : null;
  const now = panda.status === "deceased" ? t.gone : home ? t.livesAt(home) : null;
  return upper([age, now].filter(Boolean).join(t.comma));
}

/** The nicknames to say: those in the reader's letters, if there are any. One with another in it adds nothing. */
export function saidNicknames(nicknames: readonly string[], locale: PublicLocale): string[] {
  const own = nicknames.filter((name) => /\p{Script=Han}/u.test(name) === (locale === "zh"));
  return (own.length ? own : nicknames).filter((name, _, all) => !all.some((other) => other !== name && name.includes(other)));
}
