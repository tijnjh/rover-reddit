import type { PostCommentItem } from "#/features/feed/PostCommentFeed";
import { isPost } from "#/helpers/lemmy";

/** Whether every word of the query appears somewhere in a post or comment */
export default function matchesQuery(item: PostCommentItem, query: string) {
  const text = [
    item.post.name,
    item.community.name,
    item.creator.name,
    isPost(item) ? item.post.body : item.comment.content,
  ]
    .join("\n")
    .toLowerCase();

  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
