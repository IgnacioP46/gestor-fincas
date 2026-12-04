export async function generate(system: string, user: string): Promise<string> {
  const base = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";

  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL ?? "qwen2.5:7b",
      stream: false,
      keep_alive: "30m",
      options: { num_ctx: 4096, temperature: 0.1 },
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
