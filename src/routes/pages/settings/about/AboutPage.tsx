import {
  IonBackButton,
  IonButtons,
  IonIcon,
  IonLabel,
  IonList,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { shuffle } from "es-toolkit";
import { happy, logoGithub, thumbsUp } from "ionicons/icons";
import { useRef } from "react";

import AppContent from "#/features/shared/AppContent";
import AppHeader from "#/features/shared/AppHeader";
import { IonItemInAppExternalLink } from "#/features/shared/InAppExternalLink";
import { AppPage } from "#/helpers/AppPage";
import useAppToast from "#/helpers/useAppToast";

import { IconBg } from "../SettingsPage";
import AppDetails from "./AppDetails";
import compliments from "./compliments.txt?raw";

export default function AboutPage() {
  const presentToast = useAppToast();

  const messages = useRef(shuffle(compliments.split("\n")));
  const messageIndex = useRef(0);

  function getCompliment() {
    presentToast({
      message: messages.current[messageIndex.current]!,
      color: "success",
    });
    messageIndex.current = (messageIndex.current + 1) % messages.current.length;
  }

  return (
    <AppPage>
      <AppHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton text="Settings" defaultHref="/settings" />
          </IonButtons>

          <IonTitle>About</IonTitle>
        </IonToolbar>
      </AppHeader>
      <AppContent scrollY fullscreen color="light-bg">
        <AppDetails />

        <IonList inset color="primary">
          <IonItemInAppExternalLink
            detail
            href="https://github.com/tijnjh/rover-reddit"
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconBg color="#563acc" slot="start">
              <IonIcon icon={logoGithub} />
            </IconBg>
            <IonLabel>Source Code</IonLabel>
          </IonItemInAppExternalLink>
          <IonItemInAppExternalLink
            detail
            button
            routerLink="/settings/about/thanks"
          >
            <IconBg color="color(display-p3 0.1 0.6 0.1)" slot="start">
              <IonIcon icon={thumbsUp} />
            </IconBg>
            <IonLabel>Thanks To</IonLabel>
          </IonItemInAppExternalLink>
          <IonItemInAppExternalLink detail button onClick={getCompliment}>
            <IconBg color="color(display-p3 1 0.1 0.6)" size="1.1" slot="start">
              <IonIcon icon={happy} />
            </IconBg>
            <IonLabel>Get a Compliment</IonLabel>
          </IonItemInAppExternalLink>
        </IonList>
      </AppContent>
    </AppPage>
  );
}
