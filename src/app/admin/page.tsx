import { redirect } from "next/navigation";
import { getCurrentAdminSession } from "@/lib/server/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminAliasPage() {
  const user = await getCurrentAdminSession();
  if (!user) {
    redirect("/ingresar");
  }

  redirect("/administrador");
}
