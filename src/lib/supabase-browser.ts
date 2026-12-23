"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  CRM_REALTIME_TOPIC,
  type CrmRealtimeConnectionState,
  type CrmRealtimeEvent,
  type CrmRealtimeEventType,
} from "@/lib/supabase-realtime-contract";

let browserClient: SupabaseClient | null = null;

function getSupabaseBrowserConfig(): {
  url: string;
  publishableKey: string;
} | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !publishableKey) {
    return null;
  }

  return {
    url: url.replace(/\/+$/, ""),
    publishableKey,
  };
}

function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  const cfg = getSupabaseBrowserConfig();
  if (!cfg) return null;

  if (!browserClient) {
    browserClient = createClient(cfg.url, cfg.publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 5,
        },
      },
    });
  }
  return browserClient;
}

const VALID_EVENT_TYPES: ReadonlySet<string> = new Set<CrmRealtimeEventType>([
  "quote_created",
  "quote_updated",
  "maintenance_created",
  "maintenance_updated",
]);

function parseEventPayload(
  fallbackType: CrmRealtimeEventType,
  raw: unknown,
): CrmRealtimeEvent {
  const obj =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const nested =
    typeof obj.payload === "object" && obj.payload !== null
      ? (obj.payload as Record<string, unknown>)
      : obj;
  const rawType = typeof nested.type === "string" ? nested.type : fallbackType;
  const type = VALID_EVENT_TYPES.has(rawType)
    ? (rawType as CrmRealtimeEventType)
    : fallbackType;
  const resourceId =
    typeof nested.resourceId === "string" ? nested.resourceId : "";
  const at =
    typeof nested.at === "string" ? nested.at : new Date().toISOString();

  return { type, resourceId, at };
}

export interface SubscribeCrmRealtimeOptions {
  readonly onEvent: (event: CrmRealtimeEvent) => void;
  readonly onStateChange?: (state: CrmRealtimeConnectionState) => void;
}

/**
 * Suscribe al panel `/administrador` al canal WebSocket de Supabase Realtime.
 * Si las variables públicas de Supabase no están definidas, informa estado `"fallback"`.
 */
export function subscribeToCrmRealtime({
  onEvent,
  onStateChange,
}: SubscribeCrmRealtimeOptions): () => void {
  const client = getSupabaseBrowserClient();
  if (!client) {
    onStateChange?.("fallback");
    return () => undefined;
  }

  onStateChange?.("connecting");
  const channel = client.channel(CRM_REALTIME_TOPIC, {
    config: {
      broadcast: { self: false },
    },
  });

  const eventTypes: readonly CrmRealtimeEventType[] = [
    "quote_created",
    "quote_updated",
    "maintenance_created",
    "maintenance_updated",
  ];

  for (const eventType of eventTypes) {
    channel.on("broadcast", { event: eventType }, (payload) => {
      onEvent(parseEventPayload(eventType, payload));
    });
  }

  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      onStateChange?.("connected");
    } else if (
      status === "CHANNEL_ERROR" ||
      status === "TIMED_OUT" ||
      status === "CLOSED"
    ) {
      onStateChange?.("fallback");
    }
  });

  return () => {
    void client.removeChannel(channel);
  };
}
