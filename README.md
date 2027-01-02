# Rover

A mobile-first web client for Reddit, built on [Voyager](https://github.com/aeharding/voyager) by Alexander Harding and contributors. It keeps Voyager's interface and swaps the Lemmy API for Reddit's (`src/services/reddit/`).

Rover is not affiliated with Reddit or Voyager.

## Run it

```sh
pnpm install
pnpm dev        # http://localhost:5173
```

## Connect to Reddit

1. Get API access from Reddit. You may need to apply under its Responsible Builder Policy first.
2. Create an **installed app** at <https://www.reddit.com/prefs/apps>. Set the redirect URI to Rover's address, with a trailing slash (`http://localhost:5173/`).
3. Open Rover, paste the client ID, and log in (or browse without an account).

Or set `VITE_REDDIT_CLIENT_ID` and `VITE_REDDIT_REDIRECT_URI` at build time.

## Hosting

The web build needs the same-origin `/_reddit/` proxy, configured in `vite.config.ts` (dev and preview), `nginx.conf.template` (Docker) and `functions/` (Cloudflare Pages). Your tokens pass through it and are stored in the browser's local storage, so only use a server you trust, over HTTPS.

## What differs from Voyager

- Not available: video uploads, modlog, modmail, comment search, registration, restoring deleted content.
- Subreddit filters and "Hide all NSFW" are stored on the device, per account. So are blocked people, when Reddit refuses the block.
- Searching saved or hidden posts only covers the latest 1,000 or so, which is all Reddit lists.
- Images in comments use undocumented endpoints, and only work in subreddits that allow them.
- Vote counts are fuzzed by Reddit; downvotes are estimated from the upvote ratio.
- Saved videos are silent.
- Some external videos play in an embedded player, which loads when tapped. Turn this off with "Embed External Media" in the appearance settings.
- The `ios/`, `android/`, `src-tauri/` and store metadata folders are still Voyager's and have not been adapted.

## License

AGPL-3.0, the same as Voyager. If you host a modified copy for others, you must offer them its source.

Based on Voyager 2.49.2 (upstream commit 197921d).
