import { redirect } from "next/navigation";
import { getCurrentAdminSession } from "@/lib/server/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdministradorCatchAllPage(_props: {
  params: Promise<{ slug: string[] }>;
}) {
  const user = await getCurrentAdminSession();
  if (!user) {
    redirect("/ingresar");
  }

  redirect("/administrador");
}
