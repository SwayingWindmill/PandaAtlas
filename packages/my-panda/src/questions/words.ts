import { yearsOld } from "../panda-day.ts";
import type { Locale } from "../panda-record.ts";
import type { FacePanda, FaceQuestion } from "./questions.ts";

function age({ birthDate }: FacePanda, today: number, locale: Locale): string | null {
  if (!birthDate) return null;
  if (birthDate.length < 10) return locale === "zh" ? `${birthDate.slice(0, 4)} 年出生` : `born in ${birthDate.slice(0, 4)}`;
  const years = yearsOld(birthDate, today);
  if (years < 1) return locale === "zh" ? "还不到 1 岁" : "not yet 1 year old";
  return locale === "zh" ? `${years} 岁` : `${years} year${years === 1 ? "" : "s"} old`;
}

/** Everything there is to say of a panda without naming it. */
export function faceClues(panda: FacePanda, today: number, locale: Locale): string[] {
  const { sex, home, mother } = panda;
  const zh = locale === "zh";
  return [
    sex === "male" ? (zh ? "男孩子" : "A boy") : sex === "female" ? (zh ? "女孩子" : "A girl") : null,
    age(panda, today, locale),
    home && (zh ? `住在${home}` : `lives at ${home}`),
    mother && (zh ? `妈妈叫${mother.name}` : `mother is ${mother.name}`),
  ].filter((clue) => clue !== null);
}

const sentence = (parts: readonly string[], locale: Locale) => {
  const text = parts.join(locale === "zh" ? "，" : ", ");
  return text.slice(0, 1).toUpperCase() + text.slice(1);
};

export interface FaceWords {
  /** The whole question in one sentence. */
  ask: string;
  /** What stands above the name, where a panda is asked for by its name, or under the clues. */
  lead: string | null;
  /** What there is to say once it is answered. */
  fact: string;
}

export function faceWords({ kind, answer: { panda }, beside, options }: FaceQuestion, today: number, locale: Locale): FaceWords {
  const zh = locale === "zh";
  const { name } = panda;
  const fact = sentence(faceClues(panda, today, locale).slice(panda.sex === "unknown" ? 0 : 1), locale);
  const byName = { ask: zh ? `哪只是${name}？` : `Which one is ${name}?`, lead: zh ? "哪只是" : "Which one is" };
  switch (kind) {
    case "find": return { ...byName, fact };
    case "rare": return { ...byName, fact: zh ? `棕色的大熊猫非常少见，${name}就是一只` : `Brown giant pandas are very rare, and ${name} is one` };
    case "twin": {
      const other = options.find((option) => option.panda.id !== panda.id)!.panda;
      const mixed = panda.sex !== other.sex && panda.sex !== "unknown" && other.sex !== "unknown";
      const is = (one: FacePanda) => (zh ? `${one.name}是${one.sex === "male" ? "男孩" : "女孩"}` : `${one.name} is ${one.sex === "male" ? "a boy" : "a girl"}`);
      return { ...byName, lead: zh ? "双胞胎，哪只是" : "Twins. Which one is", fact: mixed ? sentence([is(panda), is(other)], locale) : fact };
    }
    case "name":
    case "eye": return { ask: zh ? "它是谁？" : "Who is this?", lead: null, fact };
    case "clue": return { ask: zh ? "说的是哪只？" : "Which one is it?", lead: zh ? "是哪只？" : "Which one is it?", fact };
    case "grow": return { ask: zh ? "长大后是哪只？" : "Which one did it grow into?", lead: null, fact };
    case "mom": return { ask: zh ? `谁是${beside!.panda.name}的妈妈？` : `Who is ${beside!.panda.name}'s mother?`, lead: null, fact };
    case "match": return { ask: zh ? "哪对是它的？" : "Which pair is from this face?", lead: null, fact };
    case "line": return { ask: zh ? "这是谁的眼圈？" : "Whose eye patches are these?", lead: null, fact };
    case "angle": return { ask: zh ? "哪张也是它？" : "Which one is the same panda?", lead: null, fact };
  }
}
