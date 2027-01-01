import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/asistente/contacto/route";
import { resetAssistantRateLimitForTests } from "@/lib/assistant-logic";

const mockSendLead = vi.fn();

vi.mock("@/lib/server/notifications", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/server/notifications")
  >("@/lib/server/notifications");
  return {
    ...actual,
    sendAssistantContactLeadEmail: (...args: unknown[]) => mockSendLead(...args),
  };
});

function makeReq(body: unknown, ip = "198.51.100.77") {
  return new Request("http://localhost:3000/api/asistente/contacto", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/asistente/contacto", () => {
  beforeEach(() => {
    resetAssistantRateLimitForTests();
    mockSendLead.mockReset();
    mockSendLead.mockResolvedValue({
      channel: "email",
      provider: "resend",
      delivered: true,
    });
  });

  it("rechaza nombre corto o contacto inválido con HTTP 400", async () => {
    const r1 = await POST(makeReq({ name: "A", contact: "+56912345678" }));
    expect(r1.status).toBe(400);

    const r2 = await POST(makeReq({ name: "Camila", contact: "123" }));
    expect(r2.status).toBe(400);
    expect(mockSendLead).not.toHaveBeenCalled();
  });

  it("ignora silenciosamente envíos con honeypot lleno (anti-bot)", async () => {
    const res = await POST(
      makeReq({
        name: "Bot Spam",
        contact: "bot@spam.com",
        website: "https://spam.example",
      }),
    );
    expect(res.status).toBe(200);
    expect(mockSendLead).not.toHaveBeenCalled();
  });

  it("envía el lead al correo de Panelios cuando los datos son válidos", async () => {
    const res = await POST(
      makeReq({
        name: "Carolina Soto",
        contact: "+56 9 8765 4321",
        routeOrigin: "/tecnologias",
        conversationSnippet: "Quiero cotizar Off-Grid para parcela en Pirque",
      }),
    );
    expect(res.status).toBe(200);
    expect(mockSendLead).toHaveBeenCalledTimes(1);
    expect(mockSendLead).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Carolina Soto",
        contact: "+56 9 8765 4321",
        routeOrigin: "/tecnologias",
      }),
    );
  });

  it("limita a 5 envíos por hora por IP para prevenir spam", async () => {
    const ip = "203.0.113.88";
    for (let i = 0; i < 5; i++) {
      const okRes = await POST(
        makeReq({ name: "Usuario", contact: "cliente@correo.cl" }, ip),
      );
      expect(okRes.status).toBe(200);
    }
    const blocked = await POST(
      makeReq({ name: "Usuario", contact: "cliente@correo.cl" }, ip),
    );
    expect(blocked.status).toBe(429);
  });
});
