import { ClipboardEvent, DragEvent, KeyboardEvent } from "react";

import { useOnPaste } from "#/helpers/clipboard";
import useAppToast from "#/helpers/useAppToast";

import { Attachments } from "./attachments/useAttachments";
import { EditorController } from "./controller";
import { continueListOnEnter } from "./listContinuation";

interface EditorBodyOptions {
  onSubmit?: () => unknown;
  onDismiss?: () => void;
  attachments?: Attachments;
}

/**
 * Body-level editor interactions shared by both backends — the `<textarea>` and
 * the editate rich editor: paste an image or rich text, drag-and-drop an image,
 * and the keyboard shortcuts (⌘/Ctrl+Enter to submit, Escape to dismiss, Enter
 * to continue a markdown list). Returns the handlers to spread onto the editable
 * element plus the upload-progress `jsx` to render. Everything goes through the
 * {@link EditorController}, so the behavior is identical on both.
 */
export default function useEditorBodyHandlers(
  controller: EditorController,
  { onSubmit, onDismiss, attachments }: EditorBodyOptions = {},
) {
  const presentToast = useAppToast();
  const { onKeyUpDown, onPaste: onPasteMarkdown } = useOnPaste(
    "markdown",
    (text) => {
      controller.snapshotSelection(); // capture the live caret as the insert point
      controller.insertText(text);
    },
  );

  function onReceivedFiles(files: File[]) {
    if (attachments) {
      attachments.add(files);
      controller.focus();
      return;
    }

    presentToast({
      message: "Reddit only takes images in comments and photo posts.",
      color: "warning",
      fullscreen: true,
    });
  }

  function onPaste(e: ClipboardEvent) {
    const files = [...(e.clipboardData.files ?? [])];
    if (files.length) {
      e.preventDefault();
      onReceivedFiles(files);
      return;
    }
    // Plain/rich text → markdown. `onPasteMarkdown` preventDefaults + inserts via
    // `execCommand("insertText")`, which works in both a textarea and editate.
    onPasteMarkdown(e);
  }

  function onDropCapture(e: DragEvent) {
    const files = [...e.dataTransfer.files];
    if (!files.length) return;
    e.preventDefault(); // or the browser opens it
    onReceivedFiles(files);
  }

  function onDragOver(e: DragEvent) {
    e.preventDefault();
  }

  function onKeyDown(e: KeyboardEvent) {
    onKeyUpDown(e); // track the paste-as-plain modifier (shift+meta/ctrl)
    switch (e.key) {
      case "Enter":
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          onSubmit?.();
        } else {
          continueListOnEnter(controller, e);
        }
        break;
      case "Escape":
        onDismiss?.();
        break;
    }
  }

  return {
    onPaste,
    onDropCapture,
    onDragOver,
    onKeyDown,
    onKeyUp: onKeyUpDown,
  };
}
