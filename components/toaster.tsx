"use client";

import { useEffect } from "react";
import { useTheme } from "@kwyw/kayv-glass-ui";
import { Toaster as DingToaster } from "@yusufceng1z/ding-react";
import { configureToasts } from "@/lib/toast";

/**
 * Mounts the toast region once for the whole app and applies the shared
 * motion and tone. The pill follows the app theme: a light glass theme gets
 * a light pill. Rendered only after hydration, since the region portals
 * into the document.
 */
export function Toaster() {
  const { theme } = useTheme();
  useEffect(() => {
    configureToasts();
  }, []);
  return <DingToaster position="top-center" theme={/light/i.test(String(theme)) ? "light" : "dark"} />;
}
