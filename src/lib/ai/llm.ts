export async function generate(system: string, user: string): Promise<string> {
  const base = process.env.OLLAMA_URL ?? "http://localhost:11434";

  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL ?? "qwen2.5:7b",
      stream: false,
      options: { num_ctx: 8192, temperature: 0.1 },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) throw new Error(`Ollama respondió ${res.status}`);
  const data = await res.json();
  return String(data.message?.content ?? "").trim();
}
