// src/lib/totp.ts
// Doble verificación (TOTP, RFC 6238): códigos de 6 cifras que cambian cada 30 s.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";

const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let v = 0;
  let out = "";
  for (const b of buf) {
    v = (v << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHA[(v >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHA[(v << (5 - bits)) & 31];
  return out;
}

function base32Decode(s: string): Buffer {
  const clean = s.replace(/=+$/, "").replace(/\s/g, "").toUpperCase();
  let bits = 0;
  let v = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = ALPHA.indexOf(ch);
    if (i < 0) throw new Error("Secreto no válido");
    v = (v << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((v >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** Secreto nuevo (20 bytes aleatorios en base32). */
export const generateSecret = () => base32Encode(randomBytes(20));

function hotp(key: Buffer, counter: number): string {
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", key).update(b).digest();
  const o = h[h.length - 1] & 15;
  const n =
    ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/**
 * Comprueba un código (admite ±30 s de desfase del reloj).
 * Devuelve el "paso" usado, o null si no vale o ya se usó (paso <= lastStep).
 */
export function verifyTotp(
  secret: string,
  code: string,
  lastStep = 0,
): number | null {
  const clean = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return null;
  const key = base32Decode(secret);
  const step = Math.floor(Date.now() / 30_000);
  for (const d of [-1, 0, 1]) {
    const s = step + d;
    if (s <= lastStep) continue;
    if (timingSafeEqual(Buffer.from(hotp(key, s)), Buffer.from(clean)))
      return s;
  }
  return null;
}

/** Dirección que lee la app del móvil (se muestra como QR). */
export const otpauthUrl = (email: string, secret: string) =>
  `otpauth://totp/${encodeURIComponent(`ADGES:${email}`)}?secret=${secret}&issuer=ADGES&digits=6&period=30`;

// ---- Códigos de emergencia ----
const normalize = (c: string) => c.toLowerCase().replace(/[\s-]/g, "");
export const hashRecovery = (c: string) =>
  createHash("sha256").update(normalize(c)).digest("hex");

/** 8 códigos tipo "a1b2-c3d4": se enseñan una vez y solo se guarda su huella. */
export function newRecoveryCodes() {
  const plain = Array.from({ length: 8 }, () => {
    const h = randomBytes(4).toString("hex");
    return `${h.slice(0, 4)}-${h.slice(4)}`;
  });
  return { plain, hashes: plain.map(hashRecovery) };
}
