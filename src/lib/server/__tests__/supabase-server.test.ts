import { afterEach, describe, expect, it, vi } from "vitest";
import { CRM_REALTIME_TOPIC } from "@/lib/supabase-realtime-contract";
import {
  broadcastCrmEvent,
  getSupabaseServerConfig,
  shouldUseSupabaseStorage,
} from "@/lib/server/supabase-server";

describe("supabase-server", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resuelve configuración desde variables servidor y recorta slash final", () => {
    const cfg = getSupabaseServerConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co///",
      SUPABASE_SECRET_KEY: "sb_secret_test_key",
    });

    expect(cfg).toEqual({
      url: "https://example.supabase.co",
      secretKey: "sb_secret_test_key",
    });
  });

  it("retorna null si falta la URL o la clave privada", () => {
    expect(
      getSupabaseServerConfig({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      }),
    ).toBeNull();

    expect(
      getSupabaseServerConfig({
        NODE_ENV: "production",
        SUPABASE_SECRET_KEY: "sb_secret_test_key",
      }),
    ).toBeNull();
  });

  it("mantiene respaldo JSON local cuando se pasa dataDir o en NODE_ENV=test", () => {
    const prodEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SECRET_KEY: "sb_secret_test_key",
    };

    expect(shouldUseSupabaseStorage(undefined, prodEnv)).toBe(true);
    expect(shouldUseSupabaseStorage({ dataDir: "/tmp/test-data" }, prodEnv)).toBe(
      false,
    );
    expect(
      shouldUseSupabaseStorage(undefined, {
        ...prodEnv,
        NODE_ENV: "test",
      }),
    ).toBe(false);
    expect(
      shouldUseSupabaseStorage(undefined, {
        ...prodEnv,
        NODE_ENV: "test",
        PANELIOS_FORCE_SUPABASE: "true",
      }),
    ).toBe(true);
  });

  it("emite eventos Realtime Broadcast sin PII a /realtime/v1/api/broadcast", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 202 }),
    );

    const ok = await broadcastCrmEvent(
      {
        type: "quote_created",
        resourceId: "PNL-2026-9999",
        at: "2026-12-22T15:00:00.000Z",
      },
      {
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co/",
        SUPABASE_SECRET_KEY: "sb_secret_test_key",
      },
    );

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example.supabase.co/realtime/v1/api/broadcast");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      apikey: "sb_secret_test_key",
      Authorization: "Bearer sb_secret_test_key",
      "Content-Type": "application/json",
    });

    const parsedBody = JSON.parse(String(init?.body)) as {
      messages: Array<{
        topic: string;
        event: string;
        payload: Record<string, unknown>;
      }>;
    };
    expect(parsedBody.messages).toHaveLength(1);
    expect(parsedBody.messages[0]).toEqual({
      topic: CRM_REALTIME_TOPIC,
      event: "quote_created",
      payload: {
        type: "quote_created",
        resourceId: "PNL-2026-9999",
        at: "2026-12-22T15:00:00.000Z",
      },
    });
  });

  it("no intenta red cuando está en NODE_ENV=test sin forzar", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    const ok = await broadcastCrmEvent(
      {
        type: "maintenance_created",
        resourceId: "MNT-2026-0010",
        at: "2026-12-22T15:00:00.000Z",
      },
      {
        NODE_ENV: "test",
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_SECRET_KEY: "sb_secret_test_key",
      },
    );

    expect(ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
