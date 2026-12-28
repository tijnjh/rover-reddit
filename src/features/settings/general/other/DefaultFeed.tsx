import { useIonModal } from "@ionic/react";
import { noop } from "es-toolkit";
import {
  homeOutline,
  listOutline,
  pinOutline,
  shieldCheckmarkOutline,
  trendingUpOutline,
} from "ionicons/icons";
import { CommunityView } from "threadiverse";

import {
  handleSelector,
  loggedInSelector,
} from "#/features/auth/authSelectors";
import { allPosts } from "#/features/icons";
import SettingSelector from "#/features/settings/shared/SettingSelector";
import CommunitySelectorModal from "#/features/shared/selectorModals/CommunitySelectorModal";
import { getHandle } from "#/helpers/lemmy";
import { ODefaultFeedType } from "#/services/db/types";
import { useAppDispatch, useAppSelector } from "#/store";

import { updateDefaultFeed } from "../../settingsSlice";

export default function DefaultFeed() {
  const dispatch = useAppDispatch();
  const defaultFeed = useAppSelector(
    (state) => state.settings.general.defaultFeed,
  );
  const loggedIn = useAppSelector(loggedInSelector);
  const handle = useAppSelector(handleSelector);

  const [presentCommunitySelectorModal, onDismiss] = useIonModal(
    CommunitySelectorModal,
    {
      onDismiss: (data?: CommunityView) => {
        if (data) {
          dispatch(
            updateDefaultFeed({
              type: ODefaultFeedType.Community,
              name: getHandle(data.community),
            }),
          );
        }

        onDismiss(data);
      },
    },
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const options: any = { ...ODefaultFeedType };

  if (!loggedIn) {
    delete options["Home"];
    delete options["Moderating"];
  }

  if (!handle || !defaultFeed) return; // must have specified handle

  return (
    <SettingSelector
      title="Default Feed"
      selected={defaultFeed.type}
      setSelected={(type) => {
        if (type === ODefaultFeedType.Community) {
          presentCommunitySelectorModal({ cssClass: "small" });

          return noop; // nothing to dispatch
        }

        return updateDefaultFeed({ type });
      }}
      options={options}
      optionIcons={{
        [ODefaultFeedType.Home]: homeOutline,
        [ODefaultFeedType.All]: allPosts,
        [ODefaultFeedType.Local]: trendingUpOutline,
        [ODefaultFeedType.CommunityList]: listOutline,
        [ODefaultFeedType.Community]: pinOutline,
        [ODefaultFeedType.Moderating]: shieldCheckmarkOutline,
      }}
      getOptionLabel={(option) => {
        switch (option) {
          case ODefaultFeedType.Local:
            return "Popular";
          case ODefaultFeedType.CommunityList:
            return "Subreddit List";
          case ODefaultFeedType.Community:
            return "Subreddit";
        }
      }}
      getSelectedLabel={(option) => {
        if (option === ODefaultFeedType.CommunityList) return "List";
        if (option === ODefaultFeedType.Community)
          if ("name" in defaultFeed) return `r/${defaultFeed.name}`;
      }}
    />
  );
}
