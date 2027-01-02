import { IonBadge, IonRefresher, IonRefresherContent } from "@ionic/react";
import { CommunityView } from "threadiverse";

import { getCommunity } from "#/features/community/communitySlice";
import { getHandle } from "#/helpers/lemmy";
import { formatNumber } from "#/helpers/number";
import { useAppDispatch, useAppSelector } from "#/store";

import GenericSidebar from "./GenericSidebar";

interface CommunitySidebarProps {
  community: CommunityView;
}

export default function CommunitySidebar({ community }: CommunitySidebarProps) {
  const dispatch = useAppDispatch();
  const mods = useAppSelector(
    (state) => state.community.modsByHandle[getHandle(community.community)],
  );

  return (
    <>
      <IonRefresher
        slot="fixed"
        onIonRefresh={async (e) => {
          try {
            await dispatch(getCommunity(getHandle(community.community)));
          } finally {
            e.detail.complete();
          }
        }}
      >
        <IonRefresherContent />
      </IonRefresher>

      <GenericSidebar
        type="community"
        sidebar={
          community.community.sidebar ??
          community.community.summary ??
          "**No subreddit description available**"
        }
        people={mods?.map((m) => m.moderator) ?? []}
        // Reddit doesn't tell the other counts
        counts={undefined}
        extraBadges={
          <IonBadge>
            {formatNumber(community.community.subscribers)}{" "}
            {community.community.subscribers === 1
              ? "subscriber"
              : "subscribers"}
          </IonBadge>
        }
        banner={community.community.banner}
        name={`r/${getHandle(community.community)}`}
        id={community.community.ap_id}
      />
    </>
  );
}
