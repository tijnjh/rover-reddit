import { describe, expect, it } from "vitest";

import {
  findUploads,
  hasHostedImages,
  restoreUploads,
  separateUploads,
  splitTrailingImages,
  uploadMarkdown,
} from "./commentImages";

const hosted =
  "https://preview.redd.it/v96gak7o61ai1.jpeg?width=216&format=pjpg&auto=webp&s=52f97cd0";

describe("findUploads", () => {
  it("finds images and GIFs", () => {
    expect(
      findUploads(
        `${uploadMarkdown("abc1", "image/png")} text ${uploadMarkdown("abc2", "image/gif")} ![img](abc3 "a caption")`,
      ),
    ).toEqual(["abc1", "abc2", "abc3"]);
  });

  it("ignores everything else that looks like an image", () => {
    expect(
      findUploads(
        "![gif](giphy|abc) ![img](emote|t5_abc|1) ![img](https://a.com/b.png) `![img](abc)`\n```\n![img](abc)\n```",
      ),
    ).toEqual([]);
  });
});

describe("separateUploads", () => {
  it("puts images in between paragraphs", () => {
    expect(separateUploads("before ![img](a1) after")).toBe(
      "before\n\n![img](a1)\n\nafter",
    );
    expect(separateUploads("![img](a1)")).toBe("![img](a1)");
  });

  it("leaves code alone", () => {
    const code = "```\na ![img](a1) b\n```";
    expect(separateUploads(code)).toBe(code);
  });
});

describe("restoreUploads", () => {
  it("restores the comment's own images only", () => {
    const other = "https://i.redd.it/other.png";
    const text = `Look\n\n${hosted}\n\n${other}`;

    expect(hasHostedImages(text)).toBe(true);
    expect(restoreUploads(text, ["v96gak7o61ai1"])).toBe(
      `Look\n\n![img](v96gak7o61ai1)\n\n${other}`,
    );
  });

  it("handles titles in the link, and GIFs", () => {
    expect(
      restoreUploads(
        "https://preview.redd.it/my-cat-v0-abc123.gif?width=1&s=2",
        ["abc123"],
      ),
    ).toBe("![gif](abc123)");
  });

  it("leaves images that were turned into a labeled link", () => {
    const text = `[look](${hosted})`;
    expect(hasHostedImages(text)).toBe(false);
    expect(restoreUploads(text, ["v96gak7o61ai1"])).toBe(text);
  });
});

describe("splitTrailingImages", () => {
  const getUrl = (id: string) =>
    id === "known" ? "https://i.redd.it/known.png" : undefined;

  it("takes images at the end apart", () => {
    expect(
      splitTrailingImages(`Look\n\n${hosted}\n\n![img](known)\n`, getUrl),
    ).toEqual({
      text: "Look",
      images: [
        { src: hosted, markdown: hosted },
        { src: "https://i.redd.it/known.png", markdown: "![img](known)" },
      ],
    });
    expect(splitTrailingImages(hosted, getUrl).text).toBe("");
  });

  it("leaves images in the middle, and ones it can't show", () => {
    for (const text of [`${hosted}\n\nafter`, "a ![img](known)", "![img](x)"])
      expect(splitTrailingImages(text, getUrl)).toEqual({ text, images: [] });
  });
});
