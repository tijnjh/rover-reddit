import { IonButton, IonIcon } from "@ionic/react";
import { ellipsisHorizontal } from "ionicons/icons";
import { use } from "react";
import { PostView } from "threadiverse";

import { InFeedContext } from "#/features/feed/Feed";
import { ActionButton } from "#/features/post/actions/ActionButton";
import HeaderEllipsisIcon from "#/features/shared/HeaderEllipsisIcon";

import usePostActions, { PostPageActions } from "./usePostActions";

interface MoreActionsProps extends PostPageActions {
  post: PostView;
  className?: string;
}

export default function MoreActions({
  post,
  className,
  onFind,
  onReply,
}: MoreActionsProps) {
  const inFeed = use(InFeedContext);
  const Button = inFeed ? ActionButton : IonButton;
  const openPostActions = usePostActions(post, { onFind, onReply });

  return (
    <>
      <Button
        aria-label="More options"
        onClick={(e) => {
          e.stopPropagation();
          openPostActions();
        }}
        className={className}
      >
        {inFeed ? (
          <IonIcon icon={ellipsisHorizontal} />
        ) : (
          <HeaderEllipsisIcon slot="icon-only" />
        )}
      </Button>
    </>
  );
}
