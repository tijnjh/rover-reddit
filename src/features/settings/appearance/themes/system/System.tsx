import { IonLabel, IonList } from "@ionic/react";

import { ListHeader } from "#/features/settings/shared/formatting";
import { getPlatform, isAndroid } from "#/helpers/device";
import { useAppSelector } from "#/store";

import DarkMode from "./DarkMode";
import DeviceMode from "./DeviceMode";
import QuickSwitchDarkMode from "./QuickSwitchDarkMode";
import ScheduleDarkMode from "./ScheduleDarkMode";
import UserDarkMode from "./UserDarkMode";

export default function System() {
  const { usingSystemDarkMode, schedule } = useAppSelector(
    (state) => state.settings.appearance.dark,
  );

  return (
    <>
      <ListHeader>
        <IonLabel>System</IonLabel>
      </ListHeader>
      <IonList inset>
        {getPlatform() !== "capacitor" || isAndroid() ? (
          <DeviceMode />
        ) : undefined}
        <DarkMode />
      </IonList>

      {!usingSystemDarkMode && <ScheduleDarkMode />}

      {!usingSystemDarkMode && !schedule.enabled && (
        <>
          <UserDarkMode />
          <QuickSwitchDarkMode />
        </>
      )}
    </>
  );
}
