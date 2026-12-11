import { parseCsv } from "@/lib/csv";
import { amountRe, findDate, parseAmount, stripDates } from "@/lib/money";

export const MAX_EXTRA_COLS = 100; // columnas extra máximas por recibo
const MAX_ROWS = 1000; // filas máximas por recibo

// extra = valores de las columnas extra, en el mismo orden que extraColumns
export type ParsedEntry = {
  date: Date | null;
  concept: string;
  cents: number;
  extra: string[];
};
export type ParsedSheet = { extraColumns: string[]; entries: ParsedEntry[] };

// Minúsculas y sin tildes, para comparar cabeceras
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

const looksLikeAmount = (s: string) =>
  /[.,]\d{1,2}$/.test(s.trim()) && parseAmount(s) !== null;

// Quita fechas e importes de una línea para quedarse con el concepto
function cleanConcept(line: string) {
  return stripDates(line)
    .replace(amountRe(), " ")
    .replace(/[€|;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

// ---------- CSV / Excel (ya convertido a CSV) ----------
export function parseCsvEntries(text: string): ParsedSheet {
  const rows = parseCsv(text);
  if (rows.length === 0) return { extraColumns: [], entries: [] };

  // Detecta qué columna es fecha, concepto e importe por el nombre de la cabecera
  const head = rows[0].map(norm);
  const find = (re: RegExp) => head.findIndex((h) => re.test(h));
  const iDate = find(/fecha|date/);
  const iConcept = find(/concepto|descripcion|detalle|texto|concept/);
  const iAmount = find(/importe|total|cantidad|amount|cuota/);
  const hasHeader = iAmount >= 0 && (iDate >= 0 || iConcept >= 0);
  const data = hasHeader ? rows.slice(1) : rows;

  // Columnas extra: todas las que no son fecha/concepto/importe y tienen algún dato
  let extraIdx: number[] = [];
  if (hasHeader) {
    extraIdx = rows[0]
      .map((_, i) => i)
      .filter((i) => i !== iDate && i !== iConcept && i !== iAmount)
      .filter(
        (i) =>
          (rows[0][i] ?? "").trim() !== "" ||
          data.some((r) => (r[i] ?? "").trim() !== ""),
      )
      .slice(0, MAX_EXTRA_COLS);
  }
  const extraColumns = extraIdx.map(
    (i) => (rows[0][i] ?? "").trim().slice(0, 100) || `Columna ${i + 1}`,
  );

  const entries: ParsedEntry[] = [];
  for (const row of data) {
    // Importe: columna indicada o, sin cabecera, la última celda con aspecto de importe
    let cents: number | null = null;
    let usedAmount = -1;
    if (hasHeader) {
      cents = parseAmount(row[iAmount] ?? "");
      usedAmount = iAmount;
    } else {
      for (let i = row.length - 1; i >= 0; i--) {
        if (looksLikeAmount(row[i] ?? "")) {
          cents = parseAmount(row[i]);
          usedAmount = i;
          break;
        }
      }
    }
    if (cents === null) continue; // fila sin importe: se ignora

    // Fecha
    let date: Date | null = null;
    let usedDate = -1;
    if (iDate >= 0 && hasHeader) {
      date = findDate(row[iDate] ?? "");
      usedDate = iDate;
    } else {
      for (let i = 0; i < row.length; i++) {
        const d = findDate(row[i] ?? "");
        if (d) {
          date = d;
          usedDate = i;
          break;
        }
      }
    }

    // Concepto
    let concept = "";
    if (hasHeader && iConcept >= 0) concept = row[iConcept] ?? "";
    else {
      concept =
        row
          .filter(
            (c, i) =>
              i !== usedAmount &&
              i !== usedDate &&
              /[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(c),
          )
          .sort((a, b) => b.length - a.length)[0] ?? "";
    }

    entries.push({
      date,
      concept: concept.trim().slice(0, 200) || "Sin concepto",
      cents,
      extra: extraIdx.map((i) => (row[i] ?? "").trim().slice(0, 500)),
    });
    if (entries.length >= MAX_ROWS) break;
  }
  return { extraColumns, entries };
}

// ---------- PDF (reglas sobre el texto; sin columnas extra) ----------
export function parsePdfEntries(text: string, fallback: string): ParsedEntry[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  // 1) Varias líneas con fecha e importe: se trata como tabla de conceptos
  const table: ParsedEntry[] = [];
  for (const l of lines) {
    const date = findDate(l);
    const amts = l.match(amountRe());
    if (!date || !amts) continue;
    const cents = parseAmount(amts[amts.length - 1]);
    if (cents === null) continue;
    table.push({
      date,
      concept: cleanConcept(l) || fallback,
      cents,
      extra: [],
    });
  }
  if (table.length >= 2) return table.slice(0, MAX_ROWS);

  // 2) Un único recibo: importe total, fecha y concepto
  let cents: number | null = null;
  for (const re of [/total/i, /a pagar|importe/i]) {
    const cand = lines
      .filter((l) => re.test(l))
      .flatMap((l) => l.match(amountRe()) ?? []);
    if (cand.length) {
      cents = parseAmount(cand[cand.length - 1]);
      break;
    }
  }
  if (cents === null) {
    const vals = lines
      .flatMap((l) => l.match(amountRe()) ?? [])
      .map(parseAmount)
      .filter((v): v is number => v !== null);
    if (vals.length)
      cents = vals.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m));
  }

  const dateLine = lines.find((l) => /fecha/i.test(l) && findDate(l));
  const date = dateLine ? findDate(dateLine) : findDate(text);

  let concept = "";
  for (const l of lines) {
    const m = /^(?:concepto|descripci[oó]n|detalle)\s*[:\-]?\s*(.+)$/i.exec(l);
    if (m) {
      concept = m[1].slice(0, 200);
      break;
    }
  }
  if (!concept) {
    for (const l of lines) {
      const c = cleanConcept(l);
      if (c.length >= 4 && /[a-zA-ZáéíóúñÁÉÍÓÚÑ]{4,}/.test(c)) {
        concept = c;
        break;
      }
    }
  }
  return [{ date, concept: concept || fallback, cents: cents ?? 0, extra: [] }];
}
