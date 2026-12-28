import { IonIcon } from "@ionic/react";
import { close, refresh } from "ionicons/icons";
import { useEffect, useRef } from "react";

import { imageLoaded } from "#/features/media/imageSlice";
import { cx, sv } from "#/helpers/css";
import { useAppDispatch } from "#/store";

import { EditorController } from "../controller";
import { Attachment, Attachments } from "./useAttachments";

import styles from "./AttachmentList.module.css";

interface AttachmentListProps {
  attachments: Attachments | undefined;
  controller: EditorController;
}

/** The images of a comment, below its text like in the comment itself */
export default function AttachmentList({
  attachments,
  controller,
}: AttachmentListProps) {
  if (!attachments?.items.length) return;

  return (
    <div
      className={styles.container}
      onClick={(e) => {
        if (e.target instanceof Element && e.target.closest("button")) return;

        // The text doesn't fill the page anymore, but should still be as easy
        // to get back to
        controller.setSelection(controller.getValue().length);
        controller.focus();
      }}
    >
      <div className={styles.list}>
        {attachments.items.map((item) => (
          <AttachmentItem
            key={item.id}
            item={item}
            onRemove={() => attachments.remove(item.id)}
            onRetry={() => attachments.retry(item.id)}
          />
        ))}
      </div>
    </div>
  );
}

interface AttachmentItemProps {
  item: Attachment;
  onRemove: () => void;
  onRetry: () => void;
}

function AttachmentItem({ item, onRemove, onRetry }: AttachmentItemProps) {
  const dispatch = useAppDispatch();
  const ref = useRef<HTMLDivElement>(null);
  const isUploading = !item.markdown && !item.failed;

  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, []);

  return (
    <div
      ref={ref}
      className={cx(styles.item, !item.markdown && styles.pending)}
      // Or tapping the buttons closes the keyboard
      onMouseDown={(e) => e.preventDefault()}
    >
      <img
        src={item.src}
        alt="Attached image"
        className={styles.image}
        draggable={false}
        onLoad={({ currentTarget: image }) => {
          ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });

          // The posted comment has the right size from the start
          dispatch(
            imageLoaded({
              src: item.src,
              width: image.naturalWidth,
              height: image.naturalHeight,
            }),
          );
        }}
      />
      {isUploading && (
        <svg
          className={styles.progress}
          viewBox="0 0 36 36"
          role="progressbar"
          aria-label="Uploading image"
          aria-valuenow={Math.round(item.progress * 100)}
          style={sv({ progress: item.progress })}
        >
          <circle cx="18" cy="18" r="15" />
          <circle cx="18" cy="18" r="15" pathLength="1" />
        </svg>
      )}
      {item.failed && (
        <button
          type="button"
          className={styles.retry}
          aria-label="Retry upload"
          onClick={onRetry}
        >
          <IonIcon icon={refresh} />
        </button>
      )}
      <button
        type="button"
        className={styles.remove}
        aria-label="Remove image"
        onClick={onRemove}
      >
        <IonIcon icon={close} />
      </button>
    </div>
  );
}
