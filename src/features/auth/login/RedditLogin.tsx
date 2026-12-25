import {
  IonButton,
  IonButtons,
  IonContent,
  IonInput,
  IonItem,
  IonList,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { use, useState } from "react";

import { HelperText } from "#/features/settings/shared/formatting";
import AppHeader from "#/features/shared/AppHeader";
import { DynamicDismissableModalContext } from "#/features/shared/DynamicDismissableModal";
import InAppExternalLink from "#/features/shared/InAppExternalLink";
import useAppToast from "#/helpers/useAppToast";
import { beginLogin } from "#/services/reddit/auth";
import {
  getClientId,
  getRedirectUri,
  REDDIT_INSTANCE,
  setClientId,
} from "#/services/reddit/config";
import { useAppDispatch } from "#/store";

import { addGuestInstance } from "../authSlice";

export default function RedditLogin() {
  const dispatch = useAppDispatch();
  const presentToast = useAppToast();
  const { dismiss, setCanDismiss } = use(DynamicDismissableModalContext);
  const [clientId, setValue] = useState(getClientId);

  function saveClientId() {
    if (!clientId.trim()) {
      presentToast({
        message: "Enter your Reddit client ID first",
        color: "danger",
        fullscreen: true,
      });
      return false;
    }

    setClientId(clientId);
    return true;
  }

  function login() {
    if (saveClientId()) beginLogin();
  }

  async function browse() {
    if (!saveClientId()) return;

    await dispatch(addGuestInstance(REDDIT_INSTANCE));
    setCanDismiss(true);
    dismiss();
  }

  return (
    <>
      <AppHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton
              onClick={() => {
                setCanDismiss(true);
                dismiss();
              }}
            >
              Cancel
            </IonButton>
          </IonButtons>
          <IonTitle>Log in</IonTitle>
        </IonToolbar>
      </AppHeader>
      <IonContent color="light-bg">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            login();
          }}
        >
          <IonList inset>
            <IonItem>
              <IonInput
                labelPlacement="stacked"
                label="Reddit client ID"
                placeholder="Paste it here"
                autocapitalize="off"
                autocorrect={false}
                spellcheck={false}
                value={clientId}
                onIonInput={(e) => setValue(e.detail.value || "")}
              />
            </IonItem>
          </IonList>
          <div className="ion-padding-horizontal">
            <IonButton expand="block" type="submit">
              Continue with Reddit
            </IonButton>
            <IonButton expand="block" fill="clear" onClick={browse}>
              Browse without an account
            </IonButton>
          </div>
        </form>

        <HelperText>
          Create an &ldquo;installed app&rdquo; in your{" "}
          <InAppExternalLink
            href="https://www.reddit.com/prefs/apps"
            target="_blank"
            rel="noopener noreferrer"
          >
            Reddit app settings
          </InAppExternalLink>{" "}
          with the redirect URI <strong>{getRedirectUri()}</strong>, then paste
          its client ID above. Reddit may require you to request API access
          first.
        </HelperText>
      </IonContent>
    </>
  );
}
