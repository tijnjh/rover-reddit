import { test as base, type Request } from "@playwright/test";

import type {
  CommentThing,
  RedditComment,
  RedditLink,
  RedditSubreddit,
} from "../../src/services/reddit/types";

const created = Math.floor(Date.now() / 1000) - 7200;

export function listing<T>(children: T[], after: string | null = null) {
  return { kind: "Listing" as const, data: { children, after, before: null } };
}

export function subreddit(name: string, id = "astro") {
  return {
    kind: "t5" as const,
    data: {
      id,
      name: `t5_${id}`,
      display_name: name,
      title: name,
      created_utc: created,
      subscribers: 12345,
      user_is_subscriber: true,
    } satisfies RedditSubreddit,
  };
}

export function link(overrides: Partial<RedditLink> = {}) {
  const { id = "abc123", subreddit = "Astronomy" } = overrides;
  return {
    kind: "t3" as const,
    data: {
      id,
      name: `t3_${id}`,
      title: "Observing the night sky",
      author: "stargazer",
      author_fullname: "t2_sky",
      subreddit,
      subreddit_id: "t5_astro",
      permalink: `/r/${subreddit}/comments/${id}/observing/`,
      url: "",
      selftext: "What do I need to get started?",
      is_self: true,
      created_utc: created,
      edited: false,
      ups: 1200,
      score: 1200,
      upvote_ratio: 0.96,
      num_comments: 2,
      over_18: false,
      spoiler: false,
      locked: false,
      stickied: false,
      hidden: false,
      saved: false,
      likes: null,
      distinguished: null,
      ...overrides,
    } satisfies RedditLink,
  };
}

export function reply(
  id: string,
  body: string,
  overrides: Partial<RedditComment> = {},
): CommentThing {
  return {
    kind: "t1",
    data: {
      id,
      name: `t1_${id}`,
      body,
      subreddit: "Astronomy",
      subreddit_id: "t5_astro",
      author: "orion",
      author_fullname: "t2_star",
      link_id: "t3_abc123",
      parent_id: "t3_abc123",
      created_utc: created + 600,
      edited: false,
      ups: 42,
      score: 42,
      saved: false,
      likes: null,
      distinguished: null,
      ...overrides,
    },
  };
}

export class RedditMock {
  posts = [link()];
  comments: CommentThing[] = [
    reply("c1", "Find a dark spot away from city lights.", {
      replies: listing([
        reply("c2", "Take binoculars too.", {
          parent_id: "t1_c1",
          author: "stargazer",
          author_fullname: "t2_sky",
        }),
      ]),
    }),
  ];
  requests: Request[] = [];
  routes = new Map<string, (url: URL, request: Request) => unknown>();

  respond(request: Request) {
    this.requests.push(request);
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/_reddit\/api/, "");
    const override = this.routes.get(path);
    if (override) return override(url, request);
    return this.respondDefault(path, url, request);
  }

  respondDefault(path: string, url?: URL, request?: Request) {
    const user = {
      id: "mo0n",
      name: "luna",
      created_utc: created - 365 * 86400,
      comment_karma: 3729,
      link_karma: 564,
    };
    if (path === "/api/v1/me") return user;
    if (path === "/subreddits/mine/subscriber")
      return listing([subreddit("Astronomy"), subreddit("AskScience", "sci")]);
    if (path === "/api/multi/mine") return [];
    if (path === "/subreddits/mine/moderator" || path.startsWith("/message/"))
      return listing([]);
    if (path === "/subreddits/search")
      return listing([subreddit("Astronomy"), subreddit("AskScience", "sci")]);
    if (/^\/r\/\w+\/about$/.test(path)) return subreddit(path.split("/")[2]!);
    if (/^\/user\/[\w-]+\/about$/.test(path))
      return { kind: "t2", data: { ...user, name: path.split("/")[2] } };
    if (path === "/api/info")
      return listing(
        this.posts.filter((p) => p.data.name === url?.searchParams.get("id")),
      );
    if (path.startsWith("/comments/"))
      return [
        listing(this.posts.filter((p) => p.data.id === path.split("/")[2])),
        listing(this.comments),
      ];
    if (
      /\/(hot|best|top|new|rising|controversial|search|overview|saved|hidden)$/.test(
        path,
      )
    )
      return listing(this.posts);
    if (request?.method() === "POST") return {};
    return listing([]);
  }
}

export const test = base.extend<{ reddit: RedditMock }>({
  reddit: [
    async ({ page }, use) => {
      await page.addInitScript(() => {
        Object.assign(window, { __E2E_DISABLE_ANIMATIONS: true });
        const handle = "luna@reddit.com";
        const jwt = `rover.${btoa(JSON.stringify({ sub: "luna", iss: "reddit.com" }))}.session`;
        localStorage.setItem(
          "credentials",
          JSON.stringify({ accounts: [{ handle, jwt }], activeHandle: handle }),
        );
        localStorage.setItem("rover-reddit-client-id", "mock");
        localStorage.setItem(
          "rover-reddit-sessions",
          JSON.stringify({
            luna: {
              clientId: "mock",
              accessToken: "mock",
              expiresAt: Date.now() + 3600000,
            },
          }),
        );
      });
      const reddit = new RedditMock();
      await page.route("**/_reddit/upload/", (route) =>
        route.fulfill({ status: 201, body: "" }),
      );
      await page.route("**/_reddit/api/**", async (route) => {
        const json = await reddit.respond(route.request());
        await route.fulfill({ json });
      });
      await use(reddit);
    },
    { auto: true },
  ],
});
export { expect } from "@playwright/test";
