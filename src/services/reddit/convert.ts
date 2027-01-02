import {
  Comment,
  CommentView,
  Community,
  CommunityView,
  Person,
  PersonView,
  Post,
  PostView,
} from "threadiverse";

import { CODE, outsideCode } from "./code";
import { embeddedMediaUrl, rememberEmbeddedMedia } from "./embeddedMedia";
import { remember, toNumericId } from "./ids";
import { suggestedSort } from "./sorts";
import {
  Flair,
  GalleryItem,
  RedditComment,
  RedditLink,
  RedditMulti,
  RedditSubreddit,
  RedditUser,
} from "./types";
import { rememberVideoStream } from "./videoStreams";

const WEB = "https://reddit.com";

const iso = (seconds: number) => new Date(seconds * 1_000).toISOString();

const clean = (url: string | undefined | null) =>
  url && /^https?:\/\//i.test(url) ? url.replaceAll("&amp;", "&") : undefined;

/**
 * Spoilers can have code in them, and code can have what looks like a spoiler.
 * Whichever starts first wins.
 */
const REDDIT_SPOILER = new RegExp(`(${CODE.source})|>!\\s?(.+?)\\s?!<`, "gm");
const LEMMY_SPOILER = new RegExp(
  `(${CODE.source})|(\\n*)::: ?spoiler[^\\n]*\\n([\\s\\S]*?)\\n:::(\\n*)`,
  "gm",
);

/** Reddit markdown differs from Lemmy's only in a few places */
export function convertMarkdown(markdown: string): string {
  const withSpoilers = markdown.replace(
    REDDIT_SPOILER,
    (_, code?: string, hidden?: string) =>
      code ?? `\n::: spoiler Spoiler\n${hidden}\n:::\n`,
  );

  return outsideCode(withSpoilers, (text) =>
    text
      // superscript: ^(some words) and ^word
      .replace(
        /\^\(([^)\n]+)\)|(^|[^[\\^])\^([^\s^()]+)(?!\^)/g,
        (_, group?: string, before?: string, word?: string) =>
          group ? `^${group}^` : `${before}^${word}^`,
      )
      .replaceAll("&#x200B;", "")
      // Shortly after posting. Rover still has the image that was uploaded.
      .replace(
        /\*Processing (img|gif) (\w+)(?:\.{3}|…)\*/g,
        (processing, type: string, id: string) =>
          embeddedMediaUrl(id) ? `![${type}](${id})` : processing,
      ),
  );
}

/**
 * The reverse of `convertMarkdown`, for text written or edited in Rover. The
 * editor's toolbar and existing comments both use Lemmy's syntax.
 */
export function toRedditMarkdown(markdown: string): string {
  // convertMarkdown puts one newline on both sides of a spoiler
  const unwrap = (newlines: string) => (newlines.length > 1 ? newlines : "");

  const withSpoilers = markdown.replace(
    LEMMY_SPOILER,
    (_, code?: string, before = "", hidden = "", after = "") =>
      code ??
      // Reddit's spoilers can't span paragraphs
      `${unwrap(before)}${hidden
        .split(/\n{2,}/)
        .map((paragraph: string) => `>!${paragraph.trim()}!<`)
        .join("\n\n")}${unwrap(after)}`,
  );

  // ^some words^, but not x^2 + y^2
  return outsideCode(withSpoilers, (text) =>
    text.replace(/\^([^\s^()](?:[^^\n]*[^\s^])?)\^(?![\w(])/g, "^($1)"),
  );
}

export function person(
  name: string,
  fullname: string | undefined,
  user?: RedditUser,
): Person {
  // Deleted users have no id
  const id = fullname ? toNumericId(fullname) : hash(name);
  remember("person", id, name);

  return {
    id,
    name,
    ap_id: `${WEB}/u/${name}`,
    local: true,
    deleted: name === "[deleted]",
    bot_account: name === "AutoModerator",
    avatar: clean(user?.snoovatar_img) ?? clean(user?.icon_img),
    bio: user?.subreddit?.public_description || undefined,
    published_at: iso(user?.created_utc ?? 0),
    post_count: user?.link_karma ?? 0,
    comment_count: user?.comment_karma ?? 0,
  };
}

function hash(text: string) {
  let result = 0;
  for (const char of text) result = (result * 31 + char.charCodeAt(0)) >>> 0;
  return result;
}

export function community(
  name: string,
  fullname: string,
  sub?: Partial<RedditSubreddit> | null,
): Community {
  const id = toNumericId(fullname);
  remember("community", id, name);

  return {
    id,
    name,
    title: sub?.title || name,
    ap_id: `${WEB}/r/${name}`,
    local: true,
    deleted: false,
    removed: false,
    nsfw: !!sub?.over18,
    posting_restricted_to_mods: sub?.subreddit_type === "restricted",
    visibility: "public",
    published_at: iso(sub?.created_utc ?? 0),
    summary: sub?.public_description || undefined,
    sidebar: sub?.description ? convertMarkdown(sub.description) : undefined,
    commentMedia: sub?.allowed_media_in_comments,
    icon: clean(sub?.community_icon) ?? clean(sub?.icon_img),
    banner: clean(sub?.banner_background_image) ?? clean(sub?.banner_img),
    subscribers: sub?.subscribers ?? 0,
    subscribers_local: sub?.subscribers ?? 0,
    posts: 0,
    comments: 0,
    users_active_day: sub?.active_user_count ?? 0,
    users_active_week: 0,
    users_active_month: 0,
    users_active_half_year: 0,
  };
}

export function communityView(
  sub: RedditSubreddit,
  subscribed = !!sub.user_is_subscriber,
): CommunityView {
  return {
    community: community(sub.display_name, sub.name, sub),
    subscribed: subscribed ? "Subscribed" : "NotSubscribed",
    blocked: false,
    notifications: "replies_and_mentions",
  };
}

export interface Multireddit {
  owner: string;
  name: string;
  title: string;
  subreddits: string[];
}

export function multireddit(multi: RedditMulti): Multireddit {
  return {
    owner: multi.path.split("/")[2]!,
    name: multi.name,
    title: multi.display_name,
    subreddits: multi.subreddits
      .map((sub) => sub.name)
      .sort((a, b) => a.localeCompare(b)),
  };
}

export function personView(user: RedditUser): PersonView {
  return {
    person: person(user.name, `t2_${user.id}`, user),
    is_admin: false,
  };
}

function flair(
  text: string | null | undefined,
  richText: RedditLink["link_flair_richtext"],
  background: string | null | undefined,
  color: string | null | undefined,
): Flair | undefined {
  const parts: Flair["parts"] = [];
  for (const part of richText ?? []) {
    if (part.e === "text" && part.t) parts.push({ text: part.t });
    if (part.e === "emoji" && part.a)
      parts.push({ text: part.a, image: clean(part.u) });
  }
  const label = text || parts.map((part) => part.text).join("");
  if (!label) return;
  if (!parts.length) parts.push({ text: label });
  const filled = background && /^#[a-f0-9]{6}$/i.test(background);
  const textColor = color === "light" ? "#fff" : "#161616";
  return {
    text: label,
    parts,
    background: filled ? background : undefined,
    color: filled ? textColor : undefined,
  };
}

function authorFlair(item: RedditLink | RedditComment) {
  return flair(
    item.author_flair_text,
    item.author_flair_richtext,
    item.author_flair_background_color,
    item.author_flair_text_color,
  );
}

function media(link: RedditLink): {
  url?: string;
  thumbnail_url?: string;
  url_content_type?: string;
  gallery?: GalleryItem[];
  alt_text?: string;
} {
  const preview = clean(link.preview?.images[0]?.source.url);

  if (link.is_gallery && link.media_metadata) {
    const gallery: GalleryItem[] = [];
    // The order and captions live in gallery_data, independently of the
    // metadata map. Missing or failed items should not leave empty slides.
    for (const item of link.gallery_data?.items ?? []) {
      const metadata = link.media_metadata[item.media_id];
      const source = metadata?.s;
      if (!source || (metadata?.status && metadata.status !== "valid"))
        continue;
      const src = clean(source.gif) ?? clean(source.u);
      if (!src) continue;
      gallery.push({
        src,
        width: source.x,
        height: source.y,
        caption: item.caption || undefined,
        outboundUrl: clean(item.outbound_url),
      });
    }
    const first = gallery[0];
    if (first)
      return {
        gallery,
        url: first.src,
        thumbnail_url: preview ?? first.src,
        url_content_type: /\.gif(?:\?|$)/i.test(first.src)
          ? "image/gif"
          : "image/jpeg",
        alt_text: first.caption,
      };
  }

  const video = link.media?.reddit_video;
  if (video) {
    const url = clean(video.fallback_url);
    const stream = clean(video.hls_url);
    if (url && stream) rememberVideoStream(url, stream);

    return { url, thumbnail_url: preview, url_content_type: "video/mp4" };
  }

  if (link.is_self) return {};

  // Crossposts and the like use relative URLs
  const url = link.url.startsWith("/") ? `${WEB}${link.url}` : link.url;

  return {
    url: clean(url),
    thumbnail_url: preview ?? clean(link.thumbnail),
    url_content_type: link.post_hint === "image" ? "image/jpeg" : undefined,
  };
}

export function post(link: RedditLink): Post {
  const id = toNumericId(link.id);
  remember("post", id, link.id);
  rememberEmbeddedMedia(link.media_metadata);

  // Crossposts leave galleries and videos to the original
  const original = link.crosspost_parent_list?.[0];
  const urls = media(original ?? link);
  const body = convertMarkdown(link.selftext || "");

  // Reddit hides downvote counts; reconstruct them from the ratio
  const ratio = link.upvote_ratio;
  const downvotes =
    ratio && ratio > 0.5
      ? Math.round((link.score * (1 - ratio)) / (2 * ratio - 1))
      : 0;

  return {
    id,
    name: link.title,
    suggestedSort: suggestedSort(link.suggested_sort),
    flair: flair(
      link.link_flair_text,
      link.link_flair_richtext,
      link.link_flair_background_color,
      link.link_flair_text_color,
    ),
    authorFlair: authorFlair(link),
    spoiler: link.spoiler,
    archived: link.archived,
    crosspostUrl: original && `${WEB}${original.permalink}`,
    scoreHidden: link.hide_score,
    upvoteRatio: ratio,
    body: body || undefined,
    ...urls,
    ap_id: `${WEB}${link.permalink}`,
    local: true,
    community_id: toNumericId(link.subreddit_id),
    creator_id: person(link.author, link.author_fullname).id,
    published_at: iso(link.created_utc),
    updated_at: link.edited ? iso(link.edited) : undefined,
    score: link.score,
    upvotes: link.score + downvotes,
    downvotes,
    comments: link.num_comments,
    nsfw: link.over_18,
    locked: link.locked,
    // A deleted author does not delete the discussion.
    deleted: false,
    removed: !!link.removed_by_category,
    featured_community: link.stickied,
    featured_local: false,
    language_id: 0,
  };
}

function myVote(likes: boolean | null | undefined) {
  if (likes == null) return;
  return likes ? 1 : -1;
}

export function postView(link: RedditLink): PostView {
  const converted = post(link);

  return {
    post: converted,
    creator: person(link.author, link.author_fullname),
    community: community(link.subreddit, link.subreddit_id, link.sr_detail),
    creator_is_moderator: link.distinguished === "moderator",
    creator_is_admin: link.distinguished === "admin",
    creator_banned_from_community: false,
    creator_blocked: !!link.author_is_blocked,
    banned_from_community: false,
    hidden: link.hidden,
    saved: link.saved,
    read: false,
    my_vote: myVote(link.likes),
    subscribed: "NotSubscribed",
    notifications: "replies_and_mentions",
    unread_comments: 0,
    tags: [],
  };
}

export function comment(
  data: RedditComment,
  path: string,
  childCount: number,
): Comment {
  const id = toNumericId(data.id);
  remember("comment", id, `${data.link_id.slice(3)}:${path}:${data.id}`);
  rememberEmbeddedMedia(data.media_metadata);

  return {
    id,
    path,
    child_count: childCount,
    content: convertMarkdown(data.body),
    authorFlair: authorFlair(data),
    scoreHidden: data.score_hidden,
    stickied: data.stickied,
    locked: data.locked,
    archived: data.archived,
    isSubmitter: data.is_submitter,
    creator_id: person(data.author, data.author_fullname).id,
    post_id: toNumericId(data.link_id),
    ap_id: `${WEB}/r/${data.subreddit}/comments/${data.link_id.slice(3)}/_/${data.id}/`,
    local: true,
    deleted: data.body === "[deleted]",
    removed: !!data.removed || data.body === "[removed]",
    distinguished: !!data.distinguished,
    published_at: iso(data.created_utc),
    updated_at: data.edited ? iso(data.edited) : undefined,
    score: data.score,
    upvotes: Math.max(data.score, 0),
    downvotes: Math.max(-data.score, 0),
    language_id: 0,
  };
}

/** Listings outside of a thread only carry a summary of the parent post */
function summaryPost(data: RedditComment): Post {
  const id36 = data.link_id.slice(3);

  return post({
    id: id36,
    name: data.link_id,
    title: data.link_title ?? "Post",
    author: "[deleted]",
    subreddit: data.subreddit,
    subreddit_id: data.subreddit_id,
    permalink:
      data.link_permalink?.replace(/^https:\/\/www\.reddit\.com/, "") ??
      `/r/${data.subreddit}/comments/${id36}/`,
    url: "",
    selftext: "",
    is_self: true,
    created_utc: data.created_utc,
    edited: false,
    ups: 0,
    score: 0,
    num_comments: data.num_comments ?? 0,
    over_18: !!data.over_18,
    spoiler: false,
    locked: false,
    stickied: false,
    hidden: false,
    saved: false,
    likes: null,
    distinguished: null,
  });
}

/** Path for a comment seen outside of its thread */
export function loosePath(data: RedditComment): string {
  const id = toNumericId(data.id);
  return data.parent_id.startsWith("t1_")
    ? `0.${toNumericId(data.parent_id)}.${id}`
    : `0.${id}`;
}

export function commentView(
  data: RedditComment,
  {
    path = loosePath(data),
    childCount = 0,
    parentPost = summaryPost(data),
  }: { path?: string; childCount?: number; parentPost?: Post } = {},
): CommentView {
  return {
    comment: comment(data, path, childCount),
    post: parentPost,
    creator: person(data.author, data.author_fullname),
    community: community(data.subreddit, data.subreddit_id),
    creator_is_moderator: data.distinguished === "moderator",
    creator_is_admin: data.distinguished === "admin",
    creator_banned_from_community: false,
    banned_from_community: false,
    my_vote: myVote(data.likes),
    saved: data.saved,
    subscribed: "NotSubscribed",
  };
}
