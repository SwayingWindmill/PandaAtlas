import { expect, test } from "@playwright/test";

test("serves the localized face game, which the older games lead to", async ({ page, request }) => {
  for (const locale of ["zh", "en"] as const) {
    expect((await request.get(`/${locale}/games/guess`)).status()).toBe(200);
    for (const retired of ["games", "games/daily"]) {
      const response = await request.get(`/${locale}/${retired}`, { maxRedirects: 0 });
      expect(response.status()).toBe(308);
      expect(response.headers().location).toMatch(new RegExp(`/${locale}/games/guess$`));
    }
    const random = await request.get(`/${locale}/games/random`, { maxRedirects: 0 });
    expect(random.status()).toBe(307);
    expect(random.headers().location).toMatch(new RegExp(`/${locale}/pandas/[a-z0-9-]+$`));
  }

  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).not.toContain("/zh/games<");
  expect(xml).not.toContain("/games/random");
  expect(xml).not.toContain("/games/daily");
  expect(xml).toContain("/en/games/guess");
  expect(xml).toContain("/zh/birthdays");

  await page.goto("/zh/games/guess");
  await expect(page.getByRole("navigation", { name: "主导航" }).getByRole("link", { name: "认脸" })).toHaveAttribute("aria-current", "page");
});
