import { getPlatform } from "#/helpers/device";

export const REDDIT_INSTANCE = "reddit.com";

const CLIENT_ID_KEY = "rover-reddit-client-id";

export const APP_USER_AGENT = "web:rover:v0.1.0 (self-hosted Reddit client)";

export const SCOPES = [
  "account",
  "identity",
  "edit",
  "flair",
  "history",
  "modcontributors",
  "modposts",
  "mysubreddits",
  "privatemessages",
  "read",
  "report",
  "save",
  "submit",
  "subscribe",
  "vote",
].join(" ");

export function getClientId(): string {
  return (
    localStorage.getItem(CLIENT_ID_KEY) ||
    import.meta.env.VITE_REDDIT_CLIENT_ID ||
    ""
  );
}

export function setClientId(id: string) {
  localStorage.setItem(CLIENT_ID_KEY, id.trim());
}

/**
 * Must exactly match the redirect URI registered for the Reddit app
 */
export function getRedirectUri(): string {
  return import.meta.env.VITE_REDDIT_REDIRECT_URI || `${location.origin}/`;
}

/**
 * Browsers are subject to CORS and can't set User-Agent, so the web build goes
 * through a same-origin proxy (see vite.config.ts and nginx.conf.template).
 * Native builds talk to Reddit directly.
 */
const needsProxy = () => getPlatform() === "web";

export const authBase = () =>
  needsProxy() ? "/_reddit/auth" : "https://www.reddit.com";

export const apiBase = () =>
  needsProxy() ? "/_reddit/api" : "https://oauth.reddit.com";

/** Where Reddit has images uploaded to before they're posted */
export const UPLOADS =
  "https://reddit-uploaded-media.s3-accelerate.amazonaws.com";

export const uploadBase = () => (needsProxy() ? "/_reddit/upload/" : UPLOADS);
