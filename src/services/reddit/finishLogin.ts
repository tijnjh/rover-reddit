import { buildAccountJwt, completeLoginFromUrl } from "./auth";
import { REDDIT_INSTANCE } from "./config";

/**
 * If Reddit just redirected back here, store the account and reload.
 *
 * @returns true if the page is being replaced
 */
export default async function finishRedditLogin(): Promise<boolean> {
  let username;

  try {
    username = await completeLoginFromUrl(location.search);
  } catch (error) {
    alert(error instanceof Error ? error.message : "Reddit login failed");
    history.replaceState(null, "", location.pathname);
    return false;
  }

  if (!username) return false;

  // Same shape authSlice persists
  const handle = `${username}@${REDDIT_INSTANCE}`;
  const stored = JSON.parse(localStorage.getItem("credentials") ?? "null");
  const accounts = (stored?.accounts ?? []).filter(
    (a: { handle: string }) => a.handle !== handle && a.handle.includes("@"),
  );
  accounts.push({ handle, jwt: buildAccountJwt(username) });
  localStorage.setItem(
    "credentials",
    JSON.stringify({ accounts, activeHandle: handle }),
  );

  location.replace(location.pathname);
  return true;
}
