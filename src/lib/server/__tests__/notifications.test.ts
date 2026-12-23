import { afterEach, describe, expect, it, vi } from "vitest";
import type { NormalizedQuote } from "@/lib/admin-types";
import type { MaintenanceRecord } from "@/lib/postventa-logic";
import {
  sendAdminMaintenanceNotification,
  sendAdminQuoteNotifications,
  sendClientQuoteCopyEmail,
  sendSaleIdRecoveryEmail,
} from "@/lib/server/notifications";

const SAMPLE_QUOTE: NormalizedQuote = {
  id: "PNL-2026-1001",
  createdAt: "2026-12-22T12:00:00.000Z",
  installedAt: "2026-12-20T12:00:00.000Z",
  status: "Cerrado",
  notes: "",
  source: "cotizador",
  nombre: "Sofía Pérez",
  telefono: "+56987654321",
  email: "sofia@cliente.cl",
  ownerRelation: "Propietario",
  comuna: "Las Condes",
  direccion: "Av. Apoquindo 4500",
  utility: "Enel",
  coordinates: null,
  sistema: "Híbrido",
  techo: "Teja chilena",
  rawTecho: "teja-chilena",
  estetica: 8,
  billClp: 120000,
  kwhMonth: 620,
  panels: 8,
  panelWatts: 585,
  panelType: "Monocristalino",
  kwp: 4.68,
  estKwhMonth: 640,
  inverterLabel: "Inversor Híbrido 5 kW",
  batteryCount: 1,
  batteryKwh: 5.12,
  totalCostClp: 6850000,
  monthlyBenefitClp: 112000,
  annualSavingsClp: 1344000,
  surplusClpMonth: 0,
  paybackYears: 5.1,
};

const SAMPLE_MAINTENANCE: MaintenanceRecord = {
  id: "MNT-2026-0042",
  saleId: "PNL-2026-1001",
  clientName: "Sofía Pérez",
  comuna: "Las Condes",
  sistema: "Híbrido",
  panels: 8,
  type: "Mantención Preventiva Completa",
  status: "Solicitada",
  estimatedPriceClp: 130000,
  preferredDate: "2026-12-28",
  clientNotes: "Idealmente en la mañana entre 9 y 12",
  adminNotes: "",
  createdAt: "2026-12-22T15:00:00.000Z",
  completedAt: null,
};

const RESEND_ENV: NodeJS.ProcessEnv = {
  NODE_ENV: "production",
  RESEND_API_KEY: "re_test_123456",
  PANELIOS_MAIL_FROM: "Panelios <cotizaciones@panelios.cl>",
  PANELIOS_NOTIFY_EMAILS: "gmromanivan@gmail.com,danielbm3012@gmail.com",
};

describe("notifications (Resend + reply_to + postventa + logs)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("envía copia al cliente con reply_to hacia Panelios y potencia 585W+", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));

    const result = await sendClientQuoteCopyEmail(
      SAMPLE_QUOTE,
      { showPricesToClient: true },
      RESEND_ENV,
    );

    expect(result).toEqual({
      channel: "email",
      provider: "resend",
      delivered: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.from).toBe("Panelios <cotizaciones@panelios.cl>");
    expect(body.to).toEqual(["sofia@cliente.cl"]);
    expect(body.reply_to).toBe("gmromanivan@gmail.com");
    expect(String(body.html)).toContain("585W+");
  });

  it("envía notificación de cotización a la empresa con reply_to al correo del cliente", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ id: "em_2" }), { status: 200 }));

    const results = await sendAdminQuoteNotifications(
      SAMPLE_QUOTE,
      { notifyByEmail: true, notifyByWhatsapp: false },
      RESEND_ENV,
    );

    expect(results).toEqual([
      { channel: "email", provider: "resend", delivered: true },
    ]);

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.to).toEqual(["gmromanivan@gmail.com", "danielbm3012@gmail.com"]);
    expect(body.reply_to).toBe("sofia@cliente.cl");
    expect(String(body.subject)).toContain("PNL-2026-1001");
  });

  it("envía aviso de solicitud de mantención / postventa a la empresa con reply_to del cliente", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ id: "em_3" }), { status: 200 }));

    const result = await sendAdminMaintenanceNotification(
      SAMPLE_MAINTENANCE,
      SAMPLE_QUOTE,
      RESEND_ENV,
    );

    expect(result).toEqual({
      channel: "email",
      provider: "resend",
      delivered: true,
    });

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.to).toEqual(["gmromanivan@gmail.com", "danielbm3012@gmail.com"]);
    expect(body.reply_to).toBe("sofia@cliente.cl");
    expect(String(body.subject)).toContain("MNT-2026-0042");
    expect(String(body.text)).toContain("Mantención Preventiva Completa");
    expect(String(body.text)).toContain("2026-12-28");
    expect(String(body.text)).toContain("Idealmente en la mañana entre 9 y 12");
  });

  it("envía recuperación de N° de venta con reply_to hacia Panelios y registra error en consola ante fallo HTTP", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: "Domain not verified" }), { status: 403 }),
    );

    const result = await sendSaleIdRecoveryEmail(
      "sofia@cliente.cl",
      [SAMPLE_QUOTE],
      RESEND_ENV,
    );

    expect(result.delivered).toBe(false);
    expect(result.provider).toBe("resend");
    expect(result.error).toContain("Resend HTTP 403");
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(String(errorSpy.mock.calls[0][0])).toContain("postventa_sale_id_recovery");
  });
});
