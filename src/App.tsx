import React, { Suspense, lazy, useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useWindowsTheme } from "./hooks/useWindowsTheme";
import { DynamicIsland } from "./components/DynamicIsland";
import { GlobalTooltip } from "./components/ui/GlobalTooltip";
import { PanelErrorBoundary } from "./components/ui/PanelErrorBoundary";

const LazySettingsWindow = lazy(() =>
  import("./components/SettingsWindow").then((m) => ({
    default: m.SettingsWindow,
  }))
);

type WindowRoute = "main" | "settings";

function resolveWindowRoute(): WindowRoute {
  try {
    const label = getCurrentWindow().label;
    if (label === "settings") return "settings";
  } catch {
    // Fallback to query params
  }
  const params = new URLSearchParams(window.location.search);
  return params.get("window") === "settings" ? "settings" : "main";
}

export function App() {
  const { effectiveTheme } = useWindowsTheme();
  const [route] = useState<WindowRoute>(resolveWindowRoute);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle("window-settings", route === "settings");
    html.classList.toggle("window-main", route === "main");
  }, [route]);

  if (route === "settings") {
    return (
      <>
        <PanelErrorBoundary panelName="settings">
          <Suspense
            fallback={
              <div className="flex h-screen w-screen items-center justify-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Caricamento impostazioni…
              </div>
            }
          >
            <LazySettingsWindow />
          </Suspense>
        </PanelErrorBoundary>
        <GlobalTooltip />
      </>
    );
  }

  return (
    <>
      <DynamicIsland effectiveTheme={effectiveTheme} />
      <GlobalTooltip />
    </>
  );
}

export default App;
