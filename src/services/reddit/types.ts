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

export interface RedditLink {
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
  post_hint?: string;
  is_gallery?: boolean;
  gallery_data?: { items: { media_id: string; caption?: string }[] };
  media_metadata?: RedditMediaMetadata | null;
  preview?: { images: { source: RedditImage }[] };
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
  { s?: { u?: string; gif?: string; mp4?: string } }
>;

export interface RedditComment {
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
