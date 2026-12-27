import { ButtonHTMLAttributes } from "react";

import { cx } from "#/helpers/css";
import { hapticTap } from "#/helpers/webHaptics";

import styles from "./ActionButton.module.css";

export function ActionButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      ref={hapticTap}
      {...props}
      className={cx(styles.button, props.className)}
    />
  );
}
