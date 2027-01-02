import { describe, expect, it } from "vitest";

import { parseRedditLink, subredditRoute } from "./links";

describe("Reddit destinations", () => {
  it.each([
    "r/Astronomy",
    "/r/Astronomy/",
    "https://www.reddit.com/r/Astronomy/?utm_source=share",
    "old.reddit.com/r/Astronomy",
    "apollo://reddit.com/r/Astronomy",
  ])("recognizes %s", (link) => {
    expect(parseRedditLink(link)).toEqual({
      type: "community",
      name: "Astronomy",
    });
  });

  it.each([
    "u/a-b",
    "/user/a-b",
    "https://reddit.com/u/a-b/",
    "https://www.reddit.com/r/u_a-b/",
  ])("recognizes %s", (link) => {
    expect(parseRedditLink(link)).toEqual({ type: "user", name: "a-b" });
  });

  it.each([
    "redd.it/xyz",
    "/comments/xyz",
    "https://www.reddit.com/gallery/xyz",
    "/r/space/comments/xyz/hi/",
    "/r/u_a-b/comments/xyz/hi/",
    "/u/a-b/comments/xyz/hi/",
  ])("recognizes %s", (link) => {
    expect(parseRedditLink(link)).toEqual({ type: "post", postId: "xyz" });
  });

  it("keeps exact IDs and link context", () => {
    expect(
      parseRedditLink(
        "https://old.reddit.com/r/space/comments/abc/_/nw1abcd12345/?context=3#anchor",
      ),
    ).toEqual({
      type: "comment",
      postId: "abc",
      commentId: "nw1abcd12345",
      context: 3,
    });
    expect(subredditRoute("POPULAR")).toBe("/local");
    expect(subredditRoute("all")).toBe("/all");
  });

  it.each([
    "what is r/space",
    "https://reddit.com.example.org/r/space",
    "https://example.com/r/space",
    "https://i.redd.it/picture.jpg",
    "https://reddit.com/r/space/wiki/index",
    "https://reddit.com/r/space/s/abcdef",
    "javascript:alert(1)",
    "/r/space/comments/bad-id",
    "/r/not a subreddit",
    "u/../../x",
  ])("ignores %s", (link) => {
    expect(parseRedditLink(link)).toBeUndefined();
  });
});
