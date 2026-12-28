import { useDebouncedValue } from "@mantine/hooks";
import { useEffect, useState } from "react";
import type { CommunityView } from "threadiverse";

import useClient from "#/helpers/useClient";

export default function useSubredditSuggestions(query: string) {
  const client = useClient();
  const [debounced] = useDebouncedValue(query, 250);
  const [result, setResult] = useState<{
    query: string;
    data: CommunityView[];
  }>();

  useEffect(() => {
    if (!debounced || debounced !== query) return;
    const controller = new AbortController();
    client
      .search(
        {
          search_term: query,
          type_: "communities",
          limit: 15,
        },
        { signal: controller.signal },
      )
      .then((response) => {
        if (!controller.signal.aborted)
          setResult({ query, data: response.data as CommunityView[] });
      })
      .catch(() => {
        // Local subscriptions and direct navigation still work when offline.
        if (!controller.signal.aborted) setResult({ query, data: [] });
      });
    return () => controller.abort();
  }, [client, debounced, query]);

  return result?.query === query ? result.data : [];
}
