import { IonButton, useIonActionSheet, useIonModal } from "@ionic/react";
import { duplicateOutline } from "ionicons/icons";

import StarterPacksModal from "#/features/feed/empty/home/StarterPacksModal";
import HeaderEllipsisIcon from "#/features/shared/HeaderEllipsisIcon";
import { useAppPageRef } from "#/helpers/AppPage";

export default function CommunitiesMoreActions() {
  const [presentActionSheet] = useIonActionSheet();
  const pageRef = useAppPageRef();
  const [presentStarterPacksModal, onDismissStarterPacks] = useIonModal(
    StarterPacksModal,
    {
      onDismiss: () => onDismissStarterPacks(),
    },
  );

  function present() {
    presentActionSheet({
      cssClass: "left-align-buttons",
      buttons: [
        {
          text: "Starter Subreddit Packs",
          icon: duplicateOutline,
          handler: () => {
            presentStarterPacksModal({
              presentingElement:
                pageRef?.current?.closest("ion-tabs") ?? undefined,
            });
          },
        },
        { text: "Cancel", role: "cancel" },
      ],
    });
  }

  return (
    <IonButton onClick={present}>
      <HeaderEllipsisIcon slot="icon-only" />
    </IonButton>
  );
}
