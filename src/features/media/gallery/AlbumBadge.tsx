import { IonIcon } from "@ionic/react";
import { images } from "ionicons/icons";
import type { PostView } from "threadiverse";

import { cx } from "#/helpers/css";

import styles from "./AlbumBadge.module.css";

export default function AlbumBadge({
  post,
  compact,
}: {
  post: PostView;
  compact?: boolean;
}) {
  const count = post.post.gallery?.length;
  if (!count || count < 2) return null;
  return (
    <span
      className={cx(styles.badge, compact && styles.compact)}
      role="img"
      aria-label={`Album with ${count} images`}
    >
      <IonIcon aria-hidden icon={images} />
      {count}
    </span>
  );
}
