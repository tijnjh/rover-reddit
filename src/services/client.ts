import { ThreadiverseClient } from "threadiverse";

import { usernameFromJwt } from "./reddit/auth";
import RedditClient from "./reddit/RedditClient";

// Used when downloading media. Also hardcoded in capacitor.config.ts
export const USER_AGENT = "RoverApp/1.0";

export function buildBaseHeaders({
  android,
  native,
}: {
  android: boolean;
  native: boolean;
}) {
  return {
    ["User-Agent"]: USER_AGENT,

    // Android WebView strips User-Agent once headers enter a Request object
    // (https://issues.chromium.org/issues/40450316)
    ...(native && android && { ["x-cap-user-agent"]: USER_AGENT }),
  };
}

export function buildBaseClientUrl(url: string): string {
  return `https://${url}`;
}

export type Client = ThreadiverseClient &
  Pick<
    RedditClient,
    | "createPost"
    | "editPost"
    | "getLinkFlairs"
    | "getModqueue"
    | "getReports"
    | "getRules"
    | "listPersonHidden"
    | "moreReplies"
    | "setPostsHidden"
    | "unhideAllPosts"
    | "uploadImage"
    | "voteOnComment"
  >;

export function getClient(_url: string, jwt?: string): Client {
  const username = jwt ? usernameFromJwt(jwt) : undefined;

  // RedditClient implements the whole public surface of ThreadiverseClient
  return new RedditClient(username) as unknown as Client;
}
