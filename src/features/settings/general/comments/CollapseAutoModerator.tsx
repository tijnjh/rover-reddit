import { IonItem, IonToggle } from "@ionic/react";

import { useAppDispatch, useAppSelector } from "#/store";

import { setCollapseAutoModerator } from "../../settingsSlice";

export default function CollapseAutoModerator() {
  const dispatch = useAppDispatch();
  const checked = useAppSelector(
    (state) => state.settings.general.comments.collapseAutoModerator,
  );

  return (
    <IonItem>
      <IonToggle
        checked={checked}
        onIonChange={(e) =>
          dispatch(setCollapseAutoModerator(e.detail.checked))
        }
      >
        Collapse AutoModerator
      </IonToggle>
    </IonItem>
  );
}
