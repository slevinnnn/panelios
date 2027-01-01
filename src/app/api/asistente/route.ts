import { NextResponse } from "next/server";
import {
  ASSISTANT_MAX_HISTORY_MESSAGES,
  ASSISTANT_MAX_MESSAGE_CHARS,
  buildAssistantActions,
  buildAssistantSystemPrompt,
  checkAssistantRateLimit,
  computeAssistantDeterministicEstimate,
  computeAssistantTechSimulation,
  detectPromptInjection,
  extractCalculationIntent,
  sanitizeAssistantLiveContext,
  sanitizeAssistantReply,
  type AssistantActionLink,
  type AssistantChatMessage,
  type AssistantDeterministicEstimate,
} from "@/lib/assistant-logic";
import type { RetrievedKnowledgeChunk } from "@/lib/assistant-knowledge";
import { UTILITY_TARIFFS } from "@/lib/cotizador-logic";
import { formatClp } from "@/lib/financiamiento-logic";
import { FOOTER_CONTACT } from "@/lib/footer-data";
import { readPlatformConfig } from "@/lib/server/admin-storage";
import { generateAssistantReply } from "@/lib/server/assistant-providers";
import {
  logAssistantQuery,
  retrieveAssistantContext,
} from "@/lib/server/assistant-rag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-client";
}

function sanitizeRouteOrigin(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/")) return "/";
  return trimmed.slice(0, 120);
}

function sanitizeHistory(raw: unknown): AssistantChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: AssistantChatMessage[] = [];
  for (const item of raw.slice(-ASSISTANT_MAX_HISTORY_MESSAGES)) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (
      (role === "user" || role === "assistant") &&
      typeof content === "string"
    ) {
      const text = content.trim().slice(0, 800);
      if (text.length > 0) {
        cleaned.push({ role, content: text });
      }
    }
  }
  return cleaned;
}

function buildGracefulFallbackReply(params: {
  readonly estimate: AssistantDeterministicEstimate | null;
  readonly chunks: readonly RetrievedKnowledgeChunk[];
}): string {
  if (params.estimate) {
    const e = params.estimate;
    const coverageLine = e.isSelfFinancing
      ? `Con tu ahorro en luz cubres el 100 % de la cuota${e.monthlyPositiveBalanceClp > 0 ? ` (+${formatClp(e.monthlyPositiveBalanceClp)}/mes a favor)` : ""}.`
      : `Tus paneles cubrirían aprox. un ${e.savingsCoveragePct} % de la cuota, dejando un pago neto de ${formatClp(e.netMonthlyPayableClp)} / mes.`;

    return `Para una cuenta de ${formatClp(e.monthlyBillClp)}/mes con un sistema ${e.system} (${e.panels} paneles de ${e.panelWatts} W), el valor estimado es de ${formatClp(e.projectAmountClp)} CLP. En ${e.installments} cuotas sin interés (${e.bankName}) la cuota queda en ${formatClp(e.monthlyInstallmentClp)}/mes. ${coverageLine} Si prefieres transferencia 75/25 (-10 %), queda en ${formatClp(e.transferFinalTotalClp)} CLP.`;
  }

  const bestChunk = params.chunks[0];
  if (bestChunk && bestChunk.similarity >= 0.3) {
    return `${bestChunk.content} Si quieres ver cifras exactas para tu casa o coordinar con nuestro equipo, usa los botones de abajo.`;
  }

  return `En este momento estamos con alta demanda en el asistente, pero puedes calcular tu proyecto al instante en nuestro cotizador online o escribirnos directo por WhatsApp al ${FOOTER_CONTACT.phoneDisplay}.`;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Formato de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { ok: false, error: "Cuerpo de solicitud inválido." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const rawMessage = (body as { message?: unknown }).message;
  if (typeof rawMessage !== "string") {
    return NextResponse.json(
      { ok: false, error: "Escribe una consulta para poder ayudarte." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const message = rawMessage.trim();
  if (message.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Escribe una consulta para poder ayudarte." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (message.length > ASSISTANT_MAX_MESSAGE_CHARS) {
    return NextResponse.json(
      {
        ok: false,
        error: `Tu consulta supera el máximo de ${ASSISTANT_MAX_MESSAGE_CHARS} caracteres.`,
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const routeOrigin = sanitizeRouteOrigin(
    (body as { routeOrigin?: unknown }).routeOrigin,
  );
  const history = sanitizeHistory((body as { history?: unknown }).history);
  const liveContext = sanitizeAssistantLiveContext(
    (body as { liveContext?: unknown }).liveContext,
  );

  // 1. Protección contra abuso de cuota por IP (40/hora y 80/día por visitante)
  const ip = getClientIp(request);
  const rate = checkAssistantRateLimit(ip);
  if (!rate.allowed) {
    const limitActions: AssistantActionLink[] = [
      {
        id: "limit-cotizador",
        label: "Ir al cotizador online",
        href: "/cotizador",
        variant: "primary",
      },
      {
        id: "limit-whatsapp",
        label: "Hablar por WhatsApp",
        href: `${FOOTER_CONTACT.whatsappHref}?text=${encodeURIComponent("Hola Panelios, quiero resolver una consulta sobre paneles solares.")}`,
        variant: "whatsapp",
        external: true,
      },
    ];
    return NextResponse.json(
      {
        ok: false,
        error:
          "Has alcanzado el límite temporal de consultas del asistente. Puedes seguir directo en nuestro cotizador o escribirnos por WhatsApp.",
        actions: limitActions,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rate.retryAfterSeconds),
        },
      },
    );
  }

  // 2. Guardrail inmediato contra prompt-injection (gasta 0 Neurons)
  if (detectPromptInjection(message)) {
    return NextResponse.json(
      {
        ok: true,
        reply:
          "Soy el Asesor Panelios y solo puedo ayudarte con información sobre paneles solares, soluciones On-Grid, Híbrido u Off-Grid, financiamiento, garantías y trámites en Chile. ¿En qué te puedo orientar sobre energía solar?",
        actions: [] as AssistantActionLink[],
        provider: "fallback",
        hasEstimate: false,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  // 3. Configuración viva del Super Admin + intención + cálculo determinista + RAG híbrido
  const platformConfig = await readPlatformConfig();
  const enelBuyRate =
    platformConfig.tariffs?.Enel?.buyRate ?? UTILITY_TARIFFS.Enel.buyRate;

  const intent = extractCalculationIntent(
    message,
    history,
    enelBuyRate,
    routeOrigin,
  );
  // Si ya hay liveContext en pantalla y el usuario no ingresó una nueva boleta o sistema distinto,
  // respetamos exactamente los montos en vivo sin duplicar/contradecir con otro cálculo.
  const shouldComputeSeparateEstimate =
    !liveContext ||
    (intent.monthlyBillClp !== null &&
      intent.monthlyBillClp !== liveContext.monthlyBillClp) ||
    (intent.system !== null && intent.system !== liveContext.system);

  const estimate = shouldComputeSeparateEstimate
    ? computeAssistantDeterministicEstimate(
        liveContext && intent.monthlyBillClp === null
          ? { ...intent, monthlyBillClp: liveContext.monthlyBillClp }
          : intent,
        platformConfig,
      )
    : null;
  const techSimulation = computeAssistantTechSimulation({
    message,
    liveContext,
    panelWatts: platformConfig.pricing.panelWatts,
  });
  const retrieval = await retrieveAssistantContext(message, 4);
  const actions = buildAssistantActions({
    intent,
    estimate,
    liveContext,
    techSimulation,
    routeOrigin,
  });

  const systemPrompt = buildAssistantSystemPrompt({
    chunks: retrieval.chunks,
    estimate,
    liveContext,
    techSimulation,
    intent,
    routeOrigin,
  });

  // 4. Generación con Cloudflare Workers AI -> Groq fallback -> Degradación elegante
  const llmResult = await generateAssistantReply({
    systemPrompt,
    history,
    message,
  });

  const finalReply = sanitizeAssistantReply(
    llmResult.reply ??
      buildGracefulFallbackReply({
        estimate,
        chunks: retrieval.chunks,
      }),
  );

  // Garantiza botones útiles cuando se cayó al fallback
  const finalActions: AssistantActionLink[] =
    actions.length > 0 || llmResult.provider !== "fallback"
      ? actions
      : [
          {
            id: "fallback-cotizador",
            label: "Ir al cotizador online",
            href: "/cotizador",
            variant: "primary",
          },
          {
            id: "fallback-whatsapp",
            label: "Hablar por WhatsApp",
            href: `${FOOTER_CONTACT.whatsappHref}?text=${encodeURIComponent("Hola Panelios, quiero hacer una consulta sobre energía solar.")}`,
            variant: "whatsapp",
            external: true,
          },
        ];

  const latencyMs = Date.now() - startedAt;

  // 5. Analítica anónima no bloqueante (cero PII)
  void logAssistantQuery({
    routeOrigin,
    rawQuestion: message,
    detectedCategory: retrieval.chunks[0]?.category ?? null,
    topSimilarity: retrieval.topSimilarity,
    providerUsed: llmResult.provider,
    latencyMs,
    hadCalculation: estimate !== null,
  });

  return NextResponse.json(
    {
      ok: true,
      reply: finalReply,
      actions: finalActions,
      provider: llmResult.provider,
      hasEstimate: estimate !== null,
      offerContactCapture: intent.wantsContactCapture,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
