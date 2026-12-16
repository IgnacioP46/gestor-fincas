// src/lib/survey-pdf.ts
// Genera el PDF de resultados con pdf-lib (sin dependencias nativas).
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

export type PdfResult = {
  question: { text: string; type: string; required: boolean };
  answered: number;
  counts: { label: string; count: number }[];
  average: number | null;
  texts: string[];
};

export type SurveyPdfData = {
  title: string;
  description: string | null;
  communityName: string;
  period: string;
  anonymous: boolean;
  stateLabel: string;
  responses: number;
  eligible: number;
  results: PdfResult[];
};

const W = 595.28;
const H = 841.89;
const M = 50; // margen
const CW = W - 2 * M; // ancho útil

export async function buildSurveyPdf(d: SurveyPdfData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Las fuentes estándar solo admiten un juego de caracteres: lo demás se cambia por "?"
  const charset = new Set(font.getCharacterSet());
  const clean = (s: string) =>
    Array.from(s.replace(/\s+/g, " "))
      .map((ch) => (charset.has(ch.codePointAt(0)!) ? ch : "?"))
      .join("");

  // Parte un texto en líneas que quepan en el ancho dado
  const wrap = (text: string, f: PDFFont, size: number, maxW: number) => {
    const out: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
      let w = word;
      while (f.widthOfTextAtSize(w, size) > maxW) {
        // palabra más ancha que la línea: se corta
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

  const para = (
    text: string,
    o: {
      f?: PDFFont;
      size?: number;
      indent?: number;
      color?: [number, number, number];
      gap?: number;
    } = {},
  ) => {
    const f = o.f ?? font,
      size = o.size ?? 10,
      indent = o.indent ?? 0,
      gap = o.gap ?? 3;
    const c = o.color ?? [0.1, 0.1, 0.1];
    for (const line of wrap(clean(text), f, size, CW - indent)) {
      ensure(size + gap);
      page.drawText(line, {
        x: M + indent,
        y: y - size,
        size,
        font: f,
        color: rgb(c[0], c[1], c[2]),
      });
      y -= size + gap;
    }
  };

  const space = (h: number) => {
    y -= h;
  };

  // ----- Cabecera -----
  para("ADGES Administración de Fincas", {
    f: bold,
    size: 10,
    color: [0.31, 0.27, 0.9],
  });
  space(4);
  para(d.title, { f: bold, size: 18, gap: 5 });
  para(`Comunidad: ${d.communityName}`, { size: 11 });
  para(`Periodo: ${d.period}  ·  Estado: ${d.stateLabel}`, {
    size: 10,
    color: [0.35, 0.35, 0.35],
  });
  if (d.description) {
    space(4);
    para(d.description, { size: 10, color: [0.25, 0.25, 0.25] });
  }
  space(6);
  const pct = d.eligible > 0 ? Math.round((d.responses / d.eligible) * 100) : 0;
  para(
    `Participación: ${d.responses} de ${d.eligible} propietarios (${pct} %)${d.anonymous ? "  ·  Consulta anónima" : ""}`,
    { f: bold, size: 11 },
  );
  space(8);

  // ----- Resultados por pregunta -----
  d.results.forEach((r, i) => {
    ensure(60);
    space(6);
    para(`${i + 1}. ${r.question.text}`, { f: bold, size: 12, gap: 4 });
    para(
      `${r.answered} respuestas${r.question.required ? "" : " (pregunta opcional)"}`,
      { size: 9, color: [0.45, 0.45, 0.45], gap: 5 },
    );

    if (r.question.type === "TEXT") {
      if (r.texts.length === 0)
        para("Sin comentarios.", { size: 10, indent: 8 });
      r.texts
        .slice(0, 200)
        .forEach((t) => para(`• ${t}`, { size: 10, indent: 8 }));
      if (r.texts.length > 200)
        para(`... y ${r.texts.length - 200} comentarios más.`, {
          size: 9,
          indent: 8,
        });
      return;
    }

    if (r.average !== null)
      para(`Nota media: ${r.average} sobre 5`, {
        f: bold,
        size: 11,
        indent: 8,
        gap: 5,
      });

    const max = Math.max(1, ...r.counts.map((c) => c.count));
    r.counts.forEach((c) => {
      const label =
        r.question.type === "RATING"
          ? `${c.label} ${c.label === "1" ? "punto" : "puntos"}`
          : c.label;
      para(label, { size: 10, indent: 8, gap: 2 });
      ensure(16);
      const barMax = 300;
      const share =
        r.answered > 0 ? Math.round((c.count / r.answered) * 100) : 0;
      page.drawRectangle({
        x: M + 8,
        y: y - 10,
        width: barMax,
        height: 9,
        color: rgb(0.92, 0.93, 0.95),
      });
      if (c.count > 0)
        page.drawRectangle({
          x: M + 8,
          y: y - 10,
          width: (c.count / max) * barMax,
          height: 9,
          color: rgb(0.39, 0.4, 0.95),
        });
      page.drawText(`${c.count} (${share} %)`, {
        x: M + 8 + barMax + 8,
        y: y - 9,
        size: 9,
        font,
        color: rgb(0.2, 0.2, 0.2),
      });
      y -= 16;
    });
  });

  // ----- Pie con fecha y numeración -----
  const stamp = clean(`Generado el ${new Date().toLocaleDateString("es-ES")}`);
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
