import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminPanelApp } from "@/components/AdminPanelApp";
import { normalizeQuotesList } from "@/lib/admin-quotes-logic";
import { normalizeMaintenancesList } from "@/lib/postventa-logic";
import {
  getCurrentAdminSession,
  listPublicAccounts,
} from "@/lib/server/admin-auth";
import {
  readAuditEntries,
  readPlatformConfig,
  readRawMaintenances,
  readRawQuotes,
} from "@/lib/server/admin-storage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panel de administración | Panelios",
  description: "Panel administrativo privado de Panelios.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdministradorPage() {
  const user = await getCurrentAdminSession();
  if (!user) {
    redirect("/ingresar");
  }

  const isSuperAdmin = user.role === "Super Admin";

  const [
    rawQuotes,
    rawMaintenances,
    initialConfig,
    initialAccounts,
    initialAudit,
  ] = await Promise.all([
    readRawQuotes(),
    readRawMaintenances(),
    readPlatformConfig(),
    isSuperAdmin ? listPublicAccounts() : Promise.resolve([]),
    isSuperAdmin ? readAuditEntries() : Promise.resolve([]),
  ]);

  const initialQuotes = normalizeQuotesList(rawQuotes);
  const initialMaintenances = normalizeMaintenancesList(rawMaintenances);

  return (
    <AdminPanelApp
      user={user}
      initialQuotes={initialQuotes}
      initialMaintenances={initialMaintenances}
      initialConfig={initialConfig}
      initialAccounts={initialAccounts}
      initialAudit={initialAudit}
    />
  );
}
