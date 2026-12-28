import assert from "node:assert/strict";
import test from "node:test";

import { faceFocus, FACES, LOOKS } from "../../../../packages/my-panda/src/photos/index.ts";
import { FamilyTree } from "../../../../packages/my-panda/src/family-tree.ts";
import { layoutThread, layoutTree } from "../../features/families/tree-layout.ts";

/** Names stand for places in the list; "?" after a parent marks it as not confirmed. */
function treeOf(rows) {
  const slugs = Object.keys(rows);
  const link = (name) => (name ? { at: slugs.indexOf(name.replace("?", "")), sure: !name.endsWith("?") } : null);
  return new FamilyTree(slugs.map((slug) => ({
    slug, name: slug, alias: null, gone: false, photo: null, focus: null, ground: null,
    sex: rows[slug].sex ?? "unknown", born: rows[slug].born ?? null,
    father: link(rows[slug].father), mother: link(rows[slug].mother),
  })));
}

const tree = treeOf({
  grandpa: { sex: "male" },
  dad: { sex: "male", father: "grandpa" },
  mum: { sex: "female" },
  other: { sex: "female" },
  big: { sex: "female", born: "2015", father: "dad", mother: "mum" },
  me: { sex: "female", born: "2020-07-04", father: "dad", mother: "mum" },
  twin: { sex: "female", born: "2020-07-04", father: "dad", mother: "mum" },
  half: { sex: "male", born: "2020-07-04", father: "dad", mother: "other" },
  sameYear: { sex: "male", born: "2020", father: "dad?" },
  child: { mother: "me" },
  stranger: {},
});
const names = (kin) => kin.map((item) => tree.pandas[item.at].slug);

test("sorts a panda's relatives by the parents they share", () => {
  const family = tree.familyOf(tree.find("me"));
  assert.deepEqual(names(family.full), ["big", "twin"]);
  assert.deepEqual(names(family.sameFather), ["sameYear", "half"]);
  assert.equal(family.sameFather[0].sure, false);
  assert.deepEqual(names(family.grandparents), ["grandpa"]);
  assert.deepEqual(names(family.children), ["child"]);
});

test("a panda that is a relative twice is drawn once, as the closer one", () => {
  const close = treeOf({ mum: { sex: "female" }, son: { sex: "male", mother: "mum" }, cub: { father: "son", mother: "mum" } });
  const cub = close.familyOf(close.find("cub"));
  assert.deepEqual([cub.father.at, cub.mother.at, cub.grandparents, cub.sameMother], [1, 0, [], []]);
  assert.deepEqual(close.familyOf(1).sameMother, [], "the cub is a child here, not a sister too");
});

test("says only what the records say about a sibling", () => {
  const word = (name) => tree.siblingWord(tree.find("me"), tree.find(name));
  assert.equal(word("big"), "elder-sister");
  assert.equal(word("twin"), "twin-sister");
  assert.equal(word("half"), "brother", "born on the same day to another mother is not a twin");
  assert.equal(word("sameYear"), "brother", "a year alone does not say who is older");
});

test("finds the shortest way between two pandas, or none", () => {
  const steps = tree.way(tree.find("half"), tree.find("child"));
  assert.deepEqual(steps.map((step) => tree.pandas[step.at].slug), ["half", "dad", "me", "child"]);
  assert.deepEqual(steps.map((step) => step.word), [null, "father", "daughter", "child"]);
  assert.equal(tree.way(tree.find("me"), tree.find("stranger")), null);
});

test("draws every relative once and inside the page", () => {
  const rows = { dad: {}, mum: {}, me: { father: "dad", mother: "mum", born: "2010" } };
  for (let index = 0; index < 23; index += 1) {
    rows[`full${index}`] = { father: "dad", mother: "mum", born: String(2000 + index) };
    rows[`half${index}`] = { mother: "mum" };
    rows[`child${index}`] = { father: "me" };
  }
  const large = treeOf(rows);
  const at = large.find("me");
  for (const width of [720, 934, 1314, 1600]) {
    const { nodes, height } = layoutTree(large, at, large.familyOf(at), width);
    assert.equal(nodes.length, 3 + 23 * 3);
    for (const [index, node] of nodes.entries()) {
      assert.ok(Math.abs(node.x) + node.radius <= width / 2 + 1, `${width}: a photo is cut off at ${node.x}`);
      assert.ok(node.y + node.radius < height);
      for (const other of nodes.slice(index + 1)) {
        assert.ok(Math.hypot(node.x - other.x, node.y - other.y) >= node.radius + other.radius, `${width}: two photos overlap`);
      }
    }
  }
  assert.equal(layoutTree(large, at, large.familyOf(at), 390).nodes.length, 3, "siblings and children are lists on a phone");
});

test("a grandparent is as uncertain as the parent it comes through", () => {
  const doubt = treeOf({ grandpa: {}, dad: { father: "grandpa" }, me: { father: "dad?" } });
  assert.deepEqual(doubt.familyOf(2).grandparents, [{ at: 0, sure: false, side: "father", role: "father" }]);
});

test("a line of generations is confirmed all along, and ends when a record goes in a circle", () => {
  const line = treeOf({ a: { father: "c" }, b: { father: "a" }, c: { mother: "b" }, d: { mother: "c?" } });
  assert.deepEqual(line.lineFrom(0), [0, 1, 2]);
});

test("a thread keeps the order of its steps", () => {
  const { points, lines } = layoutThread(9, 356);
  assert.equal(lines.length, 8);
  assert.equal(points[2].x, points[3].x, "it turns at the edge");
});

test("crops a cover to the face, and only the photo it was looked for in", () => {
  const [slug, spot] = Object.entries(FACES).find(([, item]) => LOOKS[item.photo]);
  const focus = faceFocus(slug, `https://media.example/pandas/${spot.photo}0000.webp`);
  assert.ok(focus.zoom >= 1 && focus.x >= 0 && focus.x <= 100 && focus.y >= 0 && focus.y <= 100);
  assert.equal(faceFocus(slug, "https://media.example/pandas/another0000.webp"), null);
});
