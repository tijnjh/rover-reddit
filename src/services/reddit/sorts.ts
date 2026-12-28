/** Extra options that don't exist in Voyager's provider vocabulary. */
export interface RedditSortParams {
  redditSort?: "Best" | "Q&A" | "Live" | "Random" | "Relevance" | "Activity";
  redditTime?: "hour" | "day" | "week" | "month" | "year" | "all";
}

export const commentSorts = {
  confidence: "Best",
  top: "Top",
  new: "New",
  controversial: "Controversial",
  old: "Old",
  qa: "Q&A",
  live: "Live",
  random: "Random",
} as const;

export function commentSort(sort: string | undefined) {
  for (const [value, label] of Object.entries(commentSorts)) {
    if (sort === label) return value;
  }
  return "confidence";
}

export function suggestedSort(value: string | null | undefined) {
  if (value && Object.hasOwn(commentSorts, value))
    return commentSorts[value as keyof typeof commentSorts];
}

export function postSort(
  sort: string | undefined,
  time?: RedditSortParams["redditTime"],
): [string, string | undefined] {
  switch (sort) {
    case "Best":
      return ["best", undefined];
    case "New":
      return ["new", undefined];
    case "Controversial":
      return ["controversial", time ?? "all"];
    case "Scaled":
      return ["rising", undefined];
    case "TopHour":
      return ["top", "hour"];
    case "TopDay":
      return ["top", "day"];
    case "TopWeek":
      return ["top", "week"];
    case "TopMonth":
      return ["top", "month"];
    case "TopYear":
      return ["top", "year"];
    case "TopAll":
      return ["top", "all"];
    default:
      return ["hot", undefined];
  }
}

export function searchSort(sort: string | undefined) {
  switch (sort) {
    case "MostComments":
      return ["comments", undefined] as const;
    case "Hot":
    case "New":
      return postSort(sort);
    default:
      return sort?.startsWith("Top")
        ? postSort(sort)
        : (["relevance", undefined] as const);
  }
}
