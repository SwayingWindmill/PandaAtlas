import { connectFamily, FamilyTree } from "@zhipanda/my-panda/family";
import { describe, expect, it } from "vitest";

import { SELF, layoutChain, layoutFamily } from "./layout";
import { familySentence, inWords, lifeOf, wayTitle } from "./words";

const member = (slug: string, name: string, sex: "male" | "female" | "unknown", born: string | null, gone = false) => ({ id: slug, slug, name, sex, born, gone });
const link = (childId: string, parentId: string, parentRole: "father" | "mother", status = "confirmed") => ({ childId, parentId, parentRole, status });

const tree = new FamilyTree(connectFamily(
  [
    member("grandfather", "洋洋", "male", "1997-09-05"),
    member("grandmother", "伦伦", "female", "1997-08-25"),
    member("father", "美兰", "male", "2006-09-06"),
    member("mother", "成功", "female", null, true),
    member("me", "和花", "female", "2020-07-04"),
    member("twin", "和叶", "male", "2020-07-04"),
    member("half", "萌兰", "male", "2015-07-04"),
    member("stranger", "福宝", "female", "2020-07-20"),
    member("other", "爱宝", "female", "2013-07-13"),
    member("nobody", "无亲", "female", null),
  ],
  [
    link("father", "grandfather", "father"), link("father", "grandmother", "mother"),
    link("me", "father", "father"), link("me", "mother", "mother"),
    link("twin", "father", "father"), link("twin", "mother", "mother"),
    link("half", "father", "father", "tentative"),
    link("stranger", "other", "mother"),
  ],
));
const at = (slug: string) => tree.find(slug);

describe("a family in words", () => {
  it("names the parents and says what is not confirmed", () => {
    expect(familySentence(tree, tree.familyOf(at("me")))).toBe("爸爸是美兰，妈妈是成功。");
    expect(familySentence(tree, tree.familyOf(at("half")))).toMatch(/^爸爸是美兰（未确认）/u);
    expect(familySentence(tree, tree.familyOf(at("mother")))).toBe("记录里它有 2 个孩子。");
    expect(tree.find("nobody")).toBe(-1);
  });

  it("tells of a life no more than is known", () => {
    expect(lifeOf(tree, at("me"))).toBe("2020 年出生");
    expect(lifeOf(tree, at("mother"))).toBe("已离世");
  });

  it("names the way between two", () => {
    const title = (from: string, to: string) => wayTitle(tree, at(from), at(to), tree.way(at(from), at(to)));
    expect(title("me", "mother")).toBe("成功是和花的妈妈");
    expect(title("me", "grandfather")).toBe("和花到洋洋，隔着 1 只");
    expect(title("me", "stranger")).toBe("和花和福宝还连不起来");
    expect(title("me", "me")).toBe("两边都是和花");
    expect([2, 4, 11].map(inWords)).toEqual(["两", "四", "11"]);
  });
});

describe("a family as a drawing", () => {
  it("keeps every face on the page and none on another", () => {
    for (const width of [320, 390, 480]) {
      const { nodes, lines, height } = layoutFamily(tree, at("me"), tree.familyOf(at("me")), width);
      expect(nodes).toHaveLength(6);
      expect(lines).toHaveLength(5);
      for (const node of nodes) {
        expect(node.x - node.size / 2).toBeGreaterThanOrEqual(0);
        expect(node.x + node.size / 2).toBeLessThanOrEqual(width);
        expect(node.y + node.size / 2).toBeLessThan(height);
        for (const other of nodes) if (other !== node) expect(Math.hypot(node.x - other.x, node.y - other.y)).toBeGreaterThan((node.size + other.size) / 2);
      }
    }
  });

  it("starts with the panda itself where no parents are known", () => {
    const { nodes, height } = layoutFamily(tree, at("other"), tree.familyOf(at("other")), 390);
    expect(nodes.map(({ word, size }) => [word, size])).toEqual([["self", SELF]]);
    expect(height).toBeLessThan(SELF * 2);
  });

  it("walks a chain from side to side", () => {
    const { spots, paths } = layoutChain(3, 346);
    expect(spots.map(({ right }) => right)).toEqual([false, true, false]);
    expect(paths).toHaveLength(2);
  });
});
