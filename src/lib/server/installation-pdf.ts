import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import type { NormalizedQuote } from "@/lib/admin-types";
import { formatDateCL, formatPostventaClp } from "@/lib/postventa-logic";

const PAGE_WIDTH = 612; // Letter width (pt)
const PAGE_HEIGHT = 792; // Letter height (pt)
const MARGIN_X = 44;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const COLOR_CARBON = rgb(0.047, 0.075, 0.09); // #0c1317
const COLOR_INK = rgb(0.059, 0.09, 0.165); // #0f172a
const COLOR_SECONDARY = rgb(0.278, 0.333, 0.412); // #475569
const COLOR_MUTED = rgb(0.392, 0.455, 0.545); // #64748b
const COLOR_AQUA_ELECTRIC = rgb(0.165, 0.49, 0.506); // #2a7d81
const COLOR_AQUA_VOLT = rgb(0.522, 0.808, 0.82); // #85ced1
const COLOR_INK_ON_AQUA = rgb(0.016, 0.149, 0.169); // #04262b
const COLOR_TINT = rgb(0.933, 0.973, 0.976); // #eef8f9
const COLOR_SURFACE = rgb(0.973, 0.98, 0.988); // #f8fafc
const COLOR_BORDER = rgb(0.796, 0.835, 0.882); // #cbd5e1
const COLOR_WHITE = rgb(1, 1, 1);

/**
 * Sanitiza texto para WinAnsi (Helvetica/HelveticaBold en pdf-lib) manteniendo
 * todos los caracteres del español (á, é, í, ó, ú, ñ, ü, ¿, ¡, °, ·, $, %).
 */
function sanitizePdfText(value: string): string {
  return value
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
}

function wrapTextLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const clean = sanitizePdfText(text);
  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function drawPaneliosEmblem(
  page: PDFPage,
  centerX: number,
  baseY: number,
  scale: number,
  color: ReturnType<typeof rgb>,
  opacity = 1,
): void {
  // Base horizontal + rayos solares geométricos (estilo logotipo oficial Panelios)
  const rayCount = 7;
  const innerR = 7 * scale;
  const outerR = 16 * scale;

  page.drawLine({
    start: { x: centerX - 18 * scale, y: baseY },
    end: { x: centerX + 18 * scale, y: baseY },
    thickness: 1.8 * scale,
    color,
    opacity,
  });

  page.drawCircle({
    x: centerX,
    y: baseY + 2 * scale,
    size: 4.5 * scale,
    color,
    opacity,
  });

  for (let i = 0; i < rayCount; i += 1) {
    const angleDeg = 15 + (i * 150) / (rayCount - 1);
    const rad = (angleDeg * Math.PI) / 180;
    const x1 = centerX + Math.cos(rad) * innerR;
    const y1 = baseY + 2 * scale + Math.sin(rad) * innerR;
    const x2 = centerX + Math.cos(rad) * outerR;
    const y2 = baseY + 2 * scale + Math.sin(rad) * outerR;
    page.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      thickness: 1.6 * scale,
      color,
      opacity,
    });
  }
}

function drawPaneliosWatermark(page: PDFPage, fontBold: PDFFont): void {
  // Sello de agua diagonal translúcido de Panelios en el fondo de cada hoja
  drawPaneliosEmblem(page, PAGE_WIDTH / 2, PAGE_HEIGHT / 2 + 54, 4.2, COLOR_AQUA_ELECTRIC, 0.06);

  const mainText = "PANELIOS";
  const mainSize = 72;
  const mainWidth = fontBold.widthOfTextAtSize(mainText, mainSize);
  page.drawText(mainText, {
    x: (PAGE_WIDTH - mainWidth * 0.82) / 2 + 12,
    y: PAGE_HEIGHT / 2 - 110,
    size: mainSize,
    font: fontBold,
    color: COLOR_CARBON,
    opacity: 0.055,
    rotate: degrees(34),
  });

  const subText = "ENERGIA SOLAR RESIDENCIAL · CHILE";
  const subSize = 14;
  const subWidth = fontBold.widthOfTextAtSize(subText, subSize);
  page.drawText(subText, {
    x: (PAGE_WIDTH - subWidth * 0.82) / 2 + 34,
    y: PAGE_HEIGHT / 2 - 134,
    size: subSize,
    font: fontBold,
    color: COLOR_AQUA_ELECTRIC,
    opacity: 0.07,
    rotate: degrees(34),
  });
}

function drawFooter(
  page: PDFPage,
  quote: NormalizedQuote,
  pageIndex: number,
  totalPages: number,
  font: PDFFont,
): void {
  const footerY = 30;
  page.drawLine({
    start: { x: MARGIN_X, y: footerY + 14 },
    end: { x: PAGE_WIDTH - MARGIN_X, y: footerY + 14 },
    thickness: 0.8,
    color: COLOR_BORDER,
  });

  page.drawText(
    sanitizePdfText(
      `PANELIOS · Energía Solar Residencial · panelios.cl · N° de venta ${quote.id}`,
    ),
    {
      x: MARGIN_X,
      y: footerY,
      size: 8.5,
      font,
      color: COLOR_MUTED,
    },
  );

  const pageText = `Página ${pageIndex + 1} de ${totalPages}`;
  const pageTextWidth = font.widthOfTextAtSize(pageText, 8.5);
  page.drawText(pageText, {
    x: PAGE_WIDTH - MARGIN_X - pageTextWidth,
    y: footerY,
    size: 8.5,
    font,
    color: COLOR_MUTED,
  });
}

function drawSectionHeading(
  page: PDFPage,
  title: string,
  y: number,
  fontBold: PDFFont,
): number {
  page.drawRectangle({
    x: MARGIN_X,
    y: y - 1,
    width: 4,
    height: 13,
    color: COLOR_AQUA_ELECTRIC,
  });
  page.drawText(sanitizePdfText(title), {
    x: MARGIN_X + 10,
    y,
    size: 11.5,
    font: fontBold,
    color: COLOR_INK,
  });
  return y - 16;
}

export async function generateFinalProposalPdf(
  quote: NormalizedQuote,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Propuesta Final Panelios - ${quote.id}`);
  pdfDoc.setAuthor("Panelios");
  pdfDoc.setSubject(`Propuesta técnica y comercial final ${quote.id}`);
  pdfDoc.setCreator("Panelios CRM");

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const proposal = quote.finalProposal;
  const finalCostClp = proposal?.finalCostClp ?? quote.totalCostClp ?? null;
  const transferPriceClp =
    finalCostClp !== null ? Math.round(finalCostClp * 0.9) : null;
  const issuedDate = formatDateCL(proposal?.updatedAt ?? quote.createdAt);
  const validityDays = proposal?.validityDays ?? 15;
  const stageLabel = proposal?.stage ?? "Propuesta final";

  const pages: PDFPage[] = [];

  function createPage(isFirst: boolean): { page: PDFPage; cursorY: number } {
    const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(page);
    drawPaneliosWatermark(page, fontBold);

    if (isFirst) {
      // Cabecera principal carbono
      const headerHeight = 96;
      page.drawRectangle({
        x: 0,
        y: PAGE_HEIGHT - headerHeight,
        width: PAGE_WIDTH,
        height: headerHeight,
        color: COLOR_CARBON,
      });
      page.drawRectangle({
        x: 0,
        y: PAGE_HEIGHT - headerHeight,
        width: PAGE_WIDTH,
        height: 3,
        color: COLOR_AQUA_VOLT,
      });

      drawPaneliosEmblem(page, MARGIN_X + 20, PAGE_HEIGHT - 44, 0.95, COLOR_WHITE);

      page.drawText("PANELIOS", {
        x: MARGIN_X + 46,
        y: PAGE_HEIGHT - 42,
        size: 17,
        font: fontBold,
        color: COLOR_WHITE,
      });
      page.drawText(
        sanitizePdfText("Propuesta Técnica y Comercial Final"),
        {
          x: MARGIN_X + 46,
          y: PAGE_HEIGHT - 60,
          size: 10.5,
          font: fontRegular,
          color: COLOR_AQUA_VOLT,
        },
      );
      page.drawText(
        sanitizePdfText("Energía Solar Residencial · Ingeniería Antisísmica Grado 9+"),
        {
          x: MARGIN_X + 46,
          y: PAGE_HEIGHT - 76,
          size: 8.5,
          font: fontRegular,
          color: rgb(0.796, 0.835, 0.882),
        },
      );

      // Pill N° de venta a la derecha
      const salePillText = sanitizePdfText(`N° Venta: ${quote.id}`);
      const pillWidth = fontBold.widthOfTextAtSize(salePillText, 9.5) + 22;
      const pillX = PAGE_WIDTH - MARGIN_X - pillWidth;
      page.drawRectangle({
        x: pillX,
        y: PAGE_HEIGHT - 48,
        width: pillWidth,
        height: 22,
        color: COLOR_AQUA_VOLT,
      });
      page.drawText(salePillText, {
        x: pillX + 11,
        y: PAGE_HEIGHT - 40,
        size: 9.5,
        font: fontBold,
        color: COLOR_INK_ON_AQUA,
      });

      const metaLine = sanitizePdfText(
        `Emitida: ${issuedDate} · Vigencia: ${validityDays} días`,
      );
      const metaWidth = fontRegular.widthOfTextAtSize(metaLine, 8.5);
      page.drawText(metaLine, {
        x: PAGE_WIDTH - MARGIN_X - metaWidth,
        y: PAGE_HEIGHT - 68,
        size: 8.5,
        font: fontRegular,
        color: rgb(0.796, 0.835, 0.882),
      });

      const stageLine = sanitizePdfText(`Etapa: ${stageLabel}`);
      const stageWidth = fontRegular.widthOfTextAtSize(stageLine, 8.5);
      page.drawText(stageLine, {
        x: PAGE_WIDTH - MARGIN_X - stageWidth,
        y: PAGE_HEIGHT - 81,
        size: 8.5,
        font: fontRegular,
        color: COLOR_AQUA_VOLT,
      });

      return { page, cursorY: PAGE_HEIGHT - headerHeight - 24 };
    }

    // Cabecera compacta para páginas siguientes
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 42,
      width: PAGE_WIDTH,
      height: 42,
      color: COLOR_CARBON,
    });
    page.drawText(
      sanitizePdfText(`PANELIOS · Propuesta Final · ${quote.id}`),
      {
        x: MARGIN_X,
        y: PAGE_HEIGHT - 26,
        size: 10,
        font: fontBold,
        color: COLOR_WHITE,
      },
    );
    return { page, cursorY: PAGE_HEIGHT - 66 };
  }

  let { page, cursorY } = createPage(true);

  function ensureSpace(neededHeight: number): void {
    if (cursorY - neededHeight < 58) {
      const next = createPage(false);
      page = next.page;
      cursorY = next.cursorY;
    }
  }

  // ── 1. Datos del cliente y proyecto ──────────────────────────────────────
  cursorY = drawSectionHeading(
    page,
    "1. Datos del cliente y ubicación del proyecto",
    cursorY,
    fontBold,
  );

  const clientCardHeight = 86;
  page.drawRectangle({
    x: MARGIN_X,
    y: cursorY - clientCardHeight,
    width: CONTENT_WIDTH,
    height: clientCardHeight,
    color: COLOR_SURFACE,
    borderColor: COLOR_BORDER,
    borderWidth: 0.8,
  });

  const leftPairs: Array<[string, string]> = [
    ["Cliente", quote.nombre || "—"],
    ["Teléfono", quote.telefono || "—"],
    ["Correo", quote.email || "—"],
    ["Dirección", quote.direccion || "—"],
  ];
  const rightPairs: Array<[string, string]> = [
    ["Comuna", quote.comuna || "—"],
    ["Distribuidora", quote.utility || "Sin especificar"],
    ["Tipo de techo", quote.techo || "—"],
    [
      "Fecha instalación",
      quote.installedAt ? formatDateCL(quote.installedAt) : "Por agendar",
    ],
  ];

  const colMid = MARGIN_X + CONTENT_WIDTH / 2 + 6;
  for (let i = 0; i < leftPairs.length; i += 1) {
    const rowY = cursorY - 18 - i * 19;
    const [lk, lv] = leftPairs[i];
    const [rk, rv] = rightPairs[i];

    page.drawText(sanitizePdfText(`${lk}:`), {
      x: MARGIN_X + 12,
      y: rowY,
      size: 8.5,
      font: fontBold,
      color: COLOR_SECONDARY,
    });
    page.drawText(sanitizePdfText(lv).slice(0, 38), {
      x: MARGIN_X + 76,
      y: rowY,
      size: 8.8,
      font: fontRegular,
      color: COLOR_INK,
    });

    page.drawText(sanitizePdfText(`${rk}:`), {
      x: colMid,
      y: rowY,
      size: 8.5,
      font: fontBold,
      color: COLOR_SECONDARY,
    });
    page.drawText(sanitizePdfText(rv).slice(0, 34), {
      x: colMid + 84,
      y: rowY,
      size: 8.8,
      font: fontRegular,
      color: COLOR_INK,
    });
  }

  cursorY -= clientCardHeight + 20;

  // ── 2. Especificación técnica definitiva ─────────────────────────────────
  cursorY = drawSectionHeading(
    page,
    "2. Especificación técnica definitiva del sistema",
    cursorY,
    fontBold,
  );

  const panelsDesc = quote.panels
    ? `${quote.panels} ${quote.panels === 1 ? "panel" : "paneles"} · ${
        quote.panelType || "Monocristalino"
      } (${quote.panelWatts ? `${quote.panelWatts}W+` : "585W+"})`
    : "Según ingeniería definitiva";

  const batteriesDesc =
    quote.batteryCount && quote.batteryCount > 0
      ? `${quote.batteryCount} ${
          quote.batteryCount === 1 ? "módulo" : "módulos"
        } LiFePO4 (${quote.batteryKwh ? `${quote.batteryKwh} kWh` : "modular"})`
      : "Sin banco de baterías (sistema conectado a red)";

  const techRows: Array<[string, string]> = [
    ["Solución fotovoltaica", `Sistema ${quote.sistema}`],
    ["Paneles solares", panelsDesc],
    [
      "Potencia instalada / Generación est.",
      `${
        quote.kwp ? `${quote.kwp.toFixed(2).replace(".", ",")} kWp` : "Por definir"
      } · ${
        quote.estKwhMonth ? `${quote.estKwhMonth} kWh/mes aprox.` : "Según radiación"
      }`,
    ],
    ["Inversor", quote.inverterLabel || `Inversor ${quote.sistema}`],
    ["Almacenamiento (baterías)", batteriesDesc],
    [
      "Estructura y anclaje",
      "Anclaje antisísmico grado 9+ · Aluminio anodizado y acero inoxidable",
    ],
  ];

  const rowHeight = 22;
  const tableHeight = techRows.length * rowHeight;
  page.drawRectangle({
    x: MARGIN_X,
    y: cursorY - tableHeight,
    width: CONTENT_WIDTH,
    height: tableHeight,
    borderColor: COLOR_BORDER,
    borderWidth: 0.8,
  });

  for (let i = 0; i < techRows.length; i += 1) {
    const rowTop = cursorY - i * rowHeight;
    if (i % 2 === 0) {
      page.drawRectangle({
        x: MARGIN_X + 0.5,
        y: rowTop - rowHeight + 0.5,
        width: CONTENT_WIDTH - 1,
        height: rowHeight - 1,
        color: COLOR_SURFACE,
      });
    }
    const [label, val] = techRows[i];
    page.drawText(sanitizePdfText(label), {
      x: MARGIN_X + 12,
      y: rowTop - 15,
      size: 8.8,
      font: fontBold,
      color: COLOR_SECONDARY,
    });
    page.drawText(sanitizePdfText(val).slice(0, 68), {
      x: MARGIN_X + 196,
      y: rowTop - 15,
      size: 8.8,
      font: fontRegular,
      color: COLOR_INK,
    });
  }

  cursorY -= tableHeight + 20;

  // ── 3. Resumen económico (Valor final) ───────────────────────────────────
  ensureSpace(120);
  cursorY = drawSectionHeading(
    page,
    "3. Resumen económico y ahorro estimado",
    cursorY,
    fontBold,
  );

  const econHeight = 88;
  const leftBoxW = CONTENT_WIDTH * 0.48;
  const rightBoxW = CONTENT_WIDTH - leftBoxW - 12;

  // Caja izquierda oscura: VALOR FINAL
  page.drawRectangle({
    x: MARGIN_X,
    y: cursorY - econHeight,
    width: leftBoxW,
    height: econHeight,
    color: COLOR_CARBON,
  });
  page.drawText("VALOR FINAL DEL PROYECTO", {
    x: MARGIN_X + 14,
    y: cursorY - 20,
    size: 8.5,
    font: fontBold,
    color: COLOR_AQUA_VOLT,
  });
  page.drawText(
    sanitizePdfText(
      finalCostClp !== null ? `${formatPostventaClp(finalCostClp)} CLP` : "Por definir",
    ),
    {
      x: MARGIN_X + 14,
      y: cursorY - 46,
      size: 20,
      font: fontBold,
      color: COLOR_WHITE,
    },
  );
  if (transferPriceClp !== null) {
    page.drawText(
      sanitizePdfText(
        `Con transferencia (10 % dcto.): ${formatPostventaClp(transferPriceClp)} CLP`,
      ),
      {
        x: MARGIN_X + 14,
        y: cursorY - 68,
        size: 8.5,
        font: fontRegular,
        color: COLOR_AQUA_VOLT,
      },
    );
  }

  // Caja derecha clara: Ahorro + Forma de pago
  const rightX = MARGIN_X + leftBoxW + 12;
  page.drawRectangle({
    x: rightX,
    y: cursorY - econHeight,
    width: rightBoxW,
    height: econHeight,
    color: COLOR_TINT,
    borderColor: COLOR_AQUA_VOLT,
    borderWidth: 0.9,
  });

  const monthlyText = quote.monthlyBenefitClp
    ? `${formatPostventaClp(quote.monthlyBenefitClp)} / mes`
    : "Según perfil de consumo";
  const annualText = quote.annualSavingsClp
    ? `${formatPostventaClp(quote.annualSavingsClp)} / año`
    : quote.monthlyBenefitClp
      ? `${formatPostventaClp(quote.monthlyBenefitClp * 12)} / año`
      : "Según perfil de consumo";
  const paymentText = proposal?.paymentMethod ?? "Por definir";

  page.drawText("Ahorro mensual estimado:", {
    x: rightX + 12,
    y: cursorY - 21,
    size: 8.5,
    font: fontBold,
    color: COLOR_SECONDARY,
  });
  page.drawText(sanitizePdfText(monthlyText), {
    x: rightX + 126,
    y: cursorY - 21,
    size: 9,
    font: fontBold,
    color: COLOR_AQUA_ELECTRIC,
  });

  page.drawText("Ahorro anual estimado:", {
    x: rightX + 12,
    y: cursorY - 41,
    size: 8.5,
    font: fontBold,
    color: COLOR_SECONDARY,
  });
  page.drawText(sanitizePdfText(annualText), {
    x: rightX + 126,
    y: cursorY - 41,
    size: 9,
    font: fontBold,
    color: COLOR_INK,
  });

  page.drawText("Forma de pago acordada:", {
    x: rightX + 12,
    y: cursorY - 60,
    size: 8.2,
    font: fontBold,
    color: COLOR_SECONDARY,
  });
  const paymentLines = wrapTextLines(paymentText, fontRegular, 8.2, rightBoxW - 24);
  paymentLines.slice(0, 2).forEach((line, idx) => {
    page.drawText(line, {
      x: rightX + 12,
      y: cursorY - 73 - idx * 10,
      size: 8.2,
      font: fontRegular,
      color: COLOR_INK,
    });
  });

  cursorY -= econHeight + 20;

  // ── 4. Opciones de financiamiento y pago ─────────────────────────────────
  ensureSpace(90);
  cursorY = drawSectionHeading(
    page,
    "4. Opciones de pago y financiamiento Panelios",
    cursorY,
    fontBold,
  );

  const payCardW = (CONTENT_WIDTH - 16) / 3;
  const payCardH = 58;
  const payCards = [
    {
      title: "Transferencia · 10 % dcto.",
      body: "75 % al iniciar la instalación y 25 % al finalizar la obra en tu casa.",
    },
    {
      title: "Hasta 48 cuotas sin interés",
      body: "Con tarjeta de crédito Banco Itaú o Santander. Ahorro apoya tu cuota.",
    },
    {
      title: "Hasta 24 cuotas otros bancos",
      body: "Tarjeta de crédito otros bancos, con opción de pie inicial flexible.",
    },
  ];

  payCards.forEach((card, idx) => {
    const cx = MARGIN_X + idx * (payCardW + 8);
    page.drawRectangle({
      x: cx,
      y: cursorY - payCardH,
      width: payCardW,
      height: payCardH,
      color: COLOR_SURFACE,
      borderColor: COLOR_BORDER,
      borderWidth: 0.7,
    });
    page.drawText(sanitizePdfText(card.title), {
      x: cx + 9,
      y: cursorY - 17,
      size: 8.5,
      font: fontBold,
      color: COLOR_AQUA_ELECTRIC,
    });
    const lines = wrapTextLines(card.body, fontRegular, 7.8, payCardW - 18);
    lines.slice(0, 3).forEach((line, li) => {
      page.drawText(line, {
        x: cx + 9,
        y: cursorY - 30 - li * 10.5,
        size: 7.8,
        font: fontRegular,
        color: COLOR_SECONDARY,
      });
    });
  });

  cursorY -= payCardH + 20;

  // ── 5. Garantías, observaciones y Postventa ──────────────────────────────
  const scopeText = proposal?.scopeNotes?.trim() || "";
  const scopeLines = scopeText
    ? wrapTextLines(scopeText, fontRegular, 8.8, CONTENT_WIDTH - 24)
    : [];
  const warrantiesHeight = 76 + (scopeLines.length > 0 ? scopeLines.length * 12 + 28 : 0) + 52;
  ensureSpace(Math.min(warrantiesHeight, 210));

  cursorY = drawSectionHeading(
    page,
    "5. Garantías, alcance y acceso a Postventa",
    cursorY,
    fontBold,
  );

  const warrantyItems = [
    "- Paneles solares monocristalinos Tier-1: 25 años de vida útil proyectada y garantía de desempeño.",
    "- Inversor solar certificado: 10 años de garantía oficial de fábrica y monitoreo en app móvil 24/7.",
    ...(quote.batteryCount && quote.batteryCount > 0
      ? [
          "- Banco de baterías LiFePO4: 6.000 ciclos de vida útil, operación silenciosa y libre de mantención.",
        ]
      : []),
    "- Anclaje antisísmico grado 9+: fijación estructural a cerchas con sellado hermético multipunto.",
  ];

  for (const item of warrantyItems) {
    ensureSpace(18);
    page.drawText(sanitizePdfText(item), {
      x: MARGIN_X + 6,
      y: cursorY,
      size: 8.6,
      font: fontRegular,
      color: COLOR_INK,
    });
    cursorY -= 14;
  }

  if (scopeLines.length > 0) {
    cursorY -= 6;
    ensureSpace(scopeLines.length * 12 + 32);
    const notesBoxH = scopeLines.length * 12 + 24;
    page.drawRectangle({
      x: MARGIN_X,
      y: cursorY - notesBoxH,
      width: CONTENT_WIDTH,
      height: notesBoxH,
      color: COLOR_SURFACE,
      borderColor: COLOR_BORDER,
      borderWidth: 0.7,
    });
    page.drawText("Observaciones y alcance particular del proyecto:", {
      x: MARGIN_X + 12,
      y: cursorY - 14,
      size: 8.6,
      font: fontBold,
      color: COLOR_INK,
    });
    scopeLines.forEach((line, idx) => {
      page.drawText(line, {
        x: MARGIN_X + 12,
        y: cursorY - 27 - idx * 12,
        size: 8.5,
        font: fontRegular,
        color: COLOR_SECONDARY,
      });
    });
    cursorY -= notesBoxH + 10;
  } else {
    cursorY -= 6;
  }

  // Caja recordatorio de Postventa
  ensureSpace(46);
  const pvH = 38;
  page.drawRectangle({
    x: MARGIN_X,
    y: cursorY - pvH,
    width: CONTENT_WIDTH,
    height: pvH,
    color: COLOR_TINT,
    borderColor: COLOR_AQUA_ELECTRIC,
    borderWidth: 0.8,
  });
  page.drawText(
    sanitizePdfText(
      `Portal de Postventa Panelios · Guarda tu N° de venta: ${quote.id}`,
    ),
    {
      x: MARGIN_X + 12,
      y: cursorY - 15,
      size: 8.8,
      font: fontBold,
      color: COLOR_AQUA_ELECTRIC,
    },
  );
  page.drawText(
    sanitizePdfText(
      "Al finalizar tu instalación podrás revisar tu ficha técnica y solicitar mantenciones o visitas técnicas en panelios.cl/postventa.",
    ),
    {
      x: MARGIN_X + 12,
      y: cursorY - 28,
      size: 8.1,
      font: fontRegular,
      color: COLOR_INK,
    },
  );

  // Pie de página en todas las hojas
  pages.forEach((p, idx) => {
    drawFooter(p, quote, idx, pages.length, fontRegular);
  });

  return pdfDoc.save();
}
