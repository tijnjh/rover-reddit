import { useState } from "react";

import InAppExternalLink from "#/features/shared/InAppExternalLink";
import { cx } from "#/helpers/css";
import { useAppSelector } from "#/store";

import styles from "./AltText.module.css";

interface AltTextProps {
  alt?: string;
  title?: string;
  outboundUrl?: string;
}

export default function AltText({ alt, title, outboundUrl }: AltTextProps) {
  const hideAltText = useAppSelector(
    (state) => state.settings.general.media.hideAltText,
  );
  const [shouldClampAltText, setShouldClampAltText] = useState(true);

  if ((!alt && !title && !outboundUrl) || hideAltText) return;

  const content = (() => {
    if (alt && title)
      return (
        <>
          {alt}
          <br />
          <em>{title}</em>
        </>
      );

    if (alt) return alt;
    if (title) return <em>{title}</em>;
  })();

  return (
    <div className={cx("alt-text", styles.container)}>
      <div
        className={styles.text}
        onClick={() => setShouldClampAltText((v) => !v)}
      >
        <div className={styles.dynamicHeightBg}>
          <div className={styles.color} />
        </div>
        <div className={cx(styles.clamped, shouldClampAltText && styles.clamp)}>
          {content}
        </div>
        {outboundUrl && (
          <InAppExternalLink
            className={styles.link}
            href={outboundUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            {outboundUrl}
          </InAppExternalLink>
        )}
      </div>
    </div>
  );
}
