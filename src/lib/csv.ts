// Lee CSV con comillas, detecta ; o , y quita el BOM de Excel
export function parseCsv(text: string): string[][] {
  text = text.replace(/^\uFEFF/, "");
  const first = text.split(/\r?\n/)[0] ?? "";
  const semis = (first.match(/;/g) ?? []).length;
  const commas = (first.match(/,/g) ?? []).length;
  const delim = semis > commas ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// Evita "inyección de fórmulas" al abrir el CSV en Excel
function safe(v: string) {
  const isNumber = /^[+-]?\d+([.,]\d+)?$/.test(v);
  return /^[=@+\-]/.test(v) && !isNumber ? `'${v}` : v;
}

export function toCsv(columns: string[], rows: string[][]) {
  const esc = (v: string) => {
    const s = safe(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns, ...rows].map((r) => r.map(esc).join(";"));
  return "\uFEFF" + lines.join("\r\n");
}
