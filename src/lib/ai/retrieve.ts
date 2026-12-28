import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { CATEGORY_LABELS } from "@/lib/labels";
import { ownerDocumentFilter, ownerSheetFilter } from "@/lib/documents";

export type Chunk = { title: string; href: string; text: string };

const STOP = new Set([
  "que",
  "los",
  "las",
  "una",
  "uno",
  "por",
  "con",
  "del",
  "para",
  "como",
  "pero",
  "sus",
  "son",
  "hay",
  "cual",
  "cuales",
  "cuanto",
  "cuantos",
  "esta",
  "este",
  "esto",
  "ese",
  "esa",
  "han",
  "fue",
  "ser",
  "sobre",
  "entre",
  "desde",
  "hasta",
  "nos",
  "les",
  "mas",
  "muy",
  "todo",
  "todos",
]);

// Sin tildes, minúsculas y recortadas a 6 letras para que "gastos" y "gasto" coincidan
function tokens(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.slice(0, 6));
}

function splitText(text: string, size = 1500, overlap = 200) {
  const clean = text
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
  const out: string[] = [];
  for (let i = 0; i < clean.length; i += size - overlap) {
    out.push(clean.slice(i, i + size));
    if (i + size >= clean.length) break;
  }
  return out;
}

function safeDecrypt(v: string) {
  try {
    return decrypt(v);
  } catch {
    return "";
  }
}

function sheetChunks(columns: string[], rows: string[][]) {
  const header = columns.join(" | ");
  const lines = rows.map((r) => r.join(" | "));
  const whole = [header, ...lines].join("\n");
  if (whole.length <= 20000) return [whole];
  const out: string[] = [];
  let cur = header;
  for (const line of lines) {
    if (cur.length + line.length > 6000) {
      out.push(cur);
      cur = header;
    }
    cur += "\n" + line;
  }
  out.push(cur);
  return out;
}

// SOLO ADMIN. Para abrirlo a propietarios habría que filtrar con ownerDocumentFilter / ownerSheetFilter.
export async function loadChunks(communityId: string): Promise<Chunk[]> {
  const [docs, sheets] = await Promise.all([
    prisma.document.findMany({
      where: { communityId, text: { not: null } },
      select: { id: true, title: true, category: true, text: true },
    }),
    prisma.accountSheet.findMany({ where: { communityId } }),
  ]);

  const chunks: Chunk[] = [];
  for (const d of docs) {
    const text = safeDecrypt(d.text!);
    if (!text) continue;
    const title = `${d.title} (${CATEGORY_LABELS[d.category]})`;
    for (const t of splitText(text))
      chunks.push({ title, href: `/api/documents/${d.id}`, text: t });
  }
  for (const s of sheets) {
    const title = `Cuentas: ${s.title}${s.year ? ` (${s.year})` : ""}`;
    for (const t of sheetChunks(s.columns as string[], s.rows as string[][])) {
      chunks.push({
        title,
        href: `/admin/communities/${communityId}/accounts/${s.id}`,
        text: t,
      });
    }
  }
  return chunks;
}

export function selectChunks(
  chunks: Chunk[],
  question: string,
  maxChars = 60000,
  maxChunks = 15,
) {
  const q = [...new Set(tokens(question))];
  if (q.length === 0) return [];

  const scored = chunks
    .map((c) => {
      const counts = new Map<string, number>();
      for (const w of tokens(c.title + " " + c.text))
        counts.set(w, (counts.get(w) ?? 0) + 1);
      let score = 0;
      for (const w of q) {
        const n = counts.get(w) ?? 0;
        if (n > 0) score += 1 + Math.log(n);
      }
      return { c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const picked: Chunk[] = [];
  let total = 0;
  for (const { c } of scored) {
    if (picked.length >= maxChunks || total + c.text.length > maxChars)
      continue;
    picked.push(c);
    total += c.text.length;
  }
  return picked;
}

// Fragmentos que un PROPIETARIO puede ver (mismos filtros que su portal).
export async function loadOwnerChunks(userId: string): Promise<Chunk[]> {
  const [docFilter, sheetFilter] = await Promise.all([
    ownerDocumentFilter(userId),
    ownerSheetFilter(userId),
  ]);
  if (!docFilter || !sheetFilter) return [];

  const [docs, sheets] = await Promise.all([
    prisma.document.findMany({
      where: { AND: [docFilter, { text: { not: null } }] },
      select: {
        id: true,
        title: true,
        category: true,
        text: true,
        community: { select: { name: true } },
      },
    }),
    prisma.accountSheet.findMany({
      where: sheetFilter,
      include: { community: { select: { name: true } } },
    }),
  ]);

  const chunks: Chunk[] = [];
  for (const d of docs) {
    const text = safeDecrypt(d.text!);
    if (!text) continue;
    const title = `${d.title} (${CATEGORY_LABELS[d.category]}) · ${d.community.name}`;
    for (const t of splitText(text))
      chunks.push({ title, href: `/api/documents/${d.id}`, text: t });
  }
  for (const s of sheets) {
    const title = `Cuentas: ${s.title}${s.year ? ` (${s.year})` : ""} · ${s.community.name}`;
    for (const t of sheetChunks(s.columns as string[], s.rows as string[][])) {
      chunks.push({ title, href: `/portal/accounts/${s.id}`, text: t });
    }
  }
  return chunks;
}
