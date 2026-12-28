import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import type { NormalizedQuote, PaymentMethodOption } from "@/lib/admin-types";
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
 * Geometría vectorial oficial del logotipo de Panelios (idéntica a PaneliosLogo.tsx, viewBox 0 0 120 74):
 * - 7 rayos facetados de la corona solar Helios
 * - 4 segmentos horizontales del panel solar
 */
const PANELIOS_LOGO_VIEWBOX_W = 120;
const PANELIOS_LOGO_VIEWBOX_H = 74;

const PANELIOS_LOGO_POLYGONS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // 7 Geometric Faceted Helios Crown Rays
  [[56, 36], [53, 12], [60, 2], [67, 12], [64, 36]],
  [[48, 38], [34, 19], [37, 8], [48, 14], [53, 36]],
  [[72, 38], [86, 19], [83, 8], [72, 14], [67, 36]],
  [[42, 43], [20, 31], [19, 21], [31, 22], [46, 39]],
  [[78, 43], [100, 31], [101, 21], [89, 22], [74, 39]],
  [[39, 50], [11, 48], [18, 40], [40, 45]],
  [[81, 50], [109, 48], [102, 40], [80, 45]],
  // 4 Horizontal Solar Panel Bar Segments
  [[8, 55], [34, 55], [30, 70], [2, 70]],
  [[38, 55], [58, 55], [58, 70], [34, 70]],
  [[62, 55], [82, 55], [86, 70], [62, 70]],
  [[86, 55], [112, 55], [118, 70], [90, 70]],
];

export type ProposalPaymentKind =
  | "transfer"
  | "credit_48"
  | "credit_24"
  | "undefined";

export function resolveProposalPaymentKind(
  method?: PaymentMethodOption | string | null,
): ProposalPaymentKind {
  const normalized = (method ?? "").trim().toLowerCase();
  if (!normalized || normalized === "por definir") return "undefined";
  if (normalized.includes("transferencia")) return "transfer";
  if (
    normalized.includes("48 cuotas") ||
    normalized.includes("itaú") ||
    normalized.includes("itau") ||
    normalized.includes("santander")
  ) {
    return "credit_48";
  }
  if (normalized.includes("24 cuotas") || normalized.includes("otros bancos")) {
    return "credit_24";
  }
  return "undefined";
}

/**
 * Construye el path SVG unificado del logotipo oficial de Panelios, con rotación opcional
 * (en grados antihorario visual en PDF) alrededor del centro del viewBox (60, 37).
 */
export function buildPaneliosLogoSvgPath(rotateCcwDeg = 0): string {
  const cx = PANELIOS_LOGO_VIEWBOX_W / 2;
  const cy = PANELIOS_LOGO_VIEWBOX_H / 2;
  const rad = (rotateCcwDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return PANELIOS_LOGO_POLYGONS.map((poly) => {
    const cmds = poly.map(([px, py], idx) => {
      let x = px;
      let y = py;
      if (rotateCcwDeg !== 0) {
        const dx = px - cx;
        const dy = py - cy;
        // En coordenadas SVG (Y hacia abajo), girar CCW visualmente en ángulo theta equivale a -theta
        x = cx + dx * cos + dy * sin;
        y = cy - dx * sin + dy * cos;
      }
      const prefix = idx === 0 ? "M" : "L";
      return `${prefix} ${x.toFixed(2)} ${y.toFixed(2)}`;
    });
    return `${cmds.join(" ")} Z`;
  }).join(" ");
}

const OFFICIAL_LOGO_PATH_UPRIGHT = buildPaneliosLogoSvgPath(0);
const OFFICIAL_LOGO_PATH_WATERMARK = buildPaneliosLogoSvgPath(34);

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

function drawOfficialPaneliosLogo(
  page: PDFPage,
  topLeftX: number,
  topY: number,
  scale: number,
  color: ReturnType<typeof rgb>,
  opacity = 1,
  svgPath = OFFICIAL_LOGO_PATH_UPRIGHT,
): void {
  page.drawSvgPath(svgPath, {
    x: topLeftX,
    y: topY,
    scale,
    color,
    opacity,
  });
}

function drawPaneliosWatermark(page: PDFPage, fontBold: PDFFont): void {
  // Marca de agua diagonal oficial con el logotipo vectorial Panelios + marca denominativa
  const logoScale = 2.4;
  const logoW = PANELIOS_LOGO_VIEWBOX_W * logoScale;
  const logoH = PANELIOS_LOGO_VIEWBOX_H * logoScale;
  const logoTopLeftX = PAGE_WIDTH / 2 - logoW / 2 - 20;
  const logoTopY = PAGE_HEIGHT / 2 + logoH / 2 + 54;

  drawOfficialPaneliosLogo(
    page,
    logoTopLeftX,
    logoTopY,
    logoScale,
    COLOR_AQUA_ELECTRIC,
    0.058,
    OFFICIAL_LOGO_PATH_WATERMARK,
  );

  const mainText = "PANELIOS";
  const mainSize = 66;
  const mainWidth = fontBold.widthOfTextAtSize(mainText, mainSize);
  page.drawText(mainText, {
    x: (PAGE_WIDTH - mainWidth * 0.82) / 2 + 16,
    y: PAGE_HEIGHT / 2 - 122,
    size: mainSize,
    font: fontBold,
    color: COLOR_CARBON,
    opacity: 0.048,
    rotate: degrees(34),
  });

  const subText = "ENERGIA SOLAR RESIDENCIAL · CHILE";
  const subSize = 13;
  const subWidth = fontBold.widthOfTextAtSize(subText, subSize);
  page.drawText(subText, {
    x: (PAGE_WIDTH - subWidth * 0.82) / 2 + 36,
    y: PAGE_HEIGHT / 2 - 144,
    size: subSize,
    font: fontBold,
    color: COLOR_AQUA_ELECTRIC,
    opacity: 0.06,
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
    size: 11.2,
    font: fontBold,
    color: COLOR_INK,
  });
  return y - 15;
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
  const listCostClp = proposal?.finalCostClp ?? quote.totalCostClp ?? null;
  const transferPriceClp =
    listCostClp !== null ? Math.round(listCostClp * 0.9) : null;
  const paymentKind = resolveProposalPaymentKind(proposal?.paymentMethod);
  const isTransferSelected = paymentKind === "transfer";
  const displayedFinalCostClp =
    isTransferSelected && transferPriceClp !== null
      ? transferPriceClp
      : listCostClp;

  const issuedDate = formatDateCL(proposal?.updatedAt ?? quote.createdAt);
  const validityDays = proposal?.validityDays ?? 15;

  const pages: PDFPage[] = [];

  function createPage(isFirst: boolean): { page: PDFPage; cursorY: number } {
    const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    pages.push(page);

    if (isFirst) {
      // Cabecera principal carbono con logotipo oficial Panelios
      const headerHeight = 90;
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

      // Logotipo oficial vectorial Panelios (120x74 escalado a ~45x28 pt)
      drawOfficialPaneliosLogo(
        page,
        MARGIN_X,
        PAGE_HEIGHT - 27,
        0.38,
        COLOR_WHITE,
      );

      const brandTextX = MARGIN_X + 55;
      page.drawText("PANELIOS", {
        x: brandTextX,
        y: PAGE_HEIGHT - 38,
        size: 17,
        font: fontBold,
        color: COLOR_WHITE,
      });
      page.drawText(
        sanitizePdfText("Propuesta Técnica y Comercial Final"),
        {
          x: brandTextX,
          y: PAGE_HEIGHT - 55,
          size: 10.5,
          font: fontRegular,
          color: COLOR_AQUA_VOLT,
        },
      );
      page.drawText(
        sanitizePdfText(
          "Energía Solar Residencial · Ingeniería Antisísmica Grado 9+",
        ),
        {
          x: brandTextX,
          y: PAGE_HEIGHT - 70,
          size: 8.5,
          font: fontRegular,
          color: rgb(0.796, 0.835, 0.882),
        },
      );

      // Pill N° de venta + emisión y vigencia (sin etapa interna)
      const salePillText = sanitizePdfText(`N° Venta: ${quote.id}`);
      const pillWidth = fontBold.widthOfTextAtSize(salePillText, 9.5) + 22;
      const pillX = PAGE_WIDTH - MARGIN_X - pillWidth;
      page.drawRectangle({
        x: pillX,
        y: PAGE_HEIGHT - 49,
        width: pillWidth,
        height: 22,
        color: COLOR_AQUA_VOLT,
      });
      page.drawText(salePillText, {
        x: pillX + 11,
        y: PAGE_HEIGHT - 41,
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

      return { page, cursorY: PAGE_HEIGHT - headerHeight - 18 };
    }

    // Cabecera compacta para páginas siguientes con logotipo oficial en miniatura
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 42,
      width: PAGE_WIDTH,
      height: 42,
      color: COLOR_CARBON,
    });
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 42,
      width: PAGE_WIDTH,
      height: 2,
      color: COLOR_AQUA_VOLT,
    });
    drawOfficialPaneliosLogo(
      page,
      MARGIN_X,
      PAGE_HEIGHT - 13,
      0.21,
      COLOR_WHITE,
    );
    page.drawText(
      sanitizePdfText(`PANELIOS · Propuesta Final · ${quote.id}`),
      {
        x: MARGIN_X + 32,
        y: PAGE_HEIGHT - 25,
        size: 10,
        font: fontBold,
        color: COLOR_WHITE,
      },
    );
    return { page, cursorY: PAGE_HEIGHT - 62 };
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

  const clientCardHeight = 80;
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
    const rowY = cursorY - 17 - i * 18;
    const [lk, lv] = leftPairs[i];
    const [rk, rv] = rightPairs[i];

    page.drawText(sanitizePdfText(`${lk}:`), {
      x: MARGIN_X + 12,
      y: rowY,
      size: 8.4,
      font: fontBold,
      color: COLOR_SECONDARY,
    });
    page.drawText(sanitizePdfText(lv).slice(0, 38), {
      x: MARGIN_X + 74,
      y: rowY,
      size: 8.6,
      font: fontRegular,
      color: COLOR_INK,
    });

    page.drawText(sanitizePdfText(`${rk}:`), {
      x: colMid,
      y: rowY,
      size: 8.4,
      font: fontBold,
      color: COLOR_SECONDARY,
    });
    page.drawText(sanitizePdfText(rv).slice(0, 34), {
      x: colMid + 84,
      y: rowY,
      size: 8.6,
      font: fontRegular,
      color: COLOR_INK,
    });
  }

  cursorY -= clientCardHeight + 16;

  // ── 2. Especificación técnica definitiva ─────────────────────────────────
  cursorY = drawSectionHeading(
    page,
    "2. Especificación técnica definitiva del sistema",
    cursorY,
    fontBold,
  );

  const rawPanelType = (quote.panelType || "Monocristalino").trim();
  const wattsSuffix = quote.panelWatts ? `${quote.panelWatts}W` : "585W";
  const panelTypeWithWatts = rawPanelType.toLowerCase().includes(wattsSuffix.toLowerCase())
    ? rawPanelType
    : `${rawPanelType} (${wattsSuffix}+)`;
  const panelsDesc = quote.panels
    ? `${quote.panels} ${quote.panels === 1 ? "panel" : "paneles"} · ${panelTypeWithWatts}`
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
        quote.estKwhMonth
          ? `${quote.estKwhMonth} kWh/mes aprox.`
          : "Según radiación"
      }`,
    ],
    ["Inversor", quote.inverterLabel || `Inversor ${quote.sistema}`],
    ["Almacenamiento (baterías)", batteriesDesc],
    [
      "Estructura y anclaje",
      "Anclaje antisísmico grado 9+ · Aluminio anodizado y acero inoxidable",
    ],
  ];

  const rowHeight = 20;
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
      y: rowTop - 13.5,
      size: 8.6,
      font: fontBold,
      color: COLOR_SECONDARY,
    });
    page.drawText(sanitizePdfText(val).slice(0, 68), {
      x: MARGIN_X + 196,
      y: rowTop - 13.5,
      size: 8.6,
      font: fontRegular,
      color: COLOR_INK,
    });
  }

  cursorY -= tableHeight + 16;

  // ── 3. Resumen económico (Valor final + ahorro estimado) ─────────────────
  ensureSpace(112);
  cursorY = drawSectionHeading(
    page,
    "3. Resumen económico y ahorro estimado",
    cursorY,
    fontBold,
  );

  const econHeight = 82;
  const leftBoxW = CONTENT_WIDTH * 0.5;
  const rightBoxW = CONTENT_WIDTH - leftBoxW - 12;

  // Caja izquierda oscura: VALOR FINAL (con 10% ya aplicado si eligió transferencia)
  page.drawRectangle({
    x: MARGIN_X,
    y: cursorY - econHeight,
    width: leftBoxW,
    height: econHeight,
    color: COLOR_CARBON,
  });
  page.drawText(
    sanitizePdfText(
      isTransferSelected
        ? "VALOR FINAL DEL PROYECTO (10 % DCTO. APLICADO)"
        : "VALOR FINAL DEL PROYECTO",
    ),
    {
      x: MARGIN_X + 14,
      y: cursorY - 19,
      size: 8.1,
      font: fontBold,
      color: COLOR_AQUA_VOLT,
    },
  );
  page.drawText(
    sanitizePdfText(
      displayedFinalCostClp !== null
        ? `${formatPostventaClp(displayedFinalCostClp)} CLP`
        : "Por definir",
    ),
    {
      x: MARGIN_X + 14,
      y: cursorY - 45,
      size: 20,
      font: fontBold,
      color: COLOR_WHITE,
    },
  );

  let subPriceLine: string | null = null;
  if (isTransferSelected && listCostClp !== null) {
    subPriceLine = `Valor antes de 10 % dcto.: ${formatPostventaClp(listCostClp)} CLP`;
  } else if (paymentKind === "credit_48" || paymentKind === "credit_24") {
    subPriceLine = "IVA incluido · Instalación llave en mano";
  } else if (transferPriceClp !== null) {
    subPriceLine = `Con transferencia (10 % dcto.): ${formatPostventaClp(transferPriceClp)} CLP`;
  }

  if (subPriceLine) {
    page.drawText(sanitizePdfText(subPriceLine), {
      x: MARGIN_X + 14,
      y: cursorY - 65,
      size: 8.2,
      font: fontRegular,
      color: isTransferSelected
        ? rgb(0.796, 0.835, 0.882)
        : COLOR_AQUA_VOLT,
    });
  }

  // Caja derecha clara: Solo ahorro mensual y anual (forma de pago va destacada en sección 4)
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

  page.drawText("Ahorro mensual estimado", {
    x: rightX + 14,
    y: cursorY - 21,
    size: 8.2,
    font: fontBold,
    color: COLOR_SECONDARY,
  });
  page.drawText(sanitizePdfText(monthlyText), {
    x: rightX + 14,
    y: cursorY - 36,
    size: 11.5,
    font: fontBold,
    color: COLOR_AQUA_ELECTRIC,
  });

  page.drawLine({
    start: { x: rightX + 14, y: cursorY - 45 },
    end: { x: rightX + rightBoxW - 14, y: cursorY - 45 },
    thickness: 0.6,
    color: COLOR_AQUA_VOLT,
  });

  page.drawText("Ahorro anual estimado", {
    x: rightX + 14,
    y: cursorY - 58,
    size: 8.2,
    font: fontBold,
    color: COLOR_SECONDARY,
  });
  page.drawText(sanitizePdfText(annualText), {
    x: rightX + 14,
    y: cursorY - 73,
    size: 11,
    font: fontBold,
    color: COLOR_INK,
  });

  cursorY -= econHeight + 16;

  // ── 4. Opciones de financiamiento y pago (con selección destacada) ───────
  ensureSpace(96);
  cursorY = drawSectionHeading(
    page,
    "4. Opciones de pago y financiamiento Panelios",
    cursorY,
    fontBold,
  );

  const payCardW = (CONTENT_WIDTH - 16) / 3;
  const payCardH = 72;
  const payCards: ReadonlyArray<{
    readonly kind: Exclude<ProposalPaymentKind, "undefined">;
    readonly title: string;
    readonly body: string;
  }> = [
    {
      kind: "transfer",
      title: "Transferencia · 10 % dcto.",
      body: "75 % al iniciar la instalación y 25 % al finalizar la obra en tu casa.",
    },
    {
      kind: "credit_48",
      title: "Hasta 48 cuotas sin interés",
      body: "Con tarjeta de crédito Banco Itaú o Santander. Tu ahorro apoya la cuota.",
    },
    {
      kind: "credit_24",
      title: "Hasta 24 cuotas otros bancos",
      body: "Tarjeta de crédito otros bancos, con opción de pie inicial flexible.",
    },
  ];

  const hasSelectedPayment = paymentKind !== "undefined";

  payCards.forEach((card, idx) => {
    const cx = MARGIN_X + idx * (payCardW + 8);
    const isSelected = paymentKind === card.kind;

    page.drawRectangle({
      x: cx,
      y: cursorY - payCardH,
      width: payCardW,
      height: payCardH,
      color: isSelected ? COLOR_TINT : COLOR_SURFACE,
      borderColor: isSelected ? COLOR_AQUA_ELECTRIC : COLOR_BORDER,
      borderWidth: isSelected ? 1.8 : 0.7,
    });

    if (isSelected) {
      // Franja superior de énfasis y pill "SELECCIONADA"
      page.drawRectangle({
        x: cx,
        y: cursorY - 4,
        width: payCardW,
        height: 4,
        color: COLOR_AQUA_ELECTRIC,
      });

      const badgeLabel = "SELECCIONADA";
      const badgeW = fontBold.widthOfTextAtSize(badgeLabel, 6.8) + 12;
      page.drawRectangle({
        x: cx + 9,
        y: cursorY - 21,
        width: badgeW,
        height: 12.5,
        color: COLOR_AQUA_ELECTRIC,
      });
      page.drawText(badgeLabel, {
        x: cx + 15,
        y: cursorY - 17.2,
        size: 6.8,
        font: fontBold,
        color: COLOR_WHITE,
      });
    }

    const titleY = isSelected ? cursorY - 33 : cursorY - 18;
    page.drawText(sanitizePdfText(card.title), {
      x: cx + 9,
      y: titleY,
      size: 8.4,
      font: fontBold,
      color: isSelected
        ? COLOR_INK_ON_AQUA
        : hasSelectedPayment
          ? COLOR_SECONDARY
          : COLOR_AQUA_ELECTRIC,
    });

    const lines = wrapTextLines(card.body, fontRegular, 7.6, payCardW - 18);
    const bodyStartY = isSelected ? cursorY - 45 : cursorY - 31;
    lines.slice(0, 3).forEach((line, li) => {
      page.drawText(line, {
        x: cx + 9,
        y: bodyStartY - li * 9.8,
        size: 7.6,
        font: fontRegular,
        color: isSelected ? COLOR_INK : COLOR_SECONDARY,
      });
    });
  });

  cursorY -= payCardH + 16;

  // ── 5. Garantías, vida útil, observaciones y Postventa ───────────────────
  const scopeText = proposal?.scopeNotes?.trim() || "";
  const scopeLines = scopeText
    ? wrapTextLines(scopeText, fontRegular, 8.6, CONTENT_WIDTH - 24)
    : [];
  const warrantiesHeight =
    92 + (scopeLines.length > 0 ? scopeLines.length * 11.5 + 26 : 0) + 46;
  ensureSpace(Math.min(warrantiesHeight, 150));

  cursorY = drawSectionHeading(
    page,
    "5. Garantías, vida útil y acceso a Postventa",
    cursorY,
    fontBold,
  );

  // Franja destacada: Garantía directa Panelios de 5 años
  const warrantyBannerH = 22;
  page.drawRectangle({
    x: MARGIN_X,
    y: cursorY - warrantyBannerH,
    width: CONTENT_WIDTH,
    height: warrantyBannerH,
    color: COLOR_TINT,
    borderColor: COLOR_AQUA_VOLT,
    borderWidth: 0.8,
  });
  page.drawText(
    sanitizePdfText(
      "Garantía Panelios: 5 años de garantía directa de nuestra empresa sobre la instalación y respaldo del sistema.",
    ),
    {
      x: MARGIN_X + 10,
      y: cursorY - 14.5,
      size: 8.4,
      font: fontBold,
      color: COLOR_INK_ON_AQUA,
    },
  );
  cursorY -= warrantyBannerH + 10;

  const lifecycleItems = [
    "- Paneles solares monocristalinos Tier-1: 25 años de vida útil proyectada.",
    "- Inversor solar certificado: 10 años de vida útil proyectada y monitoreo en app móvil 24/7.",
    ...(quote.batteryCount && quote.batteryCount > 0
      ? [
          "- Banco de baterías LiFePO4: 6.000 ciclos de vida útil y operación silenciosa.",
        ]
      : []),
    "- Anclaje antisísmico grado 9+: fijación estructural a cerchas con sellado hermético multipunto.",
  ];

  for (const item of lifecycleItems) {
    ensureSpace(16);
    page.drawText(sanitizePdfText(item), {
      x: MARGIN_X + 6,
      y: cursorY,
      size: 8.4,
      font: fontRegular,
      color: COLOR_INK,
    });
    cursorY -= 13;
  }

  if (scopeLines.length > 0) {
    cursorY -= 4;
    ensureSpace(scopeLines.length * 11.5 + 30);
    const notesBoxH = scopeLines.length * 11.5 + 22;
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
      y: cursorY - 13,
      size: 8.4,
      font: fontBold,
      color: COLOR_INK,
    });
    scopeLines.forEach((line, idx) => {
      page.drawText(line, {
        x: MARGIN_X + 12,
        y: cursorY - 25 - idx * 11.5,
        size: 8.3,
        font: fontRegular,
        color: COLOR_SECONDARY,
      });
    });
    cursorY -= notesBoxH + 8;
  } else {
    cursorY -= 4;
  }

  // Caja recordatorio de Postventa
  ensureSpace(44);
  const pvH = 36;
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
      y: cursorY - 14,
      size: 8.6,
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
      y: cursorY - 26,
      size: 7.9,
      font: fontRegular,
      color: COLOR_INK,
    },
  );

  // Sello de agua oficial translúcido + pie de página en todas las hojas
  pages.forEach((p, idx) => {
    drawPaneliosWatermark(p, fontBold);
    drawFooter(p, quote, idx, pages.length, fontRegular);
  });

  return pdfDoc.save();
}
