import { IonItem, IonToggle } from "@ionic/react";

import { useAppDispatch, useAppSelector } from "#/store";

import { setHideBarsOnScroll } from "../../settingsSlice";

export default function HideBarsOnScroll() {
  const dispatch = useAppDispatch();
  const checked = useAppSelector(
    (state) => state.settings.general.hideBarsOnScroll,
  );

  return (
    <IonItem>
      <IonToggle
        checked={checked}
        onIonChange={(e) => dispatch(setHideBarsOnScroll(e.detail.checked))}
      >
        Hide Bars on Scroll
      </IonToggle>
    </IonItem>
  );
}
