// src/lib/work-pdf.ts
// PDF de las cuentas de una obra con pdf-lib.
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { WorkAccounts } from "@/lib/work-accounts";
import { formatEuros } from "@/lib/work-labels";
import { formatDate } from "@/lib/inspections";
import { adminLabel } from "@/lib/admin-tasks";

const W = 595.28;
const H = 841.89;
const M = 50;
const CW = W - 2 * M;

// Columnas de la tabla
const X_DATE = M;
const X_CONCEPT = M + 75;
const CONCEPT_W = 170;
const R_PAY = M + 345; // borde derecho de "Pago"
const R_LEFT = M + CW; // borde derecho de "Queda por pagar"

export async function buildWorkAccountsPdf(
  d: WorkAccounts,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Las fuentes estándar solo admiten un juego de caracteres: lo demás se cambia por "?"
  const charset = new Set(font.getCharacterSet());
  const clean = (s: string) =>
    Array.from(s.replace(/\s+/g, " "))
      .map((ch) => (charset.has(ch.codePointAt(0)!) ? ch : "?"))
      .join("");

  const wrap = (text: string, f: PDFFont, size: number, maxW: number) => {
    const out: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
      let w = word;
      while (f.widthOfTextAtSize(w, size) > maxW) {
        let i = w.length;
        while (i > 1 && f.widthOfTextAtSize(w.slice(0, i), size) > maxW) i--;
        if (line) {
          out.push(line);
          line = "";
        }
        out.push(w.slice(0, i));
        w = w.slice(i);
      }
      const t = line ? `${line} ${w}` : w;
      if (f.widthOfTextAtSize(t, size) <= maxW) line = t;
      else {
        out.push(line);
        line = w;
      }
    }
    if (line) out.push(line);
    return out.length ? out : [""];
  };

  let page = doc.addPage([W, H]);
  let y = H - M;
  const ensure = (h: number) => {
    if (y - h < M + 20) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };

  type Color = [number, number, number];
  const text = (
    s: string,
    x: number,
    size: number,
    f: PDFFont,
    color: Color = [0.1, 0.1, 0.1],
  ) =>
    page.drawText(clean(s), {
      x,
      y: y - size,
      size,
      font: f,
      color: rgb(...color),
    });
  const textRight = (
    s: string,
    right: number,
    size: number,
    f: PDFFont,
    color: Color = [0.1, 0.1, 0.1],
  ) => {
    const c = clean(s);
    page.drawText(c, {
      x: right - f.widthOfTextAtSize(c, size),
      y: y - size,
      size,
      font: f,
      color: rgb(...color),
    });
  };
  const para = (
    s: string,
    size: number,
    f: PDFFont,
    color: Color = [0.1, 0.1, 0.1],
    gap = 3,
  ) => {
    for (const line of wrap(clean(s), f, size, CW)) {
      ensure(size + gap);
      text(line, M, size, f, color);
      y -= size + gap;
    }
  };

  const RED: Color = [0.8, 0.1, 0.1];
  const remColor: Color =
    d.remaining != null && d.remaining < 0 ? RED : [0.1, 0.1, 0.1];

  // ----- Cabecera y resumen -----
  para("ADGES Administración de Fincas", 10, bold, [0.31, 0.27, 0.9]);
  y -= 4;
  para(`Cuentas de la obra: ${d.title}`, 17, bold, [0.1, 0.1, 0.1], 5);
  para(`Comunidad: ${d.community}`, 11, font);
  y -= 8;
  para(
    `Presupuesto: ${d.budget == null ? "sin presupuesto" : formatEuros(d.budget)}`,
    11,
    bold,
  );
  para(`Pagado: ${formatEuros(d.paid)}`, 11, bold);
  para(
    `Restante por pagar: ${d.remaining == null ? "—" : formatEuros(d.remaining)}`,
    11,
    bold,
    remColor,
  );
  if (d.remaining != null && d.remaining < 0)
    para("Se ha pagado más que el presupuesto.", 9, font, RED);
  y -= 10;

  // ----- Tabla de pagos -----
  ensure(40);
  page.drawRectangle({
    x: M,
    y: y - 18,
    width: CW,
    height: 18,
    color: rgb(0.93, 0.94, 0.96),
  });
  y -= 4;
  text("Fecha", X_DATE + 4, 9, bold);
  text("Concepto", X_CONCEPT, 9, bold);
  textRight("Pago", R_PAY, 9, bold);
  textRight("Queda por pagar", R_LEFT - 4, 9, bold);
  y -= 18;

  // Fila de partida: presupuesto inicial
  text("Presupuesto inicial", X_DATE + 4, 9, font, [0.4, 0.4, 0.4]);
  textRight(
    d.budget == null ? "—" : formatEuros(d.budget),
    R_LEFT - 4,
    9,
    bold,
  );
  y -= 16;

  if (d.rows.length === 0) {
    text("Todavía no hay pagos.", X_DATE + 4, 9, font, [0.4, 0.4, 0.4]);
    y -= 16;
  }
  for (const r of d.rows) {
    const lines = wrap(clean(r.concept ?? "—"), font, 9, CONCEPT_W);
    const h = Math.max(1, lines.length) * 12 + 4;
    ensure(h);
    text(formatDate(r.date), X_DATE + 4, 9, font);
    lines.forEach((l, i) => {
      page.drawText(l, {
        x: X_CONCEPT,
        y: y - 9 - i * 12,
        size: 9,
        font,
        color: rgb(0.1, 0.1, 0.1),
      });
    });
    textRight(`- ${formatEuros(r.amountCents)}`, R_PAY, 9, font);
    textRight(
      r.leftCents == null ? "—" : formatEuros(r.leftCents),
      R_LEFT - 4,
      9,
      font,
      r.leftCents != null && r.leftCents < 0 ? RED : [0.1, 0.1, 0.1],
    );
    y -= h;
    page.drawLine({
      start: { x: M, y: y + 1 },
      end: { x: M + CW, y: y + 1 },
      thickness: 0.4,
      color: rgb(0.85, 0.86, 0.88),
    });
  }

  // Totales
  ensure(24);
  y -= 4;
  text("Totales", X_DATE + 4, 10, bold);
  textRight(formatEuros(d.paid), R_PAY, 10, bold);
  textRight(
    d.remaining == null ? "—" : formatEuros(d.remaining),
    R_LEFT - 4,
    10,
    bold,
    remColor,
  );
  y -= 24;

  // ----- Notas -----
  if (d.notes.length > 0) {
    ensure(40);
    para("Notas", 12, bold, [0.1, 0.1, 0.1], 5);
    for (const n of d.notes) {
      const who = n.author ? adminLabel(n.author) : "—";
      const when = n.createdAt.toLocaleDateString("es-ES", {
        timeZone: "Europe/Madrid",
      });
      ensure(30);
      para(`${when} · ${who}`, 8, font, [0.45, 0.45, 0.45], 2);
      para(n.text, 10, font, [0.1, 0.1, 0.1], 3);
      y -= 5;
    }
  }

  // ----- Pie con fecha y numeración -----
  const stamp = clean(
    `Generado el ${new Date().toLocaleDateString("es-ES", { timeZone: "Europe/Madrid" })}`,
  );
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawText(`${stamp}  ·  Página ${i + 1} de ${pages.length}`, {
      x: M,
      y: 28,
      size: 8,
      font,
      color: rgb(0.5, 0.5, 0.5),
    });
  });

  return doc.save();
}
