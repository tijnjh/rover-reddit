import { noop, uniqBy } from "es-toolkit";
import React, { createContext, useState } from "react";

import { loggedInSelector } from "#/features/auth/authSelectors";
import useShowModeratorFeed from "#/features/community/list/useShowModeratorFeed";
import { multiredditsSelector } from "#/features/community/multireddit/multiredditSelectors";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import { useOptimizedIonRouter } from "#/helpers/useOptimizedIonRouter";
import { parseRedditLink, subredditRoute } from "#/services/reddit/links";
import { useAppSelector } from "#/store";

import useSubredditSuggestions from "./useSubredditSuggestions";

interface Destination {
  label: string;
  route: string;
}

interface TitleSearchContext {
  search: string;
  setSearch: (search: string) => void;
  searching: boolean;
  setSearching: (searching: boolean) => void;
  results: Destination[];
  index: number;
  setIndex: (index: number) => void;
  select: (result?: Destination) => void;
  completion?: string;
}

export const TitleSearchContext = createContext<TitleSearchContext>({
  search: "",
  setSearch: noop,
  searching: false,
  setSearching: noop,
  results: [],
  index: 0,
  setIndex: noop,
  select: noop,
});

export function TitleSearchProvider({ children }: React.PropsWithChildren) {
  const [search, setQuery] = useState("");
  const [searching, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const router = useOptimizedIonRouter();
  const buildLink = useBuildGeneralBrowseLink();
  const loggedIn = useAppSelector(loggedInSelector);
  const favorites = useAppSelector((state) => state.community.favorites);
  const user = useAppSelector((state) => state.site.response?.my_user);
  const multis = useAppSelector(multiredditsSelector);
  const showMod = useShowModeratorFeed();
  const query = search.trim().replace(/^\/?r\//i, "");
  const needle = query.toLowerCase();
  const remote = useSubredditSuggestions(/^\w+$/.test(query) ? query : "");

  function setSearch(value: string) {
    setQuery(value);
    setIndex(0);
  }

  function setSearching(value: boolean) {
    setOpen(value);
    if (!value) setSearch("");
  }

  const destinations: Destination[] = [
    ...(loggedIn ? [{ label: "Home", route: "/home" }] : []),
    { label: "Popular", route: "/local" },
    { label: "All", route: "/all" },
    ...(showMod ? [{ label: "Moderator Posts", route: "/mod" }] : []),
    ...favorites.map(subreddit),
  ];

  if (needle) {
    for (const { community } of [
      ...(user?.moderates ?? []),
      ...(user?.follows ?? []),
    ])
      destinations.push(subreddit(community.name));
    for (const multi of multis ?? [])
      destinations.push({
        label: multi.title,
        route: `/m/${multi.owner}/${multi.name}`,
      });
    for (const { community } of remote)
      destinations.push(subreddit(community.name));
  }
  const exact = parseRedditLink(search);
  if (exact?.type === "user")
    destinations.unshift({ label: search, route: `/u/${exact.name}` });
  if (exact?.type === "community" && !/^\w+$/.test(query))
    destinations.unshift({ label: search, route: subredditRoute(exact.name) });

  // Keep the user's favorite order within each tier. An exact match always
  // wins over a prefix, which in turn beats a match in the middle of a name.
  const results = uniqBy(destinations, (d) => d.route.toLowerCase())
    .filter((d) => d.label.toLowerCase().includes(needle))
    .sort((a, b) => rank(a.label, needle) - rank(b.label, needle))
    .slice(0, 25);
  const active = Math.min(index, Math.max(0, results.length - 1));
  const choice = results[active];
  const completion =
    needle && choice?.label.toLowerCase().startsWith(needle)
      ? search + choice.label.slice(query.length)
      : undefined;

  function select(result = choice) {
    const destination =
      result ?? (/^\w+$/.test(query) ? subreddit(query) : undefined);
    if (!destination) return;
    setSearching(false);
    router.push(buildLink(destination.route), "none", "replace");
  }

  return (
    <TitleSearchContext
      value={{
        search,
        setSearch,
        searching,
        setSearching,
        results,
        index: active,
        setIndex,
        select,
        completion,
      }}
    >
      {children}
    </TitleSearchContext>
  );
}

function subreddit(label: string): Destination {
  return { label, route: subredditRoute(label) };
}

function rank(label: string, needle: string) {
  const value = label.toLowerCase();
  if (value === needle) return 0;
  return value.startsWith(needle) ? 1 : 2;
}
