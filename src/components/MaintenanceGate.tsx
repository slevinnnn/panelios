"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { MaintenanceScreen } from "@/components/MaintenanceScreen";
import { resolvePublicSiteAccess } from "@/lib/admin-config-logic";

export interface MaintenanceGateProps {
  initialMaintenanceMode: boolean;
  children: React.ReactNode;
}

export function MaintenanceGate({
  initialMaintenanceMode,
  children,
}: MaintenanceGateProps) {
  const pathname = usePathname() ?? "/";
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(
    initialMaintenanceMode,
  );

  useEffect(() => {
    setMaintenanceMode(initialMaintenanceMode);
  }, [initialMaintenanceMode]);

  useEffect(() => {
    const handleConfigUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{ maintenanceMode?: boolean }>;
      if (typeof customEvent.detail?.maintenanceMode === "boolean") {
        setMaintenanceMode(customEvent.detail.maintenanceMode);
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

  const access = resolvePublicSiteAccess(pathname, {
    switches: {
      maintenanceMode,
      cotizadorActive: true,
      showPricesToClient: true,
    },
  });

  if (access === "maintenance") {
    return <MaintenanceScreen variant="maintenance" />;
  }

  return <>{children}</>;
}
