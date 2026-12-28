import { CommentView, Post } from "threadiverse";

import { commentView } from "./convert";
import { toNumericId } from "./ids";
import { CommentThing, RedditComment } from "./types";

/** Number of descendants, including replies Reddit has withheld. */
function countChildren(data: RedditComment): number {
  if (!data.replies) return 0;
  return data.replies.data.children.reduce(
    (sum, child) =>
      sum +
      (child.kind === "more"
        ? Math.max(child.data.count, child.data.children.length)
        : 1 + countChildren(child.data)),
    0,
  );
}

/** Root placeholders are pages. Reply placeholders belong to their parent. */
export function flattenComments(
  things: CommentThing[],
  parentPath: string,
  parentPost: Post | undefined,
  out: CommentView[],
): string[] {
  const more: string[] = [];
  for (const thing of things) {
    if (thing.kind === "more") {
      more.push(...thing.data.children);
      continue;
    }
    const path = `${parentPath}.${toNumericId(thing.data.id)}`;
    const view = commentView(thing.data, {
      path,
      childCount: countChildren(thing.data),
      parentPost,
    });
    out.push(view);
    if (!thing.data.replies) continue;
    const children = thing.data.replies.data.children;
    const deferred = flattenComments(children, path, parentPost, out);
    if (deferred.length) view.comment.moreReplies = deferred;
    if (
      children.some(
        (child) => child.kind === "more" && !child.data.children.length,
      )
    )
      view.comment.continueThread = true;
  }
  return more;
}

/**
 * morechildren returns a flat list. Group by fullname before walking it so
 * children are correctly attached even when their parent follows them.
 */
export function flattenMoreChildren(
  things: CommentThing[],
  parentPost: Post | undefined,
  parentPath = "0",
): CommentView[] {
  const parents = new Map<string, CommentThing[]>();
  for (const thing of things) {
    if (thing.kind === "t1") parents.set(thing.data.name, []);
  }
  const roots: CommentThing[] = [];
  for (const thing of things) {
    const siblings = parents.get(thing.data.parent_id) ?? roots;
    if (thing.kind === "more") {
      siblings.push(thing);
      continue;
    }
    const children = parents.get(thing.data.name)!;
    if (thing.data.replies) children.push(...thing.data.replies.data.children);
    siblings.push({
      kind: "t1",
      data: {
        ...thing.data,
        replies: {
          kind: "Listing",
          data: { children, after: null, before: null },
        },
      },
    });
  }
  const out: CommentView[] = [];
  flattenComments(roots, parentPath, parentPost, out);
  return out;
}
