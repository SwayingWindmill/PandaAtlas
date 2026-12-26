import { describe, expect, it } from "vitest";

import { legalDocuments } from "./legal";

describe("legal documents", () => {
  it("opens the public Chinese pages", () => {
    expect(legalDocuments.terms).toEqual({ label: "用户协议", url: "https://www.zhipanda.com/zh/terms" });
    expect(legalDocuments.privacy).toEqual({ label: "隐私政策", url: "https://www.zhipanda.com/zh/privacy" });
  });
});
