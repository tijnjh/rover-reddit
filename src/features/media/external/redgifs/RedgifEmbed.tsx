import { IonIcon } from "@ionic/react";
import { playCircle } from "ionicons/icons";
import { CSSProperties, useState } from "react";
import { PostView } from "threadiverse";

import { imageLoaded } from "#/features/media/imageSlice";
import useImageData from "#/features/media/useImageData";
import BlurOverlay from "#/features/post/inFeed/large/media/BlurOverlay";
import usePostSrc from "#/features/post/inFeed/usePostSrc";
import { cx } from "#/helpers/css";
import { stopIonicTapClick } from "#/helpers/ionic";
import { useAppDispatch } from "#/store";

import { buildRedgifEmbedUrl } from "./helpers";

import styles from "./RedgifEmbed.module.css";

interface RedgifEmbedProps {
  post: PostView;
  url: string;
  blur?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Redgifs rejects API and video requests from other websites, so the web build
 * uses their embed player. Nothing loads from redgifs until tapped.
 */
export default function RedgifEmbed({
  post,
  url,
  blur,
  className,
  style,
}: RedgifEmbedProps) {
  const dispatch = useAppDispatch();
  const poster = usePostSrc(post);
  const imageData = useImageData(poster);
  const [playing, setPlaying] = useState(false);

  if (playing)
    return (
      <iframe
        className={cx(styles.player, className)}
        style={{
          aspectRatio:
            typeof imageData === "object" ? imageData.aspectRatio : undefined,
        }}
        src={buildRedgifEmbedUrl(url)}
        title={post.post.name}
        allow="autoplay; fullscreen"
        allowFullScreen
      />
    );

  const preview = (
    <button
      type="button"
      className={cx(styles.preview, className)}
      aria-label="Play redgifs video"
      onClick={(e) => {
        e.stopPropagation();
        setPlaying(true);
      }}
      onTouchStart={stopIonicTapClick}
    >
      {poster && (
        <img
          className={styles.poster}
          style={style}
          src={poster}
          alt=""
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
            if (!naturalWidth || !naturalHeight) return;

            dispatch(
              imageLoaded({
                src: poster,
                width: naturalWidth,
                height: naturalHeight,
              }),
            );
          }}
        />
      )}
      <IonIcon className={styles.playIcon} icon={playCircle} />
    </button>
  );

  if (!blur) return preview;

  return (
    <BlurOverlay src={poster} spoiler={post.post.spoiler}>
      {preview}
    </BlurOverlay>
  );
}
