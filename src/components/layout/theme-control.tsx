"use client";

import { useEffect, useState } from "react";

type Theme = "system" | "light" | "dark";
const key = "solariq.theme.v1";
const themeEvent = "solariq-theme-change";

function isTheme(value: unknown): value is Theme {
  return value === "system" || value === "light" || value === "dark";
}

function applyTheme(theme: Theme) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

export function saveDeviceTheme(theme: unknown) {
  if (!isTheme(theme)) return;
  applyTheme(theme);
  try {
    localStorage.setItem(key, theme);
  } catch {
    // The current tab still applies the choice.
  }
  window.dispatchEvent(new CustomEvent(themeEvent, { detail: theme }));
}

export function ThemeControl() {
  const [theme, setTheme] = useState<Theme>("system");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (isTheme(saved)) {
        setTheme(saved);
        applyTheme(saved);
      }
    } catch {
      // System preference remains available when storage is disabled.
    }
    setReady(true);
    const onThemeChange = (event: Event) => {
      const value: unknown = (event as CustomEvent).detail;
      if (isTheme(value)) setTheme(value);
    };
    window.addEventListener(themeEvent, onThemeChange);
    return () => window.removeEventListener(themeEvent, onThemeChange);
  }, []);

  return (
    <label className="theme-control">
      <span className="sr-only">Color theme</span>
      <select
        disabled={!ready}
        value={theme}
        onChange={(event) => {
          const value = event.target.value;
          if (!isTheme(value)) return;
          saveDeviceTheme(value);
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
