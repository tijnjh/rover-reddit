import type {
  Comment as ThreadComment,
  Post as ThreadPost,
} from "threadiverse";

import type { commentSorts } from "./sorts";
import type { Flair, GalleryItem } from "./types";

// Keep Reddit-only information with its owning item through Redux, the
// profile feeds and the gallery, including when a post is restored from disk.
declare module "threadiverse" {
  interface ListCommentsResponse {
    threadPost?: ThreadPost;
  }
  interface PostView {
    post: ThreadPost;
  }
  interface CommentView {
    comment: ThreadComment;
    post: ThreadPost;
  }
  interface Comment {
    authorFlair?: Flair;
    scoreHidden?: boolean;
    stickied?: boolean;
    locked?: boolean;
    archived?: boolean;
    isSubmitter?: boolean;
    moreReplies?: string[];
    continueThread?: boolean;
  }
  interface Post {
    gallery?: GalleryItem[];
    flair?: Flair;
    authorFlair?: Flair;
    spoiler?: boolean;
    scoreHidden?: boolean;
    upvoteRatio?: number;
    archived?: boolean;
    crosspostUrl?: string;
    suggestedSort?: (typeof commentSorts)[keyof typeof commentSorts];
  }
}
