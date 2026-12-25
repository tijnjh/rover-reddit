import { CommentView, Post } from "threadiverse";

import { commentView } from "./convert";
import { toNumericId } from "./ids";
import { CommentThing, RedditComment } from "./types";

/** Number of comments below (not including) this one, loaded or not */
function countChildren(data: RedditComment): number {
  if (!data.replies) return 0;

  return data.replies.data.children.reduce(
    (sum, child) =>
      sum +
      (child.kind === "more"
        ? child.data.count
        : 1 + countChildren(child.data)),
    0,
  );
}

/**
 * Turns Reddit's nested reply tree into Lemmy's flat list with paths.
 *
 * @returns ids of top level comments Reddit withheld, for the next page
 */
export function flattenComments(
  things: CommentThing[],
  parentPath: string,
  parentPost: Post | undefined,
  out: CommentView[],
): string[] {
  const more: string[] = [];

  for (const thing of things) {
    if (thing.kind === "more") {
      if (parentPath === "0") more.push(...thing.data.children);
      continue;
    }

    const path = `${parentPath}.${toNumericId(thing.data.id)}`;

    out.push(
      commentView(thing.data, {
        path,
        childCount: countChildren(thing.data),
        parentPost,
      }),
    );

    if (thing.data.replies)
      flattenComments(thing.data.replies.data.children, path, parentPost, out);
  }

  return more;
}

/**
 * /api/morechildren returns a flat list in tree order
 */
export function flattenMoreChildren(
  things: CommentThing[],
  parentPost: Post | undefined,
): CommentView[] {
  const comments = things.flatMap((t) => (t.kind === "t1" ? [t.data] : []));
  const paths = new Map<string, string>();
  const childCounts = new Map<string, number>();

  for (const data of comments) {
    const parentPath = paths.get(data.parent_id) ?? "0";
    paths.set(data.name, `${parentPath}.${toNumericId(data.id)}`);
  }

  const addCount = (parent: string, amount: number) => {
    for (let name: string | undefined = parent; name && paths.has(name);) {
      childCounts.set(name, (childCounts.get(name) ?? 0) + amount);
      name = comments.find((c) => c.name === name)?.parent_id;
    }
  };

  for (const thing of things) {
    addCount(
      thing.data.parent_id,
      thing.kind === "more" ? thing.data.count : 1,
    );
  }

  return comments.map((data) =>
    commentView(data, {
      path: paths.get(data.name)!,
      childCount: childCounts.get(data.name) ?? 0,
      parentPost,
    }),
  );
}
