import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  CRM_REALTIME_TOPIC,
  type CrmRealtimeEvent,
} from "@/lib/supabase-realtime-contract";

export interface SupabaseServerConfig {
  readonly url: string;
  readonly secretKey: string;
}

let cachedClientKey: string | null = null;
let cachedClient: SupabaseClient | null = null;

export function getSupabaseServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): SupabaseServerConfig | null {
  const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL)?.trim();
  const secretKey = (
    env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY
  )?.trim();

  if (!url || !secretKey) {
    return null;
  }

  return {
    url: url.replace(/\/+$/, ""),
    secretKey,
  };
}

export function shouldUseSupabaseStorage(
  options?: { dataDir?: string },
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  // Los tests unitarios y respaldos locales aislados pasan dataDir explícito
  if (typeof options?.dataDir === "string" && options.dataDir.trim().length > 0) {
    return false;
  }
  if (env.NODE_ENV === "test" && env.PANELIOS_FORCE_SUPABASE !== "true") {
    return false;
  }
  return getSupabaseServerConfig(env) !== null;
}

export function getSupabaseAdminClient(
  env: NodeJS.ProcessEnv = process.env,
): SupabaseClient | null {
  const cfg = getSupabaseServerConfig(env);
  if (!cfg) return null;

  const cacheKey = `${cfg.url}|${cfg.secretKey.slice(0, 12)}`;
  if (cachedClient && cachedClientKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.url, cfg.secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedClientKey = cacheKey;
  return cachedClient;
}

/**
 * Envía un aviso sin datos personales (cero PII) al canal Realtime Broadcast de Supabase
 * mediante su REST API oficial para que `/administrador` se actualice en vivo por WebSockets.
 */
export async function broadcastCrmEvent(
  event: CrmRealtimeEvent,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (env.NODE_ENV === "test" && env.PANELIOS_FORCE_SUPABASE !== "true") {
    return false;
  }

  const cfg = getSupabaseServerConfig(env);
  if (!cfg) {
    return false;
  }

  try {
    const response = await fetch(`${cfg.url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: cfg.secretKey,
        Authorization: `Bearer ${cfg.secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            topic: CRM_REALTIME_TOPIC,
            event: event.type,
            payload: {
              type: event.type,
              resourceId: event.resourceId,
              at: event.at,
            },
          },
        ],
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
