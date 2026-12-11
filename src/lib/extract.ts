import { extractText, getDocumentProxy } from "unpdf";
import ExcelJS from "exceljs";

// Convierte el valor de una celda de Excel a texto.
// Las celdas pueden ser números, fechas, fórmulas, texto enriquecido o enlaces.
function cellToText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    // Fechas en formato dd/mm/aaaa (UTC para no desplazar el día)
    const d = String(v.getUTCDate()).padStart(2, "0");
    const m = String(v.getUTCMonth() + 1).padStart(2, "0");
    return `${d}/${m}/${v.getUTCFullYear()}`;
  }
  if (typeof v === "number") return v.toFixed(2).replace(".", ","); // importe con coma
  if (typeof v === "object") {
    if ("result" in v && v.result !== undefined)
      return cellToText(v.result as ExcelJS.CellValue); // fórmula
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text); // enlace
    return "";
  }
  return String(v).trim();
}

// Escapa una celda para el formato CSV con punto y coma
const csvCell = (s: string) =>
  /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;

// Lee la primera hoja con datos de un .xlsx y la devuelve como texto CSV (;),
// para reutilizar el mismo lector que los CSV.
async function xlsxToCsv(buf: Buffer): Promise<string> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const sheet = wb.worksheets.find((s) => s.rowCount > 0);
  if (!sheet) return "";

  const lines: string[] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    if (lines.length >= 2000) return; // límite de seguridad
    const cells: string[] = [];
    for (let c = 1; c <= row.cellCount; c++)
      cells.push(csvCell(cellToText(row.getCell(c).value)));
    lines.push(cells.join(";"));
  });
  return lines.join("\n");
}

// Devuelve el texto de un PDF, CSV o XLSX. "" si no se puede (p. ej. PDF escaneado).
export async function extractFileText(
  buf: Buffer,
  ext: string,
): Promise<string> {
  try {
    if (ext === ".csv") return buf.toString("utf8").replace(/^\uFEFF/, "");
    if (ext === ".xlsx") return await xlsxToCsv(buf);
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  } catch {
    return "";
  }
}
