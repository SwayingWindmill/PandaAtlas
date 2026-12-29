import assert from "node:assert/strict";
import test from "node:test";

import { FACE_PHOTOS } from "../../../../packages/my-panda/src/questions/face-photos.ts";
import { FACE_UNITS, boxIn, eyeAt, eyeIn, eyePath, eyesAbove, eyesBox, eyesIn, headIn, faceClues, facePandas, faceRound, faceWall, faceWords, photoId } from "../../../../packages/my-panda/src/questions/index.ts";

const today = Date.UTC(2026, 11, 29);
const slugs = Object.keys(FACE_PHOTOS);
const mothers = { "xiang-xiang": "shin-shin", "xiao-xiao": "shin-shin", "lei-lei": "shin-shin", "xiao-qi-ji": "mei-xiang", "bei-bei": "mei-xiang", "bao-li": "bao-bao", "fu-bao": "ai-bao" };
const born = { "xiao-xiao": "2021-06-23", "lei-lei": "2021-06-23", "xiang-xiang": "2017-06-12" };
const girls = ["shin-shin", "mei-xiang", "bao-bao", "xiang-xiang", "lei-lei", "ya-ya-memphis", "lun-lun", "bai-yun", "he-hua-chengdu"];
const listed = slugs.map((slug, at) => ({ id: `id-${slug}`, slug, name: slug, sex: girls.includes(slug) ? "female" : "male", birthDate: born[slug] ?? `20${10 + (at % 15)}`, home: `home ${at % 7}` }));
const links = Object.entries(mothers).map(([child, mother]) => ({ childId: `id-${child}`, parentId: `id-${mother}`, parentRole: "mother", status: child === "bao-li" ? "tentative" : "confirmed" }));
const pandas = facePandas([...listed, { ...listed[0], id: "no-photo", slug: "no-photo" }], [...listed, { id: "id-ai-bao", name: "ai-bao" }], links);
const of = (slug) => pandas.find((panda) => panda.slug === slug);

function dice(seed) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
const play = (seed, more = {}) => faceRound({ pandas, round: seed, known: new Set(), due: [], seen: new Set(), large: (slug) => FACE_PHOTOS[slug].some((photo) => !photo.file), random: dice(seed * 7919 + 1), ...more });
const many = Array.from({ length: 300 }, (_, seed) => play(seed));

test("only pandas with a photo are asked about, with confirmed mothers and their twins", () => {
  assert.equal(pandas.length, slugs.length);
  assert.deepEqual(of("fu-bao").mother, { id: "id-ai-bao", name: "ai-bao" });
  assert.equal(of("bao-li").mother, null);
  assert.deepEqual(of("lei-lei").twins, ["id-xiao-xiao"]);
  assert.deepEqual(of("xiang-xiang").twins, []);
});

test("everybody counted on the wall can come up", () => {
  const comesUp = (slug) => [0, 1].some((round) => play(round, { due: [`id-${slug}`] }).some(({ answer }) => answer.panda.slug === slug));
  assert.deepEqual(slugs.filter((slug) => !comesUp(slug)), []);
});

test("a missed panda that is not asked about any more keeps nobody waiting", () => {
  const rounds = Array.from({ length: 200 }, (_, seed) => play(seed * 2, { due: ["id-gone"] }));
  assert.ok(rounds.some(([first]) => first.kind === "rare"));
});

test("a round is five questions about five pandas, and every kind comes up", () => {
  for (const round of many) {
    assert.equal(round.length, 5);
    assert.equal(new Set(round.map(({ answer }) => answer.panda.id)).size, 5);
  }
  assert.deepEqual([...new Set(many.flat().map(({ kind }) => kind))].sort(), ["angle", "clue", "eye", "find", "grow", "line", "match", "mom", "name", "rare", "twin"]);
  assert.deepEqual(many[1].map(({ kind }) => kind), ["name", "mom", "twin", "angle", "eye"]);
});

test("the answer is among the options once, and the options can be told apart", () => {
  const places = new Set();
  for (const { kind, answer, options } of many.flat()) {
    assert.equal(options.length, kind === "twin" ? 2 : 4, kind);
    assert.equal(options.filter((option) => option === answer).length, 1, kind);
    assert.equal(new Set(options.map(({ panda }) => panda.name)).size, options.length, kind);
    places.add(options.indexOf(answer));
  }
  assert.equal(places.size, 4);
});

test("each kind keeps to what makes it answerable", () => {
  for (const { kind, answer, beside, options } of many.flat()) {
    const brown = options.filter(({ panda }) => panda.slug === "qizai-qinling").length;
    assert.equal(brown, kind === "rare" ? 1 : 0, kind);
    if (!["name", "eye", "match"].includes(kind)) assert.ok(options.every(({ photo }) => !photo.cub), `${kind}: a cub gives itself away`);
    if (["match", "line", "angle"].includes(kind)) assert.ok(options.every(({ photo }) => photo.eyes), kind);
    if (kind === "eye") assert.ok(answer.photo.eyes && !answer.photo.file);
    if (kind === "grow") assert.ok(beside.photo.cub && beside.panda === answer.panda);
    if (kind === "angle") assert.ok(beside.panda === answer.panda && beside.photo !== answer.photo);
    if (kind === "mom") assert.ok(beside.panda.mother.id === answer.panda.id && options.every(({ panda }) => panda.sex === "female" && panda !== beside.panda));
    if (kind === "clue") {
      const said = faceClues(answer.panda, today, "zh").join();
      assert.ok(options.every(({ panda }) => panda === answer.panda || faceClues(panda, today, "zh").join() !== said));
    }
  }
});

test("what was missed comes first, the unknown early and the known late", () => {
  assert.equal(play(0, { due: ["id-ding-ding"] })[0].answer.panda.slug, "ding-ding");
  assert.equal(play(0, { due: ["id-qizai-qinling"] })[0].kind, "rare");
  const known = new Set(["id-ding-ding", "id-ya-ya-memphis"]);
  for (let seed = 0; seed < 40; seed += 1) {
    const round = play(seed, { known });
    assert.ok(round.slice(0, 2).every(({ answer }) => !known.has(answer.panda.id)));
  }
  assert.equal(play(0, { known: new Set(["id-ding-ding"]) })[3].answer.panda.slug, "ding-ding");
});

test("a panda is shown from a side that was not recognised yet", () => {
  const photos = FACE_PHOTOS["ya-ya-memphis"];
  const left = photos.at(-1);
  const seen = new Set(photos.filter((photo) => photo !== left).map((photo) => photoId(of("ya-ya-memphis"), photo)));
  const angle = play(1, { known: new Set(["id-ya-ya-memphis"]), seen, pandas })[3];
  assert.equal(angle.answer.panda.slug, "ya-ya-memphis");
  assert.equal(angle.answer.photo, left);
});

test("three pandas are enough to ask about", () => {
  const few = pandas.filter(({ slug }) => ["he-hua-chengdu", "qing-bao", "meng-yuan"].includes(slug));
  for (let seed = 0; seed < 20; seed += 1) {
    const round = play(seed, { pandas: few });
    assert.ok(round.length > 1);
    assert.ok(round.every(({ options }) => options.length > 1));
  }
});

test("a round is still made when there is little to ask with", () => {
  const few = pandas.filter(({ slug }) => ["bao-li", "wen-wen-aling", "xi-yue-yueyang", "ya-ya-memphis", "lun-lun", "jian-jian-macao"].includes(slug));
  for (const round of [0, 1]) assert.ok(faceRound({ pandas: few, round, known: new Set(), due: [], seen: new Set(), large: () => false, random: dice(5) }).length > 0);
  assert.deepEqual(faceRound({ pandas: [], round: 0, known: new Set(), due: [], seen: new Set(), large: () => true }), []);
});

test("every photo has a box inside it, somebody to thank and outlines inside the box", () => {
  const ids = new Set();
  for (const [slug, photos] of Object.entries(FACE_PHOTOS)) {
    assert.ok(photos.length, slug);
    for (const photo of photos) {
      const [x, y, half] = photo.box;
      assert.ok(x - half >= 0 && y - half >= 0 && x + half <= photo.size[0] && y + half <= photo.size[1], slug);
      assert.ok(photo.by.length > 1, slug);
      if (photo.file) assert.match(photo.file, /^[0-9a-f]{64}$/u);
      ids.add(photoId({ slug }, photo));
      if (!photo.eyes) continue;
      assert.equal(photo.eyes.split("|").length, 2, slug);
      assert.match(eyePath(photo), /^M[\d. -]+(Q[\d. -]+)+ZM[\d. -]+(Q[\d. -]+)+Z$/u);
      const [left, top, side] = eyesBox(photo);
      const [ex, ey] = eyeAt(photo);
      assert.ok(side < 1.2 * FACE_UNITS && ex > left && ex < left + side && ey > top && ey < top + side, slug);
    }
  }
  assert.equal(ids.size, Object.values(FACE_PHOTOS).flat().length);
});

test("a photo leaves no edge open wherever it is laid, and the head stands in the middle where it can", () => {
  for (const photo of Object.values(FACE_PHOTOS).flat()) {
    for (const [width, height] of [[195, 422], [390, 844], [390, 422], [390, 120], [360, 828], [700, 620]]) {
      for (const rect of [headIn(photo, width, height), eyeIn(photo, width, height, 3, 0.33), eyesIn(photo, width, height, 0.57)]) {
        assert.ok(rect.left <= 0 && rect.top <= 0 && rect.left + rect.width > width - 0.01 && rect.top + rect.height > height - 0.01);
        assert.ok(Math.abs(rect.width / rect.height - photo.size[0] / photo.size[1]) < 1e-6);
      }
    }
    const head = boxIn(photo, headIn(photo, 390, 844));
    assert.ok(head.left < 195 && head.left + head.width > 195);
  }
});

test("the words fit the question in both languages", () => {
  for (const question of many.flat()) {
    for (const locale of ["zh", "en"]) {
      const { ask, lead, fact } = faceWords(question, today, locale);
      assert.ok(ask && fact, `${question.kind} ${locale}`);
      assert.equal(lead !== null, ["find", "rare", "twin", "clue"].includes(question.kind));
      assert.doesNotMatch(`${ask}${lead ?? ""}${fact}`, /undefined|null|NaN/u);
      // The name is what is asked for in these.
      if (["name", "eye", "clue", "line", "match", "angle", "grow"].includes(question.kind)) assert.ok(!`${ask}${lead}`.includes(question.answer.panda.name));
    }
  }
});

test("the wall holds everybody once, the known ones in the order they were found", () => {
  const unknown = Array.from({ length: 80 }, (_, at) => `unknown-${at}`);
  const known = Array.from({ length: 14 }, (_, at) => `known-${at}`);
  const wall = faceWall(known, unknown);
  assert.deepEqual(wall.map(({ panda }) => panda).sort(), [...known, ...unknown].sort());
  assert.deepEqual(wall.filter(({ lit }) => lit).map(({ panda }) => panda), known);
  assert.deepEqual(faceWall(known, unknown), wall);
  assert.ok(faceWall(known, []).every(({ lit }) => lit));
  assert.deepEqual(faceWall([], []), []);
});

test("a photo moves up for the words below its eyes, and no farther than it may", () => {
  const photo = of("fu-bao") && FACE_PHOTOS["fu-bao"][0];
  const rect = headIn(photo, 390, 844);
  assert.deepEqual(eyesAbove(photo, rect, 844, 200), rect);
  assert.equal(eyesAbove(photo, rect, 0, 200).top, rect.top - 200);
});
