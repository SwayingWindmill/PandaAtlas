import { DOUBT_WORDS, type DatePrecision, type Doubt, type PandaProfile, dateLabel, dayOfLife, daysUntilBirthday, fullDate, localDay, yearsOld } from "@zhipanda/my-panda";

import { shortPlace } from "./places";

const writtenTo = (date: string): DatePrecision => (date.length === 10 ? "day" : date.length === 7 ? "month" : "year");
const day = (date: string, precision = writtenTo(date)) => dateLabel(date, precision, "zh");
const doubted = (doubt: Doubt) => (doubt ? `（${DOUBT_WORDS.zh[doubt]}）` : "");
const SEX = { female: "女孩", male: "男孩", unknown: null } as const;

type Told = Pick<
  PandaProfile,
  "name" | "sex" | "sexDoubt" | "status" | "birthDate" | "birthDoubt" | "deathDate" | "home" | "lastRecord" | "life" | "nicknames" | "nameMeaning"
>;

function whoItIs(panda: Told, now: Date): string {
  const sex = SEX[panda.sex];
  const parts = [sex ? `${panda.name}是${sex}${doubted(panda.sexDoubt)}` : panda.name];
  const birth = panda.life.find((moment) => moment.kind === "birth");
  if (panda.birthDate) parts.push(`${day(panda.birthDate, birth?.precision)}生${doubted(panda.birthDoubt)}`);
  if (panda.status === "deceased") parts.push(panda.deathDate ? `${day(panda.deathDate)}离开了我们` : "已经离开了我们");
  const born = panda.birthDoubt || (birth && birth.precision !== "day") ? null : fullDate(panda.birthDate);
  const first = `${parts.length > 1 || sex ? parts.join("，") : `${panda.name}的资料还不多`}。`;
  if (!born) return first;
  if (panda.status === "deceased") {
    const died = fullDate(panda.deathDate);
    const years = died ? yearsOld(born, Date.parse(`${died}T00:00:00Z`)) : 0;
    return years > 0 ? `${first}它活了 ${years} 岁。` : first;
  }
  if (panda.status !== "alive") return first;
  const today = localDay(now, panda.home?.timeZone ?? "Asia/Shanghai");
  const left = daysUntilBirthday(born, today);
  const age = yearsOld(born, today + left * 86_400_000);
  const birthday = age === 0 ? "" : left === 0 ? `今天是它的 ${age} 岁生日。` : `再过 ${left} 天满 ${age} 岁。`;
  return `${first}今天是它来到世上的第 ${dayOfLife(born, today).toLocaleString("en")} 天。${birthday}`;
}

function whereItLives(panda: Told): string {
  if (panda.status === "deceased") return "";
  const { home, lastRecord } = panda;
  if (home) {
    const doubt = doubted(home.doubt);
    if (home.countryOnly) return `它在${home.name}${doubt}，具体住哪儿还没有记录。`;
    const came = panda.life.find((moment) => moment.current && moment.kind === "moved" && moment.date);
    const place = shortPlace(home.name);
    return came?.date ? `${day(came.date, came.precision)}起，它住在${place}${doubt}。` : `它住在${place}${doubt}。`;
  }
  return lastRecord ? `最近一次记录里，它在${shortPlace(lastRecord.name)}。` : "";
}

function whatItIsCalled(panda: Told): string {
  const also = panda.nicknames.length > 0 ? `大家也叫它${panda.nicknames.slice(0, 4).join("、")}。` : "";
  return `${also}${panda.nameMeaning ? `名字的意思是“${panda.nameMeaning.text.replace(/[。.]$/, "")}”${doubted(panda.nameMeaning.doubt)}。` : ""}`;
}

/** What there is to say about a panda, a paragraph at a time, each sentence from its own record. */
export function storyOf(panda: Told, now: Date): string[] {
  return [whoItIs(panda, now), whereItLives(panda) + whatItIsCalled(panda)].filter(Boolean);
}
