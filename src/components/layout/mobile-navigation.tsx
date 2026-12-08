"use client";

import type { ReactNode } from "react";
import { EnergyIcon } from "./energy-icon";

export function MobileNavigation({ children }: { children: ReactNode }) {
  return (
    <details
      className="mobile-nav"
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("a"))
          event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}
    >
      <summary aria-label="Navigation menu">
        <EnergyIcon name="menu" size={22} />
      </summary>
      <nav aria-label="Mobile navigation">{children}</nav>
    </details>
  );
}
