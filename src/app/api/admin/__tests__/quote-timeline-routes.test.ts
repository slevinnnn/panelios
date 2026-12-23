import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildLeadWhatsappUrl,
  buildUnifiedQuoteTimeline,
  countUnreadTimelineItemsForUser,
  normalizeQuoteRecord,
} from "@/lib/admin-quotes-logic";
import type { NormalizedQuote } from "@/lib/admin-types";
import {
  ADMIN_SESSION_COOKIE_NAME,
  DEFAULT_DEV_ADMIN_EMAIL,
  DEFAULT_DEV_ADMIN_PASSWORD,
  DEFAULT_DEV_SUPERADMIN_EMAIL,
  DEFAULT_DEV_SUPERADMIN_PASSWORD,
  authenticateWithCredentials,
} from "@/lib/server/admin-auth";
import { writeRawQuotes } from "@/lib/server/admin-storage";

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  }),
}));

import { PATCH as patchQuote } from "@/app/api/admin/cotizaciones/[id]/route";

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Bitácora cronológica, log de cambios y WhatsApp rápido en cotizaciones", () => {
  let tmpDir: string;
  const originalDataDir = process.env.PANELIOS_DATA_DIR;

  beforeEach(async () => {
    cookieJar.clear();
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "panelios-timeline-"));
    process.env.PANELIOS_DATA_DIR = tmpDir;

    await writeRawQuotes([
      {
        id: "PNL-2026-8801",
        createdAt: "2026-12-20T10:00:00.000Z",
        status: "Nuevo",
        notes: "Nota heredada previa",
        sistema: "Híbrido",
        techo: "teja-chilena",
        ubicacion: { comuna: "Las Condes", utility: "Enel" },
        calculo: { panels: 8, totalCostClp: 6800000 },
        contacto: {
          nombre: "Carolina Vega",
          telefono: "+56 9 8765 4321",
          email: "carolina@example.com",
        },
      },
    ]);
  });

  afterEach(async () => {
    cookieJar.clear();
    if (originalDataDir === undefined) {
      delete process.env.PANELIOS_DATA_DIR;
    } else {
      process.env.PANELIOS_DATA_DIR = originalDataDir;
    }
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  async function loginAs(role: "Admin" | "Super Admin") {
    const res = await authenticateWithCredentials({
      email:
        role === "Super Admin"
          ? DEFAULT_DEV_SUPERADMIN_EMAIL
          : DEFAULT_DEV_ADMIN_EMAIL,
      password:
        role === "Super Admin"
          ? DEFAULT_DEV_SUPERADMIN_PASSWORD
          : DEFAULT_DEV_ADMIN_PASSWORD,
    });
    if (!res.ok) throw new Error(res.error);
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, res.token);
  }

  it("construye enlace wa.me natural en formato chileno sin N° de venta ni mención a Admin", () => {
    const quote = normalizeQuoteRecord({
      id: "PNL-2026-8801",
      createdAt: "2026-12-20T10:00:00.000Z",
      sistema: "Híbrido",
      ubicacion: { comuna: "Puente Alto" },
      calculo: { panels: 5 },
      contacto: { nombre: "Carolina Vega", telefono: "9 8765 4321" },
    });

    const personalUrl = buildLeadWhatsappUrl(quote, "Camila Rojas");
    expect(personalUrl).not.toBeNull();
    expect(personalUrl).toContain("https://wa.me/56987654321?text=");
    const decodedPersonal = new URL(personalUrl!).searchParams.get("text") ?? "";
    expect(decodedPersonal).toBe(
      "Hola Carolina, ¿cómo estás? Te escribe Camila Rojas, especialista en proyectos residenciales de Panelios. Revisé tu cotización para un sistema Híbrido con 5 paneles solares en Puente Alto, ¿tienes unos minutos para conversar sobre tu proyecto?",
    );
    expect(decodedPersonal).not.toContain("PNL-2026-8801");
    expect(decodedPersonal).not.toMatch(/admin/i);

    const genericUrl = buildLeadWhatsappUrl(quote, "Super Admin Panelios");
    expect(genericUrl).not.toBeNull();
    const decodedGeneric = new URL(genericUrl!).searchParams.get("text") ?? "";
    expect(decodedGeneric).toContain(
      "Te escribimos desde el equipo de proyectos residenciales de Panelios.",
    );
    expect(decodedGeneric).not.toMatch(/super admin|admin/i);
  });

  it("registra notas cronológicas, cambios de estado, contacto por WhatsApp y restringe borrado solo a Super Admin", async () => {
    // 1. Admin agrega nota y registra contacto por WhatsApp
    await loginAs("Admin");

    const addNoteRes = await patchQuote(
      jsonRequest("http://localhost/api/admin/cotizaciones/PNL-2026-8801", {
        addNote: "Llamé a Carolina, pide visita el martes a las 11:00.",
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(addNoteRes.status).toBe(200);
    const afterNote = (await addNoteRes.json()) as {
      ok: boolean;
      quote: NormalizedQuote;
    };
    expect(afterNote.quote.noteEntries).toHaveLength(2);
    expect(afterNote.quote.noteEntries?.[0].text).toBe(
      "Llamé a Carolina, pide visita el martes a las 11:00.",
    );
    expect(afterNote.quote.noteEntries?.[0].authorRole).toBe("Admin");
    expect(afterNote.quote.noteEntries?.[1].id).toBe("legacy-note");

    // WhatsApp contact no cambia el estado comercial pero queda en activityLog
    const waRes = await patchQuote(
      jsonRequest("http://localhost/api/admin/cotizaciones/PNL-2026-8801", {
        logWhatsappContact: true,
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(waRes.status).toBe(200);
    const afterWa = (await waRes.json()) as { quote: NormalizedQuote };
    expect(afterWa.quote.status).toBe("Nuevo");
    expect(
      afterWa.quote.activityLog?.some((e) => e.type === "whatsapp_contact"),
    ).toBe(true);

    // Cambio de estado queda registrado en activityLog
    const statusRes = await patchQuote(
      jsonRequest("http://localhost/api/admin/cotizaciones/PNL-2026-8801", {
        status: "Visita técnica",
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(statusRes.status).toBe(200);
    const afterStatus = (await statusRes.json()) as { quote: NormalizedQuote };
    expect(
      afterStatus.quote.activityLog?.some(
        (e) =>
          e.type === "status_changed" &&
          e.detail === "Nuevo → Visita técnica",
      ),
    ).toBe(true);

    // 2. Admin NO puede eliminar notas (403)
    const createdNoteId = afterNote.quote.noteEntries![0].id;
    const forbiddenDelete = await patchQuote(
      jsonRequest("http://localhost/api/admin/cotizaciones/PNL-2026-8801", {
        deleteNoteId: createdNoteId,
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(forbiddenDelete.status).toBe(403);

    // 3. Super Admin SÍ puede eliminar nota y queda rastro inmutable note_deleted
    await loginAs("Super Admin");
    const allowedDelete = await patchQuote(
      jsonRequest("http://localhost/api/admin/cotizaciones/PNL-2026-8801", {
        deleteNoteId: createdNoteId,
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(allowedDelete.status).toBe(200);
    const afterDelete = (await allowedDelete.json()) as {
      quote: NormalizedQuote;
    };
    expect(afterDelete.quote.noteEntries).toHaveLength(1);
    expect(
      afterDelete.quote.activityLog?.some(
        (e) => e.type === "note_deleted" && e.actorRole === "Super Admin",
      ),
    ).toBe(true);

    // 4. Línea de tiempo unificada respeta filtros ("all", "notes", "changes")
    const onlyNotes = buildUnifiedQuoteTimeline(afterDelete.quote, "notes");
    const onlyChanges = buildUnifiedQuoteTimeline(afterDelete.quote, "changes");
    const allTimeline = buildUnifiedQuoteTimeline(afterDelete.quote, "all");
    expect(onlyNotes).toHaveLength(1);
    expect(onlyChanges.length).toBeGreaterThanOrEqual(4);
    expect(allTimeline.some((i) => i.kind === "note")).toBe(true);
    expect(allTimeline.some((i) => i.kind === "activity")).toBe(true);
  });

  it("rastrea lectura por usuario (timelineSeenBy): propios cambios no marcan sin leer y abrir apaga el badge solo para ese usuario", async () => {
    const adminLogin = await authenticateWithCredentials({
      email: DEFAULT_DEV_ADMIN_EMAIL,
      password: DEFAULT_DEV_ADMIN_PASSWORD,
    });
    const superLogin = await authenticateWithCredentials({
      email: DEFAULT_DEV_SUPERADMIN_EMAIL,
      password: DEFAULT_DEV_SUPERADMIN_PASSWORD,
    });
    if (!adminLogin.ok || !superLogin.ok) {
      throw new Error("No se pudieron iniciar cuentas de prueba");
    }

    // 1. Admin agrega una nota -> para Super Admin cuenta como sin leer; para Admin su propia nota NO cuenta
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, adminLogin.token);
    const addRes = await patchQuote(
      jsonRequest("http://localhost/api/admin/cotizaciones/PNL-2026-8801", {
        addNote: "Nota escrita por Admin comercial",
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    const afterAdd = (await addRes.json()) as { quote: NormalizedQuote };
    // Nota heredada (Sistema) sí cuenta para ambos antes de leer; la nota del propio Admin NO se suma a Admin
    expect(
      countUnreadTimelineItemsForUser(afterAdd.quote, adminLogin.user.id),
    ).toBe(1);
    expect(
      countUnreadTimelineItemsForUser(afterAdd.quote, superLogin.user.id),
    ).toBe(2);

    // 2. Super Admin abre la bitácora -> marca como vista solo para Super Admin sin ensuciar activityLog
    const activityLenBeforeSeen = afterAdd.quote.activityLog?.length ?? 0;
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, superLogin.token);
    const seenRes = await patchQuote(
      jsonRequest("http://localhost/api/admin/cotizaciones/PNL-2026-8801", {
        markTimelineSeen: true,
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    expect(seenRes.status).toBe(200);
    const afterSeen = (await seenRes.json()) as { quote: NormalizedQuote };
    expect(afterSeen.quote.activityLog?.length).toBe(activityLenBeforeSeen);
    expect(
      countUnreadTimelineItemsForUser(afterSeen.quote, superLogin.user.id),
    ).toBe(0);
    // Admin sigue teniendo su 1 pendiente (la nota heredada) porque él aún no marcó visto
    expect(
      countUnreadTimelineItemsForUser(afterSeen.quote, adminLogin.user.id),
    ).toBe(1);

    // 3. Admin hace un cambio posterior -> a Super Admin le vuelve a aparecer exactamente 1 cambio sin leer
    await new Promise((r) => setTimeout(r, 15));
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, adminLogin.token);
    const statusRes = await patchQuote(
      jsonRequest("http://localhost/api/admin/cotizaciones/PNL-2026-8801", {
        status: "Contactado",
      }),
      { params: Promise.resolve({ id: "PNL-2026-8801" }) },
    );
    const afterStatus = (await statusRes.json()) as { quote: NormalizedQuote };
    expect(
      countUnreadTimelineItemsForUser(afterStatus.quote, superLogin.user.id),
    ).toBe(1);
    // Para Admin su propio cambio de estado tampoco le suma sin leer
    expect(
      countUnreadTimelineItemsForUser(afterStatus.quote, adminLogin.user.id),
    ).toBe(1);
  });
});
