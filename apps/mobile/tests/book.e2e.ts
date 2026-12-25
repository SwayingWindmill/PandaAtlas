import type { App, Screen } from "e2e";
import { expect } from "e2e";

import { fixture, todayLabel } from "./support/fixture.ts";
import { signIn, testEmail } from "./support/session.ts";
import { test } from "./support/test.ts";

/** Marks the fixture's panda 见过, then finds it on 我, in 认识的熊猫 and at its place. */
async function meetPanda(app: App, screen: Screen): Promise<void> {
  const { panda } = fixture();
  await app.open("/me");
  await expect(screen.getByRole("heading", "先认识一只")).toBeVisible();

  await app.open(`/pandas/${panda.slug}`);
  await screen.getByRole("button", `记下见过${panda.name}`).tap();
  await expect(screen.getByText(`见过　${todayLabel()}`)).toBeVisible();

  await app.open("/me");
  await expect(screen.getByRole("heading", "认识 1 只")).toBeVisible();
  await expect(screen.getByRole("link", `${panda.name}，见过`)).toBeVisible();
  await screen.getByRole("button", "认识的熊猫，全部").tap();

  await expect(screen.getByRole("heading", "认识的熊猫")).toBeVisible();
  await expect(screen.getByRole("link", new RegExp(`^${panda.name}，${todayLabel()}.*见过$`))).toBeVisible();
  await screen.getByRole("radio", "认出").tap();
  await expect(screen.getByText("认对一张脸，那只熊猫就会到这里来。")).toBeVisible();
}

test("signed out, a panda marked 见过 joins the pandas the guest knows", async ({ app, screen }) => {
  await meetPanda(app, screen);
});

test("signed in, a panda marked 见过 joins the pandas the fan knows, and its place says who is left", async ({ app, screen }) => {
  await signIn(app, screen, testEmail("book"));
  await meetPanda(app, screen);
  await screen.getByRole("radio", "按地方").tap();
  await expect(screen.getByText(/只里你认识 1 只。|只你全认识。/)).toBeVisible();
});
