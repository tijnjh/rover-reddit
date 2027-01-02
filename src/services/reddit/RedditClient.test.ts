import { NotFoundError } from "threadiverse";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getVoteErrorMessage } from "#/helpers/errorMessages";
import { buildCommentsTreeWithMissing } from "#/helpers/lemmy";

import { buildAccountJwt, usernameFromJwt } from "./auth";
import RedditClient, { RedditMyUser } from "./RedditClient";

const fetchMock = vi.hoisted(() => vi.fn());
vi.mock("../platformFetch", () => ({ default: fetchMock }));

const link = {
  id: "abc123",
  name: "t3_abc123",
  title: "Hello",
  author: "alice",
  author_fullname: "t2_a1",
  subreddit: "test",
  subreddit_id: "t5_2qh23",
  sr_detail: { community_icon: "https://example.com/icon.png?a=1&amp;b=2" },
  permalink: "/r/test/comments/abc123/hello/",
  url: "https://example.com/a.jpg",
  selftext: "",
  is_self: false,
  created_utc: 1_700_000_000,
  edited: false,
  ups: 10,
  score: 10,
  upvote_ratio: 0.8,
  num_comments: 5,
  over_18: false,
  locked: false,
  stickied: false,
  hidden: false,
  saved: false,
  likes: null,
  distinguished: null,
};

const reply = (id: string, parent: string, replies: unknown = "") => ({
  kind: "t1",
  data: {
    id,
    name: `t1_${id}`,
    author: "bob",
    author_fullname: "t2_b2",
    subreddit: "test",
    subreddit_id: "t5_2qh23",
    link_id: "t3_abc123",
    parent_id: parent,
    body: "hi >!secret!<",
    created_utc: 1_700_000_000,
    edited: false,
    score: 1,
    likes: null,
    saved: false,
    distinguished: null,
    replies,
  },
});

const listing = (children: unknown[], after: string | null = null) => ({
  kind: "Listing",
  data: { after, before: null, children },
});

const requests: { url: string; body?: string }[] = [];

function respond(url: string): unknown {
  if (url.includes("access_token"))
    return { access_token: "token", expires_in: 3600 };
  if (url.includes("/api/info")) return listing([{ kind: "t3", data: link }]);
  if (url.includes("/comments/abc123"))
    return [
      listing([{ kind: "t3", data: link }]),
      listing([
        reply(
          "c1",
          "t3_abc123",
          listing([
            reply("c2", "t1_c1"),
            { kind: "more", data: { count: 3, children: ["c3"] } },
          ]),
        ),
        { kind: "more", data: { count: 1, children: ["c9"] } },
      ]),
    ];
  if (url.includes("/api/v1/me")) return { id: "a1", name: "alice" };
  if (url.includes("/subreddits/mine")) return listing([]);
  if (url.includes("/api/multi/mine"))
    return [
      {
        kind: "LabeledMulti",
        data: {
          name: "tech",
          display_name: "Tech",
          path: "/user/alice/m/tech/",
          subreddits: [{ name: "programming" }, { name: "apple" }],
        },
      },
    ];
  if (url.includes("/api/morechildren"))
    return { json: { data: { things: [reply("c9", "t3_abc123")] } } };

  return listing([{ kind: "t3", data: link }], "t3_next");
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("rover-reddit-client-id", "client");
  requests.length = 0;
  fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
    requests.push({ url, body: init.body as string | undefined });
    return new Response(JSON.stringify(respond(url)));
  });
});

describe("RedditClient", () => {
  it("maps a feed, using an app-only token when logged out", async () => {
    const result = await new RedditClient(undefined).getPosts({
      community_name: "test",
      mode: "lemmyv0",
      sort: "TopWeek",
    });

    expect(requests[0]!.body).toContain("installed_client");
    expect(requests[1]!.url).toContain("/r/test/top?t=week");
    expect(requests[1]!.url).toContain("sr_detail=true");
    expect(result.next_page).toBe("t3_next");

    const { post, community } = result.data[0]!;
    expect(post.url).toBe("https://example.com/a.jpg");
    expect(post.upvotes - post.downvotes).toBe(10);
    expect(community.name).toBe("test");
    expect(community.icon).toBe("https://example.com/icon.png?a=1&b=2");
  });

  it("builds a comment tree and pages in withheld comments", async () => {
    const client = new RedditClient(undefined);
    const first = await client.getComments({ post_id: parseInt("abc123", 36) });
    await client.getPosts({ community_name: "test" });

    const [root] = buildCommentsTreeWithMissing(first.data, false);
    expect(root!.children).toHaveLength(1);
    expect(root!.missing).toBe(3);
    expect(root!.comment_view.comment.content).toContain("::: spoiler");

    const second = await client.getComments({
      post_id: parseInt("abc123", 36),
      page_cursor: first.next_page,
    });
    expect(second.data.map((c) => c.comment.path)).toEqual([
      `0.${parseInt("c9", 36)}`,
    ]);
    expect(second.next_page).toBeUndefined();
  });

  it("votes and reflects the new score", async () => {
    const view = await client().likePost({ post_id: 1, is_upvote: true });

    expect(view.post_view.my_vote).toBe(1);
    expect(view.post_view.post.score).toBe(11);
    expect(requests.at(-1)!.body).toContain("dir=1");
  });

  describe("images in comments", () => {
    const post_id = parseInt("abc123", 36);
    const document = (...ids: string[]) => ({
      output: { document: ids.map((id) => ({ e: "img", id })) },
    });

    function answer(answers: Record<string, unknown>) {
      fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
        requests.push({ url, body: init.body as string | undefined });
        const path = Object.keys(answers).find((path) => url.includes(path));
        return Response.json(path ? answers[path] : respond(url));
      });
    }

    const sentTo = (path: string) =>
      Object.fromEntries(
        new URLSearchParams(
          requests.find(({ url }) => url.includes(path))?.body,
        ),
      );

    it.each([
      [
        "wrapped",
        (form: object) => ({ args: form, asset: { asset_id: "k1" } }),
      ],
      ["bare", (form: object) => form],
    ])("uploads with a %s lease", async (_, lease) => {
      answer({
        "asset.json": lease({
          fields: [
            { name: "acl", value: "private" },
            { name: "key", value: "rte_images/k1" },
          ],
        }),
      });
      const image = new File(["x"], "a.png", { type: "image/png" });

      expect(await client().uploadImage({ image })).toEqual({
        url: "https://reddit-uploaded-media.s3-accelerate.amazonaws.com/rte_images/k1",
        filename: "a.png",
        mediaId: "k1",
      });
      expect(sentTo("asset.json")).toEqual({ mimetype: "image/png" });
      const form = requests.at(-1)!.body as unknown as FormData;
      expect([...form.keys()]).toEqual(["acl", "key", "file"]);
    });

    it("posts rich text and reads the bare answer", async () => {
      answer({
        convert_rte_body_format: document("k1"),
        "/api/comment": { ...reply("c5", "t3_abc123").data, body: "Hi" },
      });

      const { comment_view } = await client().createComment({
        post_id,
        content: "Hi ![img](k1)",
      });

      expect(comment_view.comment.content).toBe("Hi");
      expect(sentTo("convert_rte_body_format")).toEqual({
        output_mode: "rtjson",
        markdown_text: "Hi\n\n![img](k1)",
      });
      expect(sentTo("/api/comment")).toEqual({
        api_type: "json",
        thing_id: "t3_abc123",
        richtext_json: JSON.stringify(document("k1").output),
      });
    });

    it("doesn't post without an image that got lost", async () => {
      answer({ convert_rte_body_format: document("k1") });

      await expect(
        client().createComment({
          post_id,
          content: "![img](k1)\n\n![img](k2)",
        }),
      ).rejects.toThrow("couldn't place an image");
      expect(sentTo("/api/comment")).toEqual({});
    });

    it("doesn't fail when only looking up the post does", async () => {
      fetchMock.mockImplementation(async (url: string) => {
        if (url.includes("/api/info"))
          return Response.json({}, { status: 500 });
        return Response.json(
          url.includes("/api/comment")
            ? { json: { data: { things: [reply("c5", "t3_abc123")] } } }
            : respond(url),
        );
      });

      const { comment_view } = await client().createComment({
        post_id,
        content: "Hi",
      });
      expect(comment_view.post.id).toBe(post_id);
    });

    it("keeps posting text as markdown", async () => {
      answer({
        "/api/comment": {
          json: { errors: [], data: { things: [reply("c5", "t3_abc123")] } },
        },
      });
      await client().createComment({ post_id, content: "Hi" });

      expect(sentTo("convert_rte_body_format")).toEqual({});
      expect(sentTo("/api/comment")).toMatchObject({ text: "Hi" });
    });

    it("keeps the images of an edited comment", async () => {
      const comment = reply("c5", "t3_abc123");
      const url = "https://preview.redd.it/k1.png?width=2&s=3";
      answer({
        "/api/info": listing([
          {
            ...comment,
            data: {
              ...comment.data,
              media_metadata: { k1: { s: { u: url } } },
            },
          },
        ]),
        convert_rte_body_format: document("k1"),
      });

      const { comment_view } = await client().editComment({
        comment_id: parseInt("c5", 36),
        content: `Edited\n\n${url}`,
      });

      expect(sentTo("convert_rte_body_format").markdown_text).toBe(
        "Edited\n\n![img](k1)",
      );
      expect(sentTo("editusertext")).not.toHaveProperty("text");
      expect(sentTo("editusertext")).toHaveProperty("richtext_json");
      expect(comment_view.comment.content).toBe(`Edited\n\n${url}`);
    });
  });

  it("votes on a comment without looking it up first", async () => {
    await client().voteOnComment(parseInt("c1", 36), 1);

    expect(requests.some(({ url }) => url.includes("/api/info"))).toBe(false);
    expect(requests.at(-1)!.url).toContain("/api/vote");
    expect(requests.at(-1)!.body).toBe("id=t1_c1&dir=1");
  });

  it("votes with the exact id of comments with a long id", async () => {
    const id = "nw1abcd12345";
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      requests.push({ url, body: init.body as string | undefined });
      return Response.json(
        url.includes("/comments/abc123")
          ? [
              listing([{ kind: "t3", data: link }]),
              listing([reply(id, "t3_abc123")]),
            ]
          : respond(url),
      );
    });

    const { data } = await client().getComments({
      post_id: parseInt("abc123", 36),
    });
    await client().voteOnComment(data[0]!.comment.id, 1);

    expect(requests.at(-1)!.body).toBe(`id=t1_${id}&dir=1`);
  });

  it("reports why Reddit refused a comment vote", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes("/api/vote"))
        return Response.json(
          { message: "Forbidden", explanation: "this thread is archived" },
          { status: 403 },
        );
      return Response.json(respond(url));
    });

    const error = await client()
      .voteOnComment(parseInt("c1", 36), 1)
      .catch((error: unknown) => error);

    expect(getVoteErrorMessage(error)).toBe(
      "Problem voting: this thread is archived (http_403)",
    );
  });

  it("tells a missing post and subreddit from a failed request", async () => {
    fetchMock.mockImplementation(async () => Response.json(listing([])));

    await expect(client().getPost({ id: 1 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      client().getCommunity({ name: "nope" }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("asks to log in again once access was revoked", async () => {
    const reddit = client();
    localStorage.setItem(
      "rover-reddit-sessions",
      JSON.stringify({
        alice: {
          clientId: "client",
          accessToken: "old",
          expiresAt: 0,
          refreshToken: "revoked",
        },
      }),
    );
    fetchMock.mockImplementation(async () =>
      Response.json({ error: 400 }, { status: 400 }),
    );

    await expect(reddit.getPost({ id: 1 })).rejects.toThrow(
      "Please log in again",
    );
  });

  it("refuses to write when logged out", async () => {
    await expect(
      new RedditClient(undefined).savePost({ post_id: 1, save: true }),
    ).rejects.toThrow("Log in");
  });

  it("lists multireddits and reads their feeds", async () => {
    const reddit = client();
    const site = await reddit.getSite();

    expect((site.my_user as RedditMyUser).multireddits).toEqual([
      {
        owner: "alice",
        name: "tech",
        title: "Tech",
        subreddits: ["apple", "programming"],
      },
    ]);

    await reddit.getPosts({
      sort: "New",
      mode: "lemmyv0",
      multireddit: { owner: "alice", name: "tech" },
    });
    expect(requests.at(-1)!.url).toContain("/user/alice/m/tech/new?");
  });

  it("explains a removal once, as a distinguished comment", async () => {
    await client()
      .removePost({
        post_id: parseInt("abc", 36),
        removed: true,
        reason: "Off topic",
      })
      .catch(() => undefined);

    const writes = requests.filter(({ body }) => body);
    expect(writes.map(({ url }) => url.split("?")[0])).toEqual([
      expect.stringMatching(/\/api\/remove$/),
      expect.stringMatching(/\/api\/comment$/),
    ]);
    expect(writes[1]!.body).toContain("thing_id=t3_abc&text=Off+topic");
  });

  it("only edits what Reddit allows", async () => {
    const reddit = client();
    const id = parseInt("abc", 36);
    const { post_view } = await reddit.getPost({ id });
    requests.length = 0;

    await reddit.editPost({
      post_id: id,
      body: "^new text^",
      nsfw: post_view.post.nsfw,
      spoiler: !post_view.post.spoiler,
    });

    const endpoints = requests
      .filter(({ body }) => body)
      .map(({ url }) => url.split("?")[0]!.split("/").at(-1));

    // Reddit only lets the text of a self post change
    expect(endpoints).toEqual([
      ...(post_view.post.url ? [] : ["editusertext"]),
      post_view.post.spoiler ? "unspoiler" : "spoiler",
    ]);
  });

  it("round trips the account pointer", () => {
    expect(usernameFromJwt(buildAccountJwt("some_user-1"))).toBe("some_user-1");
  });
});

function client() {
  localStorage.setItem(
    "rover-reddit-sessions",
    JSON.stringify({
      alice: {
        clientId: "client",
        accessToken: "user-token",
        expiresAt: Date.now() + 60_000,
      },
    }),
  );
  return new RedditClient("alice");
}
