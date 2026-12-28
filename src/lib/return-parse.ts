// src/lib/return-parse.ts
// Lectura de recibos de devoluciones (PDF del banco) y del Excel de la oficina.
// Parte de servidor: nunca se importa desde componentes de cliente.
import ExcelJS from "exceljs";
import { z } from "zod";
import { extractText, getDocumentProxy } from "unpdf";
import {
  reasonFromCode,
  normalizeReason,
  statusFromFlags,
  type ReturnStatus,
} from "./return-labels";

// ---------- Utilidades ----------
/** "1.141,90" → 114190 céntimos (null si no es un importe). */
export function esToCents(s: string): number | null {
  const t = s.trim().replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{3})*,\d{2}$|^\d+,\d{2}$/.test(t)) return null;
  return Math.round(Number(t.replace(/\./g, "").replace(",", ".")) * 100);
}
const iso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
    ? `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    : null;
};
/** "01.06.2026" o "28.05.26" → "2026-06-01". */
function dotDate(s: string) {
  const m = s.match(/^(\d{2})[./-](\d{2})[./-](\d{2}|\d{4})$/);
  if (!m) return null;
  return iso(
    m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]),
    Number(m[2]),
    Number(m[1]),
  );
}

/** Texto de un PDF (vacío si es una imagen escaneada). */
export async function extractPdfText(buf: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  return text.slice(0, 200_000);
}

// ---------- PDF del banco ----------
export type ParsedReturn = {
  date: string; // aaaa-mm-dd
  amountCents: number; // importe devuelto
  feeCents: number; // gastos de la devolución (comisión + correo + impuestos)
  debtorName: string | null;
  reason: string | null;
  issuer: string | null; // comunidad que figura como emisor en el recibo
  warnings: string[];
};

/**
 * Lectura exacta del formato "Adeudos directos impagados" (Banco Sabadell).
 * Es una lectura por reglas: los importes nunca se "inventan".
 */
export function parseBankText(text: string): ParsedReturn[] {
  const money = String.raw`(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})`;
  const lines = [
    ...text.matchAll(
      new RegExp(
        `${money}\\s+(\\d{6})\\s+${money}\\s+${money}\\s+([A-Z]{2}\\d{2})`,
        "g",
      ),
    ),
  ];
  const totals = [
    ...text.matchAll(
      new RegExp(
        `${money}\\s+${money}\\s+${money}\\s+${money}\\s+${money}\\s+(\\d{2}\\.\\d{2}\\.\\d{4})`,
        "g",
      ),
    ),
  ];
  const names = [...text.matchAll(/Nombre del librado\s+([^\n]+)/g)];
  if (
    lines.length === 0 ||
    lines.length !== totals.length ||
    lines.length !== names.length
  )
    return [];

  const issuer =
    text
      .match(/Pág\.\s*\d+\/\d+\s*\n(.+?)\s+ES\d{2}[0-9A-Z]{8,}\s*\n/)?.[1]
      ?.trim() ?? null;

  const out: ParsedReturn[] = [];
  for (let i = 0; i < lines.length; i++) {
    const t = totals[i];
    const nominal = esToCents(t[1]);
    const liquido = esToCents(t[5]);
    const date = dotDate(t[6]);
    if (nominal == null || liquido == null || !date) return [];
    const warnings: string[] = [];
    const fee = liquido - nominal;
    if (fee < 0)
      warnings.push("El líquido es menor que el importe: revisa los gastos");
    out.push({
      date,
      amountCents: nominal,
      feeCents: Math.max(0, fee),
      debtorName: names[i][1].trim().replace(/\s+/g, " ").slice(0, 150) || null,
      reason: reasonFromCode(lines[i][5]),
      issuer,
      warnings,
    });
  }
  return out;
}

/** ¿Aparece este importe tal cual en el texto del recibo? (freno a invenciones de la IA) */
function appearsInText(text: string, cents: number) {
  const euros = (cents / 100).toFixed(2);
  const [int, dec] = euros.split(".");
  const withDots = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return [`${withDots},${dec}`, `${int},${dec}`, `${int}.${dec}`].some((f) =>
    text.includes(f),
  );
}

const aiSchema = z.object({
  debtorName: z.string().nullable().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().positive().max(1_000_000),
  fee: z.number().min(0).max(100_000).nullable().optional(),
  total: z.number().positive().max(1_000_000).nullable().optional(),
  reasonCode: z.string().nullable().optional(),
  issuer: z.string().nullable().optional(),
});

/** Segunda opción: si el recibo no es del formato conocido, se lo pedimos a la IA local (Ollama). */
export async function parseWithAI(text: string): Promise<ParsedReturn[]> {
  const base = (process.env.OLLAMA_URL ?? "http://localhost:11434").replace(
    /\/+$/,
    "",
  );
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(120_000),
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL,
      stream: false,
      format: "json",
      options: { temperature: 0 },
      messages: [
        {
          role: "system",
          content:
            "Eres un asistente que lee avisos bancarios de recibos domiciliados devueltos (impagados). " +
            "Responde SOLO con un JSON con estas claves: debtorName (nombre del deudor/librado), date (fecha valor o de devolución, formato AAAA-MM-DD), " +
            "amount (importe nominal devuelto, número en euros con punto decimal), fee (suma de comisiones, correo e impuestos, número, o null), " +
            "total (importe líquido total cargado, o null), reasonCode (código de motivo de 4 caracteres como AM04, o null), issuer (nombre del emisor/comunidad, o null). " +
            "Copia los importes exactamente del documento. Si un dato no aparece, usa null. No inventes nada.",
        },
        { role: "user", content: text.slice(0, 8000) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Ollama respondió ${res.status}`);
  const data = (await res.json()) as { message?: { content?: string } };
  const parsed = aiSchema.safeParse(JSON.parse(data.message?.content ?? "{}"));
  if (!parsed.success) return [];
  const d = parsed.data;

  const amountCents = Math.round(d.amount * 100);
  let feeCents = d.fee != null ? Math.round(d.fee * 100) : null;
  if (feeCents == null && d.total != null)
    feeCents = Math.max(0, Math.round(d.total * 100) - amountCents);
  const warnings = ["Leído con la IA: comprueba bien los importes y la fecha"];
  if (!appearsInText(text, amountCents))
    warnings.push("El importe no aparece literalmente en el recibo: revísalo");
  if (d.total != null && !appearsInText(text, Math.round(d.total * 100)))
    warnings.push("El total no aparece literalmente en el recibo: revísalo");
  if (!iso(...(d.date.split("-").map(Number) as [number, number, number])))
    return [];

  return [
    {
      date: d.date,
      amountCents,
      feeCents: feeCents ?? 0,
      debtorName: d.debtorName?.trim().slice(0, 150) || null,
      reason: d.reasonCode ? reasonFromCode(d.reasonCode) : null,
      issuer: d.issuer?.trim() || null,
      warnings,
    },
  ];
}

// ---------- Excel de la oficina ----------
export type ImportRow = {
  date: string;
  amountCents: number;
  feeCents: number;
  concept: string | null;
  debtorName: string | null;
  reason: string | null;
  status: ReturnStatus;
};
export type SheetPreview = {
  name: string;
  rows: ImportRow[];
  skipped: { row: number; text: string }[]; // filas que no son una devolución (notas, totales...)
  ignoredHeaders: string[]; // columnas del Excel que no se importan
};

type Field =
  | "date"
  | "amount"
  | "fee"
  | "total"
  | "concept"
  | "debtor"
  | "reason"
  | "claimed"
  | "collected";
const HEADERS: Record<string, Field> = {
  FECHA: "date",
  IMPORTE: "amount",
  GASTOS: "fee",
  TOTAL: "total",
  CONCEPTO: "concept",
  PISO: "debtor",
  NOMBRE: "debtor",
  PROPIETARIO: "debtor",
  MOTIVO: "reason",
  RECLAMADO: "claimed",
  COBRADO: "collected",
};
const normHeader = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();

// Valor "plano" de una celda (las fórmulas devuelven su último resultado calculado)
function plain(v: ExcelJS.CellValue): string | number | Date | null {
  if (v == null) return null;
  if (v instanceof Date || typeof v === "number" || typeof v === "string")
    return v;
  if (typeof v === "boolean") return v ? "SI" : "NO";
  if (typeof v === "object") {
    if ("result" in v) return plain(v.result as ExcelJS.CellValue);
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("text" in v) return String(v.text);
  }
  return null;
}
type Plain = ReturnType<typeof plain>;
const toNumber = (v: Plain) => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/\./g, "").replace(",", "."));
    return v.trim() && Number.isFinite(n) ? n : null;
  }
  return null;
};
const toIsoDate = (v: Plain) => {
  if (v instanceof Date)
    return iso(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === "string") return dotDate(v.trim());
  return null;
};
const yes = (v: Plain) =>
  typeof v === "string" && /^(S[IÍ]|X|1|TRUE|VERDADERO)$/i.test(v.trim());
const cents = (n: number) => Math.round(n * 100);

/** Lee todas las hojas del Excel (una hoja = una comunidad o zona). */
export async function parseReturnsWorkbook(
  buf: Buffer,
): Promise<SheetPreview[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
  const out: SheetPreview[] = [];

  for (const ws of wb.worksheets.slice(0, 60)) {
    // Fila de cabecera: la primera de las 5 primeras que tenga FECHA e IMPORTE
    let headerRow = 0;
    const cols: Record<number, Field> = {};
    const ignored: string[] = [];
    for (let r = 1; r <= Math.min(5, ws.rowCount) && !headerRow; r++) {
      const found: Record<number, Field> = {};
      const other: string[] = [];
      ws.getRow(r).eachCell((cell, c) => {
        const t = plain(cell.value);
        if (typeof t !== "string") return;
        const key = HEADERS[normHeader(t)];
        if (key) found[c] = key;
        else if (t.trim()) other.push(t.trim());
      });
      const keys = Object.values(found);
      if (keys.includes("date") && keys.includes("amount")) {
        headerRow = r;
        Object.assign(cols, found);
        ignored.push(...other);
      }
    }
    if (!headerRow) continue; // hoja sin el formato esperado

    const rows: ImportRow[] = [];
    const skipped: SheetPreview["skipped"] = [];
    const last = Math.min(ws.rowCount, headerRow + 3000);
    for (let r = headerRow + 1; r <= last; r++) {
      const v: Partial<Record<Field, Plain>> = {};
      let anyText = "";
      ws.getRow(r).eachCell((cell, c) => {
        const val = plain(cell.value);
        if (cols[c]) v[cols[c]] = val;
        if (c <= 9 && val != null && String(val).trim())
          anyText += `${String(val).trim()} `;
      });
      if (!anyText.trim()) continue; // fila vacía

      const date = toIsoDate(v.date ?? null);
      let amount = toNumber(v.amount ?? null);
      let fee = toNumber(v.fee ?? null);
      const total = toNumber(v.total ?? null);
      if (amount == null && total != null && fee != null) amount = total - fee;
      if (fee == null && amount != null && total != null)
        fee = Math.max(0, Math.round((total - amount) * 100) / 100);
      if (!date || amount == null || amount <= 0) {
        skipped.push({ row: r, text: anyText.trim().slice(0, 120) });
        continue;
      }
      const clean = (x: Plain | undefined) =>
        typeof x === "string" ? x.trim().replace(/\s+/g, " ") || null : null;
      rows.push({
        date,
        amountCents: cents(amount),
        feeCents: cents(fee ?? 0),
        concept: clean(v.concept)?.slice(0, 200) ?? null,
        debtorName: clean(v.debtor)?.slice(0, 150) ?? null,
        reason: normalizeReason(clean(v.reason)),
        status: statusFromFlags(
          yes(v.claimed ?? null),
          yes(v.collected ?? null),
        ),
      });
    }
    out.push({
      name: ws.name,
      rows,
      skipped,
      ignoredHeaders: ignored.slice(0, 10),
    });
  }
  return out;
}
