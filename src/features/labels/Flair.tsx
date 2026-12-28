import { Fragment } from "react";

import type { Flair as FlairData } from "#/services/reddit/types";

import styles from "./Flair.module.css";

export default function Flair({ flair }: { flair?: FlairData }) {
  if (!flair) return null;
  return (
    <span
      className={styles.flair}
      title={flair.text}
      style={{ backgroundColor: flair.background, color: flair.color }}
    >
      {flair.parts.map(({ text, image }, index) =>
        image ? (
          <img key={index} loading="lazy" src={image} alt={text} />
        ) : (
          <Fragment key={index}>{text}</Fragment>
        ),
      )}
    </span>
  );
}
