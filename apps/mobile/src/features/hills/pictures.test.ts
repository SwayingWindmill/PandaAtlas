import { readdirSync } from "node:fs";

import { expect, it } from "vitest";

// Android names a bundled picture by its path without the extension, letters and digits only.
it("gives every picture a name of its own on Android", () => {
  const files = readdirSync(new URL("../../../assets/hills", import.meta.url));
  const names = files.map((file) => file.replace(/\.\w+$/, "").toLowerCase().replace(/[^a-z0-9_]/g, ""));
  expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
});
