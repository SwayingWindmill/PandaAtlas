import http from "node:http";

const host = "127.0.0.1";
const port = Number(process.env.PLAYWRIGHT_V2_API_PORT ?? "3300");

const release = {
  releaseId: "00000000-0000-4000-8000-000000000001",
  version: "2026.08.12.1",
};

const ids = {
  xiLun: "00000000-0000-4000-8000-000000000101",
  meiXiang: "2939c16f-1938-5629-928c-b36b1d5cd6ed",
  tuanTuan: "00000000-0000-4000-8000-000000000104",
  taiShan: "00000000-0000-4000-8000-000000000105",
  riRi: "57c0a1bd-cc44-5a08-ba48-f224e9956064",
  atlanta: "00000000-0000-4000-8000-000000000201",
  washington: "afb0f227-dd5e-5076-88e3-74e9807a6049",
  ueno: "00000000-0000-4000-8000-000000000203",
  smithsonianInstitution: "00000000-0000-4000-8000-000000000301",
};

function names(zh, en) {
  return [
    { languageTag: "zh-Hans", nameKind: "official", value: zh, isPrimary: true },
    { languageTag: "en", nameKind: "official", value: en, isPrimary: true },
  ];
}

// A null status leaves the fact out, as the API does for a panda whose life status is not known.
function facts(birthDate, sex, status = "alive") {
  return [
    { fieldKey: "birth_date", value: birthDate, status: "confirmed", lastVerifiedOn: "2026-08-12", conclusionVersion: 1 },
    { fieldKey: "sex", value: sex, status: "confirmed", lastVerifiedOn: "2026-08-12", conclusionVersion: 1 },
    ...(status ? [{ fieldKey: "life_status", value: status, status: "confirmed", lastVerifiedOn: "2026-08-12", conclusionVersion: 1 }] : []),
    { fieldKey: "data_quality", value: "reviewed", status: "confirmed", lastVerifiedOn: "2026-08-12", conclusionVersion: 1 },
  ];
}

// Mirrors the API: the list and profile relatives carry listing facts only.
const listingFactKeys = new Set(["sex", "life_status", "birth_date", "death_date"]);
function currentPlaceForPanda(pandaId) {
  const open = residencies.filter((item) => item.pandaId === pandaId && !item.endOn);
  const chosen = open.find((item) => item.residencyType === "primary") ?? open[0];
  if (!chosen) return undefined;
  const place = places.find((item) => item.placeId === chosen.placeId);
  if (!place) return undefined;
  return {
    placeId: place.placeId,
    slug: place.slug,
    placeType: place.placeType,
    ...(place.nameZh ? { nameZh: place.nameZh } : {}),
    ...(place.nameEn ? { nameEn: place.nameEn } : {}),
    ...(place.countryCode ? { countryCode: place.countryCode } : {}),
    ...(place.region ? { region: place.region } : {}),
  };
}

function listing(panda) {
  const currentPlace = currentPlaceForPanda(panda.pandaId);
  return {
    ...panda,
    facts: panda.facts.filter((fact) => listingFactKeys.has(fact.fieldKey)),
    ...(currentPlace ? { currentPlace } : {}),
  };
}

function institutionResidentsSummary(institutionPlaces) {
  const placeIds = new Set(institutionPlaces.map((place) => place.placeId));
  const pandasById = new Map(pandas.map((panda) => [panda.pandaId, listing(panda)]));
  const byPanda = new Map();
  for (const stay of residencies) {
    if (!placeIds.has(stay.placeId)) continue;
    byPanda.set(stay.pandaId, [...(byPanda.get(stay.pandaId) ?? []), stay]);
  }
  const residents = [];
  const former = [];
  const deliverableStays = [];
  let bornHereCount = 0;
  for (const [pandaId, stays] of byPanda) {
    const panda = pandasById.get(pandaId);
    if (!panda) continue;
    for (const stay of stays) {
      deliverableStays.push({
        pandaId,
        placeId: stay.placeId,
        ...(stay.startOn ? { startOn: stay.startOn } : {}),
        ...(stay.endOn ? { endOn: stay.endOn } : {}),
      });
    }
    const birthDate = panda.facts.find((fact) => fact.fieldKey === "birth_date")?.value;
    const bornHere = typeof birthDate === "string" && stays.some((stay) => stay.startPrecision === "day" && stay.startOn === birthDate);
    if (bornHere) bornHereCount += 1;
    if (stays.some((stay) => !stay.endOn)) {
      residents.push(panda);
      continue;
    }
    const starts = stays.map((stay) => (stay.startOn ? Number(stay.startOn.slice(0, 4)) : null)).filter((y) => y !== null);
    const ends = stays.map((stay) => (stay.endOn ? Number(stay.endOn.slice(0, 4)) : null)).filter((y) => y !== null);
    former.push({
      panda,
      ...(starts.length > 0 ? { fromYear: Math.min(...starts) } : {}),
      ...(ends.length > 0 ? { toYear: Math.max(...ends) } : {}),
      bornHere,
    });
  }
  return { residents, former, stays: deliverableStays, bornHereCount };
}

const pandas = [
  {
    pandaId: ids.xiLun,
    canonicalSlug: "xi-lun",
    legacySlugs: [],
    names: names("喜伦", "Xi Lun"),
    facts: facts("2016-09-03", "female"),
  },
  {
    pandaId: ids.meiXiang,
    canonicalSlug: "mei-xiang",
    legacySlugs: ["meixiang"],
    names: names("美香", "Mei Xiang"),
    facts: facts("1998-07-22", "female"),
  },
  {
    pandaId: ids.riRi,
    canonicalSlug: "ri-ri",
    legacySlugs: [],
    names: names("力力", "Ri Ri"),
    facts: facts("2005-08-16", "male"),
  },
  {
    pandaId: ids.tuanTuan,
    canonicalSlug: "tuan-tuan",
    legacySlugs: [],
    names: names("团团", "Tuan Tuan"),
    facts: facts("2004-09-01", "male", "deceased"),
  },
  {
    pandaId: ids.taiShan,
    canonicalSlug: "tai-shan",
    legacySlugs: [],
    names: names("泰山", "Tai Shan"),
    facts: [
      ...facts("2005-07-09", "male", null),
      { fieldKey: "local.mother", value: { name: "Mei Xiang / 美香", subject_id: "mei-xiang" }, status: "provisional", lastVerifiedOn: "2026-08-12", conclusionVersion: 1 },
    ],
  },
];

const places = [
  {
    placeId: ids.atlanta,
    slug: "zoo-atlanta",
    placeType: "zoo",
    nameZh: "亚特兰大动物园",
    nameEn: "Zoo Atlanta",
    countryCode: "US",
    region: "Atlanta",
    longitude: -84.372,
    latitude: 33.734,
  },
  {
    placeId: ids.washington,
    institutionId: ids.smithsonianInstitution,
    slug: "smithsonian-national-zoo",
    placeType: "facility",
    nameZh: "史密森国家动物园",
    nameEn: "Smithsonian's National Zoo",
    countryCode: "US",
    region: "Washington, DC",
    longitude: -77.0498,
    latitude: 38.9296,
    visitGuide: {
      address: { zh: "3001 Connecticut Ave. NW, Washington, DC 20008", en: "3001 Connecticut Ave. NW, Washington, DC 20008" },
      openingHours: { zh: "常规开放 8:00 至 16:00，15:00 停止入园。", en: "Usually 8 a.m. to 4 p.m., last entry 3 p.m." },
      admission: { zh: "免费。", en: "Free." },
      pandaArea: { zh: "亚洲步道", en: "Asia Trail" },
      tips: [
        { topic: "best_time", text: { zh: "开园后的第一个小时熊猫最活跃。", en: "Pandas are most active in the first hour after opening." } },
        { topic: "getting_there", text: { zh: "地铁红线 Woodley Park 站步行约 10 分钟。", en: "About a 10-minute walk from Woodley Park on the Red Line." } },
      ],
      hours: { seasons: [{ from: "01-01", to: "12-31", open: "08:00", lastEntry: "15:00", close: "16:00" }], closedOn: ["12-25"] },
      routes: [{ to: { zh: "大门", en: "Main gate" }, stops: [
        { name: { zh: "市区", en: "Downtown" }, by: "metro", onward: { zh: "地铁红线", en: "Metro Red Line" } },
        { name: { zh: "大门", en: "Main gate" } },
      ] }],
      verifiedOn: "2026-10-23",
      sourceUrls: ["https://nationalzoo.si.edu/animals/giant-panda"],
    },
  },
  {
    placeId: ids.ueno,
    slug: "ueno-zoo",
    placeType: "zoo",
    nameZh: "上野动物园",
    nameEn: "Ueno Zoo",
    countryCode: "JP",
    region: "Tokyo",
    longitude: 139.7714,
    latitude: 35.7163,
  },
];

const institutions = [
  {
    institutionId: ids.smithsonianInstitution,
    slug: "smithsonian-national-zoo",
    nameZh: "史密森尼国家动物园",
    nameEn: "Smithsonian's National Zoo and Conservation Biology Institute",
    countryCode: "US",
    profile: {
      kind: "zoo",
      summary: { zh: "位于华盛顿特区，免费入园。", en: "A free zoo in Washington, D.C." },
      websiteUrl: "https://nationalzoo.si.edu/",
      liveCamUrl: "https://nationalzoo.si.edu/webcams/panda-cam",
      verifiedOn: "2026-10-23",
      sourceUrls: ["https://nationalzoo.si.edu/animals/giant-panda"],
    },
  },
];

const residencies = [
  {
    residencyId: "fixture-residency-xi-lun",
    pandaId: ids.xiLun,
    placeId: ids.atlanta,
    residencyType: "managed_care",
    startOn: "2016-09-03",
    startPrecision: "day",
    status: "confirmed",
    sourceIds: [],
  },
  {
    residencyId: "fixture-residency-mei-xiang",
    pandaId: ids.meiXiang,
    placeId: ids.washington,
    residencyType: "managed_care",
    startOn: "2000-12-06",
    startPrecision: "day",
    endOn: "2023-11-08",
    endPrecision: "day",
    status: "confirmed",
    sourceIds: [],
  },
  {
    residencyId: "fixture-residency-ri-ri",
    pandaId: ids.riRi,
    placeId: ids.ueno,
    residencyType: "managed_care",
    startOn: "2011-02-21",
    startPrecision: "day",
    status: "confirmed",
    sourceIds: [],
  },
];

const lifeEvents = [
  {
    eventId: "fixture-birth-xi-lun",
    eventType: "birth",
    eventStatus: "completed",
    occurredOn: "2016-09-03",
    occurredPrecision: "day",
    participantIds: [ids.xiLun],
    sourceIds: [],
  },
  {
    eventId: "fixture-arrival-xi-lun",
    eventType: "arrival",
    eventStatus: "completed",
    occurredOn: "2016-09-03",
    occurredPrecision: "day",
    toPlaceId: ids.atlanta,
    participantIds: [ids.xiLun],
    sourceIds: [],
  },
  {
    eventId: "fixture-birth-mei-xiang",
    eventType: "birth",
    eventStatus: "completed",
    occurredOn: "1998-07-22",
    occurredPrecision: "day",
    participantIds: [ids.meiXiang],
    sourceIds: [],
  },
  {
    eventId: "fixture-birth-ri-ri",
    eventType: "birth",
    eventStatus: "completed",
    occurredOn: "2005-08-16",
    occurredPrecision: "day",
    participantIds: [ids.riRi],
    sourceIds: [],
  },
  // Referenced by the curated "smithsonian-generations" family story.
  {
    eventId: "event-smithsonian-departure-2023",
    eventType: "transfer",
    eventStatus: "completed",
    occurredOn: "2023-11-08",
    occurredPrecision: "day",
    fromPlaceId: ids.washington,
    participantIds: [ids.meiXiang],
    sourceIds: ["src_smithsonian_history"],
  },
];

const daysAgo = (days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

/** One thing that is going on, and one that was written in Chinese only. */
const pandaNews = {
  version: "2026.08.12.1",
  items: [
    {
      id: "xi-lun-quarantine", pandaSlugs: ["xi-lun"], happenedOn: daysAgo(3),
      title: "搬了新家", line: "正在隔离检疫，至少 30 天。", en: { title: "In a new home", line: "In quarantine for at least 30 days." },
      ongoing: true, count: { label: "隔离", since: daysAgo(3), days: 30 }, photos: [],
      sourceUrl: "https://zooatlanta.org/", sourcePublisher: "亚特兰大动物园", publishedOn: daysAgo(3), updatedAt: "2026-08-12T00:00:00Z",
    },
    {
      id: "ri-ri-snow", pandaSlugs: ["ri-ri"], happenedOn: daysAgo(40), title: "在雪地里打滚", line: "园里下了第一场雪。",
      ongoing: false, count: null, photos: [], sourceUrl: "https://www.ueno-panda.jp/", sourcePublisher: "上野动物园", publishedOn: daysAgo(40), updatedAt: "2026-08-12T00:00:00Z",
    },
  ],
};

const lineage = [
  { childId: ids.taiShan, parentId: ids.meiXiang, parentRole: "mother", status: "tentative", sourceIds: ["src_smithsonian_history"] },
];

const evidence = [
  {
    sourceId: "src_smithsonian_history",
    publisher: "Smithsonian National Zoo and Conservation Biology Institute",
    title: "History of Giant Pandas at the Smithsonian's National Zoo",
    url: "https://nationalzoo.si.edu/animals/history-giant-pandas-zoo",
    lastVerifiedOn: "2026-07-23",
    languageTag: "en",
    accessState: "accessible",
  },
];

// One licensed cover per fixture panda, served from this fixture so browser tests stay offline.
const coverImage = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const covers = pandas.map((panda, index) => ({
  assetId: `00000000-0000-4000-8000-0000000003${String(index + 1).padStart(2, "0")}`,
  pandaId: panda.pandaId,
  usageRole: "cover",
  displayOrder: 0,
  objectKey: `http://${host}:${port}/media/pandas/photos/${panda.canonicalSlug}.png`,
  contentSha256: "a".repeat(64),
  mediaType: "image/png",
  title: `${panda.names[1].value} at rest`,
  creator: "Fixture Photographer",
  license: "CC-BY-4.0",
  attributionText: "Fixture Photographer / CC BY 4.0",
}));

function sendJson(response, status, body) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(body));
}

// Mirrors the API's family circle: parents, children, siblings and grandparents.
function relativesOf(pandaId) {
  const parentsOf = (id) => lineage.filter((item) => item.childId === id).map((item) => item.parentId);
  const childrenOf = (id) => lineage.filter((item) => item.parentId === id).map((item) => item.childId);
  const ids = new Set(childrenOf(pandaId));
  for (const parentId of parentsOf(pandaId)) {
    ids.add(parentId);
    for (const siblingId of childrenOf(parentId)) ids.add(siblingId);
    for (const grandparentId of parentsOf(parentId)) ids.add(grandparentId);
  }
  ids.delete(pandaId);
  return pandas.filter((item) => ids.has(item.pandaId)).map(listing);
}

function pandaDetail(reference) {
  const panda = pandas.find((item) =>
    item.canonicalSlug === reference || item.pandaId === reference || item.legacySlugs.includes(reference));
  if (!panda) return null;
  return {
    release,
    panda,
    relatives: relativesOf(panda.pandaId),
    lineage: lineage.filter((item) => item.childId === panda.pandaId || item.parentId === panda.pandaId),
    residencies: residencies.filter((item) => item.pandaId === panda.pandaId),
    events: lifeEvents.filter((item) => item.participantIds.includes(panda.pandaId)),
    media: panda.pandaId === ids.meiXiang
      ? [covers[1], { ...covers[1], assetId: "00000000-0000-4000-8000-000000000399", displayOrder: 1, contentSha256: "b".repeat(64), title: "Mei Xiang eating" }]
      : [],
    evidence: panda.pandaId === ids.meiXiang ? evidence : [],
  };
}

// Daily Panda: Xi Lun is the fixed answer. Clues reveal one per wrong guess, as in the API.
const dailyAnswer = pandas[0];
const dailyClues = [
  { kind: "sex", value: "female" },
  { kind: "birth_year", value: 2016 },
  { kind: "life_status", value: "alive" },
  { kind: "name_initial", value: "喜" },
  { kind: "photo", assetId: covers[0].assetId, objectKey: covers[0].objectKey },
];

function dailyGuessResult(guessPandaIds) {
  const answerYear = Number(dailyAnswer.facts.find((fact) => fact.fieldKey === "birth_date").value.slice(0, 4));
  const answerSex = dailyAnswer.facts.find((fact) => fact.fieldKey === "sex").value;
  const guesses = [];
  for (const pandaId of guessPandaIds) {
    const panda = pandas.find((item) => item.pandaId === pandaId);
    if (!panda) return null;
    const year = Number(panda.facts.find((fact) => fact.fieldKey === "birth_date").value.slice(0, 4));
    guesses.push({
      pandaId,
      correct: pandaId === dailyAnswer.pandaId,
      sameSex: panda.facts.find((fact) => fact.fieldKey === "sex").value === answerSex,
      birthYear: year === answerYear ? "same" : answerYear < year ? "answer_earlier" : "answer_later",
    });
    if (pandaId === dailyAnswer.pandaId) break;
  }
  const solved = guesses.some((guess) => guess.correct);
  const finished = solved || guesses.length === 6;
  const wrong = guesses.filter((guess) => !guess.correct).length;
  return {
    puzzleDate: "2026-10-22",
    solved,
    finished,
    guesses,
    clues: finished ? dailyClues : dailyClues.slice(0, 1 + wrong),
    ...(finished ? { answer: { pandaId: dailyAnswer.pandaId, canonicalSlug: dailyAnswer.canonicalSlug } } : {}),
  };
}

const learningSource = { title: { zh: "史密森尼国家动物园：大熊猫", en: "Smithsonian's National Zoo: Giant Panda" }, url: "https://nationalzoo.si.edu/animals/giant-panda", citedOn: "2026-10-31" };
const learningArticle = (slug, category, title, relatedArticles) => ({
  slug,
  category,
  title: { zh: title, en: "" },
  dek: { zh: `${title}的导语。`, en: "" },
  pullQuote: { zh: "", en: "" },
  body: {
    sections: [{
      heading: { zh: "黑白配色里最显眼的一笔", en: "" },
      paragraphs: [
        { text: { zh: "提到大熊猫，几乎每个人第一个想到的都是那对[[eye-patch|黑眼圈]]。", en: "" }, refs: ["si-panda"] },
        { text: { zh: "那对[[eye-patch|眼斑]]和肩上的[[saddle|背带]]，都能用来认熊猫。", en: "" }, refs: ["si-panda"] },
      ],
    }],
  },
  keyFacts: [{ text: { zh: "眼斑是天生的黑毛图案。", en: "" }, refs: ["si-panda"] }],
  images: [{ role: "hero", type: "existing", pandaSlug: "xi-lun", asset: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Xi_Lun_at_Zoo_Atlanta.jpg?width=1600", credit: "O01326 / Wikimedia Commons", caption: { zh: "喜伦的眼斑下角上扬。", en: "" } }],
  references: [{ id: "si-panda", title: "Giant panda", publisher: "Smithsonian's National Zoo", url: "https://nationalzoo.si.edu/animals/giant-panda", citedOn: "2026-10-31" }],
  relatedArticles,
});
const learningCatalog = {
  version: "2026.10.29.2",
  articles: [
    learningArticle("black-eye-patches", "外形与识别", "黑眼圈不是熬夜熬的：大熊猫眼斑从哪来、有什么用", ["bamboo"]),
    learningArticle("bamboo", "食性", "不只是“箭竹”：大熊猫吃的竹子有哪些门道", ["black-eye-patches"]),
  ],
  terms: [
    { slug: "eye-patch", term: { zh: "黑眼圈", en: "Eye patches" }, definition: { zh: "大熊猫眼睛周围的黑色毛斑，也叫眼斑。", en: "The black fur patches around a giant panda's eyes." }, relatedSlugs: ["pseudo-thumb"], sources: [learningSource] },
    { slug: "saddle", term: { zh: "背带", en: "" }, definition: { zh: "大熊猫肩部和前肢连成一圈的黑毛。", en: "" }, relatedSlugs: [], sources: [learningSource] },
    { slug: "pseudo-thumb", term: { zh: "伪拇指", en: "Pseudo-thumb" }, definition: { zh: "大熊猫前爪上帮助抓握竹子的结构。", en: "A structure on a giant panda's forepaw that helps it grip bamboo." }, relatedSlugs: [], sources: [learningSource] },
  ],
  faceGuides: [],
  challenges: [],
  monthThemes: [],
};

const server = http.createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://${host}:${port}`);

  if (request.method === "POST" && url.pathname === "/api/v2/games/daily-panda/guesses") {
    let raw = "";
    request.on("data", (chunk) => { raw += chunk; });
    request.on("end", () => {
      const result = dailyGuessResult(JSON.parse(raw || "{}").guessPandaIds ?? []);
      if (result) sendJson(response, 200, result);
      else sendJson(response, 422, { title: "Unknown panda", status: 422, code: "game.unknownPanda" });
    });
    return;
  }

  if (request.method !== "GET") {
    sendJson(response, 405, { title: "Method Not Allowed", status: 405 });
    return;
  }

  if (url.pathname === "/health") {
    sendJson(response, 200, { ok: true });
    return;
  }
  if (url.pathname === "/api/v2/learning") {
    sendJson(response, 200, learningCatalog);
    return;
  }
  if (url.pathname === "/api/v2/pandas") {
    sendJson(response, 200, { release, items: pandas.map(listing) });
    return;
  }
  if (url.pathname === "/api/v2/games/daily-panda") {
    sendJson(response, 200, { puzzleDate: "2026-10-22", maxGuesses: 6, clueCount: dailyClues.length, clues: dailyClues.slice(0, 1) });
    return;
  }
  if (url.pathname === "/api/v2/places") {
    sendJson(response, 200, { release, items: places });
    return;
  }
  if (url.pathname === "/api/v2/institutions") {
    sendJson(response, 200, { release, items: institutions });
    return;
  }
  if (url.pathname.startsWith("/api/v2/institutions/")) {
    const slug = decodeURIComponent(url.pathname.slice("/api/v2/institutions/".length));
    const institution = institutions.find((item) => item.slug === slug);
    if (!institution) {
      sendJson(response, 404, { title: "Not Found", status: 404 });
      return;
    }
    const institutionPlaces = places.filter((place) => place.institutionId === institution.institutionId);
    sendJson(response, 200, {
      release,
      institution,
      places: institutionPlaces,
      ...institutionResidentsSummary(institutionPlaces),
    });
    return;
  }
  if (url.pathname === "/api/v2/residencies") {
    sendJson(response, 200, { release, items: residencies });
    return;
  }
  if (url.pathname === "/api/v2/life-events") {
    sendJson(response, 200, { release, items: lifeEvents });
    return;
  }
  if (url.pathname === "/api/v2/panda-news") {
    sendJson(response, 200, pandaNews);
    return;
  }
  if (url.pathname === "/api/v2/lineage") {
    sendJson(response, 200, { release, items: lineage });
    return;
  }
  if (url.pathname === "/api/v2/panda-covers") {
    const ids = new Set((url.searchParams.get("ids") ?? "").split(",").filter(Boolean));
    if (ids.size === 0) {
      sendJson(response, 400, { title: "Bad Request", status: 400 });
      return;
    }
    sendJson(response, 200, { release, items: covers.filter((cover) => ids.has(cover.pandaId)) });
    return;
  }
  if (url.pathname.startsWith("/media/pandas/photos/")) {
    response.writeHead(200, { "content-type": "image/png", "content-length": coverImage.length });
    response.end(coverImage);
    return;
  }
  if (url.pathname.startsWith("/api/v2/evidence/")) {
    const sourceId = decodeURIComponent(url.pathname.slice("/api/v2/evidence/".length));
    const source = evidence.find((item) => item.sourceId === sourceId);
    if (source) sendJson(response, 200, { release, source });
    else sendJson(response, 404, { title: "Not Found", status: 404 });
    return;
  }
  if (url.pathname.startsWith("/api/v2/pandas/")) {
    const reference = decodeURIComponent(url.pathname.slice("/api/v2/pandas/".length));
    const detail = pandaDetail(reference);
    if (detail) {
      sendJson(response, 200, detail);
    } else {
      sendJson(response, 404, { type: "about:blank", title: "Panda not found", status: 404 });
    }
    return;
  }

  sendJson(response, 404, { type: "about:blank", title: "Not found", status: 404 });
});

server.listen(port, host, () => {
  console.log(`[v2-public-api-fixture] listening on http://${host}:${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
