import { RedditMediaMetadata } from "./types";

/**
 * Reddit refers to GIFs, emotes and some uploads by id, e.g.
 * `![gif](giphy|abc)`, with the URLs next to the text in `media_metadata`.
 * The text is kept as is, so that it survives editing. This maps ids to URLs
 * for display.
 */
const urls = new Map<string, string>();

export function rememberEmbeddedMedia(
  metadata: RedditMediaMetadata | null | undefined,
) {
  for (const [id, media] of Object.entries(metadata ?? {})) {
    const url = media?.s?.gif ?? media?.s?.u;
    if (url) urls.set(id, url.replaceAll("&amp;", "&"));
  }
}

/** Show an image from the device until Reddit has its own copy ready */
export function rememberUpload(id: string, url: string) {
  urls.set(id, url);
}

export function embeddedMediaUrl(id: string): string | undefined {
  const known = urls.get(id);
  if (known) return known;

  // e.g. giphy|abc or giphy|abc|downsized
  const giphyId = /^giphy\|(\w+)/.exec(id)?.[1];
  if (giphyId) return `https://i.giphy.com/${giphyId}.gif`;
}
