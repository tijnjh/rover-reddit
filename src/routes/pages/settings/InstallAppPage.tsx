import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonIcon,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { use, useState } from "react";

import { BeforeInstallPromptContext } from "#/features/pwa/BeforeInstallPromptProvider";
import AppContent from "#/features/shared/AppContent";
import AppHeader from "#/features/shared/AppHeader";
import { AppPage } from "#/helpers/AppPage";
import {
  getShareIcon,
  isAppleDeviceInstallable,
  isInstalled,
} from "#/helpers/device";

import styles from "./InstallAppPage.module.css";

export default function InstallAppPage() {
  const { event, clearEvent } = use(BeforeInstallPromptContext);
  const [accepted, setAccepted] = useState(false);

  async function install() {
    if (!event) return;
    clearEvent();
    try {
      await event.prompt();
      setAccepted((await event.userChoice).outcome === "accepted");
    } catch {
      // The browser can invalidate a pending prompt. Keep manual steps available.
    }
  }

  function guidance() {
    if (isInstalled()) return <p>Rover is already installed.</p>;
    if (accepted) return <p>Your browser is installing Rover.</p>;
    if (event)
      return (
        <IonButton expand="block" onClick={install}>
          Install Rover
        </IonButton>
      );
    if (isAppleDeviceInstallable()) {
      return (
        <ol>
          <li>
            Open Rover in Safari and tap{" "}
            <IonIcon icon={getShareIcon()} color="primary" />{" "}
            <strong>Share</strong>.
          </li>
          <li>
            Choose <strong>Add to Home Screen</strong>.
          </li>
          <li>
            Tap <strong>Add</strong>.
          </li>
        </ol>
      );
    }
    return (
      <p>
        Open your browser’s menu and look for <strong>Install app</strong> or{" "}
        <strong>Add to Home Screen</strong>. If neither option appears, you can
        still use Rover in this browser.
      </p>
    );
  }

  return (
    <AppPage>
      <AppHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text="Settings" />
          </IonButtons>
          <IonTitle>Install Rover</IonTitle>
        </IonToolbar>
      </AppHeader>
      <AppContent scrollY color="light-bg">
        <div className={styles.container}>
          <img src="/logo.png" width="72" height="72" alt="" />
          <h2>Rover for Reddit</h2>
          {guidance()}
        </div>
      </AppContent>
    </AppPage>
  );
}
