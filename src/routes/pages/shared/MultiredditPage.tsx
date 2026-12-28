import { IonBackButton, IonButtons, IonToolbar } from "@ionic/react";
import { GetPosts } from "threadiverse";

import { multiredditsSelector } from "#/features/community/multireddit/multiredditSelectors";
import TitleSearch from "#/features/community/titleSearch/TitleSearch";
import { TitleSearchProvider } from "#/features/community/titleSearch/TitleSearchProvider";
import TitleSearchResults from "#/features/community/titleSearch/TitleSearchResults";
import { AbortLoadError, FetchFn } from "#/features/feed/Feed";
import FeedContextProvider from "#/features/feed/FeedContext";
import { PageTypeContext } from "#/features/feed/PageTypeContext";
import PostCommentFeed, {
  PostCommentItem,
} from "#/features/feed/PostCommentFeed";
import { ShowHiddenPostsProvider } from "#/features/feed/postFabs/HidePostsFab";
import PostFabs from "#/features/feed/postFabs/PostFabs";
import { PostSort } from "#/features/feed/sort/PostSort";
import useFeedSort, {
  useFeedSortParams,
} from "#/features/feed/sort/useFeedSort";
import SpecialFeedMoreActions from "#/features/feed/SpecialFeedMoreActions";
import useCommonPostFeedParams from "#/features/feed/useCommonPostFeedParams";
import useFeedUpdate from "#/features/feed/useFeedUpdate";
import PostAppearanceProvider, {
  WaitUntilPostAppearanceResolved,
} from "#/features/post/appearance/PostAppearanceProvider";
import AppHeader from "#/features/shared/AppHeader";
import DocumentTitle from "#/features/shared/DocumentTitle";
import { AppPage } from "#/helpers/AppPage";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import useClient from "#/helpers/useClient";
import useRequiredParams from "#/helpers/useRequiredParams";
import { LIMIT } from "#/services/lemmy";
import type { MultiredditId } from "#/services/reddit/RedditClient";
import { useAppSelector } from "#/store";

import { FeedContentWithColorContext } from "./FeedContent";
import { formatTimeLimitedSort } from "./Sort";

interface MultiredditPageParams {
  owner: string;
  multi: string;
}

export default function MultiredditPage() {
  const { owner, multi } = useRequiredParams<MultiredditPageParams>();

  return <MultiredditPageContent owner={owner} multi={multi} />;
}

function MultiredditPageContent({ owner, multi }: MultiredditPageParams) {
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();
  const client = useClient();
  const commonPostFeedParams = useCommonPostFeedParams();

  const postFeed = { multireddit: `${owner}/${multi}` };
  const [sort, setSort] = useFeedSort("posts", postFeed);
  const sortParams = useFeedSortParams("posts", sort);

  const title =
    useAppSelector(multiredditsSelector)?.find(
      (m) => m.owner === owner && m.name === multi,
    )?.title ?? multi;

  const { notifyFeedUpdated, fetchFnLastUpdated } = useFeedUpdate();

  const fetchFn: FetchFn<PostCommentItem> = async (page_cursor, ...rest) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    fetchFnLastUpdated;

    if (sortParams === undefined) throw new AbortLoadError();

    const params: GetPosts & { multireddit: MultiredditId } = {
      page_cursor,
      ...commonPostFeedParams,
      limit: LIMIT,
      ...sortParams,
      show_read: true,
      multireddit: { owner, name: multi },
    };

    return client.getPosts(params, ...rest);
  };

  return (
    <TitleSearchProvider>
      <ShowHiddenPostsProvider>
        <PostAppearanceProvider feed={postFeed}>
          <FeedContextProvider>
            <AppPage>
              <AppHeader>
                <IonToolbar>
                  <IonButtons slot="start">
                    <IonBackButton
                      text="Subreddits"
                      defaultHref={buildGeneralBrowseLink("")}
                    />
                  </IonButtons>

                  <DocumentTitle>{title}</DocumentTitle>
                  <TitleSearch name={title}>
                    <IonButtons slot="end">
                      <PostSort
                        exclude={["Best"]}
                        sort={sort}
                        setSort={setSort}
                      />
                      <SpecialFeedMoreActions
                        shareUrl={`https://www.reddit.com/user/${owner}/m/${multi}`}
                      />
                    </IonButtons>
                  </TitleSearch>
                </IonToolbar>
              </AppHeader>
              <FeedContentWithColorContext>
                <PageTypeContext value="special-feed">
                  <WaitUntilPostAppearanceResolved>
                    <PostCommentFeed
                      fetchFn={fetchFn}
                      formatSortDuration={() => formatTimeLimitedSort(sort)}
                    />
                  </WaitUntilPostAppearanceResolved>
                </PageTypeContext>
                <TitleSearchResults />
                <PostFabs forceRefresh={notifyFeedUpdated} />
              </FeedContentWithColorContext>
            </AppPage>
          </FeedContextProvider>
        </PostAppearanceProvider>
      </ShowHiddenPostsProvider>
    </TitleSearchProvider>
  );
}
