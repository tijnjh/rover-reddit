import {
  IonBackButton,
  IonButtons,
  IonSearchbar,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { useCallback, useState } from "react";

import { FetchFn } from "#/features/feed/Feed";
import PostCommentFeed, {
  PostCommentItem,
} from "#/features/feed/PostCommentFeed";
import AppHeader from "#/features/shared/AppHeader";
import { AppPage } from "#/helpers/AppPage";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import useRequiredParams from "#/helpers/useRequiredParams";
import FeedContent from "#/routes/pages/shared/FeedContent";

import matchesQuery from "./matchesQuery";

interface BaseProfileFeedItemsPageProps {
  label: string;
  fetchFn: FetchFn<PostCommentItem>;
  filterFn?: (item: PostCommentItem) => boolean;
  sortComponent?: React.ReactNode;

  /** Reddit can't search these lists, so look through them as they load */
  searchable?: boolean;
}

export default function BaseProfileFeedItemsPage({
  fetchFn,
  filterFn: baseFilterFn,
  sortComponent,
  label,
  searchable,
}: BaseProfileFeedItemsPageProps) {
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();
  const { handle } = useRequiredParams<{ handle: string }>();
  const [query, setQuery] = useState("");

  const filterFn = useCallback(
    (item: PostCommentItem) =>
      (baseFilterFn?.(item) ?? true) && matchesQuery(item, query.trim()),
    [baseFilterFn, query],
  );

  return (
    <AppPage>
      <AppHeader>
        <IonToolbar>
          <IonTitle>{label}</IonTitle>
          <IonButtons slot="start">
            <IonBackButton
              // Kinda hacky since Ionic doesn't handle clipping
              text={handle.length > 10 ? `${handle.slice(0, 10)}...` : handle}
              defaultHref={buildGeneralBrowseLink(`/u/${handle}`)}
            />
          </IonButtons>

          {sortComponent && <IonButtons slot="end">{sortComponent}</IonButtons>}
        </IonToolbar>
      </AppHeader>
      <FeedContent>
        <PostCommentFeed
          fetchFn={fetchFn}
          filterFn={filterFn}
          header={
            searchable ? (
              <IonSearchbar
                placeholder={`Search ${label}`}
                value={query}
                debounce={250}
                onIonInput={(e) => setQuery(e.detail.value ?? "")}
              />
            ) : undefined
          }
          filterHiddenPosts={false}
          filterKeywordsAndWebsites={false}
        />
      </FeedContent>
    </AppPage>
  );
}
