import { ComponentProps } from "react";
import { PostView } from "threadiverse";

import {
  isRedgif,
  isRedgifEmbed,
} from "#/features/media/external/redgifs/helpers";
import LargeFeedRedgifMedia from "#/features/media/external/redgifs/LargeFeedRedgifMedia";
import RedgifEmbed from "#/features/media/external/redgifs/RedgifEmbed";
import AlbumBadge from "#/features/media/gallery/AlbumBadge";
import { buildMediaId } from "#/features/media/video/VideoPortalProvider";
import { cx } from "#/helpers/css";

import usePostSrc from "../../usePostSrc";
import LargeFeedMedia from "./LargeFeedMedia";

import styles from "./LargeFeedPostMedia.module.css";

export default function LargeFeedPostMedia(
  props: Omit<ComponentProps<typeof LargeFeedMedia>, "src"> & {
    post: PostView;
  },
) {
  const src = usePostSrc(props.post);

  if (props.post.post.url) {
    switch (true) {
      case isRedgifEmbed(props.post.post.url):
        return (
          <RedgifEmbed
            key={props.post.post.url}
            post={props.post}
            url={props.post.post.url}
            blur={props.blur}
            className={cx(styles.lightbox, props.className)}
            style={props.style}
          />
        );
      case isRedgif(props.post.post.url):
        return (
          <LargeFeedRedgifMedia
            {...props}
            url={props.post.post.url}
            alt={props.post.post.alt_text}
            autoPlay={!props.blur}
            disableInlineInteraction={props.blur}
            className={cx(styles.lightbox, props.className)}
            portalWithMediaId={buildMediaId(props.post.post.ap_id)}
          />
        );
    }
  }

  if (!src) return;
  const media = (
    <LargeFeedMedia
      {...props}
      src={src}
      autoPlay={!props.blur}
      disableInlineInteraction={props.blur}
      alt={props.post.post.alt_text}
      className={cx(styles.lightbox, props.className)}
      portalWithMediaId={buildMediaId(props.post.post.ap_id)}
    />
  );

  if (!props.post.post.gallery?.length) return media;
  return (
    <div className={styles.album}>
      {media}
      <AlbumBadge post={props.post} />
    </div>
  );
}
