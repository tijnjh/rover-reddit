import platformFetch from "../platformFetch";
import {
  apiBase,
  APP_USER_AGENT,
  authBase,
  getClientId,
  getRedirectUri,
  REDDIT_INSTANCE,
  SCOPES,
} from "./config";
import { RedditError } from "./errors";
import { v4 as uuid } from "./uuid";

interface Session {
  clientId: string;
  accessToken: string;
  expiresAt: number;
  refreshToken?: string;
}

const SESSIONS_KEY = "rover-reddit-sessions";
const STATE_KEY = "rover-reddit-oauth-state";
const DEVICE_KEY = "rover-reddit-device-id";

/** Session key for logged out (app-only) browsing */
const GUEST = "";

function readSessions(): Record<string, Session> {
  return JSON.parse(localStorage.getItem(SESSIONS_KEY) ?? "{}");
}

function writeSession(username: string, session: Session | undefined) {
  const sessions = readSessions();
  if (session) sessions[username] = session;
  else delete sessions[username];
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

/**
 * Voyager persists a JWT per account. Rover stores OAuth tokens separately and
 * only hands the app a JWT-shaped pointer to them.
 */
export function buildAccountJwt(username: string): string {
  const payload = btoa(JSON.stringify({ sub: username, iss: REDDIT_INSTANCE }));
  return `rover.${payload}.session`;
}

export function usernameFromJwt(jwt: string): string {
  return JSON.parse(atob(jwt.split(".")[1]!)).sub;
}

async function tokenRequest(
  clientId: string,
  body: Record<string, string>,
  endpoint = "access_token",
) {
  const response = await platformFetch(`${authBase()}/api/v1/${endpoint}`, {
    method: "POST",
    headers: {
      // Installed apps have no secret: the password is empty
      Authorization: `Basic ${btoa(`${clientId}:`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": APP_USER_AGENT,
    },
    body: new URLSearchParams(body).toString(),
    credentials: "omit",
  });

  if (!response.ok)
    throw new RedditError(
      response.status === 401 ? "invalid_client_id" : "oauth_failed",
      response.status,
    );

  if (endpoint !== "access_token") return {};

  const json = await response.json();
  if (json.error) throw new RedditError(String(json.error), response.status);
  return json;
}

function toSession(
  clientId: string,
  json: { access_token: string; expires_in: number; refresh_token?: string },
  previousRefreshToken?: string,
): Session {
  return {
    clientId,
    accessToken: json.access_token,
    // refresh a minute early
    expiresAt: Date.now() + (json.expires_in - 60) * 1_000,
    refreshToken: json.refresh_token ?? previousRefreshToken,
  };
}

function getDeviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = uuid().slice(0, 30);
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

const inflight = new Map<string, Promise<string>>();

/**
 * @param username account to act as, or undefined to browse logged out
 */
export function getAccessToken(
  username: string | undefined,
  forceRefresh = false,
): Promise<string> {
  const key = username ?? GUEST;
  const session = readSessions()[key];
  const clientId = session?.clientId ?? getClientId();

  if (
    !forceRefresh &&
    session &&
    session.expiresAt > Date.now() &&
    (key !== GUEST || session.clientId === getClientId())
  )
    return Promise.resolve(session.accessToken);

  let pending = inflight.get(key);
  if (pending) return pending;

  pending = (async () => {
    let next: Session;

    if (key === GUEST) {
      const id = getClientId();
      if (!id) throw new RedditError("missing_client_id");

      next = toSession(
        id,
        await tokenRequest(id, {
          grant_type: "https://oauth.reddit.com/grants/installed_client",
          device_id: getDeviceId(),
        }),
      );
    } else {
      if (!session?.refreshToken) throw new RedditError("logged_out", 401);

      const json = await tokenRequest(clientId, {
        grant_type: "refresh_token",
        refresh_token: session.refreshToken,
      }).catch((error) => {
        // Access was revoked, for example in Reddit's settings
        if (error instanceof RedditError && error.status === 400)
          throw new RedditError("logged_out", 401);
        throw error;
      });

      next = toSession(clientId, json, session.refreshToken);
    }

    writeSession(key, next);
    return next.accessToken;
  })().finally(() => inflight.delete(key));

  inflight.set(key, pending);
  return pending;
}

export function beginLogin() {
  const clientId = getClientId();
  if (!clientId) throw new RedditError("missing_client_id");

  const state = uuid();
  sessionStorage.setItem(STATE_KEY, state);

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    state,
    redirect_uri: getRedirectUri(),
    duration: "permanent",
    scope: SCOPES,
  });

  location.assign(`https://www.reddit.com/api/v1/authorize?${params}`);
}

/**
 * Handles the redirect back from Reddit.
 *
 * @returns username if this page load completed a login
 */
export async function completeLoginFromUrl(
  search: string,
): Promise<string | undefined> {
  const params = new URLSearchParams(search);
  const state = params.get("state");
  const code = params.get("code");
  const error = params.get("error");

  if (!state || (!code && !error)) return;

  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  if (state !== expected) throw new RedditError("state_mismatch");
  if (error || !code) throw new RedditError(error ?? "oauth_failed");

  const clientId = getClientId();
  const session = toSession(
    clientId,
    await tokenRequest(clientId, {
      grant_type: "authorization_code",
      code,
      redirect_uri: getRedirectUri(),
    }),
  );

  const response = await platformFetch(`${apiBase()}/api/v1/me?raw_json=1`, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "User-Agent": APP_USER_AGENT,
    },
    credentials: "omit",
  });
  if (!response.ok) throw new RedditError("oauth_failed", response.status);

  const { name } = await response.json();
  writeSession(name, session);
  return name;
}

export async function revokeSession(username: string) {
  const session = readSessions()[username];
  writeSession(username, undefined);
  if (!session?.refreshToken) return;

  await tokenRequest(
    session.clientId,
    { token: session.refreshToken, token_type_hint: "refresh_token" },
    "revoke_token",
  );
}
