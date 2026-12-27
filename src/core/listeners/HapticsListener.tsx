import { ImpactStyle } from "@capacitor/haptics";
import { useEffect } from "react";

import useHapticFeedback from "#/helpers/useHapticFeedback";
import { useAppSelector } from "#/store";

import "./HapticsListener.css";

export default function HapticsListener() {
  const vibrate = useHapticFeedback();
  const enabled = useAppSelector(
    (state) => state.settings.general.enableHapticFeedback,
  );

  useEffect(() => {
    document.documentElement.classList.toggle("haptics-disabled", !enabled);
  }, [enabled]);

  useEffect(() => {
    const handleToggleChange = (e: Event) => {
      if (!(e.target instanceof HTMLElement)) return;
      if (e.target.tagName !== "ION-TOGGLE") return;

      vibrate({ style: ImpactStyle.Light });
    };

    const handleActionSheetWillPresent = () => {
      vibrate({ style: ImpactStyle.Light });
    };

    document.addEventListener("ionChange", handleToggleChange);
    document.addEventListener(
      "ionActionSheetWillPresent",
      handleActionSheetWillPresent,
    );

    return () => {
      document.removeEventListener("ionChange", handleToggleChange);
      document.removeEventListener(
        "ionActionSheetWillPresent",
        handleActionSheetWillPresent,
      );
    };
  }, [vibrate]);

  return null;
}
