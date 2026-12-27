import type { RedditMyUser } from "#/services/reddit/RedditClient";
import { RootState } from "#/store";

export const multiredditsSelector = (state: RootState) =>
  (state.site.response?.my_user as RedditMyUser | undefined)?.multireddits;
