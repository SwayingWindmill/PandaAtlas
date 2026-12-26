import { expect, it } from "vitest";

import { PANDA_SOUND_CLIPS } from "./catalog";

it("names who recorded each clip and where it was published", () => {
  expect(new Set(PANDA_SOUND_CLIPS.map((clip) => clip.id)).size).toBe(PANDA_SOUND_CLIPS.length);
  for (const clip of PANDA_SOUND_CLIPS) {
    expect(clip.artist).toBeTruthy();
    expect(clip.pageUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    expect(clip.waveform.length).toBeGreaterThanOrEqual(16);
  }
});
