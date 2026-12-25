// Side effect: Remove capacitor shim before anything else
import "./services/nativeFetch";

// Then import the rest
import React from "react";
import { createRoot } from "react-dom/client";

import "./features/icons";
import { getAndroidNavMode, getPlatform } from "./helpers/device";
import finishRedditLogin from "./services/reddit/finishLogin";

// MARK: User agent config

history.scrollRestoration = "manual";

(async () => {
  // Native apps should silently accept without user prompt
  if (getPlatform() === "capacitor") await navigator.storage.persist();
})();

// MARK: App initialization

(async () => {
  // Must happen before the app is imported, which reads stored accounts
  if (await finishRedditLogin()) return;

  const { default: App } = await import("./core/App");

  try {
    await getAndroidNavMode();
  } finally {
    const container = document.getElementById("root");
    const root = createRoot(container as HTMLElement);

    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  }
})();
