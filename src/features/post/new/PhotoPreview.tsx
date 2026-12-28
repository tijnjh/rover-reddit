import { IonSpinner } from "@ionic/react";

import { cx } from "#/helpers/css";

import styles from "./PhotoPreview.module.css";

interface PhotoPreviewProps {
  src: string;
  loading: boolean;
}

export default function PhotoPreview({ src, loading }: PhotoPreviewProps) {
  return (
    <div className={styles.container}>
      <img
        src={src}
        alt=""
        className={cx(styles.img, loading && styles.loadingImage)}
      />
      {loading && <IonSpinner className={styles.overlaySpinner} />}
    </div>
  );
}
