import { ReactNode } from "react";

import { cx } from "#/helpers/css";
import useKeyboardOpen from "#/helpers/useKeyboardOpen";

import { Attachments } from "./attachments/useAttachments";
import { EditorController } from "./controller";
import MarkdownToolbar from "./MarkdownToolbar";

import styles from "./Editor.module.css";

interface EditorFrameProps {
  controller: EditorController;
  text: string;
  attachments: Attachments | undefined;
  /** The editable element (textarea or contenteditable host) plus any extras. */
  children: ReactNode;
}

/**
 * Shared chrome around both editor backends — the keyboard-aware container, the
 * and the markdown toolbar. The editable element itself
 * (a `<textarea>` or the editate contenteditable) is passed in as children, so
 * each backend only owns its element and the controller behind it.
 */
export default function EditorFrame({
  controller,
  text,
  attachments,
  children,
}: EditorFrameProps) {
  const keyboardOpen = useKeyboardOpen();

  return (
    <>
      <div
        className={cx(styles.container, keyboardOpen && styles.keyboardOpen)}
        data-attachments={!!attachments?.items.length || undefined}
      >
        {children}
      </div>

      <MarkdownToolbar
        slot="fixed"
        type="comment"
        text={text}
        controller={controller}
        attachments={attachments}
      />
    </>
  );
}
