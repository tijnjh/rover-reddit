import { noop } from "es-toolkit";
import { useEffect } from "react";

import { getCommunity } from "#/features/community/communitySlice";
import { useAppDispatch, useAppSelector } from "#/store";

/**
 * Whether a subreddit takes images and GIFs in its comments
 *
 * @param community The subreddit's name, or undefined when not writing a comment
 */
export default function useCommentImages(community: string | undefined) {
  const dispatch = useAppDispatch();
  const media = useAppSelector(
    (state) =>
      community &&
      state.community.communityByHandle[community.toLowerCase()]?.community
        .commentMedia,
  );

  useEffect(() => {
    if (!community || media) return;

    // Without an answer, Reddit decides when posting
    dispatch(getCommunity(community)).catch(noop);
  }, [community, media, dispatch]);

  if (!community)
    return {
      allowed: false,
      getRefusal: () => "Reddit only takes images in comments and photo posts.",
    };

  return {
    allowed: !media || media.includes("static") || media.includes("animated"),
    /** Why an image can't be added, if so. Without a type, any image. */
    getRefusal: (type?: string) => {
      if (!media) return;

      const images = media.includes("static");
      const gifs = media.includes("animated");
      const isGif = type === "image/gif";
      if ((images && !isGif) || (gifs && (isGif || !type))) return;

      const refused = (() => {
        if (!images && !gifs) return "images";
        return isGif ? "GIFs" : "images other than GIFs";
      })();

      return `r/${community} doesn't allow ${refused} in comments.`;
    },
  };
}
