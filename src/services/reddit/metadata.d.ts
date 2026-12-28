import type {
  Comment as ThreadComment,
  Community as ThreadCommunity,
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
  interface Community {
    /** What can be uploaded to comments, if Reddit said so */
    commentMedia?: string[];
  }
  interface CommunityView {
    community: ThreadCommunity;
  }
  interface UploadImageResponse {
    /** How comments refer to the image */
    mediaId?: string;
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
