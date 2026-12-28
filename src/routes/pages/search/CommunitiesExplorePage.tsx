import { IonBackButton, IonButtons, IonTitle, IonToolbar } from "@ionic/react";
import { useState } from "react";
import { CommunityView, ListingType } from "threadiverse";

import { loggedInSelector } from "#/features/auth/authSelectors";
import CommunityFeed from "#/features/feed/CommunityFeed";
import { AbortLoadError, FetchFn } from "#/features/feed/Feed";
import ListingTypeFilter from "#/features/feed/ListingType";
import useFeedSort, {
  useFeedSortParams,
} from "#/features/feed/sort/useFeedSort";
import AppHeader from "#/features/shared/AppHeader";
import { AppPage } from "#/helpers/AppPage";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import useClient from "#/helpers/useClient";
import FeedContent from "#/routes/pages/shared/FeedContent";
import { LIMIT } from "#/services/lemmy";
import { useAppSelector } from "#/store";

import { CommunitySort } from "./results/CommunitySort";

export default function CommunitiesExplorePage() {
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();
  const client = useClient();
  const loggedIn = useAppSelector(loggedInSelector);
  const [sort, setSort] = useFeedSort("communities", {
    internal: "CommunitiesExplore",
  });
  const sortParams = useFeedSortParams("communities", sort);
  const [listingType, setListingType] = useState<ListingType>("all");

  const fetchFn: FetchFn<CommunityView> = async (page_cursor, ...rest) => {
    if (sortParams === undefined) throw new AbortLoadError();

    return client.listCommunities(
      {
        limit: LIMIT,
        type_: listingType,
        page_cursor,
        ...sortParams,
      },
      ...rest,
    );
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

          <IonTitle>Subreddits</IonTitle>

          <IonButtons slot="end">
            {loggedIn && (
              <ListingTypeFilter
                listingType={listingType}
                setListingType={setListingType}
              />
            )}
            {listingType === "all" && (
              <CommunitySort sort={sort} setSort={setSort} />
            )}
          </IonButtons>
        </IonToolbar>
      </AppHeader>
      <FeedContent>
        <CommunityFeed fetchFn={fetchFn} />
      </FeedContent>
    </AppPage>
  );
}
