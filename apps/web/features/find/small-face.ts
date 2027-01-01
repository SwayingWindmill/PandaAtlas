import { createHash } from "node:crypto";

import type { PhotoFocus } from "@zhipanda/my-panda";

/** The file of a small round face. Another photo, or another crop of it, is another file. */
export function smallFaceName(photo: string, focus: PhotoFocus | null): string {
  const crop = focus ? [focus.x, focus.y, focus.zoom].join(" ") : "";
  return createHash("sha256").update(`${photo.slice(photo.lastIndexOf("/") + 1)} ${crop}`).digest("hex").slice(0, 10);
}
