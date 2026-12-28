// Enrutador de IA.
// - "private" (por defecto): SIEMPRE Ollama local. Para cualquier dato de comunidades o propietarios.
// - "public": puede ir a la nube (Anthropic) SOLO si AI_CLOUD="true" y hay clave.
//   Úsalo únicamente con textos sin datos personales (preguntas legales generales, plantillas con [MARCADORES]).
export type Sensitivity = "private" | "public";
type Opts = { sensitivity?: Sensitivity; maxTokens?: number };

const OLLAMA_URL = () => process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
const LOCAL_CTX = () => Number(process.env.OLLAMA_NUM_CTX ?? 4096);

/** Cuánto contexto de documentos cabe según el modelo local (se ajusta con OLLAMA_NUM_CTX). */
export function contextBudget() {
  const chars = Math.max(3000, Math.floor((LOCAL_CTX() - 1500) * 2));
  return { chars, count: Math.min(10, Math.max(3, Math.round(chars / 1700))) };
}

export function cloudEnabled() {
  return process.env.AI_CLOUD === "true" && !!process.env.ANTHROPIC_API_KEY;
}

async function generateLocal(system: string, user: string): Promise<string> {
  const res = await fetch(`${OLLAMA_URL()}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL ?? "qwen2.5:7b",
      stream: false,
      keep_alive: "30m",
      options: { num_ctx: LOCAL_CTX(), temperature: 0.1 },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(280_000),
  });
  if (!res.ok) throw new Error(`Ollama respondió ${res.status}`);
  const data = await res.json();
  return String(data.message?.content ?? "").trim();
}

async function generateCloud(
  system: string,
  user: string,
  maxTokens: number,
): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
      max_tokens: maxTokens,
      temperature: 0.2,
      system,
      messages: [{ role: "user", content: user }],
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`La IA en la nube respondió ${res.status}`);
  const data = await res.json();
  const parts: { type: string; text?: string }[] = data.content ?? [];
  return parts
    .filter((p) => p.type === "text")
    .map((p) => p.text ?? "")
    .join("")
    .trim();
}

export async function generate(
  system: string,
  user: string,
  opts: Opts = {},
): Promise<string> {
  const sensitivity = opts.sensitivity ?? "private";
  if (sensitivity === "public" && cloudEnabled()) {
    try {
      return await generateCloud(system, user, opts.maxTokens ?? 1500);
    } catch (e) {
      // Si la nube falla, se usa el modelo local (el texto es público, no hay riesgo)
      console.error("IA en la nube no disponible, uso local:", e);
    }
  }
  return generateLocal(system, user);
}
