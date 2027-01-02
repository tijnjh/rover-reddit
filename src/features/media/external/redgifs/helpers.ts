import { canBypassCors } from "#/helpers/device";

export const redgifUrlRegex =
  /^https?:\/\/(?:www\.|v3\.)?redgifs\.com\/(?:watch|ifr)\/([a-z0-9]+)/i;

export function isRedgif(url: string): boolean {
  return redgifUrlRegex.test(url);
}

/** Whether the redgif can only be shown with the redgifs embed player */
export function isRedgifEmbed(url: string): boolean {
  return !canBypassCors() && isRedgif(url);
}

export function buildRedgifEmbedUrl(url: string): string | undefined {
  const id = url.match(redgifUrlRegex)?.[1];

  if (id) return `https://www.redgifs.com/ifr/${id.toLowerCase()}`;
}
