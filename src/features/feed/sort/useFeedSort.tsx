import { useCallback, useEffect, useState } from "react";
import {
  CommentSortType,
  CommentSortTypeByMode,
  CommunitySortType,
  CommunitySortTypeByMode,
  ListPersonContentByMode,
  PostSortType,
  PostSortTypeByMode,
  SearchSortType,
  SearchSortTypeByMode,
  ThreadiverseMode,
} from "threadiverse";

import {
  COMMENT_SORT_BY_MODE,
  VgerCommentSortType,
  VgerCommentSortTypeByMode,
} from "#/features/comment/CommentSort";
import { useMode } from "#/helpers/threadiverse";
import {
  VgerCommunitySortType,
  VgerCommunitySortTypeByMode,
} from "#/routes/pages/search/results/CommunitySort";
import { RedditSortParams } from "#/services/reddit/sorts";
import { useAppDispatch, useAppSelector } from "#/store";

import { AnyFeed } from "../helpers";
import {
  controversialSortToDuration,
  isControversialSort,
  VgerControversialSort,
} from "./controversialSorts";
import { convertDurationToSeconds } from "./durations";
import {
  getFeedSort,
  getFeedSortSelectorBuilder,
  setFeedSort,
  SetSortActionPayload,
} from "./feedSortSlice";
import {
  POST_SORT_BY_MODE,
  VgerPostSortType,
  VgerPostSortTypeByMode,
} from "./PostSort";
import {
  SEARCH_SORT_BY_MODE,
  VgerSearchSortType,
  VgerSearchSortTypeByMode,
} from "./SearchSort";
import { isTopSort, topSortToDuration, VgerTopSort } from "./topSorts";

interface VgerSortsByContext {
  posts: VgerPostSortType;
  comments: VgerCommentSortType;
  search: VgerSearchSortType;
  communities: VgerCommunitySortType;
}

interface VgerSortsByContextByMode {
  posts: VgerPostSortTypeByMode;
  comments: VgerCommentSortTypeByMode;
  search: VgerSearchSortTypeByMode;
  communities: VgerCommunitySortTypeByMode;
}

interface Sorts {
  posts: PostSortType;
  comments: CommentSortType;
  search: SearchSortType;
  communities: CommunitySortType;
}

type UnhydratedSortOptions<S> = readonly (S | { children: readonly S[] })[];

function findSortOptionUnhydrated<S>(
  sort: unknown,
  sortOptions: UnhydratedSortOptions<S>,
): S | undefined {
  for (const option of sortOptions) {
    if (typeof option === "string") {
      if (option === sort) return option;
    } else if (
      typeof option === "object" &&
      option !== null &&
      "children" in option
    ) {
      const matchingChild = option.children.find((child) => child === sort);
      if (matchingChild) return matchingChild;
    }
  }
}

export type FeedSortContext = "posts" | "comments" | "search" | "communities";

export default function useFeedSort<Context extends FeedSortContext>(
  context: Context,
  feed?: AnyFeed | undefined,
  overrideSort?:
    VgerSortsByContextByMode[Context] | VgerSortsByContext[Context] | null,
) {
  type Sort = VgerSortsByContext[Context];

  const dispatch = useAppDispatch();
  const mode = useMode();

  const feedSort = useAppSelector(getFeedSortSelectorBuilder(feed, context)) as
    Sort | null | undefined;
  const defaultSort = useAppSelector((state) =>
    mode ? state.settings.general[context].sort[mode] : mode,
  ) as Sort | undefined;
  const rememberCommunitySort = useAppSelector(
    (state) =>
      state.settings.general[findFeedContext(feed) ?? context]
        .rememberCommunitySort,
  );

  const getOverrideSort = useCallback(
    (mode: ThreadiverseMode): Sort | null | undefined => {
      if (overrideSort === null) return undefined; // Waiting for the post’s suggested sort
      if (!overrideSort) return null;
      if (typeof overrideSort === "string") return overrideSort;
      return overrideSort[mode] as Sort;
    },
    [overrideSort],
  );

  const getUpdatedSort = useCallback(
    (dbFailure = false) => {
      if (!mode) return mode;

      // If there is an active remember feed sort (or it's loading), return it
      if (rememberCommunitySort && feedSort !== null && !dbFailure)
        return feedSort;

      const override = getOverrideSort(mode);

      // If there is no override/it's not loading either, return default sort
      if (override !== null) return override;

      return defaultSort;
    },
    [feedSort, rememberCommunitySort, defaultSort, mode, getOverrideSort],
  );

  const [sort, _setSort] = useState<Sort | null | undefined>(getUpdatedSort);

  const [oldGetUpdatedSort, setOldGetUpdatedSort] = useState(
    () => getUpdatedSort,
  );

  if (!sort && oldGetUpdatedSort !== getUpdatedSort) {
    setOldGetUpdatedSort(() => getUpdatedSort);

    _setSort((_sort) => _sort ?? getUpdatedSort());
  }

  useEffect(() => {
    if (sort) return; // Latch an existing sort
    if (!rememberCommunitySort) return;
    if (!feed) return;

    (async () => {
      try {
        await dispatch(getFeedSort({ feed, context })).unwrap(); // unwrap to catch dispatched error (db failure)
      } catch (error) {
        _setSort((_sort) => _sort ?? getUpdatedSort(true)); // fallback if indexeddb unavailable
        throw error;
      }
    })();
  }, [feed, dispatch, rememberCommunitySort, context, getUpdatedSort, sort]);

  const setSort = useCallback(
    (sort: Sort) => {
      if (rememberCommunitySort && feed) {
        dispatch(
          setFeedSort({
            feed,
            sort,
            context,
          } as SetSortActionPayload),
        );
      }

      return _setSort(sort);
    },
    [context, dispatch, feed, rememberCommunitySort],
  );

  // Older Rover builds saved Voyager names. Keep valid choices, including
  // per-subreddit choices, and never send a Home-only sort to another feed.
  const effective =
    mode === "lemmyv0" && sort
      ? (normalizeRedditSort(context, sort, feed) as Sort)
      : sort;
  return [effective, setSort] as const;
}

export function normalizeRedditSort(
  context: FeedSortContext,
  sort: string,
  feed?: AnyFeed,
) {
  switch (context) {
    case "posts": {
      if (
        sort === "Best" &&
        !(feed && "listingType" in feed && feed.listingType === "subscribed")
      )
        return "Hot";
      if (sort === "Scaled") return "Rising";
      return findSortOptionUnhydrated(sort, POST_SORT_BY_MODE.lemmyv0) ?? "Hot";
    }
    case "comments":
      return (
        findSortOptionUnhydrated(sort, COMMENT_SORT_BY_MODE.lemmyv0) ?? "Best"
      );
    case "search":
      return (
        findSortOptionUnhydrated(sort, SEARCH_SORT_BY_MODE.lemmyv0) ??
        "Relevance"
      );
    case "communities":
      return sort === "New" ? "New" : "Popular";
  }
}

function findFeedContext(
  feed: AnyFeed | undefined,
): FeedSortContext | undefined {
  if (!feed) return;
  if (!("internal" in feed)) return;

  switch (feed.internal) {
    case "CommentsSearch":
      return "comments";
    case "PostsSearch":
      return "posts";
    case "CommunitiesSearch":
      return "communities";
    case "CommunitiesExplore":
      return "communities";
    case "ProfilePosts":
      return "posts";
    case "ProfileComments":
      return "comments";
  }
}

/**
 * @param context What kind of feed is this?
 * @param sort The Voyager sort to convert to threadiverse sort params
 * @returns The sort, null if loaded but no result. Null if still loading async.
 */
export function useFeedSortParams<Context extends FeedSortContext>(
  context: Context,
  sort: VgerSortsByContext[Context] | null | undefined,
): Sorts[Context] | null | undefined {
  const mode = useMode();

  if (!mode) return mode;
  if (!sort) return sort;

  return convertSortToLemmyParams(context, sort, mode) ?? null;
}

type ProfileFeedSortParams<ContentType extends "comments" | "posts"> =
  | Pick<ListPersonContentByMode["lemmyv0"], "mode" | "sort">
  | Pick<ListPersonContentByMode["lemmyv1"], "mode">
  | Pick<
      Extract<ListPersonContentByMode["piefed"], { type: ContentType }>,
      "mode" | "sort"
    >;

/** Resolve a remembered profile-post sort for the active provider. */
export function getProfilePostSort(
  mode: ThreadiverseMode | null | undefined,
  sort: VgerPostSortType | null | undefined,
): VgerPostSortType | null | undefined {
  if (!mode) return mode;
  if (!sort) return sort;

  if (mode === "lemmyv1") return "New";
  if (mode === "lemmyv0" && (sort === "Best" || sort === "Rising"))
    return "New";

  return findSortOptionUnhydrated(sort, POST_SORT_BY_MODE[mode]) ?? "New";
}

/** Convert Voyager's post sort to the provider-specific profile-feed route. */
export function getProfilePostSortParams(
  mode: ThreadiverseMode | null | undefined,
  sort: VgerPostSortType | null | undefined,
): ProfileFeedSortParams<"posts"> | null | undefined {
  if (!mode) return mode;

  const validSort = getProfilePostSort(mode, sort);
  if (!validSort) return validSort;

  switch (mode) {
    case "lemmyv0": {
      const providerSort =
        findSortOptionUnhydrated(validSort, POST_SORT_BY_MODE.lemmyv0) ?? "New";
      return convertPostSortToLemmyV0Params(providerSort);
    }
    case "lemmyv1":
      // Lemmy v1's person-content route has no sort parameter.
      return { mode };
    case "piefed": {
      const providerSort =
        findSortOptionUnhydrated(validSort, POST_SORT_BY_MODE.piefed) ?? "New";
      return convertPostSortToPiefedParams(providerSort);
    }
  }
}

/** Resolve a remembered profile-comment sort for the active provider. */
export function getProfileCommentSort(
  mode: ThreadiverseMode | null | undefined,
  sort: VgerCommentSortType | null | undefined,
): VgerCommentSortType | null | undefined {
  if (!mode) return mode;
  if (!sort) return sort;

  if (mode === "lemmyv1") return "New";
  if (
    mode === "lemmyv0" &&
    !["New", "Top", "Controversial", "Hot"].includes(sort)
  )
    return "New";

  return findSortOptionUnhydrated(sort, COMMENT_SORT_BY_MODE[mode]) ?? "New";
}

/** Convert Voyager's comment sort to the provider-specific profile-feed route. */
export function getProfileCommentSortParams(
  mode: ThreadiverseMode | null | undefined,
  sort: VgerCommentSortType | null | undefined,
): ProfileFeedSortParams<"comments"> | null | undefined {
  if (!mode) return mode;

  const validSort = getProfileCommentSort(mode, sort);
  if (!validSort) return validSort;

  switch (mode) {
    case "lemmyv0": {
      // Lemmy v0's getPersonDetails route uses its post-sort vocabulary.
      return {
        mode,
        sort:
          validSort === "Top"
            ? "TopAll"
            : validSort === "Controversial"
              ? "Controversial"
              : "New",
      };
    }
    case "lemmyv1":
      // Lemmy v1's person-content route has no sort parameter.
      return { mode };
    case "piefed":
      return { mode, sort: validSort as VgerCommentSortTypeByMode["piefed"] };
  }
}

function convertSortToLemmyParams<Context extends FeedSortContext>(
  context: Context,
  sort: VgerSortsByContext[Context],
  mode: ThreadiverseMode,
): Sorts[Context] | undefined {
  switch (context) {
    case "posts":
      return convertPostSortToParams(
        sort as VgerSortsByContext["posts"],
        mode,
      ) as Sorts[typeof context];
    case "comments":
      return convertCommentSortToParams(
        sort as VgerSortsByContext["comments"],
        mode,
      ) as Sorts[typeof context];
    case "search":
      return convertSearchSortToParams(
        sort as VgerSortsByContext["search"],
        mode,
      ) as Sorts[typeof context];
    case "communities":
      return convertCommunitySortToParams(
        sort as VgerSortsByContext["communities"],
        mode,
      ) as Sorts[typeof context];
  }
}

function convertCommunitySortToParams(
  sort: VgerCommunitySortType,
  mode: ThreadiverseMode,
): CommunitySortTypeByMode[ThreadiverseMode] {
  switch (mode) {
    case "lemmyv0":
      return { mode, sort: sort === "New" ? "New" : "Hot" };
    case "lemmyv1":
      return convertCommunitySortToLemmyV1Params(
        sort as VgerCommunitySortTypeByMode["lemmyv1"],
      );
    case "piefed":
      return {
        sort: sort as VgerCommunitySortTypeByMode["piefed"],
        mode: "piefed",
      };
  }
}

function convertCommunitySortToLemmyV1Params(
  sort: VgerCommunitySortTypeByMode["lemmyv1"],
): CommunitySortTypeByMode["lemmyv1"] {
  switch (sort) {
    case "Hot":
      return { sort: "hot", mode: "lemmyv1" };
    case "New":
      return { sort: "new", mode: "lemmyv1" };
    case "Old":
      return { sort: "old", mode: "lemmyv1" };
    case "ActiveSixMonths":
      return { sort: "active_six_months", mode: "lemmyv1" };
    case "ActiveMonthly":
      return { sort: "active_monthly", mode: "lemmyv1" };
    case "ActiveWeekly":
      return { sort: "active_weekly", mode: "lemmyv1" };
    case "ActiveDaily":
      return { sort: "active_daily", mode: "lemmyv1" };
    case "Subscribers":
      return { sort: "subscribers", mode: "lemmyv1" };
    case "Posts":
      return { sort: "posts", mode: "lemmyv1" };
    case "Comments":
      return { sort: "comments", mode: "lemmyv1" };
    case "NameAsc":
      return { sort: "name_asc", mode: "lemmyv1" };
    case "NameDesc":
      return { sort: "name_desc", mode: "lemmyv1" };
    case "SubscribersLocal":
      return { sort: "subscribers_local", mode: "lemmyv1" };
  }
}

function convertSearchSortToParams(
  sort: VgerSearchSortType,
  mode: ThreadiverseMode,
): SearchSortTypeByMode[ThreadiverseMode] {
  switch (mode) {
    case "lemmyv0":
      if (sort === "Relevance" || sort === "Activity")
        return redditSortParams(sort);
      if (sort === "MostComments") return { mode, sort };
      return convertPostSortToLemmyV0Params(
        sort as VgerPostSortTypeByMode["lemmyv0"],
      );
    case "lemmyv1":
      return convertSearchSortToLemmyV1Params();
    case "piefed":
      return convertSearchSortToPiefedParams(
        sort as VgerSearchSortTypeByMode["piefed"],
      );
  }
}

function convertSearchSortToLemmyV1Params(): SearchSortTypeByMode["lemmyv1"] {
  // v1's /search has no `sort` field — results are always default order.
  return { mode: "lemmyv1" };
}

function convertSearchSortToPiefedParams(
  sort: VgerSearchSortTypeByMode["piefed"],
): SearchSortTypeByMode["piefed"] {
  switch (sort) {
    case "New":
    case "TopDay":
    case "TopHour":
    case "TopSixHour":
    case "TopTwelveHour":
    case "TopWeek":
    case "TopMonth":
    case "TopThreeMonths":
    case "TopSixMonths":
    case "TopNineMonths":
    case "TopYear":
    case "TopAll":
    case "Active":
    case "Hot":
    case "Scaled":
      return { sort, mode: "piefed" };
  }
}

function convertCommentSortToParams(
  sort: VgerCommentSortType,
  mode: ThreadiverseMode,
): CommentSortType {
  switch (mode) {
    case "lemmyv0":
      if (
        sort === "Best" ||
        sort === "Q&A" ||
        sort === "Live" ||
        sort === "Random"
      )
        return redditSortParams(sort);
      return { sort, mode: "lemmyv0" };
    case "lemmyv1":
      return convertCommentSortToLemmyV1Params(
        sort as VgerCommentSortTypeByMode["lemmyv1"],
      );
    case "piefed":
      return {
        sort: sort as VgerCommentSortTypeByMode["piefed"],
        mode: "piefed",
      };
  }
}

function convertCommentSortToLemmyV1Params(
  sort: VgerCommentSortTypeByMode["lemmyv1"],
): CommentSortTypeByMode["lemmyv1"] {
  switch (sort) {
    case "Hot":
      return { sort: "hot", mode: "lemmyv1" };
    case "Top":
      return { sort: "top", mode: "lemmyv1" };
    case "New":
      return { sort: "new", mode: "lemmyv1" };
    case "Old":
      return { sort: "old", mode: "lemmyv1" };
    case "Controversial":
      return { sort: "controversial", mode: "lemmyv1" };
  }
}

function convertPostSortToParams(
  sort: VgerPostSortType,
  mode: ThreadiverseMode,
): PostSortType {
  switch (mode) {
    case "lemmyv0":
      return convertPostSortToLemmyV0Params(
        sort as VgerPostSortTypeByMode["lemmyv0"],
      );
    case "lemmyv1":
      return convertPostSortToLemmyV1Params(
        sort as VgerPostSortTypeByMode["lemmyv1"],
      );
    case "piefed": {
      return convertPostSortToPiefedParams(
        sort as VgerPostSortTypeByMode["piefed"],
      );
    }
  }
}

// Keep the required Threadiverse sort field for callers using BaseClient.
// RedditClient reads the more specific parameters when present.
function redditSortParams(redditSort: RedditSortParams["redditSort"]) {
  return { mode: "lemmyv0", sort: "Hot", redditSort } as const;
}

function convertPostSortToLemmyV0Params(
  sort: VgerPostSortTypeByMode["lemmyv0"],
): PostSortTypeByMode["lemmyv0"] & RedditSortParams {
  if (isControversialSort(sort)) {
    const duration = controversialSortToDuration(sort);
    return {
      mode: "lemmyv0",
      sort: "Controversial",
      redditTime:
        duration === "All"
          ? undefined
          : (duration.toLowerCase() as RedditSortParams["redditTime"]),
    };
  }
  if (sort === "Best") return redditSortParams(sort);
  return { mode: "lemmyv0", sort: sort === "Rising" ? "Scaled" : sort };
}

function convertPostSortToLemmyV1Params(
  sort: VgerPostSortTypeByMode["lemmyv1"],
): PostSortTypeByMode["lemmyv1"] {
  switch (sort) {
    case "Active":
      return { sort: "active", mode: "lemmyv1" };
    case "Hot":
      return { sort: "hot", mode: "lemmyv1" };
    case "New":
      return { sort: "new", mode: "lemmyv1" };
    case "MostComments":
      return { sort: "most_comments", mode: "lemmyv1" };
    case "NewComments":
      return { sort: "new_comments", mode: "lemmyv1" };
    case "Scaled":
      return { sort: "scaled", mode: "lemmyv1" };
    default:
      if (isTopSort(sort)) {
        return {
          ...convertTopToLemmyV1Params(sort),
          mode: "lemmyv1",
        };
      }

      if (isControversialSort(sort)) {
        return {
          ...convertControversialToLemmyV1Params(sort),
          mode: "lemmyv1",
        };
      }

      throw new Error(`Invalid sort: ${sort}`);
  }
}

function convertPostSortToPiefedParams(
  sort: VgerPostSortTypeByMode["piefed"],
): PostSortTypeByMode["piefed"] {
  switch (sort) {
    case "Active":
    case "Hot":
    case "New":
    case "Scaled":
    case "TopHour":
    case "TopSixHour":
    case "TopTwelveHour":
    case "TopDay":
    case "TopWeek":
    case "TopMonth":
    case "TopThreeMonths":
    case "TopSixMonths":
    case "TopNineMonths":
    case "TopYear":
    case "TopAll":
      return { sort, mode: "piefed" };
  }
}

function convertTopToLemmyV1Params(sort: VgerTopSort): {
  sort: "top";
  time_range_seconds?: number;
} {
  return {
    sort: "top",
    time_range_seconds: convertDurationToSeconds(topSortToDuration(sort)),
  };
}

function convertControversialToLemmyV1Params(sort: VgerControversialSort): {
  sort: "controversial";
  time_range_seconds?: number;
} {
  return {
    sort: "controversial",
    time_range_seconds: convertDurationToSeconds(
      controversialSortToDuration(sort),
    ),
  };
}
