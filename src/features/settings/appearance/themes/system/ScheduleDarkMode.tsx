import { IonItem, IonLabel, IonList, IonToggle } from "@ionic/react";

import { ListHeader } from "#/features/settings/shared/formatting";
import { useAppDispatch, useAppSelector } from "#/store";

import { setDarkSchedule } from "../../../settingsSlice";

import styles from "./ScheduleDarkMode.module.css";

export default function ScheduleDarkMode() {
  const dispatch = useAppDispatch();
  const schedule = useAppSelector(
    (state) => state.settings.appearance.dark.schedule,
  );

  function renderTime(label: string, key: "from" | "to") {
    return (
      <IonItem>
        <IonLabel>{label}</IonLabel>
        <input
          slot="end"
          type="time"
          aria-label={label}
          className={styles.time}
          value={schedule[key]}
          onChange={(e) => {
            // Empty while a time is being cleared
            if (!e.target.value) return;
            dispatch(setDarkSchedule({ ...schedule, [key]: e.target.value }));
          }}
        />
      </IonItem>
    );
  }

  return (
    <>
      <ListHeader>
        <IonLabel>Schedule</IonLabel>
      </ListHeader>
      <IonList inset>
        <IonItem>
          <IonToggle
            checked={schedule.enabled}
            onIonChange={(e) =>
              dispatch(
                setDarkSchedule({ ...schedule, enabled: e.detail.checked }),
              )
            }
          >
            Scheduled Dark Mode
          </IonToggle>
        </IonItem>
        {schedule.enabled && (
          <>
            {renderTime("From", "from")}
            {renderTime("To", "to")}
          </>
        )}
      </IonList>
    </>
  );
}
