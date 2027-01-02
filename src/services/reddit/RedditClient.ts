import { chunk, clamp } from "es-toolkit";
import {
  BanFromCommunity,
  BaseClient,
  CommentReport,
  CommentView,
  GetComments,
  GetPosts,
  GetSiteResponse,
  ListCommunities,
  ListingType,
  ListPersonContent,
  Notification,
  NotificationView,
  PageCursor,
  Post,
  PostReport,
  PostView,
  ProviderCapabilities,
  providerCapabilities,
  Search,
  ThreadiverseClient,
  UnsupportedError,
} from "threadiverse";

import uploadForm, { UploadOptions } from "../uploadForm";
import { revokeSession } from "./auth";
import {
  findUploads,
  hasHostedImages,
  restoreUploads,
  separateUploads,
} from "./commentImages";
import { flattenComments, flattenMoreChildren } from "./comments";
import { REDDIT_INSTANCE, uploadBase, UPLOADS } from "./config";
import {
  commentView,
  community,
  communityView,
  convertMarkdown,
  Multireddit,
  multireddit,
  person,
  personView,
  postView,
  toRedditMarkdown,
} from "./convert";
import { notFound, RedditError } from "./errors";
import { getFilters, toggleFiltered, updateFilters } from "./filters";
import { createHttp, Http, Params } from "./http";
import { recall, remember, toId36, toNumericId } from "./ids";
import { parseRedditLink } from "./links";
import { commentSort, postSort, RedditSortParams, searchSort } from "./sorts";
import {
  CommentThing,
  Listing,
  RedditComment,
  RedditFlairTemplate,
  RedditLink,
  RedditMessage,
  RedditMulti,
  RedditRules,
  RedditSubreddit,
  RedditUploadLease,
  RedditUser,
  RedditUserList,
  Reported,
  Thing,
} from "./types";

type LinkThing = Thing<"t3", RedditLink>;
type SubThing = Thing<"t5", RedditSubreddit>;
type ContentThing = LinkThing | Thing<"t1", RedditComment>;
type InboxThing = Thing<"t1", RedditComment> | Thing<"t4", RedditMessage>;

/** Lemmy has no multireddits, so they ride along on the logged in user */
export type RedditMyUser = NonNullable<GetSiteResponse["my_user"]> & {
  multireddits: Multireddit[];
};

export interface LinkFlair {
  id: string;
  text: string;
}

/** What Reddit's posts have on top of Lemmy's */
export interface RedditSubmitOptions {
  spoiler?: boolean;
  sendReplies?: boolean;
  flair?: LinkFlair;
  /** Post to crosspost. Its link and text are used. */
  crosspostId?: number;
}

export type MultiredditId = Pick<Multireddit, "owner" | "name">;

const unsupported = async (): Promise<never> => {
  throw new UnsupportedError("Reddit doesn't offer this to third party apps");
};

const supported: ProviderCapabilities = Object.freeze({
  ...providerCapabilities.lemmyv0,
  blockInstance: false,
  deleteImage: false,
  editCommunityNotifications: false,
  editPostNotifications: false,
  getCaptcha: false,
  getFederatedInstances: false,
  getModlog: false,
  register: false,
  resolveCommentReport: false,
  listCommentReports: false,
  listPostReports: false,
  listReports: false,
  resolvePostReport: false,
});

const limitOf = (limit: number | undefined, fallback = 25) =>
  Math.min(limit ?? fallback, 100);

const after = (cursor: PageCursor | undefined) =>
  typeof cursor === "string" ? cursor : undefined;

const nextPage = (listing: Listing<unknown>) => listing.data.after ?? undefined;

export default class RedditClient extends BaseClient {
  private http: Http;

  constructor(private username: string | undefined) {
    super();
    this.http = createHttp(username);
  }

  // The members ThreadiverseClient adds on top of BaseClient.
  // Rover presents itself as Lemmy v0 so the UI offers those sort options.
  get mode() {
    return "lemmyv0" as const;
  }

  get software() {
    return {
      name: "lemmy",
      version: "0.19.0",
    } as ThreadiverseClient["software"];
  }

  get capabilities() {
    return supported;
  }

  async connect() {
    return {
      mode: this.mode,
      software: this.software,
      capabilities: this.capabilities,
    };
  }

  async supports(endpoint: keyof ProviderCapabilities) {
    return supported[endpoint];
  }

  private me() {
    if (!this.username)
      throw new UnsupportedError("Log in to Reddit to do that");
    return this.username;
  }

  private postId36(id: number) {
    return recall("post", id) ?? toId36(id);
  }

  private commentId36(id: number) {
    return recall("comment", id)?.split(":")[2] ?? toId36(id);
  }

  private userName(id: number) {
    const name = recall("person", id);
    if (!name) throw new UnsupportedError("Unknown user");
    return name;
  }

  private subredditName(id: number) {
    const name = recall("community", id);
    if (!name) throw new UnsupportedError("Unknown subreddit");
    return name;
  }

  private async fetchLink(
    id: number,
    id36 = this.postId36(id),
    signal?: AbortSignal,
  ): Promise<PostView> {
    const listing = await this.http.get<Listing<LinkThing>>(
      "/api/info",
      {
        id: `t3_${id36}`,
      },
      signal,
    );
    const link = listing.data.children[0];
    if (!link) throw notFound("Post not found");
    return postView(link.data);
  }

  private async fetchComment(
    id: number,
    id36 = this.commentId36(id),
    signal?: AbortSignal,
  ): Promise<CommentView> {
    const listing = await this.http.get<Listing<Thing<"t1", RedditComment>>>(
      "/api/info",
      { id: `t1_${id36}` },
      signal,
    );
    const found = listing.data.children[0];
    if (!found) throw notFound("Comment not found");
    return commentView(found.data, { path: this.knownPath(id) });
  }

  private knownPath(id: number) {
    return recall("comment", id)?.split(":")[1];
  }

  // MARK: Session

  async login(): Promise<never> {
    throw new UnsupportedError("Rover logs in through reddit.com");
  }

  async logout() {
    if (this.username) await revokeSession(this.username);
  }

  register = unsupported;
  getCaptcha = unsupported;

  async saveUserSettings(payload: { show_nsfw?: boolean }) {
    if (payload.show_nsfw !== undefined)
      updateFilters(this.me(), { hideNsfw: !payload.show_nsfw });
  }

  async getSite(): Promise<GetSiteResponse> {
    const site: GetSiteResponse = {
      version: this.software.version,
      admins: [],
      site_view: {
        site: { name: "Reddit", ap_id: `https://${REDDIT_INSTANCE}` },
        local_site: {
          captcha_enabled: false,
          email_verification_required: false,
          registration_mode: "closed",
          comment_downvotes: "all",
          comment_upvotes: "all",
          post_downvotes: "all",
          post_upvotes: "all",
          posts: 0,
          comments: 0,
          communities: 0,
          users: 0,
          users_active_day: 0,
          users_active_week: 0,
          users_active_month: 0,
          users_active_half_year: 0,
        },
      },
    };

    if (!this.username) return site;

    const [user, subscriptions, moderated, multireddits, blocked] =
      await Promise.all([
        this.http.get<RedditUser>("/api/v1/me"),
        this.allSubreddits("subscriber"),
        this.allSubreddits("moderator"),
        this.multireddits(),
        this.blockedPeople(),
      ]);
    const filters = getFilters(this.username);
    const me = person(user.name, `t2_${user.id}`, user);

    const myUser: RedditMyUser = {
      multireddits,
      local_user_view: {
        person: me,
        local_user: { admin: false, show_nsfw: !filters.hideNsfw },
      },
      follows: subscriptions.map((sub) => ({
        community: community(sub.display_name, sub.name, sub),
        follower: me,
      })),
      moderates: moderated.map((sub) => ({
        community: community(sub.display_name, sub.name, sub),
        moderator: me,
      })),
      community_blocks: filters.communities.map(({ id, name }) =>
        community(name, `t5_${toId36(id)}`),
      ),
      instance_blocks: [],
      person_blocks: [
        ...blocked,
        ...filters.people.map(({ id, name }) =>
          person(name, `t2_${toId36(id)}`),
        ),
      ],
    };
    site.my_user = myUser;

    return site;
  }

  private async blockedPeople() {
    try {
      const { data } = await this.http.get<RedditUserList>("/prefs/blocked");
      return data.children.map(({ id, name }) => person(name, id));
    } catch (error) {
      // Not worth failing the whole login over
      console.warn("Couldn't load blocked users", error);
      return [];
    }
  }

  private async multireddits() {
    try {
      const multis =
        await this.http.get<Thing<"LabeledMulti", RedditMulti>[]>(
          "/api/multi/mine",
        );

      return multis
        .map((multi) => multireddit(multi.data))
        .sort((a, b) => a.title.localeCompare(b.title));
    } catch (error) {
      // Not worth failing the whole login over
      console.warn("Couldn't load multireddits", error);
      return [];
    }
  }

  private async allSubreddits(where: "subscriber" | "moderator") {
    const result: RedditSubreddit[] = [];
    let cursor: string | undefined;

    // Capped to stay inside Reddit's rate limit
    for (let page = 0; page < 10; page++) {
      const listing = await this.http.get<Listing<SubThing>>(
        `/subreddits/mine/${where}`,
        { limit: 100, after: cursor },
      );
      result.push(...listing.data.children.map((c) => c.data));
      cursor = nextPage(listing);
      if (!cursor) break;
    }

    return result;
  }

  // MARK: Posts

  private feedPrefix(type: ListingType | undefined) {
    switch (type) {
      case "subscribed":
        // Logged out there's no home feed
        return this.username ? "" : "/r/popular";
      case "moderator_view":
        return "/r/mod";
      case "local":
        return "/r/popular";
      default:
        return "/r/all";
    }
  }

  private postsPrefix(payload: GetPosts) {
    const name =
      payload.community_name?.split("@")[0] ??
      (payload.community_id
        ? this.subredditName(payload.community_id)
        : undefined);

    return name ? `/r/${name}` : this.feedPrefix(payload.type_);
  }

  async getPosts(
    payload: GetPosts & RedditSortParams & { multireddit?: MultiredditId },
  ) {
    const [sort, t] = postSort(
      payload.redditSort ?? payload.sort,
      payload.redditTime,
    );
    const { multireddit } = payload;
    const prefix = multireddit
      ? `/user/${multireddit.owner}/m/${multireddit.name}`
      : this.postsPrefix(payload);

    const listing = await this.http.get<Listing<LinkThing>>(
      `${prefix}/${sort === "best" && prefix ? "hot" : sort}`,
      {
        t,
        limit: limitOf(payload.limit),
        after: after(payload.page_cursor),
        sr_detail: true,
        // Rover filters hidden posts itself, so that they can be shown again
        show: "all",
      },
    );

    return {
      data: listing.data.children.map((c) => postView(c.data)),
      next_page: nextPage(listing),
    };
  }

  private hideQueue = new Map<string, boolean>();
  private hideTimer?: ReturnType<typeof setTimeout>;

  /**
   * Posts can be hidden in quick succession while scrolling, so they're sent
   * to Reddit together
   */
  setPostsHidden(ids: number[], hidden: boolean) {
    this.me();
    for (const id of ids) this.hideQueue.set(`t3_${this.postId36(id)}`, hidden);

    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      this.flushHidden().catch((error) =>
        console.warn("Couldn't sync hidden posts", error),
      );
    }, 1_000);
  }

  private async flushHidden() {
    const queued = [...this.hideQueue];
    this.hideQueue.clear();

    for (const hidden of [true, false]) {
      const names = queued.filter((q) => q[1] === hidden).map(([name]) => name);
      for (const id of chunk(names, 50))
        await this.act(hidden ? "/api/hide" : "/api/unhide", {
          id: id.join(","),
        });
    }
  }

  async listPersonHidden(payload: {
    limit?: number;
    page_cursor?: PageCursor;
  }) {
    await this.flushHidden();
    return this.userContent(`/user/${this.me()}/hidden`, {
      limit: limitOf(payload.limit),
      after: after(payload.page_cursor),
    });
  }

  async unhideAllPosts() {
    await this.flushHidden();

    // Unhidden posts leave the listing, so its first page keeps moving up
    for (let page = 0; page < 10; page++) {
      const { data } = await this.http.get<Listing<LinkThing>>(
        `/user/${this.me()}/hidden`,
        { limit: 100 },
      );
      const names = data.children.map((child) => child.data.name);
      if (!names.length) return;

      for (const id of chunk(names, 50))
        await this.act("/api/unhide", { id: id.join(",") });
    }
  }

  async getPost(payload: { id: number; comment_id?: number }) {
    const stored = payload.comment_id
      ? recall("comment", payload.comment_id)
      : undefined;
    const id = stored
      ? toNumericId(stored.split(":")[0]!)
      : (payload.id as number);

    return { post_view: await this.fetchLink(id) };
  }

  async createPost(
    payload: Parameters<BaseClient["createPost"]>[0] & RedditSubmitOptions,
  ) {
    this.me();
    const startedAt = Date.now() / 1_000;
    const isImage = !!payload.url?.startsWith(`${UPLOADS}/`);

    const kind = (() => {
      if (payload.crosspostId) return "crosspost";
      if (isImage) return "image";
      return payload.url ? "link" : "self";
    })();

    const response = await this.http.post<{ json: { data: { id?: string } } }>(
      "/api/submit",
      {
        api_type: "json",
        sr: this.subredditName(payload.community_id),
        title: payload.name,
        kind,
        url: payload.crosspostId ? undefined : payload.url,
        crosspost_fullname: payload.crosspostId
          ? `t3_${this.postId36(payload.crosspostId)}`
          : undefined,
        // Links and images can have text too
        text:
          kind === "crosspost"
            ? undefined
            : toRedditMarkdown(payload.body ?? "") ||
              (kind === "self" ? "" : undefined),
        nsfw: payload.nsfw,
        spoiler: payload.spoiler,
        sendreplies: payload.sendReplies ?? true,
        flair_id: payload.flair?.id,
        flair_text: payload.flair?.text,
        // Reddit otherwise refuses links that were posted before
        resubmit: true,
      },
    );

    const { id } = response.json.data;
    if (id) return { post_view: await this.fetchLink(toNumericId(id)) };

    return { post_view: await this.waitForPost(payload.name, startedAt) };
  }

  /** Image posts are made in the background, and Reddit doesn't say which id */
  private async waitForPost(title: string, startedAt: number) {
    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 1_500));

      const { data } = await this.http.get<Listing<LinkThing>>(
        `/user/${this.me()}/submitted`,
        { sort: "new", limit: 5 },
      );
      const created = data.children.find(
        (child) =>
          child.data.title === title.trim() &&
          child.data.created_utc > startedAt - 60,
      );
      if (created) return postView(created.data);
    }

    throw new RedditError("image_processing");
  }

  /** Empty when the subreddit has none, or doesn't let the user choose */
  async getLinkFlairs(communityId: number): Promise<LinkFlair[]> {
    try {
      const flairs = await this.http.get<RedditFlairTemplate[]>(
        `/r/${this.subredditName(communityId)}/api/link_flair_v2`,
      );
      return flairs
        .filter((flair) => flair.text)
        .map(({ id, text }) => ({ id, text }));
    } catch (error) {
      if (error instanceof RedditError && error.status === 403) return [];
      throw error;
    }
  }

  async getRules(communityName: string): Promise<string[]> {
    const { rules } = await this.http.get<RedditRules>(
      `/r/${communityName}/about/rules`,
    );
    return rules.map((rule) => rule.violation_reason || rule.short_name);
  }

  async uploadImage({ image, ...options }: { image: File } & UploadOptions) {
    this.me();
    if (!image.type.startsWith("image/"))
      throw new UnsupportedError("Reddit only lets Rover upload images");

    const lease = await this.http.post<RedditUploadLease>(
      "/api/media/asset.json",
      // With a `filepath`, listings say the image failed, even though it's fine
      { mimetype: image.type },
      options.signal,
    );
    const { fields } = "args" in lease ? lease.args : lease;

    const form = new FormData();
    for (const { name, value } of fields) form.append(name, value);
    form.append("file", image);

    const status = await uploadForm(uploadBase(), form, options);
    if (status < 200 || status >= 300)
      throw new RedditError("upload_failed", status);

    const key = fields.find(({ name }) => name === "key")!.value;
    return {
      url: `${UPLOADS}/${key}`,
      filename: image.name,
      mediaId: lease.asset?.asset_id ?? key.split("/").at(-1)!,
    };
  }

  async editPost(
    payload: Parameters<BaseClient["editPost"]>[0] & RedditSubmitOptions,
  ) {
    // Reddit only allows editing the text of self posts, and marking
    const id = `t3_${this.postId36(payload.post_id)}`;
    const { post } = await this.fetchLink(payload.post_id);

    if (typeof payload.body === "string" && !post.url)
      await this.act("/api/editusertext", {
        api_type: "json",
        thing_id: id,
        text: toRedditMarkdown(payload.body),
      });
    if (payload.nsfw !== undefined && payload.nsfw !== post.nsfw)
      await this.act(payload.nsfw ? "/api/marknsfw" : "/api/unmarknsfw", {
        id,
      });
    if (payload.spoiler !== undefined && payload.spoiler !== post.spoiler)
      await this.act(payload.spoiler ? "/api/spoiler" : "/api/unspoiler", {
        id,
      });

    return { post_view: await this.fetchLink(payload.post_id) };
  }

  private async act(path: string, form: Params) {
    this.me();
    await this.http.post(path, form);
  }

  async likePost(payload: { post_id: number; is_upvote?: boolean }) {
    const view = await this.fetchLink(payload.post_id);
    const vote = voteValue(payload.is_upvote);
    await this.act("/api/vote", {
      id: `t3_${this.postId36(payload.post_id)}`,
      dir: vote,
    });
    applyVote(view.post, view.my_vote ?? 0, vote);

    return { post_view: { ...view, my_vote: vote || undefined } };
  }

  async savePost(payload: { post_id: number; save: boolean }) {
    await this.act(payload.save ? "/api/save" : "/api/unsave", {
      id: `t3_${this.postId36(payload.post_id)}`,
    });
    const view = await this.fetchLink(payload.post_id);
    return { post_view: { ...view, saved: payload.save } };
  }

  async deletePost(payload: { post_id: number; deleted: boolean }) {
    if (!payload.deleted)
      throw new UnsupportedError("Reddit can't restore deleted posts");

    const view = await this.fetchLink(payload.post_id);
    await this.act("/api/del", {
      id: `t3_${this.postId36(payload.post_id)}`,
    });
    return {
      post_view: { ...view, post: { ...view.post, deleted: true } },
    };
  }

  async markPostAsRead() {
    // Reddit keeps no read state for posts
  }

  // MARK: Comments

  // Reddit permits a single outstanding morechildren request per client.
  private moreQueue: Promise<void> = Promise.resolve();

  async moreReplies(
    post: Post,
    ids: string[],
    sort: string | undefined,
    parentPath = "0",
    signal?: AbortSignal,
  ) {
    const request = this.moreQueue.then(() =>
      this.http.get<{
        json: { data: { things: CommentThing[] } };
      }>(
        "/api/morechildren",
        {
          api_type: "json",
          link_id: `t3_${this.postId36(post.id)}`,
          children: ids.slice(0, 100).join(","),
          sort: commentSort(sort),
          limit_children: false,
        },
        signal,
      ),
    );
    this.moreQueue = request.then(
      () => undefined,
      () => undefined,
    );
    const things = (await request).json.data.things;
    return flattenMoreChildren(things, post, parentPath);
  }

  async getComments(
    payload: GetComments & RedditSortParams & { redditContext?: number },
    options?: { signal?: AbortSignal | null },
  ) {
    const signal = options?.signal ?? undefined;
    const sort = commentSort(payload.redditSort ?? payload.sort);
    const data: CommentView[] = [];

    // Subreddit and moderator comment feeds use ordinary Reddit cursors.
    if (
      !payload.post_id &&
      !payload.parent_id &&
      (payload.community_name ||
        payload.community_id ||
        payload.type_ === "moderator_view")
    ) {
      const name =
        payload.community_name ??
        (payload.community_id
          ? this.subredditName(payload.community_id)
          : "mod");
      const listing = await this.http.get<Listing<Thing<"t1", RedditComment>>>(
        `/r/${name}/comments`,
        {
          limit: limitOf(payload.limit),
          after: after(payload.page_cursor),
        },
        signal,
      );
      return {
        data: listing.data.children.map((thing) => commentView(thing.data)),
        next_page: nextPage(listing),
      };
    }

    // Following pages of a thread
    if (typeof payload.page_cursor === "string") {
      const { postId, ids } = JSON.parse(payload.page_cursor) as {
        postId: string;
        ids: string[];
      };
      const parentPost = (
        await this.fetchLink(toNumericId(postId), postId, signal)
      ).post;
      const replies = await this.moreReplies(
        parentPost,
        ids,
        payload.redditSort ?? payload.sort,
        "0",
        signal,
      );
      const rest = ids.slice(100);

      return {
        data: replies,
        next_page: rest.length
          ? JSON.stringify({ postId, ids: rest })
          : undefined,
      };
    }

    const commentId = payload.parent_id;
    const stored = commentId ? recall("comment", commentId) : undefined;
    let postId =
      stored?.split(":")[0] ??
      (payload.post_id ? this.postId36(payload.post_id) : undefined);

    // A comment opened from a link: look up which thread it's in
    if (!postId && commentId)
      postId = this.postId36(
        (await this.fetchComment(commentId, undefined, signal)).post.id,
      );

    if (!postId) return { data };

    const [links, comments] = await this.http.get<
      [Listing<LinkThing>, Listing<CommentThing>]
    >(
      `/comments/${postId}`,
      {
        comment: commentId ? this.commentId36(commentId) : undefined,
        context: payload.redditContext,
        sort,
        // Lemmy counts depth from the post, Reddit from the requested comment
        depth: Math.min(payload.max_depth ?? 8, 10),
        limit: commentId ? 200 : limitOf(payload.limit, 100),
      },
      signal,
    );

    const parentPost = postView(links.data.children[0]!.data).post;
    const parentPath =
      payload.redditContext != null
        ? "0"
        : stored?.split(":")[1]?.split(".").slice(0, -1).join(".") || "0";
    const more = flattenComments(
      comments.data.children,
      parentPath,
      parentPost,
      data,
    );

    return {
      data,
      threadPost: parentPost,
      next_page: more.length
        ? JSON.stringify({ postId, ids: more })
        : undefined,
    };
  }

  /** Markdown, or rich text if there are images in it */
  private async commentBody(markdown: string): Promise<Params> {
    const uploads = findUploads(markdown);
    if (!uploads.length) return { text: markdown };

    const { output } = await this.http.post<{ output: unknown }>(
      "/api/convert_rte_body_format",
      { output_mode: "rtjson", markdown_text: separateUploads(markdown) },
    );
    const richtext_json = JSON.stringify(output) ?? "";
    if (!uploads.every((id) => richtext_json.includes(`"id":"${id}"`)))
      throw new RedditError("image_lost");

    return { richtext_json };
  }

  async createComment(payload: Parameters<BaseClient["createComment"]>[0]) {
    this.me();
    const postId = this.postId36(payload.post_id);
    const post = async () => {
      // Reddit answers rich text with just the comment
      const response = await this.http.post<
        | RedditComment
        | { json: { data: { things: Thing<"t1", RedditComment>[] } } }
      >("/api/comment", {
        api_type: "json",
        thing_id: payload.parent_id
          ? `t1_${this.commentId36(payload.parent_id)}`
          : `t3_${postId}`,
        ...(await this.commentBody(toRedditMarkdown(payload.content))),
      });
      return "json" in response ? response.json.data.things[0]!.data : response;
    };

    const [created, parentPost] = await Promise.all([
      post(),
      // Not worth telling that posting failed when it didn't
      this.fetchLink(payload.post_id).then(
        (view) => view.post,
        () => undefined,
      ),
    ]);
    const parentPath = payload.parent_id
      ? (this.knownPath(payload.parent_id) ?? `0.${payload.parent_id}`)
      : "0";

    return {
      comment_view: commentView(created, {
        path: `${parentPath}.${toNumericId(created.id)}`,
        parentPost,
      }),
    };
  }

  async editComment(payload: { comment_id: number; content?: string }) {
    const text = toRedditMarkdown(payload.content ?? "");
    const thing_id = `t1_${this.commentId36(payload.comment_id)}`;

    const existing = hasHostedImages(text)
      ? await this.commentMediaIds(thing_id)
      : [];
    await this.act("/api/editusertext", {
      api_type: "json",
      thing_id,
      ...(await this.commentBody(restoreUploads(text, existing))),
    });
    const view = await this.fetchComment(payload.comment_id);
    view.comment.content = convertMarkdown(text);
    return { comment_view: view };
  }

  private async commentMediaIds(id: string) {
    const { data } = await this.http.get<Listing<Thing<"t1", RedditComment>>>(
      "/api/info",
      { id },
    );
    return Object.keys(data.children[0]?.data.media_metadata ?? {});
  }

  /** Unlike `likeComment`, this doesn't depend on looking up the comment */
  async voteOnComment(id: number, vote: 1 | -1 | 0) {
    await this.act("/api/vote", {
      id: `t1_${this.commentId36(id)}`,
      dir: vote,
    });
  }

  async likeComment(payload: { comment_id: number; is_upvote?: boolean }) {
    const vote = voteValue(payload.is_upvote);
    await this.voteOnComment(payload.comment_id, vote);

    const view = await this.fetchComment(payload.comment_id);
    applyVote(view.comment, view.my_vote ?? 0, vote);

    return { comment_view: { ...view, my_vote: vote || undefined } };
  }

  async saveComment(payload: { comment_id: number; save: boolean }) {
    await this.act(payload.save ? "/api/save" : "/api/unsave", {
      id: `t1_${this.commentId36(payload.comment_id)}`,
    });
    const view = await this.fetchComment(payload.comment_id);
    return { comment_view: { ...view, saved: payload.save } };
  }

  async deleteComment(payload: { comment_id: number; deleted: boolean }) {
    if (!payload.deleted)
      throw new UnsupportedError("Reddit can't restore deleted comments");

    const view = await this.fetchComment(payload.comment_id);
    await this.act("/api/del", {
      id: `t1_${this.commentId36(payload.comment_id)}`,
    });
    view.comment.deleted = true;
    return { comment_view: view };
  }

  // MARK: Subreddits

  async getCommunity(payload: { id?: number; name?: string }) {
    const name = payload.name?.split("@")[0] ?? this.subredditName(payload.id!);
    const response = await this.http.get<SubThing>(`/r/${name}/about`);
    // Nonexistent subreddits redirect to a search listing
    if (response.kind !== "t5") throw notFound("Subreddit not found");

    return {
      community_view: communityView(response.data),
      moderators: [],
    };
  }

  async listCommunities(payload: ListCommunities) {
    const path = (() => {
      if (this.username && payload.type_ === "subscribed")
        return "/subreddits/mine/subscriber";
      if (this.username && payload.type_ === "moderator_view")
        return "/subreddits/mine/moderator";
      return payload.sort === "New" ? "/subreddits/new" : "/subreddits/popular";
    })();
    const listing = await this.http.get<Listing<SubThing>>(path, {
      limit: limitOf(payload.limit),
      after: after(payload.page_cursor),
    });

    return {
      data: listing.data.children.map((c) => communityView(c.data)),
      next_page: nextPage(listing),
    };
  }

  async getRandomCommunity() {
    const listing = await this.http.get<Listing<SubThing>>(
      "/subreddits/popular",
      { limit: 100 },
    );
    const subs = listing.data.children;
    const pick = subs[Math.floor(Math.random() * subs.length)];
    if (!pick) throw new UnsupportedError("No subreddits available");
    return { community_view: communityView(pick.data) };
  }

  async followCommunity(payload: { community_id: number; follow: boolean }) {
    const name = this.subredditName(payload.community_id);
    await this.act("/api/subscribe", {
      action: payload.follow ? "sub" : "unsub",
      sr_name: name,
    });
    const { community_view } = await this.getCommunity({ name });

    return {
      community_view: {
        ...community_view,
        subscribed: payload.follow
          ? ("Subscribed" as const)
          : ("NotSubscribed" as const),
      },
    };
  }

  async blockCommunity(payload: { community_id: number; block: boolean }) {
    const name = this.subredditName(payload.community_id);
    updateFilters(this.me(), {
      communities: toggleFiltered(
        getFilters(this.me()).communities,
        { id: payload.community_id, name },
        payload.block,
      ),
    });
    const { community_view } = await this.getCommunity({ name });

    return { community_view: { ...community_view, blocked: payload.block } };
  }

  blockInstance = unsupported;
  editCommunityNotifications = unsupported;
  editPostNotifications = unsupported;
  getFederatedInstances = unsupported;

  // MARK: Users

  private async fetchUser(name: string) {
    const response = await this.http.get<Thing<"t2", RedditUser>>(
      `/user/${name}/about`,
    );
    return personView(response.data);
  }

  async getPersonDetails(
    payload: { person_id: number } | { username: string },
  ) {
    const name =
      "username" in payload
        ? payload.username.split("@")[0]!
        : this.userName(payload.person_id);

    return { person_view: await this.fetchUser(name), moderates: [] };
  }

  async blockPerson(payload: { person_id: number; block: boolean }) {
    const name = this.userName(payload.person_id);
    const { people } = getFilters(this.me());
    const target = { id: payload.person_id, name };

    if (!payload.block && people.some(({ id }) => id === target.id)) {
      updateFilters(this.me(), {
        people: toggleFiltered(people, target, false),
      });
    } else if (payload.block) {
      try {
        await this.act("/api/block_user", { name });
      } catch (error) {
        // Reddit only lets some apps block people, and logins from before
        // Rover asked for permission can't. Hide them in Rover regardless.
        if (!(error instanceof RedditError && error.status === 403))
          throw error;
        updateFilters(this.me(), {
          people: toggleFiltered(people, target, true),
        });
      }
    } else {
      const me = await this.http.get<RedditUser>("/api/v1/me");
      await this.act("/api/unfriend", {
        name,
        container: `t2_${me.id}`,
        type: "enemy",
      });
    }

    return { person_view: await this.fetchUser(name) };
  }

  private async userContent(path: string, params: Params) {
    const listing = await this.http.get<Listing<ContentThing>>(path, params);

    return {
      data: listing.data.children.map((child) =>
        child.kind === "t3" ? postView(child.data) : commentView(child.data),
      ),
      next_page: nextPage(listing),
    };
  }

  async listPersonContent(payload: ListPersonContent & RedditSortParams) {
    const name =
      ("username" in payload && payload.username?.split("@")[0]) ||
      this.userName(payload.person_id!);
    const where = (() => {
      switch (payload.type) {
        case "posts":
          return "submitted";
        case "comments":
          return "comments";
        default:
          return "overview";
      }
    })();
    const [sort, t] = postSort(payload.sort ?? "New", payload.redditTime);

    return this.userContent(`/user/${name}/${where}`, {
      sort,
      t,
      limit: limitOf(payload.limit),
      after: after(payload.page_cursor),
    });
  }

  async listPersonSaved(payload: { limit?: number; page_cursor?: PageCursor }) {
    return this.userContent(`/user/${this.me()}/saved`, {
      limit: limitOf(payload.limit),
      after: after(payload.page_cursor),
    });
  }

  async listPersonLiked(payload: {
    like_type: "liked_only" | "disliked_only";
    limit?: number;
    page_cursor?: PageCursor;
  }) {
    const where = payload.like_type === "liked_only" ? "upvoted" : "downvoted";

    return this.userContent(`/user/${this.me()}/${where}`, {
      limit: limitOf(payload.limit),
      after: after(payload.page_cursor),
    });
  }

  // MARK: Search

  async search(
    payload: Search & RedditSortParams,
    options?: { signal?: AbortSignal },
  ) {
    const q = payload.search_term;
    const params = {
      q,
      limit: limitOf(payload.limit),
      after: after(payload.page_cursor),
      include_over_18: "on",
    };

    switch (payload.type_) {
      case "communities": {
        const listing = await this.http.get<Listing<SubThing>>(
          "/subreddits/search",
          {
            ...params,
            sort: payload.redditSort === "Activity" ? "activity" : "relevance",
          },
          options?.signal,
        );
        return {
          data: listing.data.children.map((c) => communityView(c.data)),
          next_page: nextPage(listing),
        };
      }
      case "users": {
        const listing = await this.http.get<Listing<Thing<"t2", RedditUser>>>(
          "/users/search",
          params,
          options?.signal,
        );
        return {
          data: listing.data.children
            .filter((c) => !c.data.is_suspended)
            .map((c) => personView(c.data)),
          next_page: nextPage(listing),
        };
      }
      case "comments":
        // Reddit has no comment search in its API
        return { data: [] };
      default: {
        const name =
          payload.community_name?.split("@")[0] ??
          (payload.community_id
            ? this.subredditName(payload.community_id)
            : undefined);
        const [sort, t] = searchSort(
          payload.redditSort ?? ("sort" in payload ? payload.sort : undefined),
        );
        const listing = await this.http.get<Listing<LinkThing>>(
          name ? `/r/${name}/search` : "/search",
          {
            ...params,
            restrict_sr: name ? "on" : undefined,
            sort,
            t,
            type: "link",
            sr_detail: true,
          },
          options?.signal,
        );
        return {
          data: listing.data.children.map((c) => postView(c.data)),
          next_page: nextPage(listing),
        };
      }
    }
  }

  async resolveObject(
    payload: { q: string },
    options?: { signal?: AbortSignal },
  ) {
    const target = parseRedditLink(payload.q);
    switch (target?.type) {
      case "post":
        return {
          post: await this.fetchLink(
            toNumericId(target.postId),
            target.postId,
            options?.signal,
          ),
        };
      case "comment":
        return {
          comment: await this.fetchComment(
            toNumericId(target.commentId),
            target.commentId,
            options?.signal,
          ),
        };
      case "community":
        return {
          community: (await this.getCommunity({ name: target.name }))
            .community_view,
        };
      case "user":
        return { person: await this.fetchUser(target.name) };
      default:
        throw new UnsupportedError("Not a Reddit link");
    }
  }

  async getSiteMetadata() {
    return { metadata: {} };
  }

  // MARK: Inbox

  private inboxView(thing: InboxThing): NotificationView {
    const me = person(this.me(), undefined);
    const { data } = thing;
    const id = toNumericId(data.id);
    remember("message", id, data.name);

    const base: Omit<Notification, "kind" | "creator_id"> = {
      id,
      recipient_id: me.id,
      read: !data.new,
      published_at: new Date(data.created_utc * 1_000).toISOString(),
    };

    if (thing.kind === "t4") {
      const message = thing.data;
      const creator = person(
        message.author ?? message.subreddit ?? "reddit",
        message.author_fullname,
      );
      // Sent messages have the other person as destination
      const sentByMe = creator.name === me.name;
      const recipient = sentByMe ? person(message.dest, undefined) : me;
      const author = sentByMe ? me : creator;

      return {
        notification: {
          ...base,
          kind: "private_message",
          creator_id: author.id,
          private_message_id: id,
        },
        data: {
          type_: "private_message",
          creator: author,
          recipient,
          private_message: {
            id,
            creator_id: author.id,
            recipient_id: recipient.id,
            content: convertMarkdown(message.body),
            published_at: base.published_at,
            ap_id: `https://${REDDIT_INSTANCE}/message/messages/${message.id}`,
            local: true,
            deleted: false,
          },
        },
      };
    }

    const view = commentView(thing.data);
    return {
      notification: {
        ...base,
        kind: thing.data.type === "username_mention" ? "mention" : "reply",
        creator_id: view.creator.id,
        comment_id: view.comment.id,
      },
      data: { type_: "comment", ...view },
    };
  }

  async getNotifications(
    payload: Parameters<BaseClient["getNotifications"]>[0],
  ) {
    this.me();
    const where = (() => {
      if (payload.unread_only) return "unread";
      switch (payload.type_) {
        case "mention":
          return "mentions";
        case "private_message":
          return "messages";
        default:
          return "inbox";
      }
    })();

    const listing = await this.http.get<
      Listing<InboxThing & { data: { replies?: unknown } }>
    >(`/message/${where}`, {
      limit: limitOf(payload.limit),
      after: after(payload.page_cursor),
      mark: false,
    });

    // Message threads nest their replies
    const things = listing.data.children.flatMap((thing) => {
      const replies = thing.data.replies as
        Listing<InboxThing> | "" | undefined;
      return thing.kind === "t4" && replies
        ? [thing, ...replies.data.children]
        : [thing];
    });

    const data = things
      .map((thing) => this.inboxView(thing))
      .filter(
        (view) =>
          !payload.type_ ||
          payload.type_ === "all" ||
          view.notification.kind === payload.type_,
      );

    return { data, next_page: nextPage(listing) };
  }

  async getUnreadCount() {
    const { data } = await this.getNotifications({
      unread_only: true,
      limit: 100,
    });
    const count = (kind: string) =>
      data.filter((n) => n.notification.kind === kind).length;

    return {
      replies: count("reply"),
      mentions: count("mention"),
      private_messages: count("private_message"),
    };
  }

  async markNotificationAsRead(payload: {
    notification_id: number;
    read: boolean;
  }) {
    const fullname = recall("message", payload.notification_id);
    if (!fullname) return;

    await this.act(payload.read ? "/api/read_message" : "/api/unread_message", {
      id: fullname,
    });
  }

  async markAllAsRead() {
    await this.act("/api/read_all_messages", {});
  }

  async createPrivateMessage(payload: {
    content: string;
    recipient_id: number;
  }) {
    const to = this.userName(payload.recipient_id);
    await this.act("/api/compose", {
      api_type: "json",
      to,
      subject: "Message from Rover",
      text: toRedditMarkdown(payload.content),
    });

    const me = person(this.me(), undefined);
    const recipient = person(to, undefined);
    const published_at = new Date().toISOString();
    const id = Date.now();

    return {
      private_message_view: {
        creator: me,
        recipient,
        private_message: {
          id,
          creator_id: me.id,
          recipient_id: payload.recipient_id,
          content: payload.content,
          published_at,
          ap_id: `https://${REDDIT_INSTANCE}/message/messages/`,
          local: true,
          deleted: false,
        },
      },
    };
  }

  // MARK: Moderation and reports

  async createPrivateMessageReport(payload: {
    private_message_id: number;
    reason: string;
  }) {
    const thing_id = recall("message", payload.private_message_id);
    if (!thing_id) throw new UnsupportedError("Unknown message");

    await this.act("/api/report", {
      api_type: "json",
      thing_id,
      reason: payload.reason,
    });
  }

  async createPostReport(payload: { post_id: number; reason: string }) {
    await this.act("/api/report", {
      api_type: "json",
      thing_id: `t3_${this.postId36(payload.post_id)}`,
      reason: payload.reason,
    });
  }

  async createCommentReport(payload: { comment_id: number; reason: string }) {
    await this.act("/api/report", {
      api_type: "json",
      thing_id: `t1_${this.commentId36(payload.comment_id)}`,
      reason: payload.reason,
    });
  }

  /** Reddit gives removal reasons as a comment made by a moderator */
  private async giveRemovalReason(thing_id: string, text: string) {
    const response = await this.http.post<{
      json: { data: { things: Thing<"t1", RedditComment>[] } };
    }>("/api/comment", { api_type: "json", thing_id, text });

    await this.act("/api/distinguish", {
      api_type: "json",
      id: response.json.data.things[0]!.data.name,
      how: "yes",
      sticky: thing_id.startsWith("t3_") || undefined,
    });
  }

  private async remove(id: string, removed: boolean, reason?: string) {
    if (!removed) return this.act("/api/approve", { id });

    await this.act("/api/remove", { id, spam: false });
    if (reason?.trim()) await this.giveRemovalReason(id, reason.trim());
  }

  async removePost(payload: {
    post_id: number;
    removed: boolean;
    reason?: string;
  }) {
    await this.remove(
      `t3_${this.postId36(payload.post_id)}`,
      payload.removed,
      payload.reason,
    );
    const view = await this.fetchLink(payload.post_id);
    view.post.removed = payload.removed;
    return { post_view: view };
  }

  async removeComment(payload: {
    comment_id: number;
    removed: boolean;
    reason?: string;
  }) {
    await this.remove(
      `t1_${this.commentId36(payload.comment_id)}`,
      payload.removed,
      payload.reason,
    );
    const view = await this.fetchComment(payload.comment_id);
    view.comment.removed = payload.removed;
    return { comment_view: view };
  }

  async lockPost(payload: { post_id: number; locked: boolean }) {
    await this.act(payload.locked ? "/api/lock" : "/api/unlock", {
      id: `t3_${this.postId36(payload.post_id)}`,
    });
    const view = await this.fetchLink(payload.post_id);
    view.post.locked = payload.locked;
    return { post_view: view };
  }

  async featurePost(payload: { post_id: number; featured: boolean }) {
    await this.act("/api/set_subreddit_sticky", {
      api_type: "json",
      id: `t3_${this.postId36(payload.post_id)}`,
      state: payload.featured,
    });
    const view = await this.fetchLink(payload.post_id);
    view.post.featured_community = payload.featured;
    return { post_view: view };
  }

  async banFromCommunity(payload: BanFromCommunity) {
    const name = this.userName(payload.person_id);
    const relationship = { api_type: "json", name, type: "banned" };
    const sub = `/r/${this.subredditName(payload.community_id)}`;

    if (payload.ban)
      await this.act(`${sub}/api/friend`, {
        ...relationship,
        // In days, up to 999. Without it the ban is permanent.
        duration: payload.expires_at
          ? clamp(
              Math.ceil((payload.expires_at - Date.now() / 1_000) / 86_400),
              1,
              999,
            )
          : undefined,
        ban_reason: payload.reason?.slice(0, 100),
        ban_message: payload.reason,
      });
    else await this.act(`${sub}/api/unfriend`, relationship);
  }

  /** What's waiting for a moderator: reported and held back content */
  async getModqueue(payload: {
    community_name?: string;
    limit?: number;
    page_cursor?: PageCursor;
  }) {
    return this.userContent(
      `/r/${payload.community_name ?? "mod"}/about/modqueue`,
      {
        limit: limitOf(payload.limit),
        after: after(payload.page_cursor),
      },
    );
  }

  /** Open reports in every subreddit the user moderates */
  async getReports() {
    const posts: PostReport[] = [];
    const comments: CommentReport[] = [];
    let cursor: string | undefined;

    for (let page = 0; page < 10; page++) {
      const listing = await this.http.get<Listing<ContentThing>>(
        "/r/mod/about/reports",
        { limit: 100, after: cursor },
      );

      for (const thing of listing.data.children) {
        const { data } = thing;

        for (const reason of reportReasons(data)) {
          const report = {
            id: posts.length + comments.length,
            creator_id: 0,
            published_at: new Date(data.created_utc * 1_000).toISOString(),
            reason,
            resolved: false,
          };

          if (thing.kind === "t3")
            posts.push({
              ...report,
              post_id: toNumericId(data.id),
              original_post_name: thing.data.title,
            });
          else
            comments.push({
              ...report,
              comment_id: toNumericId(data.id),
              original_comment_text: thing.data.body,
            });
        }
      }

      cursor = nextPage(listing);
      if (!cursor) break;
    }

    return { posts, comments };
  }

  async distinguishComment(payload: {
    comment_id: number;
    distinguished: boolean;
  }) {
    await this.act("/api/distinguish", {
      api_type: "json",
      id: `t1_${this.commentId36(payload.comment_id)}`,
      how: payload.distinguished ? "yes" : "no",
    });
    const view = await this.fetchComment(payload.comment_id);
    view.comment.distinguished = payload.distinguished;
    return { comment_view: view };
  }

  getModlog = unsupported;
  resolveCommentReport = unsupported;
  listCommentReports = unsupported;
  listPostReports = unsupported;
  listReports = unsupported;
  resolvePostReport = unsupported;
  deleteImage = unsupported;
}

/** Users' reports are grouped by reason, moderators' reports are by name */
function reportReasons({ user_reports = [], mod_reports = [] }: Reported) {
  return [
    ...user_reports.flatMap(([reason, count]) =>
      Array.from({ length: count }, () => reason),
    ),
    ...mod_reports.map(([reason]) => reason),
  ].map((reason) => reason || "No reason given");
}

function voteValue(isUpvote: boolean | undefined) {
  if (isUpvote === undefined) return 0;
  return isUpvote ? 1 : -1;
}

/** Reddit's vote endpoint returns nothing, so update the counts locally */
function applyVote(
  item: { score: number; upvotes: number; downvotes: number },
  previous: number,
  next: number,
) {
  item.score += next - previous;
  item.upvotes += Number(next === 1) - Number(previous === 1);
  item.downvotes += Number(next === -1) - Number(previous === -1);
}
