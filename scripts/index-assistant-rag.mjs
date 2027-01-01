/**
 * Script idempotente para indexar la base de conocimiento RAG del Asesor Panelios
 * en Supabase (`assistant_knowledge_chunks`) usando embeddings `@cf/baai/bge-m3`
 * de Cloudflare Workers AI (1024 dimensiones, gratis en tus 10.000 Neurons/día).
 *
 * Usa exactamente `computeKnowledgeChunkHash` de `assistant-knowledge.ts` y limpia
 * slugs obsoletos para quedar 100 % sincronizado con el runtime.
 *
 * Uso:
 *   npm run assistant:index
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const key = match[1];
    let val = match[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
const cfToken = process.env.CLOUDFLARE_AI_TOKEN?.trim();
const supabaseUrl = (
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
)?.trim();
const supabaseSecret = (
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
)?.trim();

if (!cfAccountId || !cfToken) {
  console.error(
    "Faltan CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_AI_TOKEN en .env.local",
  );
  process.exit(1);
}

if (!supabaseUrl || !supabaseSecret) {
  console.error(
    "Faltan NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SECRET_KEY en .env.local",
  );
  process.exit(1);
}

const { default: ts } = await import("typescript");

function loadTsDataModule(relPath) {
  const full = path.resolve(process.cwd(), relPath);
  const code = fs.readFileSync(full, "utf8");
  const out = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "module", "require", out.outputText);
  fn(mod.exports, mod, (id) => {
    if (id.startsWith("@/")) {
      return loadTsDataModule(`src/${id.slice(2)}.ts`);
    }
    return undefined;
  });
  return mod.exports;
}

async function embedText(text) {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/ai/run/@cf/baai/bge-m3`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: [text] }),
    },
  );
  if (!res.ok) {
    throw new Error(`Cloudflare bge-m3 HTTP ${res.status}`);
  }
  const json = await res.json();
  const vec = json?.result?.data?.[0];
  if (!Array.isArray(vec) || vec.length !== 1024) {
    throw new Error("Embedding inválido recibido desde Cloudflare");
  }
  return vec;
}

const knowledgeMod = loadTsDataModule("src/lib/assistant-knowledge.ts");
const chunks = knowledgeMod.ASSISTANT_KNOWLEDGE_CHUNKS;
const computeHash = knowledgeMod.computeKnowledgeChunkHash;

const supabase = createClient(supabaseUrl, supabaseSecret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: existingRows } = await supabase
  .from("assistant_knowledge_chunks")
  .select("slug, content_hash");

const existingMap = new Map();
for (const row of existingRows ?? []) {
  existingMap.set(row.slug, row.content_hash);
}

const activeSlugs = new Set();
let indexed = 0;
let skipped = 0;

for (const chunk of chunks) {
  activeSlugs.add(chunk.slug);
  const hash = computeHash(chunk);
  if (existingMap.get(chunk.slug) === hash) {
    skipped += 1;
    continue;
  }

  const input = `${chunk.title}\n${chunk.content}\nPalabras clave: ${chunk.keywords.join(", ")}`;
  const vector = await embedText(input);

  const { error } = await supabase.from("assistant_knowledge_chunks").upsert(
    {
      slug: chunk.slug,
      category: chunk.category,
      title: chunk.title,
      content: chunk.content,
      source_route: chunk.sourceRoute,
      keywords: [...chunk.keywords],
      embedding: `[${vector.join(",")}]`,
      content_hash: hash,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "slug" },
  );

  if (error) {
    console.error(`Error al subir ${chunk.slug}:`, error.message);
    process.exit(1);
  }
  indexed += 1;
  console.log(`✓ Indexado: ${chunk.slug}`);
}

const obsoleteSlugs = Array.from(existingMap.keys()).filter(
  (slug) => !activeSlugs.has(slug),
);
let deleted = 0;
if (obsoleteSlugs.length > 0) {
  const { error } = await supabase
    .from("assistant_knowledge_chunks")
    .delete()
    .in("slug", obsoleteSlugs);
  if (!error) {
    deleted = obsoleteSlugs.length;
    console.log(`✓ Eliminados obsoletos: ${obsoleteSlugs.join(", ")}`);
  }
}

console.log(
  `\nIndexación RAG completada: ${indexed} actualizados, ${skipped} sin cambios, ${deleted} eliminados (total activo: ${chunks.length}).`,
);
