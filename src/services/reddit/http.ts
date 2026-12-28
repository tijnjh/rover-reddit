import { NotFoundError, RateLimitedError } from "threadiverse";

import platformFetch from "../platformFetch";
import { getAccessToken } from "./auth";
import { apiBase, APP_USER_AGENT } from "./config";
import { RedditError } from "./errors";

export type Params = Record<string, string | number | boolean | undefined>;

export interface Http {
  get<T>(path: string, params?: Params, signal?: AbortSignal): Promise<T>;
  post<T>(path: string, form: Params, signal?: AbortSignal): Promise<T>;
}

function toSearchParams(params: Params) {
  return new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) =>
      value === undefined ? [] : [[key, String(value)]],
    ),
  );
}

/** Reddit usually says why it refused a request, but not always, or as HTML */
async function readReason(response: Response): Promise<string | undefined> {
  try {
    const { explanation, reason, message } = await response.json();
    return [explanation, reason, message].find(
      (text) => text && typeof text === "string",
    );
  } catch {
    return;
  }
}

export function createHttp(username: string | undefined): Http {
  async function request<T>(
    method: "GET" | "POST",
    path: string,
    params: Params,
    signal?: AbortSignal,
  ): Promise<T> {
    // raw_json stops Reddit from HTML-escaping <, > and &
    const query = toSearchParams(
      method === "GET" ? { ...params, raw_json: 1 } : { raw_json: 1 },
    );

    const send = async (forceRefresh: boolean) =>
      platformFetch(`${apiBase()}${path}?${query}`, {
        method,
        signal,
        credentials: "omit",
        headers: {
          Authorization: `Bearer ${await getAccessToken(username, forceRefresh)}`,
          "User-Agent": APP_USER_AGENT,
          ...(method === "POST" && {
            "Content-Type": "application/x-www-form-urlencoded",
          }),
        },
        body: method === "POST" ? toSearchParams(params).toString() : undefined,
      });

    let response = await send(false);
    if (response.status === 401) response = await send(true);

    if (response.status === 404) throw new NotFoundError("not_found");
    if (response.status === 429)
      throw new RateLimitedError("too_many_requests");
    if (!response.ok)
      throw new RedditError(
        `http_${response.status}`,
        response.status,
        await readReason(response),
      );

    // Successful voting, hiding and saving can return an empty response.
    const body = await response.text();
    const json = body.trim() ? JSON.parse(body) : undefined;

    // api_type=json endpoints report failures with a 200
    const error = json?.json?.errors?.[0];
    if (error) throw new RedditError(String(error[1] ?? error[0]));

    return json as T;
  }

  return {
    get: (path, params = {}, signal) => request("GET", path, params, signal),
    post: (path, form, signal) => request("POST", path, form, signal),
  };
}
