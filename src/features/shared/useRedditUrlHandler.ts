import { MouseEvent } from "react";

import {
  couldNotFindUrl,
  resolveObject,
  unfurlRedirectServiceIfNeeded,
} from "#/features/resolve/resolveSlice";
import { getPlatform } from "#/helpers/device";
import { useBuildGeneralBrowseLink } from "#/helpers/routes";
import useAppNavigation from "#/helpers/useAppNavigation";
import useAppToast from "#/helpers/useAppToast";
import { useOptimizedIonRouter } from "#/helpers/useOptimizedIonRouter";
import {
  parseRedditLink,
  RedditLinkTarget,
  subredditRoute,
} from "#/services/reddit/links";
import { useAppDispatch, useAppSelector } from "#/store";

import { useLoadingIndicator } from "./useLoadingIndicator";
import { useOpenNativeBrowserIfPreferred } from "./useNativeBrowser";

export type ObjectType = RedditLinkTarget["type"];

function determineObjectTypeFromUrl(link: string) {
  return parseRedditLink(unfurlRedirectServiceIfNeeded(link))?.type;
}

export default function useRedditUrlHandler() {
  const objectByUrl = useAppSelector((state) => state.resolve.objectByUrl);
  const { navigateToComment, navigateToPost, navigateToUser } =
    useAppNavigation();
  const buildGeneralBrowseLink = useBuildGeneralBrowseLink();
  const router = useOptimizedIonRouter();
  const dispatch = useAppDispatch();
  const presentToast = useAppToast();
  const { showLoading, hideLoading } = useLoadingIndicator();
  const openNativeBrowser = useOpenNativeBrowserIfPreferred();

  async function openRedditLink(
    link: string,
    event?: MouseEvent,
  ): Promise<"already-there" | "not-found" | "success" | "aborted"> {
    const url = unfurlRedirectServiceIfNeeded(link.trim());
    const target = parseRedditLink(url);
    if (!target) return "not-found";

    let object = objectByUrl[url];
    // Let a second tap follow a broken or unavailable link in the browser.
    if (object === "couldnt_find_object" && event) return "not-found";

    event?.preventDefault();
    event?.stopPropagation();
    if (target.type === "community") {
      router.push(buildGeneralBrowseLink(subredditRoute(target.name)));
      return "success";
    }
    if (target.type === "user") return navigateToUser(target.name);

    if (!object || object === "couldnt_find_object") {
      const controller = new AbortController();
      showLoading(() => controller.abort());
      try {
        object = await dispatch(resolveObject(url, controller.signal));
      } catch {
        if (controller.signal.aborted) return "aborted";
        if (getPlatform() === "capacitor" && /^https?:\/\//i.test(url)) {
          openNativeBrowser(url);
        } else {
          dispatch(couldNotFindUrl(url));
          presentToast({
            message: `Could not open this Reddit ${target.type}.${event ? " Tap again to open in your browser." : ""}`,
            duration: 3500,
            color: "warning",
          });
        }
        return "aborted";
      } finally {
        hideLoading();
      }
    }

    if (object.post) return navigateToPost(object.post);
    if (object.comment)
      return navigateToComment(
        object.comment,
        target.type === "comment" ? target.context : undefined,
      );
    return "not-found";
  }

  return { determineObjectTypeFromUrl, openRedditLink };
}
