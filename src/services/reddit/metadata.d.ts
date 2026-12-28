import type { Post as ThreadPost } from "threadiverse";

import type { commentSorts } from "./sorts";

// Keep Reddit-only information with its owning item through Redux, the
// profile feeds and the gallery, including when a post is restored from disk.
declare module "threadiverse" {
  interface PostView {
    post: ThreadPost;
  }
  interface CommentView {
    post: ThreadPost;
  }
  interface Post {
    suggestedSort?: (typeof commentSorts)[keyof typeof commentSorts];
  }
}
