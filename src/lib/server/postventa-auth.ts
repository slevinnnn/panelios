import crypto from "node:crypto";
import { cookies } from "next/headers";
import { normalizeSaleId } from "@/lib/postventa-logic";

export const POSTVENTA_SESSION_COOKIE_NAME = "panelios_postventa_session";
export const POSTVENTA_SESSION_TTL_SECONDS = 60 * 60 * 2; // 2 horas

function getSessionSecret(): string {
  return (
    process.env.PANELIOS_POSTVENTA_SECRET ||
    process.env.PANELIOS_SUPERADMIN_PASSWORD ||
    "panelios-postventa-dev-secret-2026"
  );
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createPostventaSessionToken(
  saleId: string,
  nowMs: number = Date.now(),
): string {
  const payload = {
    saleId: normalizeSaleId(saleId),
    exp: nowMs + POSTVENTA_SESSION_TTL_SECONDS * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifyPostventaSessionToken(
  token: string | null | undefined,
  nowMs: number = Date.now(),
): string | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as { saleId?: unknown; exp?: unknown };
    if (
      typeof parsed.saleId !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < nowMs
    ) {
      return null;
    }
    const cleanSaleId = normalizeSaleId(parsed.saleId);
    return cleanSaleId || null;
  } catch {
    return null;
  }
}

export async function getCurrentPostventaSaleId(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(POSTVENTA_SESSION_COOKIE_NAME)?.value;
  return verifyPostventaSessionToken(raw);
}

// Rate limiter en memoria con ventana deslizante (protección contra fuerza bruta y spam de recuperación)
const rateLimitStore = new Map<string, number[]>();

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

export function checkPostventaRateLimit(params: {
  readonly bucket: "lookup" | "recovery";
  readonly key: string;
  readonly maxRequests: number;
  readonly windowMs: number;
  readonly nowMs?: number;
}): { readonly allowed: boolean; readonly retryAfterSeconds: number } {
  const now = params.nowMs ?? Date.now();
  const fullKey = `${params.bucket}:${params.key}`;
  const cutoff = now - params.windowMs;
  const history = (rateLimitStore.get(fullKey) ?? []).filter(
    (ts) => ts > cutoff,
  );

  if (history.length >= params.maxRequests) {
    const oldest = history[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + params.windowMs - now) / 1000),
    );
    rateLimitStore.set(fullKey, history);
    return { allowed: false, retryAfterSeconds };
  }

  history.push(now);
  rateLimitStore.set(fullKey, history);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetPostventaRateLimitsForTests(): void {
  rateLimitStore.clear();
}
