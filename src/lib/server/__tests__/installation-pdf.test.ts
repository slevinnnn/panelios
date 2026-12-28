import zlib from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { NormalizedQuote, PaymentMethodOption } from "@/lib/admin-types";
import {
  buildPaneliosLogoSvgPath,
  generateFinalProposalPdf,
  resolveProposalPaymentKind,
} from "@/lib/server/installation-pdf";

function extractPdfStreamsText(pdfBytes: Uint8Array): string {
  const raw = Buffer.from(pdfBytes).toString("latin1");
  const streamTexts: string[] = [];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    const streamBuf = Buffer.from(match[1], "latin1");
    let content: string;
    try {
      content = zlib.inflateSync(streamBuf).toString("latin1");
    } catch {
      content = match[1];
    }
    const hexRegex = /<([0-9A-Fa-f]+)>\s*Tj/g;
    let hexMatch: RegExpExecArray | null;
    while ((hexMatch = hexRegex.exec(content)) !== null) {
      streamTexts.push(Buffer.from(hexMatch[1], "hex").toString("latin1"));
    }
  }
  return streamTexts.join("\n");
}

function makeSampleQuote(paymentMethod: PaymentMethodOption): NormalizedQuote {
  return {
    id: "PNL-TEST-2026",
    source: "cotizador-interactivo-panelios",
    createdAt: "2026-12-20T12:00:00.000Z",
    installedAt: "2026-12-28T12:00:00.000Z",
    status: "Cerrado",
    notes: "",
    noteEntries: [],
    activityLog: [],
    timelineSeenBy: {},
    nombre: "Diego Ayala",
    telefono: "+56 9 4296 2046",
    email: "diego@example.com",
    comuna: "Puente Alto",
    direccion: "Río Toltén 5058",
    utility: "CGE",
    techo: "Teja chilena",
    rawTecho: "teja-chilena",
    sistema: "Híbrido",
    billClp: 95000,
    kwhMonth: 380,
    panels: 7,
    panelWatts: 585,
    panelType: "Monocristalino Tier 1 585W+",
    kwp: 4.1,
    estKwhMonth: 382,
    inverterLabel: "Inversor Híbrido 3 kW",
    batteryCount: 1,
    batteryKwh: 6,
    totalCostClp: 5000000,
    monthlyBenefitClp: 85000,
    annualSavingsClp: 1020000,
    surplusClpMonth: 0,
    paybackYears: 4.9,
    estetica: 5,
    ownerRelation: "Propietario",
    coordinates: null,
    finalProposal: {
      status: "final",
      stage: "Por instalar",
      finalCostClp: 5000000,
      paymentMethod,
      validityDays: 15,
      scopeNotes: "",
      origin: "cotizador",
      createdAt: "2026-12-21T12:00:00.000Z",
      updatedAt: "2026-12-22T12:00:00.000Z",
      updatedByName: "Daniel",
    },
    initialSnapshot: null,
  };
}

describe("installation-pdf (logo oficial, sin etapa, 10% transferencia, pago seleccionado, garantía 5 años)", () => {
  it("construye los 11 polígonos oficiales del logo Panelios (7 rayos + 4 barras) y clasifica métodos de pago", () => {
    const upright = buildPaneliosLogoSvgPath(0);
    const rotated = buildPaneliosLogoSvgPath(34);
    expect(upright.match(/\bZ\b/g)).toHaveLength(11);
    expect(rotated.match(/\bZ\b/g)).toHaveLength(11);
    expect(upright).not.toBe(rotated);

    expect(
      resolveProposalPaymentKind("Transferencia bancaria (10 % dcto · 75 % / 25 %)"),
    ).toBe("transfer");
    expect(
      resolveProposalPaymentKind(
        "Tarjeta de crédito Itaú / Santander (hasta 48 cuotas sin interés)",
      ),
    ).toBe("credit_48");
    expect(
      resolveProposalPaymentKind("Tarjeta de crédito otros bancos (hasta 24 cuotas)"),
    ).toBe("credit_24");
    expect(resolveProposalPaymentKind("Por definir")).toBe("undefined");
  });

  it("aplica el 10% de descuento en Valor final cuando es Transferencia, oculta Etapa y Forma de pago en Resumen, marca SELECCIONADA y refleja garantía de 5 años", async () => {
    const quote = makeSampleQuote(
      "Transferencia bancaria (10 % dcto · 75 % / 25 %)",
    );
    const bytes = await generateFinalProposalPdf(quote);
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);

    const text = extractPdfStreamsText(bytes);
    // 10% aplicado sobre $5.000.000 -> $4.500.000 + precio antes de descuento
    expect(text).toContain("$4.500.000 CLP");
    expect(text).toContain("Valor antes de 10 % dcto.: $5.000.000 CLP");
    // Sin etapa interna ni forma de pago duplicada en sección 3
    expect(text).not.toContain("Etapa:");
    expect(text).not.toContain("Por instalar");
    expect(text).not.toContain("Forma de pago acordada");
    // Opción seleccionada destacada en sección 4
    expect(text).toContain("SELECCIONADA");
    // Garantía 5 años de Panelios + vida útil de equipos, sin "libre de mantención"
    expect(text).toContain("5 a");
    expect(text).toContain("25 a");
    expect(text).toContain("10 a");
    expect(text).toContain("6.000 ciclos");
    expect(text.toLowerCase()).not.toContain("libre de mantenci");
    expect(text.toLowerCase()).not.toContain("oficial de f");
  });

  it("mantiene el precio completo cuando elige 48 cuotas sin interés y marca la opción seleccionada", async () => {
    const quote = makeSampleQuote(
      "Tarjeta de crédito Itaú / Santander (hasta 48 cuotas sin interés)",
    );
    const bytes = await generateFinalProposalPdf(quote);
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);

    const text = extractPdfStreamsText(bytes);
    expect(text).toContain("$5.000.000 CLP");
    expect(text).toContain("IVA incluido");
    expect(text).not.toContain("Valor antes de 10 % dcto.");
    expect(text).toContain("SELECCIONADA");
    expect(text).not.toContain("Etapa:");
  });
});
