import { Root } from "mdast";
import { SKIP, visit } from "unist-util-visit";

import { isUrlImage, parseUrl } from "#/helpers/url";
import { embeddedMediaUrl } from "#/services/reddit/embeddedMedia";

const REDDIT_IMAGE_HOSTS = ["preview.redd.it", "i.redd.it"];

/**
 * Reddit puts images uploaded to a comment or post in the text as a bare link.
 * Turn those into images. Links with their own label stay links.
 *
 * GIFs, emotes and some uploads are images with an id instead of a URL.
 * Look up the URL, or show the label if there is none.
 */
export default function remarkRedditImages() {
  return (tree: Root) => {
    visit(tree, "image", (node, index, parent) => {
      if (!parent || index === undefined) return;
      if (!isMediaId(node.url)) return;

      const url = embeddedMediaUrl(node.url);
      if (!url) {
        parent.children[index] = {
          type: "text",
          value: node.alt || "Image",
          position: node.position,
        };
        return;
      }

      // this title makes the image emoji sized, see MarkdownImg.module.css
      if (node.url.startsWith("emote|")) node.title = "emoji";
      node.url = url;
    });

    visit(tree, "link", (node, index, parent) => {
      if (!parent || index === undefined) return;
      if (!isRedditImage(node.url)) return;

      const [label] = node.children;
      if (node.children.length !== 1 || label?.type !== "text") return;
      if (label.value !== node.url) return;

      parent.children[index] = {
        type: "image",
        url: node.url,
        alt: "",
        position: node.position,
      };

      return SKIP;
    });
  };
}

/** e.g. `giphy|abc`, `emote|t5_abc|123` or `v96gak7o61ai1` */
function isMediaId(url: string) {
  return /^[\w|-]+$/.test(url);
}

function isRedditImage(url: string) {
  const hostname = parseUrl(url)?.hostname;

  return (
    !!hostname &&
    REDDIT_IMAGE_HOSTS.includes(hostname) &&
    isUrlImage(url, undefined)
  );
}
