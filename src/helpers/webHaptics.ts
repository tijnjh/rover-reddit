import { hapticTrigger } from "ios-haptics";

import { getPlatform } from "./device";

const LABEL_SELECTOR = ":scope > [data-haptic-trigger]";

/**
 * iOS Safari has no vibration API, but does play a haptic when the user toggles
 * an `<input type="checkbox" switch>` (17.4 and later)
 */
export function supportsWebHaptics() {
  if (getPlatform() !== "web") return false;

  const isAppleMobile =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  return isAppleMobile && "switch" in document.createElement("input");
}

/**
 * Play a haptic when `element` is tapped in iOS Safari. Pass as a `ref`.
 *
 * `hapticTrigger` covers the element with a label, and the haptic only plays if
 * the tap on that label isn't default-prevented. Click handlers in the app
 * (and in Ionic) often do that, so they get a separate copy of the click.
 *
 * `HapticsListener` hides the labels when haptic feedback is turned off.
 */
export function hapticTap(element: HTMLElement | null) {
  if (!element || !supportsWebHaptics()) return;
  if (element.querySelector(LABEL_SELECTOR)) return;

  hapticTrigger(element);

  const label = element.querySelector<HTMLElement>(LABEL_SELECTOR);
  if (!label) return;

  label.style.zIndex = "1";

  label.addEventListener("click", (event) => {
    event.stopPropagation();

    if (element.matches(":disabled")) {
      event.preventDefault();
      return;
    }

    element.dispatchEvent(new MouseEvent("click", event));
  });
}
