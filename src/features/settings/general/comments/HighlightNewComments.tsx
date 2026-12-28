import { IonItem, IonToggle } from "@ionic/react";

import { useAppDispatch, useAppSelector } from "#/store";

import { setHighlightNewComments } from "../../settingsSlice";

export default function HighlightNewComments() {
  const dispatch = useAppDispatch();
  const { highlightNewComments } = useAppSelector(
    (state) => state.settings.general.comments,
  );

  return (
    <IonItem>
      <IonToggle
        checked={highlightNewComments}
        onIonChange={(e) => {
          dispatch(setHighlightNewComments(e.detail.checked));
        }}
      >
        New Comments Highlightifier
      </IonToggle>
    </IonItem>
  );
}
