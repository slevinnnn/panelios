"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  DEFAULT_PLATFORM_CONFIG,
  normalizePlatformConfig,
} from "@/lib/admin-config-logic";
import type { PlatformConfig } from "@/lib/admin-types";
import {
  DEFAULT_PANEL_WATTS,
  formatPanelWattsPlus,
  resolveValidPanelWatts,
} from "@/lib/cotizador-logic";

export const PLATFORM_CONFIG_UPDATED_EVENT = "panelios:platform-config-updated";
export const PLATFORM_CONFIG_SYNC_STORAGE_KEY = "panelios:platform-config-sync";

const PlatformConfigContext = createContext<PlatformConfig>(
  DEFAULT_PLATFORM_CONFIG,
);
const OptionalPlatformConfigContext = createContext<PlatformConfig | null>(
  null,
);
const PanelWattsContext = createContext<number>(DEFAULT_PANEL_WATTS);

export interface PanelWattsProviderProps {
  readonly initialPanelWatts?: number;
  readonly initialConfig?: PlatformConfig;
  readonly children: React.ReactNode;
}

function buildInitialConfig(
  initialConfig?: PlatformConfig,
  initialPanelWatts?: number,
): PlatformConfig {
  const base = initialConfig
    ? normalizePlatformConfig(initialConfig)
    : normalizePlatformConfig(DEFAULT_PLATFORM_CONFIG);

  if (initialPanelWatts !== undefined && !initialConfig) {
    return {
      ...base,
      pricing: {
        ...base.pricing,
        panelWatts: resolveValidPanelWatts(
          initialPanelWatts,
          base.pricing.panelWatts,
        ),
      },
    };
  }

  return base;
}

export function PanelWattsProvider({
  initialPanelWatts,
  initialConfig,
  children,
}: PanelWattsProviderProps) {
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(() =>
    buildInitialConfig(initialConfig, initialPanelWatts),
  );

  useEffect(() => {
    setPlatformConfig(buildInitialConfig(initialConfig, initialPanelWatts));
  }, [initialConfig, initialPanelWatts]);

  useEffect(() => {
    let active = true;

    async function refreshFromApi() {
      if (typeof fetch !== "function") return;
      try {
        const res = await fetch("/api/platform-config", {
          method: "GET",
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as unknown;
        if (!active) return;
        setPlatformConfig(normalizePlatformConfig(data));
      } catch {
        // Silencioso si no hay red
      }
    }

    const handleConfigUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{
        config?: PlatformConfig;
        panelWatts?: number;
        maintenanceMode?: boolean;
        cotizadorActive?: boolean;
        showPricesToClient?: boolean;
      }>;
      const detail = customEvent.detail;
      if (!detail) return;

      if (detail.config) {
        setPlatformConfig(normalizePlatformConfig(detail.config));
        return;
      }

      setPlatformConfig((prev) => ({
        ...prev,
        pricing: {
          ...prev.pricing,
          panelWatts:
            detail.panelWatts !== undefined
              ? resolveValidPanelWatts(detail.panelWatts, prev.pricing.panelWatts)
              : prev.pricing.panelWatts,
        },
        switches: {
          ...prev.switches,
          ...(typeof detail.maintenanceMode === "boolean"
            ? { maintenanceMode: detail.maintenanceMode }
            : {}),
          ...(typeof detail.cotizadorActive === "boolean"
            ? { cotizadorActive: detail.cotizadorActive }
            : {}),
          ...(typeof detail.showPricesToClient === "boolean"
            ? { showPricesToClient: detail.showPricesToClient }
            : {}),
        },
      }));
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === PLATFORM_CONFIG_SYNC_STORAGE_KEY) {
        void refreshFromApi();
      }
    };

    window.addEventListener(PLATFORM_CONFIG_UPDATED_EVENT, handleConfigUpdate);
    window.addEventListener("storage", handleStorage);
    return () => {
      active = false;
      window.removeEventListener(
        PLATFORM_CONFIG_UPDATED_EVENT,
        handleConfigUpdate,
      );
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const panelWatts = resolveValidPanelWatts(
    platformConfig.pricing.panelWatts,
    DEFAULT_PANEL_WATTS,
  );

  return (
    <OptionalPlatformConfigContext.Provider value={platformConfig}>
      <PlatformConfigContext.Provider value={platformConfig}>
        <PanelWattsContext.Provider value={panelWatts}>
          {children}
        </PanelWattsContext.Provider>
      </PlatformConfigContext.Provider>
    </OptionalPlatformConfigContext.Provider>
  );
}

export function usePlatformConfig(): PlatformConfig {
  return useContext(PlatformConfigContext);
}

export function useOptionalPlatformConfig(): PlatformConfig | null {
  return useContext(OptionalPlatformConfigContext);
}

export function usePanelWatts(): number {
  return useContext(PanelWattsContext);
}

export function usePanelWattsLabel(): string {
  return formatPanelWattsPlus(useContext(PanelWattsContext));
}
