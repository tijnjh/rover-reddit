import { IonButton } from "@ionic/react";
import { FallbackProps } from "react-error-boundary";

import { getPlatform } from "#/helpers/device";
import { unloadServiceWorkerAndRefresh } from "#/helpers/serviceWorker";

import styles from "./AppCrash.module.css";

export default function AppCrash({ error }: FallbackProps) {
  async function clearData() {
    if (
      !confirm(
        "Are you sure? This will log you out of all accounts and delete all local app data including app configuration, hidden posts and favorites.",
      )
    )
      return;

    localStorage.clear();
    sessionStorage.clear();

    const dbs = await window.indexedDB.databases();
    for (const db of dbs) {
      if (db.name) window.indexedDB.deleteDatabase(db.name);
    }

    alert("All data cleared.");
  }

  return (
    <div className={styles.container}>
      <h2>🫣 Gah! Rover crashed!</h2>
      <div>
        <code>{String(error)}</code>
      </div>

      <hr />

      <div>
        You can also try reloading the app to see if that solves the issue.
        {getPlatform() === "capacitor"
          ? " Check the app store for an update, too."
          : ""}
      </div>
      <IonButton onClick={unloadServiceWorkerAndRefresh}>Reload app</IonButton>

      <hr />

      <div>As a last resort, try clearing all app data.</div>
      <IonButton color="danger" onClick={clearData}>
        Clear app data
      </IonButton>
    </div>
  );
}
