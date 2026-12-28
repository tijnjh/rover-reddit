import { describe, expect, it } from "vitest";

import type { PostCommentItem } from "#/features/feed/PostCommentFeed";

import matchesQuery from "./matchesQuery";

const post = {
  post: { name: "Observing the night sky", body: "Bring binoculars" },
  community: { name: "Astronomy" },
  creator: { name: "stargazer" },
} as PostCommentItem;

const comment = {
  ...post,
  comment: { content: "Find a dark spot" },
} as PostCommentItem;

describe("matchesQuery", () => {
  it.each(["", "NIGHT", "astronomy sky", "stargazer", "binoc"])(
    "finds a post by %j",
    (query) => {
      expect(matchesQuery(post, query)).toBe(true);
    },
  );

  it("needs every word", () => {
    expect(matchesQuery(post, "night volcano")).toBe(false);
  });

  it("finds a comment by its text", () => {
    expect(matchesQuery(comment, "dark spot")).toBe(true);
    expect(matchesQuery(post, "dark spot")).toBe(false);
  });
});
