"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  DEFAULT_PANEL_WATTS,
  formatPanelWattsPlus,
  resolveValidPanelWatts,
} from "@/lib/cotizador-logic";

const PanelWattsContext = createContext<number>(DEFAULT_PANEL_WATTS);

export interface PanelWattsProviderProps {
  readonly initialPanelWatts: number;
  readonly children: React.ReactNode;
}

export function PanelWattsProvider({
  initialPanelWatts,
  children,
}: PanelWattsProviderProps) {
  const [panelWatts, setPanelWatts] = useState<number>(() =>
    resolveValidPanelWatts(initialPanelWatts, DEFAULT_PANEL_WATTS),
  );

  useEffect(() => {
    setPanelWatts(resolveValidPanelWatts(initialPanelWatts, DEFAULT_PANEL_WATTS));
  }, [initialPanelWatts]);

  useEffect(() => {
    const handleConfigUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{ panelWatts?: number }>;
      if (customEvent.detail?.panelWatts !== undefined) {
        setPanelWatts((prev) =>
          resolveValidPanelWatts(customEvent.detail.panelWatts, prev),
        );
      }
    };

    window.addEventListener(
      "panelios:platform-config-updated",
      handleConfigUpdate,
    );
    return () => {
      window.removeEventListener(
        "panelios:platform-config-updated",
        handleConfigUpdate,
      );
    };
  }, []);

  return (
    <PanelWattsContext.Provider value={panelWatts}>
      {children}
    </PanelWattsContext.Provider>
  );
}

export function usePanelWatts(): number {
  return useContext(PanelWattsContext);
}

export function usePanelWattsLabel(): string {
  return formatPanelWattsPlus(useContext(PanelWattsContext));
}
