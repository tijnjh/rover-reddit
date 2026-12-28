import {
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonLoading,
  useIonModal,
} from "@ionic/react";
import { useState } from "react";
import { Community, CommunityView } from "threadiverse";

import { blockCommunity } from "#/features/community/communitySlice";
import { ListHeader } from "#/features/settings/shared/formatting";
import { RemoveItemButton } from "#/features/shared/ListEditor";
import CommunitySelectorModal from "#/features/shared/selectorModals/CommunitySelectorModal";
import { getHandle } from "#/helpers/lemmy";
import { useAppDispatch, useAppSelector } from "#/store";

export default function BlockedCommunities() {
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);

  const communities = useAppSelector(
    (state) => state.site.response?.my_user?.community_blocks,
  );

  const sortedCommunities = communities
    ?.slice()
    .sort((a, b) => a.name.localeCompare(b.name));

  const [presentSelector, onDismissSelector] = useIonModal(
    CommunitySelectorModal,
    {
      onDismiss: (selected?: CommunityView) => {
        onDismissSelector();
        if (selected) setBlocked(selected.community, true);
      },
    },
  );

  async function setBlocked(community: Community, blocked: boolean) {
    setLoading(true);

    try {
      await dispatch(blockCommunity(blocked, community.id));
    } finally {
      setLoading(false);
    }
  }

  const remove = (community: Community) => setBlocked(community, false);

  return (
    <>
      <ListHeader>
        <IonLabel>Blocked Subreddits</IonLabel>
      </ListHeader>
      <IonList inset>
        {sortedCommunities?.map((community) => (
          <IonItemSliding key={community.id}>
            <IonItemOptions side="end" onIonSwipe={() => remove(community)}>
              <IonItemOption
                color="danger"
                expandable
                onClick={() => remove(community)}
              >
                Unblock
              </IonItemOption>
            </IonItemOptions>
            <IonItem>
              <IonLabel>{getHandle(community)}</IonLabel>
              <RemoveItemButton />
            </IonItem>
          </IonItemSliding>
        ))}
        <IonItem
          onClick={() => presentSelector({ cssClass: "small" })}
          button
          detail={false}
        >
          <IonLabel color="primary">Add Subreddit</IonLabel>
        </IonItem>
      </IonList>

      <IonLoading isOpen={loading} />
    </>
  );
}
