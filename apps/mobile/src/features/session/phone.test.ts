import { describe, expect, it } from "vitest";

import { maskedPhone, toMainlandE164 } from "./phone";

describe("toMainlandE164", () => {
  it("accepts an 11-digit mainland mobile in the forms people type", () => {
    expect(toMainlandE164("13800138000")).toBe("+8613800138000");
    expect(toMainlandE164("138 0013 8000")).toBe("+8613800138000");
    expect(toMainlandE164("138-0013-8000")).toBe("+8613800138000");
    expect(toMainlandE164("+86 138 0013 8000")).toBe("+8613800138000");
    expect(toMainlandE164("8613800138000")).toBe("+8613800138000");
  });

  it("refuses landlines, short numbers and numbers outside mainland China", () => {
    expect(toMainlandE164("")).toBeNull();
    expect(toMainlandE164("1380013800")).toBeNull();
    expect(toMainlandE164("12800138000")).toBeNull();
    expect(toMainlandE164("02812345678")).toBeNull();
    expect(toMainlandE164("+14155550123")).toBeNull();
    expect(toMainlandE164("+85291234567")).toBeNull();
  });
});

describe("maskedPhone", () => {
  it("hides the middle four digits of a stored mainland number", () => {
    expect(maskedPhone("8613800138000")).toBe("138****8000");
    expect(maskedPhone("+8613800138000")).toBe("138****8000");
  });

  it("shows other numbers as stored", () => {
    expect(maskedPhone("14155550123")).toBe("14155550123");
  });
});
