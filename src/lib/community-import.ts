// src/lib/community-import.ts
// Lee el "Listado de propietarios" (CSV, PDF, XLS o XLSX) y lo convierte en un
// objeto con la comunidad, los propietarios y los pisos. NO toca la base de datos.
import * as XLSX from "xlsx";
import { extractText, getDocumentProxy } from "unpdf";
import { splitUnitLabel } from "./units";

export type ImportedOwner = {
  key: string;
  firstName: string;
  lastName: string;
  dni: string;
  email: string;
  phone: string;
  iban: string;
};
export type ImportedUnit = {
  floor: string;
  door: string;
  coefficient: number;
  ownerKey: string;
};
export type ImportedCommunity = {
  code: string;
  name: string;
  cif: string;
  street: string;
  number: string;
  postalCode: string;
  owners: ImportedOwner[];
  units: ImportedUnit[];
  warnings: string[];
};

// ---------- utilidades ----------
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/;
const PHONE_RE = /(?<!\d)([6-9]\d{2}[ .]?\d{2}[ .]?\d{2}[ .]?\d{2})(?!\d)/g;
const IBAN_RE = /[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){4,7}/;

const toNumber = (s: string) =>
  parseFloat(s.replace(/\./g, "").replace(",", ".")) || 0; // "18,62" -> 18.62

/** Del texto de contacto saca el primer e-mail y un teléfono (se prefiere el móvil: 6xx/7xx). */
function extractContact(blob: string) {
  const email = blob.match(EMAIL_RE)?.[0].toLowerCase() ?? "";
  const phones = [...blob.replace(EMAIL_RE, " ").matchAll(PHONE_RE)].map((m) =>
    m[1].replace(/[ .]/g, ""),
  );
  const phone = phones.find((p) => /^[67]/.test(p)) ?? phones[0] ?? "";
  return { email, phone };
}

/** Los listados traen "NOMBRE APELLIDO1 APELLIDO2" en un solo campo. Se separa por heurística (editable luego). */
function splitName(full: string) {
  const name = full.trim().replace(/\s+/g, " ");
  const isCompany =
    /\b(S\.?\s?A\.?|S\.?\s?L\.?|S\.?\s?C\.?|C\.?\s?B\.?|S\.?L\.?U\.?|FUNDACION|ASOCIACION|COMUNIDAD)\b/i.test(
      name,
    );
  const w = name.split(" ");
  if (isCompany || w.length < 2) return { firstName: name, lastName: "" };
  if (w.length === 2) return { firstName: w[0], lastName: w[1] };
  return {
    firstName: w.slice(0, -2).join(" "),
    lastName: w.slice(-2).join(" "),
  };
}

/** Si el nombre es "C.P. SAN FELIPE, 2" deduce calle "SAN FELIPE" y número "2". */
function guessAddress(name: string) {
  const m = name.match(/^C\.?\s?P\.?\s+(.+?)[,\s]+(\d+\s?\w{0,2})$/i);
  return m
    ? { street: m[1].trim(), number: m[2].trim() }
    : { street: "", number: "" };
}

function finish(
  code: string,
  name: string,
  owners: Map<string, ImportedOwner>,
  units: ImportedUnit[],
  ownerAddresses: { addr: string; cp: string }[],
  warnings: string[],
): ImportedCommunity {
  const g = guessAddress(name);
  // Código postal: se busca un propietario que viva en el propio edificio (solo el CSV trae direcciones)
  let postalCode = "";
  if (g.street) {
    const hit = ownerAddresses.find(
      (o) =>
        o.addr.toUpperCase().includes(g.street.toUpperCase()) &&
        /^\d{5}$/.test(o.cp),
    );
    postalCode = hit?.cp ?? "";
  }
  if (!g.street)
    warnings.push("No se pudo deducir la calle del nombre: queda 'Pendiente'.");
  if (!postalCode)
    warnings.push(
      "El fichero no trae el código postal del edificio: queda 00000.",
    );
  warnings.push(
    "El fichero no trae el CIF de la comunidad: se pone uno provisional que debes cambiar.",
  );
  const clean = code.replace(/\D/g, "").padStart(6, "0");
  return {
    code: code.replace(/^0+/, "") || code,
    name,
    cif: `PEND${clean}`, // provisional (único y de 8-12 caracteres)
    street: g.street || "Pendiente",
    number: g.number || "S/N",
    postalCode: postalCode || "00000",
    owners: [...owners.values()],
    units,
    warnings,
  };
}

// ---------- 1) CSV "lista_clientes" ----------
function decode(buf: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true })
      .decode(buf)
      .replace(/^\uFEFF/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  } // los .csv de gestores suelen venir en ANSI
}

function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (const ch of line) {
    if (ch === '"') q = !q;
    else if (ch === sep && !q) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function parseCsvText(text: string): ImportedCommunity {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const sep = lines[0].includes(";") ? ";" : ",";
  const head = splitLine(lines[0], sep).map((h) => h.trim().toLowerCase());
  const idx = (n: string) => head.indexOf(n);
  const need = ["id_persona", "nombre", "nif", "fdenominacion", "coeficiente"];
  if (need.some((n) => idx(n) < 0))
    throw new Error(
      "El CSV no tiene las columnas esperadas (id_persona, Nombre, NIF, Fdenominacion, Coeficiente).",
    );
  const blobCols = [
    "telefonofijo",
    "email",
    "movil",
    "web",
    "fax",
    "bajonombre",
    "bajonif",
    "bajofdenominacion",
  ]
    .map(idx)
    .filter((i) => i >= 0);

  const owners = new Map<string, ImportedOwner>();
  const blobs = new Map<string, string>();
  const units: ImportedUnit[] = [];
  const addresses: { addr: string; cp: string }[] = [];
  let nemp = "";
  let last = "";

  for (const line of lines.slice(1)) {
    const c = splitLine(line, sep).map((x) => x.trim());
    const get = (n: string) => (idx(n) >= 0 ? (c[idx(n)] ?? "") : "");
    if (!nemp) nemp = get("nemp");
    const key = get("id_persona") || last;
    if (!key) continue;
    last = key;
    // las filas de continuación (sin piso) solo aportan teléfonos/e-mails extra
    blobs.set(
      key,
      (blobs.get(key) ?? "") + " " + blobCols.map((i) => c[i] ?? "").join(" "),
    );
    const label = get("fdenominacion");
    if (!label) continue;
    if (!owners.has(key)) {
      const iban = (get("cuenta").match(IBAN_RE)?.[0] ?? "").replace(/\s/g, "");
      owners.set(key, {
        key,
        ...splitName(get("nombre")),
        dni: get("nif").toUpperCase(),
        email: "",
        phone: "",
        iban,
      });
      addresses.push({ addr: get("direccion"), cp: get("cpostal") });
    }
    units.push({
      ...splitUnitLabel(label),
      coefficient: toNumber(get("coeficiente")),
      ownerKey: key,
    });
  }
  for (const [k, o] of owners)
    Object.assign(o, extractContact(blobs.get(k) ?? ""));
  const m = nemp.match(/^(\d+)\.-\s*(.+)$/);
  if (!m)
    throw new Error(
      "No encuentro el código y nombre de la comunidad (columna NEMP).",
    );
  return finish(m[1], m[2].trim(), owners, units, addresses, []);
}

// ---------- 2) Informe "DATOS DE PROPIETARIOS" (PDF / XLS / XLSX), por líneas ----------
// Línea de piso: "000002 1A PEDRO ALONSO MUÑOZ 02515275H 9,550000"
const UNIT_LINE =
  /^(\d{4,6})\s+(\S+)\s+(.+?)(?:\s+((?=[A-Z0-9]*\d)[A-Z0-9]{8,10}))?\s+(\d+,\d+)$/;

function parseReportLines(lines: string[]): ImportedCommunity {
  const owners = new Map<string, ImportedOwner>();
  const blobs = new Map<string, string>();
  const units: ImportedUnit[] = [];
  let code = "";
  let name = "";
  let current = "";

  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) continue;
    const com = line.match(/^(\d{4,6})\.-\s*(.+)$/);
    if (com && !name) {
      code = com[1];
      name = com[2].trim();
      continue;
    }
    if (/^(Total|Pág|DATOS DE|Código|Bloque)/i.test(line)) {
      if (/^Total/i.test(line)) current = "";
      continue;
    }
    const u = line.match(UNIT_LINE);
    if (u) {
      const [, , label, ownerName, nif, coef] = u;
      const key = nif || ownerName; // el mismo propietario con varios pisos se reconoce por su NIF
      if (!owners.has(key))
        owners.set(key, {
          key,
          ...splitName(ownerName),
          dni: (nif ?? "").toUpperCase(),
          email: "",
          phone: "",
          iban: "",
        });
      units.push({
        ...splitUnitLabel(label),
        coefficient: toNumber(coef),
        ownerKey: key,
      });
      current = key;
      continue;
    }
    if (current) blobs.set(current, (blobs.get(current) ?? "") + " " + line); // líneas de teléfono/e-mail del propietario anterior
  }
  for (const [k, o] of owners)
    Object.assign(o, extractContact(blobs.get(k) ?? ""));
  if (!name || !units.length)
    throw new Error(
      "No he reconocido el formato del listado (no encuentro la comunidad o los pisos).",
    );
  return finish(code, name, owners, units, [], []);
}

// ---------- punto de entrada ----------
export async function parseCommunityFile(
  buf: Buffer,
  fileName: string,
): Promise<ImportedCommunity> {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (ext === "csv" || ext === "txt") return parseCsvText(decode(buf));

  if (ext === "pdf") {
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return parseReportLines(text.split("\n"));
  }

  if (ext === "xls" || ext === "xlsx") {
    const wb = XLSX.read(buf, { type: "buffer" }); // SheetJS lee tanto .xls antiguo como .xlsx
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: false,
      defval: "",
    });
    const lines = rows
      .map((r) =>
        r
          .map((c) => String(c).trim())
          .filter(Boolean)
          .join(" "),
      )
      .filter(Boolean);
    // por si alguien guardó la "lista_clientes" como Excel
    if (lines.some((l) => /fdenominacion/i.test(l)))
      return parseCsvText(XLSX.utils.sheet_to_csv(ws, { FS: ";" }));
    return parseReportLines(lines);
  }
  throw new Error("Formato no admitido. Sube un .csv, .pdf, .xls o .xlsx.");
}
