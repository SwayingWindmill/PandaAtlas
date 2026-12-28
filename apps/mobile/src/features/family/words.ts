import { type Family, KIN_WORDS, type KinWord, type Step, wellKnownHalf } from "@zhipanda/my-panda/family";

import type { PandaTree, Relative } from "./tree";

export const yearOf = ({ born }: Relative) => born?.slice(0, 4) ?? null;

export const kinWord = (word: KinWord): string => KIN_WORDS.zh[word];

const COUNTS = ["", "一", "两", "三", "四", "五", "六", "七", "八", "九"];
export const inWords = (count: number) => COUNTS[count] ?? String(count);

const UNSURE = "（未确认）";

/** "爸爸是美兰，妈妈是成功。它和萌兰同一个爸爸。" */
export function familySentence(tree: PandaTree, family: Family): string {
  const name = (at: number) => tree.pandas[at]!.name;
  const { father, mother, children } = family;
  const parents = [
    father && `爸爸是${name(father.at)}${father.sure ? "" : UNSURE}`,
    mother && `妈妈是${name(mother.at)}${mother.sure ? "" : UNSURE}`,
  ].filter(Boolean);
  const known = wellKnownHalf(tree, family);
  const parts = [
    parents.join("，"),
    known ? `它和${name(known.at)}同一个${family.sameFather.includes(known) ? "爸爸" : "妈妈"}` : "",
    children.length > 0 ? `记录里它有 ${children.length} 个孩子` : "",
  ].filter(Boolean);
  return `${parts.join("。")}。`;
}

/** "已离世，1992 年出生" */
export function lifeOf(tree: PandaTree, at: number): string {
  const panda = tree.pandas[at]!;
  const year = yearOf(panda);
  return [panda.gone ? "已离世" : null, year ? `${year} 年出生` : null].filter(Boolean).join("，");
}

/** "和花到福宝，隔着 16 只" */
export function wayTitle(tree: PandaTree, from: number, to: number, way: readonly Step[] | null): string {
  const [one, other] = [tree.pandas[from]!.name, tree.pandas[to]!.name];
  if (!way) return `${one}和${other}还连不起来`;
  if (from === to) return `两边都是${one}`;
  const between = way.length - 2;
  return between === 0 ? `${other}是${one}的${kinWord(way[1]!.word!)}` : `${one}到${other}，隔着 ${between} 只`;
}
