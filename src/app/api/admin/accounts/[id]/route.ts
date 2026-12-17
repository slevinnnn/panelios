import { NextResponse } from "next/server";
import {
  ADMIN_ACCOUNT_STATUSES,
  type AdminAccountStatus,
} from "@/lib/admin-types";
import {
  requireAdminSession,
  revokeAdminAccount,
  updateAdminAccountStatus,
} from "@/lib/server/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidAccountStatus(value: unknown): value is AdminAccountStatus {
  return (
    typeof value === "string" &&
    (ADMIN_ACCOUNT_STATUSES as readonly string[]).includes(value)
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession("Super Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    );
  }

  const { id } = await context.params;
  const targetId = typeof id === "string" ? id.trim() : "";
  if (!targetId) {
    return NextResponse.json(
      { ok: false, error: "Identificador de cuenta inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud JSON inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (!isRecord(body) || !isValidAccountStatus(body.status)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Estado de cuenta inválido (debe ser Activo o Suspendido).",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await updateAdminAccountStatus(
    targetId,
    body.status,
    auth.user
  );
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: true, account: result.account },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession("Super Admin");
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: NO_STORE_HEADERS }
    );
  }

  const { id } = await context.params;
  const targetId = typeof id === "string" ? id.trim() : "";
  if (!targetId) {
    return NextResponse.json(
      { ok: false, error: "Identificador de cuenta inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const result = await revokeAdminAccount(targetId, auth.user);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: true, revoked: result.revoked },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
