import { IonButton } from "@ionic/react";
import { useCallback } from "react";

import { FetchFn } from "#/features/feed/Feed";
import { PostCommentItem } from "#/features/feed/PostCommentFeed";
import useResetHiddenPosts from "#/features/feed/useResetHiddenPosts";
import { postHiddenByIdSelector } from "#/features/post/postSlice";
import useClient from "#/helpers/useClient";
import { LIMIT } from "#/services/lemmy";
import { useAppSelector } from "#/store";

import BaseProfileFeedItemsPage from "./BaseProfileFeedItemsPage";

export default function ProfileFeedHiddenPostsPage() {
  const client = useClient();
  const postHiddenById = useAppSelector(postHiddenByIdSelector);
  const resetHiddenPosts = useResetHiddenPosts();

  const fetchFn: FetchFn<PostCommentItem> = async (page_cursor) =>
    client.listPersonHidden({ page_cursor, limit: LIMIT });

  // Remove posts from the list as they're unhidden
  const filterFn = useCallback(
    (item: PostCommentItem) => postHiddenById[item.post.id]?.hidden !== false,
    [postHiddenById],
  );

  return (
    <BaseProfileFeedItemsPage
      label="Hidden Posts"
      fetchFn={fetchFn}
      filterFn={filterFn}
      searchable
      sortComponent={
        <IonButton onClick={() => resetHiddenPosts()} color="danger">
          Reset
        </IonButton>
      }
    />
  );
}
