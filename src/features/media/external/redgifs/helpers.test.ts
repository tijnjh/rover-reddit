import { describe, expect, it } from "vitest";

import { buildRedgifEmbedUrl, isRedgif } from "./helpers";

describe("redgifs helpers", () => {
  it.each([
    "https://www.redgifs.com/watch/happyotter",
    "https://redgifs.com/watch/HappyOtter",
    "https://v3.redgifs.com/watch/happyotter?utm=1#rel=user",
    "https://www.redgifs.com/ifr/HappyOtter",
  ])("embeds %s", (url) => {
    expect(isRedgif(url)).toBe(true);
    expect(buildRedgifEmbedUrl(url)).toBe(
      "https://www.redgifs.com/ifr/happyotter",
    );
  });

  it.each([
    "https://www.redgifs.com/users/otter",
    "https://redgifsxcom.example/watch/happyotter",
    "https://example.com/?u=https://redgifs.com/watch/happyotter",
  ])("ignores %s", (url) => {
    expect(isRedgif(url)).toBe(false);
    expect(buildRedgifEmbedUrl(url)).toBeUndefined();
  });
});
