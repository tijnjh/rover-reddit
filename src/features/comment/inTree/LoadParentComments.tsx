import { IonIcon, IonItem } from "@ionic/react";
import { chevronUp } from "ionicons/icons";

import CommentContainer from "#/features/comment/elements/CommentContainer";
import { PositionedContainer } from "#/features/comment/elements/PositionedContainer";

import CommentHr from "./CommentHr";

import commentStyles from "../Comment.module.css";
import styles from "./LoadParentComments.module.css";

interface LoadParentCommentsProps {
  onLoad: () => void;
}

export default function LoadParentComments({
  onLoad,
}: LoadParentCommentsProps) {
  return (
    <>
      <IonItem className={commentStyles.commentItem} onClick={onLoad}>
        <PositionedContainer depth={0}>
          <CommentContainer depth={0}>
            <div className={styles.moreRepliesBlock}>
              <IonIcon icon={chevronUp} className={styles.chevronIcon} />
              Load parent comments...
            </div>
          </CommentContainer>
        </PositionedContainer>
      </IonItem>
      <CommentHr depth={1} />
    </>
  );
}
