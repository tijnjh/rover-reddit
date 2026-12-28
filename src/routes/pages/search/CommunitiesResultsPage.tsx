import { IonBackButton, IonButtons, IonTitle, IonToolbar } from "@ionic/react";
import { useState } from "react";
import { CommunityView } from "threadiverse";

import CommunityFeed from "#/features/feed/CommunityFeed";
import { AbortLoadError, FetchFn } from "#/features/feed/Feed";
import { SubredditSearchSort } from "#/features/feed/sort/SearchSort";
import { useFeedSortParams } from "#/features/feed/sort/useFeedSort";
import AppHeader from "#/features/shared/AppHeader";
import { AppPage } from "#/helpers/AppPage";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import useClient from "#/helpers/useClient";
import FeedContent from "#/routes/pages/shared/FeedContent";
import { LIMIT } from "#/services/lemmy";

interface CommunitiesResultsPageProps {
  search: string;
}

export default function CommunitiesResultsPage({
  search,
}: CommunitiesResultsPageProps) {
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();
  const client = useClient();
  const [sort, setSort] = useState<"Relevance" | "Activity">("Relevance");
  const sortParams = useFeedSortParams("search", sort);

  const fetchFn: FetchFn<CommunityView> = async (page_cursor, ...rest) => {
    if (sortParams === undefined) throw new AbortLoadError();

    const response = await client.search(
      {
        limit: LIMIT,
        search_term: search,
        type_: "communities",
        page_cursor,
        ...sortParams,
      },
      ...rest,
    );

    return {
      ...response,
      data: response.data as CommunityView[],
    };
  };

  return (
    <AppPage>
      <AppHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton
              text="Search"
              defaultHref={buildGeneralBrowseLink("")}
            />
          </IonButtons>

          <IonTitle>{search ? <>“{search}”</> : "Subreddits"}</IonTitle>

          <IonButtons slot="end">
            <SubredditSearchSort
              sort={sort}
              setSort={(value) =>
                setSort(value === "Activity" ? "Activity" : "Relevance")
              }
            />
          </IonButtons>
        </IonToolbar>
      </AppHeader>
      <FeedContent>
        <CommunityFeed fetchFn={fetchFn} />
      </FeedContent>
    </AppPage>
  );
}
