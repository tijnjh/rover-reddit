/** The subset of Reddit's "things" that Rover reads */
export interface Thing<K extends string, D> {
  kind: K;
  data: D;
}

export interface Listing<T> {
  kind: "Listing";
  data: { after: string | null; before: string | null; children: T[] };
}

export interface RedditImage {
  url: string;
  width: number;
  height: number;
}

type RichTextPart =
  { e: "text"; t: string } | { e: "emoji"; a: string; u: string };

interface AuthorFlair {
  author_flair_text?: string | null;
  author_flair_richtext?: RichTextPart[];
  author_flair_background_color?: string | null;
  author_flair_text_color?: string | null;
  author_is_blocked?: boolean;
}

/** Only filled in for the subreddit's moderators */
export interface Reported {
  user_reports?: [reason: string | null, count: number, ...unknown[]][];
  mod_reports?: [reason: string | null, moderator: string][];
}

export interface Flair {
  text: string;
  parts: { text: string; image?: string }[];
  background?: string;
  color?: string;
}

export interface GalleryItem {
  src: string;
  width?: number;
  height?: number;
  caption?: string;
  outboundUrl?: string;
}

export interface RedditLink extends AuthorFlair, Reported {
  id: string;
  name: string;
  title: string;
  author: string;
  author_fullname?: string;
  subreddit: string;
  subreddit_id: string;
  sr_detail?: Partial<RedditSubreddit> | null;
  permalink: string;
  url: string;
  selftext: string;
  is_self: boolean;
  created_utc: number;
  edited: number | false;
  ups: number;
  score: number;
  upvote_ratio?: number;
  num_comments: number;
  over_18: boolean;
  spoiler: boolean;
  suggested_sort?: string | null;
  locked: boolean;
  stickied: boolean;
  hidden: boolean;
  saved: boolean;
  likes: boolean | null;
  distinguished: string | null;
  removed_by_category?: string | null;
  thumbnail?: string;
  link_flair_text?: string | null;
  link_flair_richtext?: RichTextPart[];
  link_flair_background_color?: string | null;
  link_flair_text_color?: string | null;
  hide_score?: boolean;
  archived?: boolean;
  post_hint?: string;
  is_gallery?: boolean;
  gallery_data?: {
    items: { media_id: string; caption?: string; outbound_url?: string }[];
  };
  media_metadata?: RedditMediaMetadata | null;
  preview?: { images: { source: RedditImage }[] };
  crosspost_parent_list?: RedditLink[];
  media?: { reddit_video?: { fallback_url: string; hls_url?: string } } | null;
}

export interface RedditMulti {
  name: string;
  display_name: string;
  /** e.g. /user/spez/m/news/ */
  path: string;
  subreddits: { name: string }[];
}

export type RedditMediaMetadata = Record<
  string,
  {
    status?: string;
    m?: string;
    s?: { x?: number; y?: number; u?: string; gif?: string; mp4?: string };
  }
>;

export interface RedditComment extends AuthorFlair, Reported {
  /** Only for moderators. Others see "[removed]" as the text. */
  removed?: boolean;
  score_hidden?: boolean;
  stickied?: boolean;
  locked?: boolean;
  archived?: boolean;
  id: string;
  name: string;
  author: string;
  author_fullname?: string;
  subreddit: string;
  subreddit_id: string;
  link_id: string;
  parent_id: string;
  link_title?: string;
  link_permalink?: string;
  link_url?: string;
  over_18?: boolean;
  num_comments?: number;
  body: string;
  media_metadata?: RedditMediaMetadata | null;
  created_utc: number;
  edited: number | false;
  ups: number;
  score: number;
  likes: boolean | null;
  saved: boolean;
  distinguished: string | null;
  is_submitter?: boolean;
  replies?: "" | Listing<CommentThing>;
  // inbox only
  new?: boolean;
  type?: string;
  context?: string;
  dest?: string;
}

export interface RedditMore {
  id: string;
  name: string;
  parent_id: string;
  count: number;
  children: string[];
}

export type CommentThing =
  Thing<"t1", RedditComment> | Thing<"more", RedditMore>;

export interface RedditSubreddit {
  id: string;
  name: string;
  display_name: string;
  title: string;
  public_description?: string;
  description?: string;
  subscribers: number | null;
  active_user_count?: number | null;
  created_utc: number;
  over18?: boolean;
  icon_img?: string;
  community_icon?: string;
  banner_background_image?: string;
  banner_img?: string;
  user_is_subscriber?: boolean | null;
  subreddit_type?: string;
  /** "static" (images), "animated" (GIFs), "giphy", "expression", "video" */
  allowed_media_in_comments?: string[];
}

export interface RedditUser {
  id: string;
  name: string;
  created_utc: number;
  icon_img?: string;
  snoovatar_img?: string;
  link_karma?: number;
  comment_karma?: number;
  is_suspended?: boolean;
  subreddit?: { public_description?: string; title?: string };
}

export interface RedditFlairTemplate {
  id: string;
  text: string;
}

export interface RedditRules {
  rules: { short_name: string; violation_reason?: string }[];
}

interface RedditUploadForm {
  fields: { name: string; value: string }[];
}

/** Reddit wraps the form in `args` for some uploads, but not for others */
export type RedditUploadLease = (
  RedditUploadForm | { args: RedditUploadForm }
) & {
  asset?: { asset_id: string };
};

export interface RedditUserList {
  kind: "UserList";
  data: { children: { id: string; name: string }[] };
}

export interface RedditMessage {
  id: string;
  name: string;
  author: string | null;
  author_fullname?: string;
  dest: string;
  subject: string;
  body: string;
  created_utc: number;
  new: boolean;
  subreddit: string | null;
}
