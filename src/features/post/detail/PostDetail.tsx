import { useEffect, useState } from "react";
import { PostView } from "threadiverse";

import { VgerCommentSortType } from "#/features/comment/CommentSort";
import { FindInCommentsButton } from "#/features/comment/inTree/CommentFinder";
import Comments, { CommentsHandle } from "#/features/comment/inTree/Comments";
import JumpFab from "#/features/comment/inTree/JumpFab";
import { useAppDispatch, useAppSelector } from "#/store";

import { setPostRead } from "../postSlice";
import PostHeader from "./PostHeader";
import ViewAllComments from "./ViewAllComments";

interface PostDetailProps {
  post: PostView;
  commentsRef: React.RefObject<CommentsHandle | undefined>;
  finding: boolean;
  setFinding: (value: boolean) => void;
  sort: VgerCommentSortType | null | undefined;

  commentPath: string | undefined;
  threadCommentId: string | undefined;
  virtualEnabled?: boolean;
}

export default function PostDetail({
  post,
  commentsRef,
  finding,
  setFinding,
  sort,
  commentPath,
  threadCommentId,
  virtualEnabled,
}: PostDetailProps) {
  const dispatch = useAppDispatch();
  const { showJumpButton, jumpButtonPosition, highlightNewComments } =
    useAppSelector((state) => state.settings.general.comments);
  const [viewAllCommentsSpace, setViewAllCommentsSpace] = useState(0);

  const isFullPostView = !commentPath && !threadCommentId;

  // Keep the boundary fixed for this visit even as the feed badge clears.
  const [unreadAfter] = useState(post.read_comments_at);

  useEffect(() => {
    dispatch(setPostRead(post.post.id));
  }, [dispatch, post.post.id]);

  function onHeight(height: number) {
    setViewAllCommentsSpace(height);
  }

  const bottomPadding: number = (() => {
    if (commentPath) {
      if (!viewAllCommentsSpace) return 0;

      return viewAllCommentsSpace + 12;
    }

    if (
      showJumpButton &&
      (jumpButtonPosition === "left-bottom" ||
        jumpButtonPosition === "center" ||
        jumpButtonPosition === "right-bottom")
    )
      return 75;

    return 0;
  })();

  return (
    <>
      <Comments
        ref={commentsRef}
        header={
          <div key="post-header">
            {isFullPostView && (
              <FindInCommentsButton onFind={() => setFinding(true)} />
            )}
            <div data-find-post>
              <PostHeader
                post={post}
                onPrependComment={(comment) =>
                  commentsRef.current?.prependComments([comment])
                }
              />
            </div>
          </div>
        }
        post={post}
        finding={finding}
        setFinding={setFinding}
        commentPath={commentPath}
        threadCommentId={threadCommentId}
        sort={sort}
        bottomPadding={bottomPadding}
        virtualEnabled={virtualEnabled}
        unreadAfter={
          isFullPostView && highlightNewComments ? unreadAfter : undefined
        }
      />
      {commentPath && <ViewAllComments onHeight={onHeight} />}
      {isFullPostView && !finding && showJumpButton && <JumpFab />}
    </>
  );
}
