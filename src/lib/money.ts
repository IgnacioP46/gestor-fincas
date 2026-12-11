// Importes en céntimos (enteros) para no arrastrar errores de decimales
export const AMOUNT_SRC = String.raw`-?\d{1,3}(?:\.\d{3})+,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2}(?!\d)`;
const DATE_SRC = String.raw`\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})\b|\b(\d{4})-(\d{2})-(\d{2})\b`;

export const amountRe = () => new RegExp(AMOUNT_SRC, "g");

export function formatEUR(cents: number) {
  return (cents / 100).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });
}

export function formatDay(d: Date | null) {
  return d ? d.toLocaleDateString("es-ES", { timeZone: "UTC" }) : "—";
}

// "1.234,56 €" · "1234.56" · "-12,5" · "(45,00)"  ->  céntimos
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/€|EUR|\s/gi, "");
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith("-")) {
    neg = true;
    s = s.slice(1);
  } else if (s.startsWith("+")) s = s.slice(1);
  if (!/^\d[\d.,]*$/.test(s)) return null;

  const lc = s.lastIndexOf(",");
  const ld = s.lastIndexOf(".");
  let n: number;
  if (lc >= 0 && ld >= 0) {
    const dec = lc > ld ? "," : ".";
    const thou = dec === "," ? "." : ",";
    n = Number(s.split(thou).join("").replace(dec, "."));
  } else if (lc >= 0) {
    const i = s.lastIndexOf(",");
    n = Number(s.slice(0, i).replace(/,/g, "") + "." + s.slice(i + 1));
  } else if (ld >= 0) {
    n = /^\d{1,3}(\.\d{3})+$/.test(s)
      ? Number(s.replace(/\./g, ""))
      : Number(s);
  } else n = Number(s);

  if (!Number.isFinite(n)) return null;
  const cents = Math.round(n * 100) * (neg ? -1 : 1);
  return Math.abs(cents) > 2_000_000_000 ? null : cents;
}

function toDate(y: number, m: number, d: number) {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCMonth() === m - 1 ? dt : null;
}

export function findDate(s: string): Date | null {
  const re = new RegExp(DATE_SRC, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const d =
      m[1] !== undefined
        ? toDate(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1])
        : toDate(+m[4], +m[5], +m[6]);
    if (d) return d;
  }
  return null;
}

export function stripDates(s: string) {
  return s.replace(new RegExp(DATE_SRC, "g"), "");
}

export function parseIsoDate(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  return m ? toDate(+m[1], +m[2], +m[3]) : null;
}
