import type { AssistantChatMessage } from "@/lib/assistant-logic";

export type AssistantProviderUsed = "cloudflare" | "groq" | "fallback";

export const CLOUDFLARE_EMBEDDING_MODEL = "@cf/baai/bge-m3";
export const CLOUDFLARE_CHAT_MODELS: readonly string[] = [
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-3.1-8b-instruct-fp8-fast",
  "@cf/meta/llama-3.1-8b-instruct",
];
export const GROQ_CHAT_MODELS: readonly string[] = [
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-120b",
];

const PROVIDER_TIMEOUT_MS = 9_000;

export interface AssistantProviderConfig {
  readonly cloudflareAccountId: string | null;
  readonly cloudflareAiToken: string | null;
  readonly groqApiKey: string | null;
}

export function getAssistantProviderConfig(
  env: NodeJS.ProcessEnv = process.env,
): AssistantProviderConfig {
  return {
    cloudflareAccountId: env.CLOUDFLARE_ACCOUNT_ID?.trim() || null,
    cloudflareAiToken: env.CLOUDFLARE_AI_TOKEN?.trim() || null,
    groqApiKey: env.GROQ_API_KEY?.trim() || null,
  };
}

function stripReasoningTags(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^\s+|\s+$/g, "");
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = PROVIDER_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Genera un vector embedding de 1024 dimensiones en español usando Cloudflare `@cf/baai/bge-m3`.
 * Retorna `null` si faltan credenciales o si la API falla/expira (activando fallback léxico local).
 */
export async function generateCloudflareEmbedding(
  text: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<number[] | null> {
  const cfg = getAssistantProviderConfig(env);
  if (!cfg.cloudflareAccountId || !cfg.cloudflareAiToken) {
    return null;
  }

  const trimmed = text.trim();
  if (!trimmed) return null;

  try {
    const response = await fetchWithTimeout(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.cloudflareAccountId)}/ai/run/${CLOUDFLARE_EMBEDDING_MODEL}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.cloudflareAiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: [trimmed] }),
      },
      6_500,
    );

    if (!response.ok) return null;

    const json = (await response.json()) as {
      result?: { data?: number[][] };
      data?: number[][];
    };
    const vector = json?.result?.data?.[0] ?? json?.data?.[0];
    if (!Array.isArray(vector) || vector.length !== 1024) {
      return null;
    }
    return vector;
  } catch {
    return null;
  }
}

async function callCloudflareChat(
  messages: ReadonlyArray<{ role: "system" | "user" | "assistant"; content: string }>,
  cfg: AssistantProviderConfig,
  env: NodeJS.ProcessEnv,
): Promise<string | null> {
  if (!cfg.cloudflareAccountId || !cfg.cloudflareAiToken) {
    return null;
  }

  const customModel = env.CLOUDFLARE_AI_MODEL?.trim();
  const candidates = customModel
    ? [customModel, ...CLOUDFLARE_CHAT_MODELS]
    : CLOUDFLARE_CHAT_MODELS;

  for (const model of candidates) {
    try {
      const response = await fetchWithTimeout(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.cloudflareAccountId)}/ai/run/${model}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfg.cloudflareAiToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messages,
            max_tokens: 460,
            temperature: 0.15,
            repetition_penalty: 1.15,
          }),
        },
      );

      if (!response.ok) {
        // Si es 429 (límite de Neurons), pasamos directo al fallback Groq
        if (response.status === 429) {
          return null;
        }
        continue;
      }

      const json = (await response.json()) as {
        result?: {
          response?: string;
          choices?: Array<{ message?: { content?: string } }>;
        };
      };
      const rawText =
        json?.result?.response ??
        json?.result?.choices?.[0]?.message?.content ??
        "";
      const cleaned = stripReasoningTags(rawText);
      if (cleaned.length > 0) {
        return cleaned;
      }
    } catch {
      continue;
    }
  }

  return null;
}

async function callGroqChat(
  messages: ReadonlyArray<{ role: "system" | "user" | "assistant"; content: string }>,
  cfg: AssistantProviderConfig,
  env: NodeJS.ProcessEnv,
): Promise<string | null> {
  if (!cfg.groqApiKey) {
    return null;
  }

  const customModel = env.GROQ_MODEL?.trim();
  const candidates = customModel
    ? [customModel, ...GROQ_CHAT_MODELS]
    : GROQ_CHAT_MODELS;

  for (const model of candidates) {
    try {
      const payload: Record<string, unknown> = {
        model,
        messages,
        max_tokens: 600,
        temperature: 0.15,
      };
      if (model.startsWith("openai/gpt-oss")) {
        payload.reasoning_effort = "low";
      }

      const response = await fetchWithTimeout(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfg.groqApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        if (response.status === 429) {
          return null;
        }
        continue;
      }

      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawText = json?.choices?.[0]?.message?.content ?? "";
      const cleaned = stripReasoningTags(rawText);
      if (cleaned.length > 0) {
        return cleaned;
      }
    } catch {
      continue;
    }
  }

  return null;
}

export interface GenerateAssistantReplyResult {
  readonly reply: string | null;
  readonly provider: AssistantProviderUsed;
}

/**
 * Cadena resiliente de proveedores gratuitos:
 * 1) Cloudflare Workers AI (principal)
 * 2) Groq (fallback automático)
 * 3) null -> el llamador construye una respuesta determinista elegante sin errores crudos
 */
export async function generateAssistantReply(
  params: {
    readonly systemPrompt: string;
    readonly history: readonly AssistantChatMessage[];
    readonly message: string;
  },
  env: NodeJS.ProcessEnv = process.env,
): Promise<GenerateAssistantReplyResult> {
  const cfg = getAssistantProviderConfig(env);
  const messages: Array<{
    role: "system" | "user" | "assistant";
    content: string;
  }> = [
    { role: "system", content: params.systemPrompt },
    ...params.history.map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: "user", content: params.message },
  ];

  const cfReply = await callCloudflareChat(messages, cfg, env);
  if (cfReply) {
    return { reply: cfReply, provider: "cloudflare" };
  }

  const groqReply = await callGroqChat(messages, cfg, env);
  if (groqReply) {
    return { reply: groqReply, provider: "groq" };
  }

  return { reply: null, provider: "fallback" };
}
