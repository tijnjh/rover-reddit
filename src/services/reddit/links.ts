/** The Reddit destinations Rover can actually open. Leave other URLs to the browser. */
export type RedditLinkTarget =
  | { type: "community"; name: string }
  | { type: "user"; name: string }
  | { type: "post"; postId: string }
  | { type: "comment"; postId: string; commentId: string; context?: number };

const redditHost = /^(?:(?:www|old|new|np|amp|m|i|sh|mobile)\.)?reddit\.com$/i;
const postPath =
  /^\/(?:r\/(?:u_[\w-]+|\w+)\/|u(?:ser)?\/[\w-]+\/)?comments\/([a-z0-9]+)(?:\/[^/]+(?:\/([a-z0-9]+))?)?\/?$/i;

export function parseRedditLink(input: string): RedditLinkTarget | undefined {
  let link = input.trim();
  if (/^(?:(?:\w+\.)?reddit\.com|redd\.it)\//i.test(link))
    link = `https://${link}`;
  if (/^\/?(?:r|u|user|comments|gallery)\//i.test(link)) {
    link = `https://reddit.com/${link.replace(/^\//, "")}`;
  }

  let url: URL;
  try {
    url = new URL(link.replace(/^apollo:\/\//i, "https://"));
  } catch {
    return;
  }
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port
  )
    return;

  if (url.hostname === "redd.it") {
    const id = url.pathname.match(/^\/([a-z0-9]+)\/?$/i)?.[1];
    if (id) return { type: "post", postId: id };
    return;
  }
  if (!redditHost.test(url.hostname)) return;
  // Posts on someone's profile are in a subreddit named after them
  const user = url.pathname.match(/^\/(?:user\/|u\/|r\/u_)([\w-]+)\/?$/i)?.[1];
  if (user) return { type: "user", name: user };
  const subreddit = url.pathname.match(/^\/r\/(\w+)\/?$/i)?.[1];
  if (subreddit) return { type: "community", name: subreddit };
  const gallery = url.pathname.match(/^\/gallery\/([a-z0-9]+)\/?$/i)?.[1];
  if (gallery) return { type: "post", postId: gallery };

  const match = url.pathname.match(postPath);
  const postId = match?.[1];
  if (!postId) return;
  const commentId = match?.[2];
  if (!commentId) return { type: "post", postId };
  const context = url.searchParams.get("context");
  return {
    type: "comment",
    postId,
    commentId,
    context:
      context && /^\d+$/.test(context) ? Math.min(+context, 8) : undefined,
  };
}

export function subredditRoute(name: string) {
  switch (name.toLowerCase()) {
    case "all":
      return "/all";
    case "popular":
      return "/local";
    default:
      return `/c/${name}`;
  }
}
