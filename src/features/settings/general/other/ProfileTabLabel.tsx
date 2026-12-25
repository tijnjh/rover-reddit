import SettingSelector from "#/features/settings/shared/SettingSelector";
import { displayHandle } from "#/helpers/displayHandle";
import { OProfileLabelType, ProfileLabelType } from "#/services/db/types";
import { useAppSelector } from "#/store";

import { setProfileLabel } from "../../settingsSlice";

// Reddit has one instance, so only showing or hiding the username makes sense
const OPTIONS = {
  Username: OProfileLabelType.Username,
  Hide: OProfileLabelType.Hide,
} as const;

export default function ProfileTabLabel() {
  const profileLabel = useAppSelector(
    (state) => state.settings.appearance.general.profileLabel,
  );

  return (
    <SettingSelector
      title="Profile Tab Label"
      selected={
        profileLabel === OProfileLabelType.Hide
          ? OProfileLabelType.Hide
          : OProfileLabelType.Username
      }
      setSelected={setProfileLabel}
      options={OPTIONS}
    />
  );
}

export function getProfileTabLabel(
  profileLabelType: ProfileLabelType,
  handle: string | undefined,
) {
  if (profileLabelType === OProfileLabelType.Hide) return "Profile";

  return displayHandle(handle);
}
