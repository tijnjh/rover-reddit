import {
  IonButtons,
  IonContent,
  IonRefresher,
  IonRefresherContent,
  IonTitle,
  IonToolbar,
  RefresherCustomEvent,
} from "@ionic/react";
import { useEffect, useRef, useState } from "react";
import type { PostView } from "threadiverse";

import { CommentSort } from "#/features/comment/CommentSort";
import { CommentsHandle } from "#/features/comment/inTree/Comments";
import useFeedSort from "#/features/feed/sort/useFeedSort";
import PostDetail from "#/features/post/detail/PostDetail";
import { getPost } from "#/features/post/postSlice";
import MoreActions from "#/features/post/shared/MoreActions";
import MoreModActions from "#/features/post/shared/MoreModAction";
import AppHeader from "#/features/shared/AppHeader";
import { CenteredSpinner } from "#/features/shared/CenteredSpinner";
import DocumentTitle from "#/features/shared/DocumentTitle";
import { AppPage } from "#/helpers/AppPage";
import { getRemoteHandleFromHandle } from "#/helpers/lemmy";
import { formatNumber } from "#/helpers/number";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import useClient from "#/helpers/useClient";
import useRequiredParams from "#/helpers/useRequiredParams";
import FeedContent from "#/routes/pages/shared/FeedContent";
import { AppBackButton } from "#/routes/twoColumn/AppBackButton";
import { useAppDispatch, useAppSelector } from "#/store";

import styles from "./PostPage.module.css";

interface PostPageParams {
  id: string;
  commentPath?: string;
  community: string;
  threadCommentId?: string; // For continuing threads
}

export default function PostPage() {
  const { id, commentPath, community, threadCommentId } =
    useRequiredParams<PostPageParams>();

  return (
    <PostPageContent
      id={id}
      commentPath={commentPath}
      community={community}
      threadCommentId={threadCommentId}
    />
  );
}

export function PostPageContent({
  id,
  commentPath,
  community,
  threadCommentId,
  className,
}: PostPageParams & { className?: string }) {
  const [finding, setFinding] = useState(false);
  const commentsRef = useRef<CommentsHandle>(undefined);
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();
  const post = useAppSelector((state) => state.post.postById[id]);
  const client = useClient();
  const dispatch = useAppDispatch();

  const connectedInstance = useAppSelector(
    (state) => state.auth.connectedInstance,
  );
  const [sort, setSort] = useFeedSort(
    "comments",
    {
      remoteCommunityHandle: getRemoteHandleFromHandle(
        community,
        connectedInstance,
      ),
    },
    !post
      ? null
      : typeof post === "object"
        ? post.post.suggestedSort
        : undefined,
  );
  const postDeletedById = useAppSelector((state) => state.post.postDeletedById);

  const postIfFound = typeof post === "object" ? post : undefined;

  const virtualEnabled = postDetailPageHasVirtualScrollEnabled(
    commentPath,
    threadCommentId,
  );

  const Content = virtualEnabled ? FeedContent : IonContent;

  useEffect(() => {
    if (post) return;

    dispatch(getPost(+id));
  }, [post, client, dispatch, id]);

  async function refresh(event: RefresherCustomEvent) {
    // TODO replace with await when React Compiler doesn't bail
    return dispatch(getPost(+id)).finally(() => {
      event.detail.complete();
    });
  }

  function renderPost() {
    if (!post || sort === undefined) return <CenteredSpinner />;
    if (
      post === "not-found" || // 404 from lemmy
      post.post.deleted || // post marked deleted from lemmy
      postDeletedById[post.post.id] // deleted by user recently
    )
      return (
        <>
          <IonRefresher slot="fixed" onIonRefresh={refresh}>
            <IonRefresherContent />
          </IonRefresher>
          <div className="ion-padding ion-text-center">Post not found</div>
        </>
      );

    return (
      <>
        <DocumentTitle>{post.post.name}</DocumentTitle>
        <PostDetail
          key={id}
          post={post}
          commentsRef={commentsRef}
          finding={finding}
          setFinding={setFinding}
          sort={sort}
          commentPath={commentPath}
          threadCommentId={threadCommentId}
          virtualEnabled={virtualEnabled}
        />
      </>
    );
  }

  return (
    <AppPage className={className}>
      <AppHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <AppBackButton
              defaultHref={buildGeneralBrowseLink(`/c/${community}`)}
            />
          </IonButtons>
          <IonTitle>
            {threadCommentId ? (
              "Thread"
            ) : postIfFound ? (
              <CommentTitle
                key={id}
                post={postIfFound}
                partial={!!commentPath}
              />
            ) : (
              "Comments"
            )}
          </IonTitle>
          <IonButtons slot="end">
            {postIfFound && <MoreModActions post={postIfFound} />}
            <CommentSort sort={sort} setSort={setSort} />
            {postIfFound && (
              <MoreActions
                post={postIfFound}
                onFind={() => setFinding(true)}
                onReply={
                  !commentPath && !threadCommentId
                    ? (reply) => commentsRef.current?.prependComments([reply])
                    : undefined
                }
              />
            )}
          </IonButtons>
        </IonToolbar>
      </AppHeader>
      <Content>{renderPost()}</Content>
    </AppPage>
  );
}

function postDetailPageHasVirtualScrollEnabled(
  commentPath: string | undefined,
  threadCommentId: string | undefined,
): boolean {
  return !commentPath && !threadCommentId;
}

// Mount once the post is available, including on cold permalinks.
function CommentTitle({ post, partial }: { post: PostView; partial: boolean }) {
  const enabled = useAppSelector(
    (state) => state.settings.general.comments.highlightNewComments,
  );
  const [newCount] = useState(post.read_comments_at ? post.unread_comments : 0);
  const count = post.post.comments;
  const title = `${formatNumber(count)} ${count === 1 ? "Comment" : "Comments"}`;
  if (!enabled || partial || !newCount) return title;
  return (
    <div className={styles.titleWithUnread}>
      <div>{title}</div>
      <div className={styles.unreadCount}>{formatNumber(newCount)} New</div>
    </div>
  );
}
