import { IonItem, IonToggle } from "@ionic/react";

import { useAppDispatch, useAppSelector } from "#/store";

import { setShowPageEndings } from "../../settingsSlice";

export default function ShowPageEndings() {
  const dispatch = useAppDispatch();
  const checked = useAppSelector(
    (state) => state.settings.appearance.posts.showPageEndings,
  );

  return (
    <IonItem>
      <IonToggle
        checked={checked}
        onIonChange={(e) => dispatch(setShowPageEndings(e.detail.checked))}
      >
        Show Page Endings
      </IonToggle>
    </IonItem>
  );
}
