import { dateLabel } from "@zhipanda/my-panda";
import { expect, test, vi } from "vitest";

test("a Chinese date does not depend on what the phone can say", () => {
  // Android gives English back for zh-CN when the phone is set to English.
  vi.stubGlobal("Intl", { ...Intl, DateTimeFormat: () => ({ format: () => "July 4, 2020" }) });
  expect(dateLabel("2020-07-04", "day", "zh")).toBe("2020年7月4日");
  expect(dateLabel("2020-07", "month", "zh")).toBe("2020年7月");
  expect(dateLabel("2020", "year", "zh")).toBe("2020年");
  expect(dateLabel("2020-07-04", "day", "zh", false)).toBe("7月4日");
  vi.unstubAllGlobals();
});
