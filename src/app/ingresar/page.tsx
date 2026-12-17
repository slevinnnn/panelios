import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { getCurrentAdminSession } from "@/lib/server/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ingresar | Panelios",
  description: "Acceso autenticado al panel de administración de Panelios.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function IngresarPage() {
  const session = await getCurrentAdminSession();
  if (session) {
    redirect("/administrador");
  }

  return <AdminLoginForm />;
}
