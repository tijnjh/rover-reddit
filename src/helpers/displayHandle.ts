import { REDDIT_INSTANCE } from "#/services/reddit/config";

export const GUEST_LABEL = "Guest";

/**
 * Handles are stored as `name@reddit.com`, but the instance is noise to show.
 * Logged out accounts are stored as just `reddit.com`.
 */
export function displayHandle(handle: string | undefined): string {
  if (!handle || handle === REDDIT_INSTANCE) return GUEST_LABEL;

  return handle.replace(`@${REDDIT_INSTANCE}`, "");
}
