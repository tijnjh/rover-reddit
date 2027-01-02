# Rover

A mobile-first web client for Reddit, built on [Voyager](https://github.com/aeharding/voyager), a Lemmy client by Alexander Harding and contributors. Rover keeps Voyager's interface and replaces its API layer with Reddit's OAuth API (`src/services/reddit/`).

Rover is not affiliated with Reddit or Voyager.

## Run it

```sh
pnpm install
pnpm dev        # http://localhost:5173
```

## Connect to Reddit

1. Get API access from Reddit. You may need to apply under its Responsible Builder Policy before you can create an app.
2. Create an **installed app** at <https://www.reddit.com/prefs/apps>. Set the redirect URI to the address you open Rover at, with a trailing slash (`http://localhost:5173/`).
3. Open Rover, paste the client ID, and log in (or browse without an account).

You can also set `VITE_REDDIT_CLIENT_ID` and `VITE_REDDIT_REDIRECT_URI` at build time.

## Hosting

The web build reaches Reddit through a same-origin `/_reddit/` proxy, configured in `vite.config.ts` (dev and preview) and `nginx.conf.template` (Docker). A static host without that proxy will not work. Your tokens pass through the proxy and are stored in the browser's local storage, so only use a server you trust, over HTTPS.

## What differs from Voyager

- Not available: video uploads, modlog, modmail, comment search, registration, restoring deleted content.
- Subreddit filters and "Hide all NSFW" are stored on the device, per account. Reddit only lets approved apps block people; when it refuses, Rover hides them on the device instead.
- Reddit has no search for saved or hidden posts. Rover looks through them as they load, and Reddit only lists the latest 1,000 or so.
- Images in comments use endpoints that Reddit doesn't document. The button is gray in subreddits that don't allow them.
- Vote counts are Reddit's fuzzed score; downvotes are estimated from the upvote ratio.
- Video sound comes from Reddit's HLS stream (through hls.js outside Apple browsers). Saved videos are silent.
- Redgifs videos play in the redgifs embed player, which loads when you tap it. Turn this off with "Embed External Media" in the appearance settings.
- The `ios/`, `android/`, `src-tauri/` and store metadata folders are still Voyager's and have not been adapted.

## License

AGPL-3.0, the same as Voyager. If you host a modified copy for others, you must offer them its source.

The base is Voyager 2.49.2 (upstream commit 197921d).
