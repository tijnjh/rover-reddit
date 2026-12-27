import { Root } from "mdast";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { describe, expect, it } from "vitest";

import { rememberEmbeddedMedia } from "#/services/reddit/embeddedMedia";

import customRemarkGfm from "./customRemarkGfm";
import remarkRedditImages from "./remarkRedditImages";

const IMAGE =
  "https://preview.redd.it/v96gak7o61ai1.jpeg?width=216&format=pjpg&auto=webp&s=52f97cd0";

function parse(markdown: string) {
  const processor = unified()
    .use(remarkParse)
    .use(customRemarkGfm, { connectedInstance: "reddit.com" })
    .use(remarkRedditImages);
  const tree = processor.runSync(processor.parse(markdown)) as Root;

  const found: [string, string][] = [];
  visit(tree, ["link", "image"], (node) => {
    if ("url" in node) found.push([node.type, node.url]);
  });
  return found;
}

describe("remarkRedditImages", () => {
  it("turns bare image links into images", () => {
    expect(parse(`I'm glad\n\n${IMAGE}`)).toEqual([["image", IMAGE]]);
    expect(parse(`[${IMAGE}](${IMAGE})`)).toEqual([["image", IMAGE]]);
    expect(parse("https://i.redd.it/abc.png")).toEqual([
      ["image", "https://i.redd.it/abc.png"],
    ]);
  });

  it("handles several images", () => {
    expect(parse(`${IMAGE}\n\ntext ${IMAGE} text`)).toEqual([
      ["image", IMAGE],
      ["image", IMAGE],
    ]);
  });

  it("resolves media ids", () => {
    rememberEmbeddedMedia({
      "giphy|known": { s: { gif: "https://external-preview.redd.it/a.gif" } },
      abc123: { s: { u: "https://preview.redd.it/abc123.png?a=1&amp;s=2" } },
    });

    expect(parse("![gif](giphy|known)")).toEqual([
      ["image", "https://external-preview.redd.it/a.gif"],
    ]);
    expect(parse("![img](abc123)")).toEqual([
      ["image", "https://preview.redd.it/abc123.png?a=1&s=2"],
    ]);
    expect(parse("![gif](giphy|other|downsized)")).toEqual([
      ["image", "https://i.giphy.com/other.gif"],
    ]);
  });

  it("does not load unknown media ids", () => {
    expect(parse("![img](emote|t5_abc|123)")).toEqual([]);
  });

  it("leaves normal images alone", () => {
    expect(parse("![a](https://example.com/50%.png)")).toEqual([
      ["image", "https://example.com/50%.png"],
    ]);
  });

  it("leaves other links alone", () => {
    expect(parse(`[look](${IMAGE})`)).toEqual([["link", IMAGE]]);
    expect(parse("https://example.com/cat.jpeg")).toEqual([
      ["link", "https://example.com/cat.jpeg"],
    ]);
    expect(parse("https://i.redd.it/")).toEqual([
      ["link", "https://i.redd.it/"],
    ]);
  });
});
