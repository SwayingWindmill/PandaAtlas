import { describe, expect, it } from "vitest";



import { parseMyPanda } from "./my-panda";

describe("parseMyPanda", () => {
  it("reads back what was stored, and nothing else", () => {
    expect(parseMyPanda('{"id":"1","slug":"meng-lan","name":"萌兰"}')).toEqual({ id: "1", slug: "meng-lan", name: "萌兰" });
    for (const stored of [null, "", "null", "[]", "{", '{"id":"1"}']) expect(parseMyPanda(stored)).toBeNull();
  });
});
