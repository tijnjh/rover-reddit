// Cloudflare Pages counterpart of the proxy in vite.config.ts
const USER_AGENT = "web:rover:v0.1.0 (self-hosted Reddit client)";

export async function onRequest({ request }) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");

  // Only serve Rover itself
  if (origin && origin !== url.origin)
    return new Response("Forbidden", { status: 403 });

  let target;
  if (
    /^\/_reddit\/auth\/api\/v1\/(access_token|revoke_token)$/.test(url.pathname)
  )
    target = "https://www.reddit.com";
  else if (url.pathname.startsWith("/_reddit/api/"))
    target = "https://oauth.reddit.com";
  else if (url.pathname === "/_reddit/upload/" && request.method === "POST")
    target = "https://reddit-uploaded-media.s3-accelerate.amazonaws.com";
  else return new Response("Not found", { status: 404 });

  const headers = new Headers({ "User-Agent": USER_AGENT });
  for (const name of ["Authorization", "Content-Type", "Accept"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const response = await fetch(
    target +
      url.pathname.replace(/^\/_reddit\/(auth|api|upload)/, "") +
      url.search,
    {
      method: request.method,
      headers,
      body: request.body,
      redirect: "manual",
    },
  );

  const result = new Response(response.body, response);
  result.headers.delete("Set-Cookie");

  // Browsers can't follow redirects to Reddit itself, e.g. for a subreddit that
  // doesn't exist
  const location = response.headers.get("Location");
  if (location) {
    const { origin, pathname, search } = new URL(location, target);
    if (origin === "https://oauth.reddit.com")
      result.headers.set("Location", `/_reddit/api${pathname}${search}`);
  }

  result.headers.set("Cache-Control", "no-store");
  return result;
}
