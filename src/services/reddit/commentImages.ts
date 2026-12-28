/**
 * Images uploaded to a comment are written as `![img](<media id>)`, or
 * `![gif](<media id>)`. Unlike `![gif](giphy|<id>)`, Reddit only shows these
 * in comments sent as rich text; in markdown, they'd stay text.
 */
const UPLOAD = /!\[(?:img|gif)\]\((\w+)(?: "[^"\n]*")?\)/;

/** Reddit gives the text of existing comments with a link on its own line */
const HOSTED =
  /^https:\/\/(?:preview|i)\.redd\.it\/(?:[\w-]*-)?(\w+)\.(png|jpe?g|gif|webp)(?:\?\S*)?$/gim;

const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]+`)/;

const outsideCode = (markdown: string, replace: (text: string) => string) =>
  markdown
    .split(CODE)
    .map((part, index) => (index % 2 ? part : replace(part)))
    .join("");

export function uploadMarkdown(mediaId: string, mimeType: string) {
  return `![${mimeType === "image/gif" ? "gif" : "img"}](${mediaId})`;
}

export function findUploads(markdown: string): string[] {
  const ids: string[] = [];
  outsideCode(markdown, (text) => {
    for (const [, id] of text.matchAll(new RegExp(UPLOAD, "g"))) ids.push(id!);
    return text;
  });
  return ids;
}

/** Reddit's rich text has images between paragraphs, not inside of them */
export function separateUploads(markdown: string): string {
  return outsideCode(markdown, (text) =>
    text.replace(
      new RegExp(`\\s*(${UPLOAD.source})\\s*`, "g"),
      (_, image: string) => `\n\n${image}\n\n`,
    ),
  ).trim();
}

export function hasHostedImages(markdown: string): boolean {
  return markdown.search(HOSTED) !== -1;
}

/**
 * Turn the links of images that belong to a comment back into uploads, or
 * editing the comment would replace its images with links.
 */
export function restoreUploads(markdown: string, mediaIds: string[]): string {
  return outsideCode(markdown, (text) =>
    text.replace(HOSTED, (link, id: string, extension: string) =>
      mediaIds.includes(id)
        ? uploadMarkdown(id, `image/${extension.toLowerCase()}`)
        : link,
    ),
  );
}

/**
 * Take the images at the end of a comment apart from its text, for editing.
 * Images in the middle of the text stay there.
 */
export function splitTrailingImages(
  markdown: string,
  getUrl: (mediaId: string) => string | undefined,
) {
  const images: { src: string; markdown: string }[] = [];
  let text = markdown.trimEnd();

  while (true) {
    const lastLine = text.slice(text.lastIndexOf("\n") + 1);
    const src = (() => {
      const upload = new RegExp(`^${UPLOAD.source}$`).exec(lastLine);
      if (upload) return getUrl(upload[1]!);
      if (hasHostedImages(lastLine)) return lastLine;
    })();
    if (!src) return { text, images };

    images.unshift({ src, markdown: lastLine });
    text = text.slice(0, -lastLine.length).trimEnd();
  }
}
