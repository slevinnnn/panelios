import nodemailer from "nodemailer";
import type { NormalizedQuote } from "@/lib/admin-types";
import { formatDocumentResubmissionSender } from "@/lib/installation-documents-logic";
import {
  formatPostventaClp,
  type MaintenanceRecord,
} from "@/lib/postventa-logic";

export const DEFAULT_COMPANY_QUOTE_EMAILS = [
  "gmromanivan@gmail.com",
  "danielbm3012@gmail.com",
] as const;

export const DEFAULT_COMPANY_WHATSAPP = "+56965919089";

export interface NotificationDeliveryResult {
  readonly channel: "email" | "whatsapp";
  readonly provider: "resend" | "smtp" | "whatsapp-cloud" | "unconfigured";
  readonly delivered: boolean;
  readonly skipped?: boolean;
  readonly error?: string;
}

export interface EmailMessageInput {
  readonly to: readonly string[];
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly replyTo?: string;
}

export function logNotificationFailure(
  context: string,
  result: NotificationDeliveryResult,
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (result.delivered || result.skipped) return;
  if (env.NODE_ENV === "test") return;
  console.error(
    `[panelios:notifications] ${context} falló (${result.provider}/${result.channel}): ${result.error ?? "error desconocido"}`,
  );
}

export function getCompanyQuoteEmails(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const raw = env.PANELIOS_NOTIFY_EMAILS;
  if (typeof raw === "string" && raw.trim().length > 0) {
    const parsed = raw
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.includes("@"));
    if (parsed.length > 0) return parsed;
  }
  return [...DEFAULT_COMPANY_QUOTE_EMAILS];
}

export function getCompanyWhatsappNumber(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const raw = env.WHATSAPP_NOTIFY_TO?.trim();
  const base = raw && raw.length >= 8 ? raw : DEFAULT_COMPANY_WHATSAPP;
  return base.replace(/\D/g, "");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendEmailNotification(
  message: EmailMessageInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<NotificationDeliveryResult> {
  const recipients = message.to.map((e) => e.trim()).filter(Boolean);
  if (recipients.length === 0) {
    return {
      channel: "email",
      provider: "unconfigured",
      delivered: false,
      skipped: true,
      error: "Sin destinatarios válidos",
    };
  }

  const replyTo =
    message.replyTo && message.replyTo.trim().includes("@")
      ? message.replyTo.trim()
      : undefined;

  // 1. Proveedor principal: Resend API vía fetch nativo
  const resendKey = env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from =
      env.PANELIOS_MAIL_FROM?.trim() || "Panelios <onboarding@resend.dev>";
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: recipients,
          subject: message.subject,
          html: message.html,
          text: message.text,
          ...(replyTo ? { reply_to: replyTo } : {}),
        }),
      });
      if (response.ok) {
        return { channel: "email", provider: "resend", delivered: true };
      }
      const errBody = await response.text().catch(() => "");
      // Si Resend falla, intenta respaldo SMTP si está configurado
      if (!env.SMTP_USER?.trim() || !env.SMTP_PASS?.trim()) {
        return {
          channel: "email",
          provider: "resend",
          delivered: false,
          error: `Resend HTTP ${response.status}: ${errBody.slice(0, 180)}`,
        };
      }
    } catch (err) {
      if (!env.SMTP_USER?.trim() || !env.SMTP_PASS?.trim()) {
        return {
          channel: "email",
          provider: "resend",
          delivered: false,
          error: err instanceof Error ? err.message : "Error Resend",
        };
      }
    }
  }

  // 2. Respaldo automático: Gmail SMTP (o SMTP genérico vía nodemailer)
  const smtpUser = env.SMTP_USER?.trim();
  const smtpPass = env.SMTP_PASS?.trim();
  if (smtpUser && smtpPass) {
    const host = env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const port = Number(env.SMTP_PORT) || 465;
    const from = env.PANELIOS_MAIL_FROM?.trim() || `Panelios <${smtpUser}>`;

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      await transporter.sendMail({
        from,
        to: recipients.join(", "),
        subject: message.subject,
        text: message.text,
        html: message.html,
        ...(replyTo ? { replyTo } : {}),
      });
      return { channel: "email", provider: "smtp", delivered: true };
    } catch (err) {
      return {
        channel: "email",
        provider: "smtp",
        delivered: false,
        error: err instanceof Error ? err.message : "Error SMTP",
      };
    }
  }

  return {
    channel: "email",
    provider: "unconfigured",
    delivered: false,
    skipped: true,
    error: "Configura RESEND_API_KEY o SMTP_USER/SMTP_PASS para enviar correos.",
  };
}

export async function sendWhatsappNotification(
  textBody: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<NotificationDeliveryResult> {
  const token = env.WHATSAPP_CLOUD_TOKEN?.trim();
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneNumberId) {
    return {
      channel: "whatsapp",
      provider: "unconfigured",
      delivered: false,
      skipped: true,
      error:
        "Configura WHATSAPP_CLOUD_TOKEN y WHATSAPP_PHONE_NUMBER_ID para WhatsApp automático.",
    };
  }

  const to = getCompanyWhatsappNumber(env);
  try {
    const response = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: textBody },
        }),
      },
    );
    if (response.ok) {
      return {
        channel: "whatsapp",
        provider: "whatsapp-cloud",
        delivered: true,
      };
    }
    const errBody = await response.text().catch(() => "");
    return {
      channel: "whatsapp",
      provider: "whatsapp-cloud",
      delivered: false,
      error: `WhatsApp Cloud HTTP ${response.status}: ${errBody.slice(0, 180)}`,
    };
  } catch (err) {
    return {
      channel: "whatsapp",
      provider: "whatsapp-cloud",
      delivered: false,
      error: err instanceof Error ? err.message : "Error WhatsApp Cloud",
    };
  }
}

function buildQuoteSpecsRows(
  quote: NormalizedQuote,
  includePrices: boolean,
): Array<[string, string]> {
  const rows: Array<[string, string]> = [
    ["N° de venta", quote.id],
    ["Sistema", quote.sistema],
    ["Comuna / Distribuidora", `${quote.comuna || "—"} · ${quote.utility}`],
    ["Tipo de techo", quote.techo],
    [
      "Paneles solares",
      quote.panels
        ? `${quote.panels} paneles · ${quote.panelType ?? "Monocristalino"} (${quote.panelWatts ? `${quote.panelWatts}W+` : "585W+"})`
        : "Por definir",
    ],
    [
      "Potencia / Generación est.",
      `${quote.kwp ? `${quote.kwp.toFixed(2).replace(".", ",")} kWp` : "—"} · ${quote.estKwhMonth ? `${quote.estKwhMonth} kWh/mes` : "—"}`,
    ],
    ["Inversor", quote.inverterLabel ?? `Inversor ${quote.sistema}`],
    [
      "Baterías",
      quote.batteryCount && quote.batteryCount > 0
        ? `${quote.batteryCount} (${quote.batteryKwh ?? 0} kWh)`
        : "0 baterías",
    ],
  ];

  if (quote.monthlyBenefitClp) {
    rows.push([
      "Ahorro mensual estimado",
      `${formatPostventaClp(quote.monthlyBenefitClp)} / mes`,
    ]);
  }
  if (includePrices && quote.totalCostClp) {
    rows.push([
      "Inversión estimada",
      `${formatPostventaClp(quote.totalCostClp)} CLP`,
    ]);
  }
  if (quote.financingPlan) {
    const fp = quote.financingPlan;
    if (fp.paymentMode === "transferencia") {
      rows.push([
        "Plan de financiamiento",
        "Transferencia bancaria 75/25 (10 % de descuento)",
      ]);
      if (includePrices && fp.transferFinalTotalClp > 0) {
        rows.push([
          "Total con 10 % dcto.",
          `${formatPostventaClp(fp.transferFinalTotalClp)} CLP (ahorro ${formatPostventaClp(fp.transferDiscountClp)})`,
        ]);
      }
    } else {
      rows.push([
        "Plan de financiamiento",
        `${fp.bankName ?? "Tarjeta de crédito"} · ${fp.installments ?? 48} cuotas sin interés`,
      ]);
      if (fp.downPaymentPct > 0) {
        rows.push([
          "Pie inicial",
          includePrices && fp.downPaymentClp > 0
            ? `${fp.downPaymentPct} % (${formatPostventaClp(fp.downPaymentClp)} CLP)`
            : `${fp.downPaymentPct} %`,
        ]);
      }
      if (includePrices) {
        rows.push([
          "Cuota mensual estimada",
          `${formatPostventaClp(fp.monthlyInstallmentClp)} / mes`,
        ]);
        rows.push([
          "Pago neto mensual est.",
          fp.netMonthlyPayableClp <= 0
            ? `$0 / mes (100 % cubierto por tus paneles${fp.monthlyPositiveBalanceClp > 0 ? ` · +${formatPostventaClp(fp.monthlyPositiveBalanceClp)} a favor` : ""})`
            : `${formatPostventaClp(fp.netMonthlyPayableClp)} / mes (${fp.savingsCoveragePct} % cubierto por tus paneles)`,
        ]);
      }
    }
  }
  return rows;
}

function renderBrandedHtmlEmail(params: {
  readonly preheader: string;
  readonly title: string;
  readonly intro: string;
  readonly rows: readonly [string, string][];
  readonly footerNote: string;
}): string {
  const rowsHtml = params.rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #edf1f4;color:#475569;font-size:14px;width:44%;">${escapeHtml(label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #edf1f4;color:#0b1526;font-size:14px;font-weight:600;">${escapeHtml(val)}</td>
        </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#edf1f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0b1526;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #b6c2cc;">
      <div style="background:#0b1526;padding:24px 28px;color:#ffffff;">
        <div style="font-size:13px;letter-spacing:0.22em;font-weight:600;color:#85ced1;">PANELIOS</div>
        <h1 style="margin:10px 0 0;font-size:22px;line-height:1.25;font-weight:600;">${escapeHtml(params.title)}</h1>
      </div>
      <div style="padding:24px 28px;">
        <p style="margin:0 0 18px;color:#475569;font-size:15px;line-height:1.6;">${escapeHtml(params.intro)}</p>
        <table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:12px;overflow:hidden;">
          <tbody>${rowsHtml}</tbody>
        </table>
        <p style="margin:20px 0 0;color:#64748b;font-size:13px;line-height:1.55;">${escapeHtml(params.footerNote)}</p>
      </div>
    </div>
  </body>
</html>`;
}

export async function sendClientQuoteCopyEmail(
  quote: NormalizedQuote,
  options: { readonly showPricesToClient: boolean },
  env: NodeJS.ProcessEnv = process.env,
): Promise<NotificationDeliveryResult> {
  if (!quote.email || !quote.email.includes("@")) {
    return {
      channel: "email",
      provider: "unconfigured",
      delivered: false,
      skipped: true,
      error: "El cliente no ingresó correo electrónico.",
    };
  }

  const rows = buildQuoteSpecsRows(quote, options.showPricesToClient);
  const text = [
    `Hola ${quote.nombre || ""},`,
    "",
    "Gracias por cotizar tu casa solar con Panelios. Aquí tienes el detalle técnico de tu cotización:",
    "",
    ...rows.map(([k, v]) => `- ${k}: ${v}`),
    "",
    `Guarda tu N° de venta (${quote.id}): una vez finalizada tu instalación, te permitirá acceder a tu portal de Postventa en panelios.`,
  ].join("\n");

  const html = renderBrandedHtmlEmail({
    preheader: `Resumen de tu cotización Panelios ${quote.id}`,
    title: `Tu cotización Panelios (${quote.id})`,
    intro: `Hola ${quote.nombre || "cliente"}, recibimos tu solicitud. Un ingeniero revisará la ubicación satelital de tu techo y te contactará con la propuesta formal.`,
    rows,
    footerNote: `Guarda tu número de venta (${quote.id}). Cuando tu instalación finalice y pase a estado Cerrado, podrás consultar tu sistema y agendar mantenciones en /postventa.`,
  });

  const result = await sendEmailNotification(
    {
      to: [quote.email],
      subject: `Copia de tu cotización solar Panelios · ${quote.id}`,
      html,
      text,
      replyTo: getCompanyQuoteEmails(env)[0],
    },
    env,
  );
  logNotificationFailure(`client_quote_copy:${quote.id}`, result, env);
  return result;
}

export async function sendAdminQuoteNotifications(
  quote: NormalizedQuote,
  options: {
    readonly notifyByEmail: boolean;
    readonly notifyByWhatsapp: boolean;
  },
  env: NodeJS.ProcessEnv = process.env,
): Promise<NotificationDeliveryResult[]> {
  const results: NotificationDeliveryResult[] = [];
  const baseRows = buildQuoteSpecsRows(quote, true);
  const adminRows: Array<[string, string]> = [
    ["Cliente", quote.nombre || "Sin nombre"],
    ["Teléfono / WhatsApp", quote.telefono || "—"],
    ["Correo", quote.email || "—"],
    ["Dirección", quote.direccion || "—"],
    ...baseRows,
  ];

  const plainBody = [
    `Nueva cotización Panelios (${quote.id})`,
    ...adminRows.map(([k, v]) => `• ${k}: ${v}`),
  ].join("\n");

  if (options.notifyByEmail) {
    const companyEmails = getCompanyQuoteEmails(env);
    const html = renderBrandedHtmlEmail({
      preheader: `Nueva cotización ${quote.id} de ${quote.nombre}`,
      title: `Nueva cotización recibida · ${quote.id}`,
      intro: `Se registró una nueva cotización desde /cotizador para ${quote.nombre || "un cliente"} en ${quote.comuna || "Santiago"}.`,
      rows: adminRows,
      footerNote:
        "Puedes gestionar su estado, fecha de instalación y notas internas desde /administrador.",
    });

    const emailResult = await sendEmailNotification(
      {
        to: companyEmails,
        subject: `[Panelios] Nueva cotización ${quote.id} — ${quote.nombre || quote.comuna}`,
        html,
        text: plainBody,
        replyTo: quote.email?.includes("@") ? quote.email : undefined,
      },
      env,
    );
    logNotificationFailure(`admin_quote_email:${quote.id}`, emailResult, env);
    results.push(emailResult);
  }

  if (options.notifyByWhatsapp) {
    const waResult = await sendWhatsappNotification(plainBody, env);
    logNotificationFailure(`admin_quote_whatsapp:${quote.id}`, waResult, env);
    results.push(waResult);
  }

  return results;
}

export async function sendAdminMaintenanceNotification(
  maintenance: MaintenanceRecord,
  quote: NormalizedQuote,
  env: NodeJS.ProcessEnv = process.env,
): Promise<NotificationDeliveryResult> {
  const companyEmails = getCompanyQuoteEmails(env);
  const rows: Array<[string, string]> = [
    ["Folio solicitud", maintenance.id],
    ["N° de venta", maintenance.saleId],
    ["Servicio solicitado", maintenance.type],
    ["Valor estimado", `${formatPostventaClp(maintenance.estimatedPriceClp)} CLP`],
    ["Fecha preferida", maintenance.preferredDate || "Por coordinar"],
    ["Cliente", maintenance.clientName || quote.nombre || "Cliente Panelios"],
    ["Teléfono / WhatsApp", quote.telefono || "—"],
    ["Correo", quote.email || "—"],
    ["Dirección / Comuna", `${quote.direccion || "—"} · ${maintenance.comuna}`],
    [
      "Sistema instalado",
      `${maintenance.sistema} · ${maintenance.panels} paneles`,
    ],
    [
      "Comentarios del cliente",
      maintenance.clientNotes || "Sin comentarios adicionales",
    ],
  ];

  const plainBody = [
    `Nueva solicitud de Postventa Panelios (${maintenance.id})`,
    ...rows.map(([k, v]) => `• ${k}: ${v}`),
  ].join("\n");

  const html = renderBrandedHtmlEmail({
    preheader: `Nueva solicitud de ${maintenance.type} (${maintenance.id})`,
    title: `Nueva solicitud de postventa · ${maintenance.id}`,
    intro: `${maintenance.clientName || "Un cliente"} solicitó "${maintenance.type}" desde /postventa para la venta ${maintenance.saleId}.`,
    rows,
    footerNote:
      "Puedes agendar esta visita y actualizar su estado directamente desde la sección Mantenciones en /administrador.",
  });

  const result = await sendEmailNotification(
    {
      to: companyEmails,
      subject: `[Panelios Postventa] ${maintenance.type} (${maintenance.id}) — ${maintenance.clientName}`,
      html,
      text: plainBody,
      replyTo: quote.email?.includes("@") ? quote.email : undefined,
    },
    env,
  );
  logNotificationFailure(
    `admin_maintenance_email:${maintenance.id}`,
    result,
    env,
  );
  return result;
}

export async function sendSaleIdRecoveryEmail(
  recipientEmail: string,
  closedQuotes: readonly NormalizedQuote[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<NotificationDeliveryResult> {
  const rows: Array<[string, string]> = closedQuotes.map((q) => [
    `N° de venta (${q.sistema})`,
    `${q.id} — ${q.comuna || "Santiago"}`,
  ]);

  const text = [
    "Hola,",
    "",
    "Recibimos una solicitud para recordar tu número de venta en el portal de Postventa de Panelios:",
    "",
    ...rows.map(([k, v]) => `- ${k}: ${v}`),
    "",
    "Ingresa en /postventa con tu número de venta y tu correo electrónico o los últimos 4 dígitos de tu teléfono.",
  ].join("\n");

  const html = renderBrandedHtmlEmail({
    preheader: "Recuperación de tu número de venta Panelios",
    title: "Tu número de venta Panelios",
    intro:
      "Aquí tienes el número de venta asociado a tu correo para ingresar al portal de Postventa:",
    rows,
    footerNote:
      "Si no solicitaste este correo, puedes ignorarlo con tranquilidad. Nadie puede acceder a tu ficha sin tus datos de verificación.",
  });

  const result = await sendEmailNotification(
    {
      to: [recipientEmail],
      subject: "Tu número de venta para Postventa · Panelios",
      html,
      text,
      replyTo: getCompanyQuoteEmails(env)[0],
    },
    env,
  );
  logNotificationFailure("postventa_sale_id_recovery", result, env);
  return result;
}

export async function sendDocumentResubmissionEmail(
  params: {
    readonly quote: NormalizedQuote;
    readonly docLabel: string;
    readonly reason?: string | null;
    readonly workerName: string;
  },
  env: NodeJS.ProcessEnv = process.env,
): Promise<NotificationDeliveryResult> {
  const recipientEmail = (params.quote.email ?? "").trim();
  if (!recipientEmail || !recipientEmail.includes("@")) {
    return {
      channel: "email",
      provider: "unconfigured",
      delivered: false,
      skipped: true,
      error: "El cliente no tiene correo electrónico registrado.",
    };
  }

  const rawFirstName = params.quote.nombre.trim().split(/\s+/)[0] || "";
  const firstName = rawFirstName
    ? `${rawFirstName.charAt(0).toLocaleUpperCase("es-CL")}${rawFirstName.slice(1)}`
    : "cliente";
  const cleanReason = (params.reason ?? "").trim();
  const sender = formatDocumentResubmissionSender(params.workerName);

  const rows: Array<[string, string]> = [
    ["Documento solicitado", params.docLabel],
    [
      "Observación",
      cleanReason ||
        "El archivo enviado no cumple con los requisitos solicitados y debe volver a enviarse.",
    ],
    ["Proyecto", `Sistema ${params.quote.sistema} · ${params.quote.comuna || "Santiago"}`],
    ["Contacto", sender.displayLabel],
  ];

  const text = [
    `Hola ${firstName},`,
    "",
    `${sender.introClause.charAt(0).toUpperCase()}${sender.introClause.slice(1)}. Para continuar con la tramitación de tu instalación solar, necesitamos que nos vuelvas a enviar el siguiente documento:`,
    "",
    ...rows.map(([k, v]) => `- ${k}: ${v}`),
    "",
    "Puedes responder directamente a este correo adjuntando el archivo corregido o enviarlo por WhatsApp.",
    "",
    "¡Muchas gracias!",
    "Equipo Panelios",
  ].join("\n");

  const html = renderBrandedHtmlEmail({
    preheader: `Solicitud de reenvío de documento: ${params.docLabel}`,
    title: "Necesitamos reenviar un documento",
    intro: `Hola ${firstName}, ${sender.introClause}. Para continuar sin retrasos con los trámites de tu instalación solar, necesitamos que nos vuelvas a enviar el siguiente documento:`,
    rows,
    footerNote:
      "Puedes responder directamente a este correo adjuntando el archivo corregido (PDF o foto legible) o enviarlo por WhatsApp.",
  });

  const result = await sendEmailNotification(
    {
      to: [recipientEmail],
      subject: `Reenvío de documento requerido · ${params.docLabel} — Panelios`,
      html,
      text,
      replyTo: getCompanyQuoteEmails(env)[0],
    },
    env,
  );
  logNotificationFailure(
    `client_document_resubmission:${params.quote.id}`,
    result,
    env,
  );
  return result;
}

export interface AssistantContactLeadInput {
  readonly name: string;
  readonly contact: string;
  readonly note?: string;
  readonly routeOrigin?: string;
  readonly conversationSnippet?: string;
}

export async function sendAssistantContactLeadEmail(
  lead: AssistantContactLeadInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<NotificationDeliveryResult> {
  const companyEmails = getCompanyQuoteEmails(env);
  const recipients = Array.from(
    new Set(["cotizaciones@panelios.cl", ...companyEmails]),
  );

  const rows: [string, string][] = [
    ["Nombre", lead.name],
    ["Teléfono o correo", lead.contact],
    ["Ruta de origen", lead.routeOrigin || "/"],
  ];

  if (lead.note && lead.note.trim().length > 0) {
    rows.push(["Mensaje / interés", lead.note.trim()]);
  }
  if (lead.conversationSnippet && lead.conversationSnippet.trim().length > 0) {
    rows.push(["Última consulta en chat", lead.conversationSnippet.trim()]);
  }

  const replyTo = lead.contact.includes("@") ? lead.contact.trim() : undefined;

  const text = [
    "Nuevo contacto rápido desde Asesor Panelios (IA)",
    "",
    ...rows.map(([k, v]) => `- ${k}: ${v}`),
    "",
    "Este visitante solicitó ser contactado directamente desde el asistente virtual de panelios.cl.",
  ].join("\n");

  const html = renderBrandedHtmlEmail({
    preheader: `Nuevo contacto desde Asesor IA: ${lead.name}`,
    title: "Nuevo contacto desde Asesor Panelios",
    intro:
      "Un visitante dejó sus datos en la tarjeta rápida del Asesor IA para que un especialista de Panelios lo contacte:",
    rows,
    footerNote:
      "Solicitud originada en el chat de Asesor Panelios (panelios.cl). Contáctalo a la brevedad para continuar con su proyecto.",
  });

  const result = await sendEmailNotification(
    {
      to: recipients,
      subject: `Contacto desde Asesor IA · ${lead.name} — Panelios`,
      html,
      text,
      ...(replyTo ? { replyTo } : {}),
    },
    env,
  );
  logNotificationFailure("assistant_contact_lead", result, env);
  return result;
}
