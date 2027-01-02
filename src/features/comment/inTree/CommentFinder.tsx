import { IonIcon } from "@ionic/react";
import { chevronDown, chevronUp, search } from "ionicons/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { PostView } from "threadiverse";
import { VListHandle } from "virtua";

import type { CommentNodeI } from "#/helpers/lemmy";
import { useAppDispatch } from "#/store";

import { expandCommentPath } from "../commentSlice";

import styles from "./CommentFinder.module.css";

export function FindInCommentsButton({ onFind }: { onFind: () => void }) {
  return (
    <button className={styles.open} onClick={onFind}>
      <IonIcon icon={search} aria-hidden />
      Find in Comments
    </button>
  );
}

interface Match {
  index: number;
  path?: string;
}

/** One stop per matched post or comment, in reading order, even when collapsed. */
function findMatches(
  post: PostView,
  tree: CommentNodeI[],
  query: string,
  startIndex: number,
) {
  const matches: Match[] = [];
  if (!query) return matches;

  const matchesText = (value: string | null | undefined) =>
    value?.toLowerCase().includes(query);
  function matchesAuthor(name: string) {
    return matchesText(`/u/${name}`);
  }
  if (
    matchesText(post.post.name) ||
    matchesText(post.post.body) ||
    matchesAuthor(post.creator.name)
  )
    matches.push({ index: 0 });

  function visit(node: CommentNodeI, index: number) {
    const { comment, creator } = node.comment_view;
    if (matchesText(comment.content) || matchesAuthor(creator.name))
      matches.push({ index, path: comment.path });
    for (const child of node.children) visit(child, index);
  }
  tree.forEach((root, index) => visit(root, index + startIndex));
  return matches;
}

function highlightText(target: HTMLElement, query: string) {
  if (typeof Highlight === "undefined" || !CSS.highlights) return;
  const highlight = new Highlight();
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.textContent?.toLowerCase();
    if (!value) continue;
    for (
      let i = value.indexOf(query);
      i !== -1;
      i = value.indexOf(query, i + query.length)
    ) {
      if (i + query.length > node.textContent!.length) break;
      const range = new Range();
      range.setStart(node, i);
      range.setEnd(node, i + query.length);
      highlight.add(range);
    }
  }
  CSS.highlights.set("rover-comment-match", highlight);
  return () => {
    if (CSS.highlights.get("rover-comment-match") === highlight)
      CSS.highlights.delete("rover-comment-match");
  };
}

interface CommentFinderProps {
  post: PostView;
  tree: CommentNodeI[];
  startIndex: number;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  listRef: React.RefObject<VListHandle | null>;
  onClose: () => void;
}

export default function CommentFinder({
  post,
  tree,
  startIndex,
  scrollRef,
  listRef,
  onClose,
}: CommentFinderProps) {
  const dispatch = useAppDispatch();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [index, setIndex] = useState(0);
  const query = text.trim().toLowerCase();
  const matches = useMemo(
    () => findMatches(post, tree, query, startIndex),
    [post, tree, query, startIndex],
  );
  const current = Math.min(index, matches.length - 1);
  // Not the match itself: it's a new object whenever more comments load, which
  // shouldn't scroll back to it
  const { index: matchIndex, path: matchPath } = matches[current] ?? {};

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (matchIndex === undefined) return;
    const ids = matchPath?.split(".").slice(1).map(Number);
    if (ids) dispatch(expandCommentPath(ids));
    const selector = ids ? `.comment-${ids.at(-1)}` : "[data-find-post]";
    listRef.current?.scrollToIndex(matchIndex, { align: "start" });

    // Virtual rows and collapsed branches mount on a subsequent frame.
    let frame: number,
      tries = 0;
    let cleanup: (() => void) | undefined;
    function reveal() {
      const row = scrollRef.current?.querySelector<HTMLElement>(selector);
      if (!row || row.offsetHeight === 0) {
        if (++tries < 30) frame = requestAnimationFrame(reveal);
        return;
      }
      row.setAttribute("data-find-match", "");
      const removeHighlight = highlightText(row, query);
      row.scrollIntoView({ block: "center", inline: "nearest" });
      cleanup = () => {
        row.removeAttribute("data-find-match");
        removeHighlight?.();
      };
    }
    frame = requestAnimationFrame(reveal);
    return () => {
      cancelAnimationFrame(frame);
      cleanup?.();
    };
  }, [matchIndex, matchPath, query, dispatch, listRef, scrollRef]);

  function move(delta: number) {
    if (matches.length)
      setIndex((current + matches.length + delta) % matches.length);
  }

  return (
    <div
      slot="fixed"
      role="search"
      className={styles.bar}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <label className={styles.field}>
        <IonIcon icon={search} aria-hidden />
        <input
          ref={inputRef}
          aria-label="Find in Comments"
          placeholder="Find in Comments"
          type="search"
          enterKeyHint="search"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            move(e.shiftKey ? -1 : 1);
          }}
        />
        <span role="status">
          {query &&
            (matches.length
              ? `${current + 1} of ${matches.length}`
              : "No results")}
        </span>
      </label>
      <button
        aria-label="Previous result"
        disabled={matches.length < 2}
        onClick={() => move(-1)}
      >
        <IonIcon icon={chevronUp} />
      </button>
      <button
        aria-label="Next result"
        disabled={matches.length < 2}
        onClick={() => move(1)}
      >
        <IonIcon icon={chevronDown} />
      </button>
      <button onClick={onClose}>Done</button>
    </div>
  );
}
