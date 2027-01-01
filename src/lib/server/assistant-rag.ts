import {
  ASSISTANT_KNOWLEDGE_CHUNKS,
  computeKnowledgeChunkHash,
  searchLocalKnowledgeChunks,
  type AssistantKnowledgeCategory,
  type RetrievedKnowledgeChunk,
} from "@/lib/assistant-knowledge";
import { sanitizeAssistantQuestionForLog } from "@/lib/assistant-logic";
import {
  generateCloudflareEmbedding,
  type AssistantProviderUsed,
} from "@/lib/server/assistant-providers";
import {
  getSupabaseAdminClient,
  shouldUseSupabaseStorage,
} from "@/lib/server/supabase-server";

interface SupabaseMatchedRow {
  slug: string;
  category: AssistantKnowledgeCategory;
  title: string;
  content: string;
  source_route: string;
  keywords: string[] | null;
  similarity: number;
}

export interface RetrieveAssistantContextResult {
  readonly chunks: RetrievedKnowledgeChunk[];
  readonly source: "pgvector" | "local";
  readonly topSimilarity: number;
}

let differentialSyncTriggered = false;

/**
 * Recupera los fragmentos más relevantes de Panelios:
 * 1) Al primer request del proceso, lanza una verificación diferencial no bloqueante por `content_hash`
 *    para que cualquier cambio en `assistant-knowledge.ts` tras un deploy se refleje solo en Supabase.
 * 2) Intenta búsqueda híbrida en Supabase pgvector (`match_assistant_chunks`) con embedding `bge-m3`.
 * 3) Si Supabase no está configurado o el embedding falla, cae sin fricción al índice léxico local.
 */
export async function retrieveAssistantContext(
  query: string,
  limit = 4,
  env: NodeJS.ProcessEnv = process.env,
): Promise<RetrieveAssistantContextResult> {
  if (shouldUseSupabaseStorage(undefined, env)) {
    const supabase = getSupabaseAdminClient(env);
    if (supabase) {
      if (!differentialSyncTriggered && env.NODE_ENV !== "test") {
        differentialSyncTriggered = true;
        void syncAssistantKnowledgeToSupabase(env).catch(() => {
          // Si falla la red en el arranque, se reintentará en el próximo inicio
        });
      }

      const embedding = await generateCloudflareEmbedding(query, env);
      if (embedding) {
        try {
          const vectorLiteral = `[${embedding.join(",")}]`;
          const { data, error } = await supabase.rpc("match_assistant_chunks", {
            query_embedding: vectorLiteral,
            query_text: query,
            match_count: limit,
          });

          if (!error && Array.isArray(data) && data.length > 0) {
            const rows = data as SupabaseMatchedRow[];
            const chunks: RetrievedKnowledgeChunk[] = rows.map((row) => ({
              slug: row.slug,
              category: row.category,
              title: row.title,
              content: row.content,
              sourceRoute: row.source_route || "/",
              keywords: Array.isArray(row.keywords) ? row.keywords : [],
              similarity: Number.isFinite(row.similarity)
                ? Number(row.similarity)
                : 0,
            }));
            return {
              chunks,
              source: "pgvector",
              topSimilarity: chunks[0]?.similarity ?? 0,
            };
          }
        } catch {
          // Cae limpiamente al índice local
        }
      }
    }
  }

  const localChunks = searchLocalKnowledgeChunks(query, limit);
  return {
    chunks: localChunks,
    source: "local",
    topSimilarity: localChunks[0]?.similarity ?? 0,
  };
}

export interface AssistantQueryLogInput {
  readonly routeOrigin: string;
  readonly rawQuestion: string;
  readonly detectedCategory: string | null;
  readonly topSimilarity: number;
  readonly providerUsed: AssistantProviderUsed;
  readonly latencyMs: number;
  readonly hadCalculation: boolean;
}

/**
 * Guarda analítica 100 % anónima (sin correos, teléfonos ni RUTs) en `assistant_query_logs`
 * para detectar preguntas frecuentes y oportunidades de mejora del RAG.
 */
export async function logAssistantQuery(
  input: AssistantQueryLogInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (!shouldUseSupabaseStorage(undefined, env)) {
    return;
  }

  const supabase = getSupabaseAdminClient(env);
  if (!supabase) return;

  const sanitizedQuestion = sanitizeAssistantQuestionForLog(input.rawQuestion);
  if (!sanitizedQuestion) return;

  try {
    await supabase.from("assistant_query_logs").insert({
      route_origin: input.routeOrigin.slice(0, 120),
      sanitized_question: sanitizedQuestion,
      detected_category: input.detectedCategory,
      top_similarity: Number.isFinite(input.topSimilarity)
        ? Math.round(input.topSimilarity * 1000) / 1000
        : null,
      provider_used: input.providerUsed,
      latency_ms: Math.max(0, Math.round(input.latencyMs)),
      had_calculation: input.hadCalculation,
    });

    // Limpieza probabilística (~2 %) de logs mayores a 90 días sin necesidad de cron
    if (Math.random() < 0.02) {
      await supabase.rpc("cleanup_old_assistant_logs");
    }
  } catch {
    // Nunca romper una respuesta al usuario por un error de telemetría
  }
}

/**
 * Sincroniza de forma idempotente y diferencial todos los chunks de `ASSISTANT_KNOWLEDGE_CHUNKS`
 * con Supabase `assistant_knowledge_chunks`:
 * - Re-embebe únicamente filas nuevas o cuyo `content_hash` cambió.
 * - Elimina slugs obsoletos que ya no existan en el catálogo.
 */
export async function syncAssistantKnowledgeToSupabase(
  env: NodeJS.ProcessEnv = process.env,
): Promise<{
  readonly indexed: number;
  readonly skipped: number;
  readonly deleted: number;
  readonly failed: number;
}> {
  const supabase = getSupabaseAdminClient(env);
  if (!supabase) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY para sincronizar el RAG.",
    );
  }

  const { data: existingRows } = await supabase
    .from("assistant_knowledge_chunks")
    .select("slug, content_hash");

  const existingMap = new Map<string, string>();
  if (Array.isArray(existingRows)) {
    for (const row of existingRows as Array<{
      slug: string;
      content_hash: string;
    }>) {
      existingMap.set(row.slug, row.content_hash);
    }
  }

  const activeSlugs = new Set<string>();
  let indexed = 0;
  let skipped = 0;
  let deleted = 0;
  let failed = 0;

  for (const chunk of ASSISTANT_KNOWLEDGE_CHUNKS) {
    activeSlugs.add(chunk.slug);
    const contentHash = computeKnowledgeChunkHash(chunk);
    if (existingMap.get(chunk.slug) === contentHash) {
      skipped += 1;
      continue;
    }

    const textForEmbedding = `${chunk.title}\n${chunk.content}\nPalabras clave: ${chunk.keywords.join(", ")}`;
    const embedding = await generateCloudflareEmbedding(textForEmbedding, env);
    if (!embedding) {
      failed += 1;
      continue;
    }

    const { error } = await supabase
      .from("assistant_knowledge_chunks")
      .upsert(
        {
          slug: chunk.slug,
          category: chunk.category,
          title: chunk.title,
          content: chunk.content,
          source_route: chunk.sourceRoute,
          keywords: [...chunk.keywords],
          embedding: `[${embedding.join(",")}]`,
          content_hash: contentHash,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "slug" },
      );

    if (error) {
      failed += 1;
    } else {
      indexed += 1;
    }
  }

  // Limpiar chunks obsoletos que hayan sido divididos o eliminados del catálogo
  const obsoleteSlugs = Array.from(existingMap.keys()).filter(
    (slug) => !activeSlugs.has(slug),
  );
  if (obsoleteSlugs.length > 0) {
    const { error: deleteError } = await supabase
      .from("assistant_knowledge_chunks")
      .delete()
      .in("slug", obsoleteSlugs);
    if (!deleteError) {
      deleted = obsoleteSlugs.length;
    }
  }

  return { indexed, skipped, deleted, failed };
}
