import {
  IonButton,
  IonButtons,
  IonIcon,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { arrowBackSharp, send } from "ionicons/icons";
import { useEffect, useState } from "react";
import { Comment, CommentView } from "threadiverse";

import { editComment } from "#/features/comment/commentSlice";
import useAttachments, {
  splitComment,
} from "#/features/shared/markdown/editing/attachments/useAttachments";
import { isIosTheme } from "#/helpers/device";
import { commentEdited } from "#/helpers/toastMessages";
import useAppToast from "#/helpers/useAppToast";
import { getRedditReason } from "#/services/reddit/errors";
import { useAppDispatch } from "#/store";

import AppHeader from "../../../../AppHeader";
import { DismissableProps } from "../../../../DynamicDismissableModal";
import CommentEditorContent from "./CommentEditorContent";

type CommentEditPageProps = Omit<DismissableProps, "dismiss"> & {
  dismiss: (reply?: CommentView | undefined) => void;
  item: Comment;
};

export default function CommentEditPage({
  item,
  setCanDismiss,
  dismiss,
}: CommentEditPageProps) {
  const dispatch = useAppDispatch();
  const [initial] = useState(() => splitComment(item.content));
  const [replyContent, setReplyContent] = useState(initial.text);
  const attachments = useAttachments(
    /\/r\/([\w-]+)\//.exec(item.ap_id)?.[1],
    initial.images,
  );
  const presentToast = useAppToast();
  const [loading, setLoading] = useState(false);
  const changed = replyContent !== initial.text || attachments.changed;
  const isSubmitDisabled =
    (!replyContent.trim() && !attachments.items.length) || !changed || loading;

  useEffect(() => {
    setCanDismiss(!changed);
  }, [changed, setCanDismiss]);

  async function submit() {
    if (isSubmitDisabled) return;

    setLoading(true);

    let content;
    try {
      content = await attachments.compose(replyContent);
    } catch {
      setLoading(false);
      return; // already told that an image didn't upload
    }

    let comment;

    try {
      comment = await dispatch(editComment(item.id, content));
    } catch (error) {
      presentToast({
        message: `Problem saving your changes. ${getRedditReason(error) ?? "Please try again."}`,
        color: "danger",
        fullscreen: true,
      });

      throw error;
    } finally {
      setLoading(false);
    }

    presentToast(commentEdited);

    setCanDismiss(true);
    dismiss(comment);
  }

  return (
    <>
      <AppHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton aria-label="Cancel" onClick={() => dismiss()}>
              {isIosTheme() ? (
                "Cancel"
              ) : (
                <IonIcon icon={arrowBackSharp} slot="icon-only" />
              )}
            </IonButton>
          </IonButtons>
          <IonTitle>Edit Comment</IonTitle>
          <IonButtons slot="end">
            {loading ? (
              <IonSpinner />
            ) : (
              <IonButton
                aria-label="Save"
                strong
                type="submit"
                disabled={isSubmitDisabled}
                color={isSubmitDisabled ? "medium" : undefined}
                onClick={submit}
              >
                {isIosTheme() ? (
                  "Save"
                ) : (
                  <IonIcon icon={send} slot="icon-only" />
                )}
              </IonButton>
            )}
          </IonButtons>
        </IonToolbar>
      </AppHeader>

      <CommentEditorContent
        text={replyContent}
        setText={setReplyContent}
        onSubmit={submit}
        onDismiss={dismiss}
        attachments={attachments}
      />
    </>
  );
}
