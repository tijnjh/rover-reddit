import { RefresherCustomEvent } from "@ionic/core";
import { IonRefresher, IonRefresherContent, IonSpinner } from "@ionic/react";
import { compact, differenceBy, sortBy, uniqBy } from "es-toolkit";
import React, {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router";
import { CommentView, PageCursor, PostView } from "threadiverse";
import { VListHandle } from "virtua";

import FeedLoadMoreFailed from "#/features/feed/endItems/FeedLoadMoreFailed";
import { useFeedSortParams } from "#/features/feed/sort/useFeedSort";
import { useRangeChange } from "#/features/feed/useRangeChange";
import { getPost, setPostRead } from "#/features/post/postSlice";
import { collapsesChildComments } from "#/features/settings/settingsSlice";
import { scrollIntoView, useScrollIntoViewWorkaround } from "#/helpers/dom";
import {
  buildCommentsTreeWithMissing,
  getDepthFromCommentPath,
  MAX_DEFAULT_COMMENT_DEPTH,
} from "#/helpers/lemmy";
import useAppToast from "#/helpers/useAppToast";
import useClient from "#/helpers/useClient";
import usePreservePositionFromBottomInScrollView from "#/helpers/usePreservePositionFromBottomInScrollView";
import { AppVList, IndexedVirtuaItem } from "#/helpers/virtua";
import { isSafariFeedHackEnabled } from "#/routes/pages/shared/FeedContent";
import { useAppDispatch, useAppSelector } from "#/store";

import { type CommentHighlight } from "../Comment";
import { expandCommentPath, receivedComments } from "../commentSlice";
import { VgerCommentSortType } from "../CommentSort";
import CommentFinder from "./CommentFinder";
import { CommentsContext } from "./CommentsContext";
import CommentTree, { MAX_COMMENT_DEPTH } from "./CommentTree";
import LoadParentComments from "./LoadParentComments";

import styles from "./Comments.module.css";

const MAX_COMMENT_PATH_CONTEXT_DEPTH = 2;

export interface CommentsHandle {
  appendComments: (comments: CommentView[]) => void;
  prependComments: (comments: CommentView[]) => void;
}

interface CommentsProps {
  header: React.ReactNode;
  post: PostView;
  finding: boolean;
  setFinding: (value: boolean) => void;
  commentPath?: string;
  threadCommentId?: string;
  sort: VgerCommentSortType | null | undefined;
  bottomPadding?: number;

  ref: React.RefObject<CommentsHandle | undefined>;

  virtualEnabled?: boolean;

  /**
   * Comments published after this timestamp are highlighted as unread. Snapshot
   * of the post's read_comments_at at open.
   */
  unreadAfter?: string;
}

export default function Comments({
  header,
  post,
  finding,
  setFinding,
  commentPath,
  sort,
  bottomPadding,
  threadCommentId,
  ref,
  virtualEnabled,
  unreadAfter,
}: CommentsProps) {
  const postId = post.post.id;
  const dispatch = useAppDispatch();
  const [cursor, setCursor] = useState<PageCursor | undefined>();
  const [loading, _setLoading] = useState(true);
  const loadingRef = useRef(false);
  const request = useRef<AbortController | undefined>(undefined);
  const finishedPagingRef = useRef(false);
  const [comments, setComments] = useState<CommentView[]>([]);

  const [loadFailed, setLoadFailed] = useState(false);

  const client = useClient();
  const [isListAtTop, setIsListAtTop] = useState<boolean>(true);
  const presentToast = useAppToast();
  const collapseChildren = useAppSelector((state) =>
    collapsesChildComments(state, post.community.name),
  );

  const scrollViewContainerRef = useRef<HTMLDivElement>(null);
  const virtuaRef = useRef<VListHandle>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "f")
        return;
      if (
        !scrollViewContainerRef.current?.getClientRects().length ||
        scrollViewContainerRef.current.closest(
          ".ion-page-hidden, .ion-hide, [aria-hidden=true]",
        )
      )
        return;
      event.preventDefault();
      setFinding(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setFinding]);

  const sortParams = useFeedSortParams("comments", sort);

  const ready = sortParams !== undefined;

  const preservePositionFromBottomInScrollView =
    usePreservePositionFromBottomInScrollView(
      scrollViewContainerRef,
      !virtualEnabled,
    );

  function setLoading(loading: boolean) {
    _setLoading(loading);
    loadingRef.current = loading;
  }

  const location = useLocation();
  const [contextDepth] = useState(() => {
    const requested = new URLSearchParams(location.search).get("context");
    return requested && /^\d+$/.test(requested)
      ? Math.min(+requested, 8)
      : MAX_COMMENT_PATH_CONTEXT_DEPTH;
  });
  const [shownContext, setShownContext] = useState(contextDepth);

  const [oldCommentPath, setOldCommentPath] = useState(commentPath);
  if (oldCommentPath !== commentPath) {
    setOldCommentPath(commentPath);

    setShownContext(contextDepth);
  }

  const parentCommentId = (() => {
    if (commentPath) return +commentPath.split(".").at(-1)!;
    if (threadCommentId) return +threadCommentId;
    return undefined;
  })();

  const highlightedCommentId = (() => {
    if (commentPath) return +commentPath.split(".").pop()!;
    if (threadCommentId) return +threadCommentId;
    return undefined;
  })();

  const maxDepth = (() => {
    // Viewing a single thread should always show highlighted comment, regardless of depth
    if (commentPath) {
      return getDepthFromCommentPath(commentPath) + MAX_COMMENT_DEPTH + 1;
    }

    if (threadCommentId) return MAX_COMMENT_DEPTH + 1;

    return collapseChildren ? 1 : MAX_DEFAULT_COMMENT_DEPTH;
  })();

  // A permalink from a profile or the inbox knows at most one parent.
  // Reddit's thread response contains the real ancestry of the target.
  const resolvedPath =
    commentPath &&
    (comments.find((c) => c.comment.id === highlightedCommentId)?.comment
      .path ??
      commentPath);
  const maxContext = resolvedPath
    ? Math.max(0, getDepthFromCommentPath(resolvedPath) - shownContext)
    : 0;

  const filteredComments = useMemo(() => {
    let potentialComments = comments;

    // Filter context to a single comment chain (only show direct ancestors and children)
    if (commentPath) {
      potentialComments = potentialComments.filter((c) => {
        if (
          resolvedPath?.split(".").includes(`${c.comment.id}`) &&
          getDepthFromCommentPath(c.comment.path) >= maxContext
        )
          return true;
        if (
          highlightedCommentId &&
          c.comment.path.split(".").includes(`${highlightedCommentId}`)
        )
          return true;
        return false;
      });
    } else if (threadCommentId) {
      // Filter with commentId as root comment (we're viewing a continuing thread)
      potentialComments = potentialComments.filter((c) =>
        c.comment.path.split(".").includes(threadCommentId),
      );
    }

    // Comment depths for filtered results can be out of order,
    // so they need to be sorted before building the tree.
    //
    // This is probably a bit inefficient (we could probably check
    // for root comment to pass to the tree builder instead of the
    // tree builder assuming the first comment is the root comment),
    // but since we're only viewing a single thread
    // (and have already filtered) it probably doesn't matter much
    if (commentPath || threadCommentId) {
      potentialComments = sortBy(potentialComments, [
        (i) => getDepthFromCommentPath(i.comment.path),
      ]);
    }

    return potentialComments;
  }, [
    commentPath,
    resolvedPath,
    comments,
    highlightedCommentId,
    maxContext,
    threadCommentId,
  ]);

  const focusCommentIfNeeded = useCallback(() => {
    if (!bottomPadding) return false;

    const commentElement = scrollViewContainerRef.current?.querySelector(
      `.comment-${highlightedCommentId}`,
    );

    setTimeout(
      () => {
        if (!(commentElement instanceof HTMLElement)) return;

        scrollIntoView(commentElement, bottomPadding);
      },
      useScrollIntoViewWorkaround ? 200 : 600,
    );

    return !!commentElement;
  }, [highlightedCommentId, bottomPadding]);

  // This is super hacky logic to scroll the view received new comments
  const scrolledRef = useRef(false);
  useEffect(() => {
    if (scrolledRef.current) return;
    if (focusCommentIfNeeded()) scrolledRef.current = true;
  }, [filteredComments, focusCommentIfNeeded]);

  const commentTree = useMemo(() => {
    return filteredComments.length
      ? buildCommentsTreeWithMissing(
          filteredComments,
          !!commentPath || !!threadCommentId,
        )
      : [];
  }, [commentPath, filteredComments, threadCommentId]);

  const fetchComments = useCallback(
    async (refresh = false, live = false) => {
      if (!ready || loadingRef.current) return;

      if (!live) {
        if (refresh) finishedPagingRef.current = false;
        else if (finishedPagingRef.current) return;
      }

      let response;

      const currentPage = refresh ? undefined : cursor;

      const controller = new AbortController();
      request.current = controller;
      const { signal } = controller;
      setLoading(true);

      try {
        response = await client.getComments(
          {
            post_id: postId,
            parent_id: parentCommentId,
            ...(commentPath && { redditContext: 8 }),
            ...sortParams,
            type_: "all",
            limit: 60,
            max_depth: maxDepth,
            page_cursor: currentPage,
          },
          { signal },
        );
      } catch {
        if (signal.aborted || live) return;
        presentToast({
          message: "Problem fetching comments. Please try again.",
          color: "danger",
        });
        setLoadFailed(true);
        if (refresh) {
          setComments([]);
          setCursor(undefined);
        }
        return;
      } finally {
        if (!signal.aborted) setLoading(false);
      }
      if (signal.aborted) return;
      // Always show the comment that was asked for, even one that starts collapsed
      if (highlightedCommentId)
        dispatch(expandCommentPath([highlightedCommentId]));
      dispatch(receivedComments(response.data));
      if (
        !commentPath &&
        !threadCommentId &&
        response.threadPost &&
        !currentPage
      ) {
        dispatch(setPostRead(postId, response.threadPost.comments));
      }

      if (live) {
        // Keep loaded pages and expanded branches, while inserting incoming
        // comments in Reddit's order without discarding local replies.
        const incoming = response.data;
        setComments((current) => {
          const additions = differenceBy(
            incoming,
            current,
            (c) => c.comment.id,
          );
          return additions.length ? [...additions, ...current] : current;
        });
        return;
      }

      const existingComments = refresh ? [] : comments;

      // Remove comments that are already received
      let newComments = differenceBy(
        response.data,
        existingComments,
        (c) => c.comment.id,
      );

      // When paging, only append new comments in a brand new root tree. Never append to an existing tree
      // (Prevent user losing their place in the tree)
      newComments = newComments.filter((c) => {
        const rootCommentId = c.comment.path.split(".")[1];
        if (!rootCommentId) return true;

        const rootComment = existingComments.find(
          (c) => c.comment.id === +rootCommentId,
        );
        if (!rootComment) return true;

        return false;
      });

      if (response.next_page == null || response.next_page === currentPage)
        finishedPagingRef.current = true;

      const potentialComments = uniqBy(
        [...existingComments, ...newComments],
        (c) => c.comment.id,
      );

      setComments(potentialComments);
      setCursor(response.next_page);
      setLoadFailed(false);

      if (refresh) scrolledRef.current = false;
    },
    [
      client,
      comments,
      dispatch,
      maxDepth,
      cursor,
      commentPath,
      threadCommentId,
      parentCommentId,
      highlightedCommentId,
      postId,
      presentToast,
      sortParams,
      ready,
    ],
  );

  const fetchCommentsEvent = useEffectEvent(fetchComments);

  useEffect(() => {
    // Data fetching synchronized to comments state.
    // See https://react.dev/learn/you-might-not-need-an-effect#fetching-data
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchCommentsEvent(true);
    return () => {
      request.current?.abort();
      loadingRef.current = false;
    };
  }, [sort, commentPath, postId, client, threadCommentId, ready, maxDepth]);

  useEffect(() => {
    if (sort !== "Live" || !isListAtTop || finding || loadFailed) return;
    const timer = window.setInterval(() => {
      const container = scrollViewContainerRef.current;
      if (
        document.hidden ||
        !container?.getClientRects().length ||
        container.closest(".ion-page-hidden, .ion-hide, [aria-hidden=true]")
      )
        return;
      fetchCommentsEvent(true, true);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [sort, isListAtTop, finding, loadFailed]);

  const prependComments = useCallback(
    async (comments: CommentView[]) => {
      setComments((existingComments) => {
        let commentsResult;

        // We want to *unshift* comments, so that they appear as first child(ren) of a given node

        // if `commentPath` exists, we call `buildCommentsTree` with `true`
        if (commentPath || threadCommentId) {
          // The first comment is considered the root (see `buildCommentsTree(comments, true)`),
          // so have to insert at root + 1 instead of at beginning
          commentsResult = existingComments.slice(); // don't mutate existing
          commentsResult.splice(1, 0, ...comments); // insert after root
        } else {
          // doesn't matter where inserted into array, put them first
          commentsResult = [...comments, ...existingComments];
        }

        const newComments = uniqBy(commentsResult, (c) => c.comment.id);

        // Increase the child_count as appropriate
        comments.forEach((c) => {
          if (existingComments.some((d) => d.comment.id === c.comment.id))
            return;

          const parentIndex = newComments.findIndex((d) => {
            const path = c.comment.path.split(".");
            return d.comment.id === +(path[path.length - 2] ?? -1);
          });
          const parent = newComments[parentIndex];
          if (parent) {
            newComments.splice(parentIndex, 1, {
              ...parent,
              comment: {
                ...parent.comment,
                child_count: parent.comment.child_count + 1,
              },
            });
          }
        });

        return newComments;
      });
    },
    [commentPath, threadCommentId],
  );

  const getComments = useCallback(() => comments, [comments]);

  const appendComments = useCallback(
    (additional: CommentView[], expanded?: CommentView) => {
      setComments((existing) => {
        // Ignore an expansion that finished after changing sort or refreshing.
        if (expanded && !existing.includes(expanded)) return existing;
        const merged = uniqBy(
          [...existing, ...additional],
          (c) => c.comment.id,
        );
        if (!expanded) return merged;
        const remaining = expanded.comment.moreReplies?.slice(100) ?? [];
        const count = merged.filter((c) =>
          c.comment.path.startsWith(expanded.comment.path + "."),
        ).length;
        return merged.map((c) =>
          c !== expanded
            ? c
            : {
                ...c,
                comment: {
                  ...c.comment,
                  moreReplies: remaining,
                  // A placeholder can count deleted or otherwise unavailable comments.
                  // Once consumed, do not offer the same missing replies forever.
                  child_count: remaining.length
                    ? Math.max(c.comment.child_count, count + remaining.length)
                    : merged.reduce((sum, item) => {
                        const path = item.comment.path.split(".");
                        return path.at(-2) === String(c.comment.id)
                          ? sum + item.comment.child_count + 1
                          : sum;
                      }, 0),
                },
              },
        );
      });
    },
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      appendComments,
      prependComments,
    }),
    [appendComments, prependComments],
  );

  async function handleRefresh(event: RefresherCustomEvent) {
    try {
      await Promise.all([fetchComments(true), dispatch(getPost(postId))]);
    } finally {
      event.detail.complete();
    }
  }

  const allComments = useMemo(() => {
    // The two highlight modes are mutually exclusive (a thread/permalink view
    // sets highlightedCommentId; the full post view passes unreadAfter), so
    // collapse them into one discriminated `highlight` for the tree.
    const highlight = ((): CommentHighlight | undefined => {
      if (highlightedCommentId != null)
        return { type: "commentInThread", commentId: highlightedCommentId };
      if (unreadAfter != null)
        return { type: "unread", after: new Date(unreadAfter) };
      return undefined;
    })();

    const tree = commentTree.map((comment, index) => (
      <CommentTree
        comment={comment}
        highlight={highlight}
        key={comment.comment_view.comment.id}
        first={index === 0}
        rootIndex={index + 1} /* Plus header index = 0 */
        baseDepth={commentPath ? maxContext : comment.absoluteDepth}
      />
    ));

    if (tree.length && maxContext > 0)
      tree.unshift(
        <LoadParentComments
          key="load-parent-comments"
          onLoad={() => {
            preservePositionFromBottomInScrollView.save();
            setShownContext((current) => current + 5);
          }}
        />,
      );

    return tree;
  }, [
    commentTree,
    highlightedCommentId,
    unreadAfter,
    commentPath,
    maxContext,
    preservePositionFromBottomInScrollView,
  ]);

  const renderFooter = useCallback(() => {
    if (loadFailed)
      return (
        <FeedLoadMoreFailed
          fetchMore={fetchComments}
          loading={loading}
          pluralType="comments"
          key="load-more-failed"
        />
      );

    if (loading && !comments.length)
      return <IonSpinner className={styles.spinner} key="spinner" />;

    if (!comments.length)
      return (
        <div className={styles.empty} key="empty">
          <div>No Comments</div>
          <aside>It&apos;s quiet... too quiet...</aside>
        </div>
      );
  }, [comments.length, fetchComments, loadFailed, loading]);

  const commentsContextValue = useMemo(
    () => ({
      refresh: () => fetchComments(true),
      sort,
      appendComments,
      prependComments,
      getComments,
    }),
    [appendComments, prependComments, getComments, fetchComments, sort],
  );

  useEffect(() => {
    preservePositionFromBottomInScrollView.restore();
  }, [maxContext, preservePositionFromBottomInScrollView]);

  const content = useMemo(
    () =>
      compact([
        header,
        ...allComments,
        renderFooter(),
        bottomPadding ? (
          <div style={{ height: `${bottomPadding}px` }} key="bottom-padding" />
        ) : undefined,
      ]),
    [allComments, bottomPadding, header, renderFooter],
  );

  const [onScroll] = useRangeChange(virtuaRef, (start, end) => {
    if (end + 10 > allComments.length && !loadFailed) {
      fetchComments();
    }
  });

  return (
    <CommentsContext value={commentsContextValue}>
      {finding && (
        <CommentFinder
          post={post}
          tree={commentTree}
          startIndex={maxContext ? 2 : 1}
          scrollRef={scrollViewContainerRef}
          listRef={virtuaRef}
          onClose={() => setFinding(false)}
        />
      )}
      <IonRefresher
        slot="fixed"
        onIonRefresh={handleRefresh}
        disabled={isSafariFeedHackEnabled && !isListAtTop}
      >
        <IonRefresherContent />
      </IonRefresher>
      <div className={styles.scrollViewContainer} ref={scrollViewContainerRef}>
        {virtualEnabled ? (
          <AppVList
            className={
              isSafariFeedHackEnabled
                ? "virtual-scroller"
                : "ion-content-scroll-host virtual-scroller"
            }
            ref={virtuaRef}
            style={{ height: "100%" }}
            item={IndexedVirtuaItem}
            onScroll={(offset) => {
              onScroll();
              setIsListAtTop(offset < 6);
            }}
          >
            {...content}
          </AppVList>
        ) : (
          <>{...content}</>
        )}
      </div>
    </CommentsContext>
  );
}
