import crypto from "crypto";

function getKey() {
  const k = process.env.ENCRYPTION_KEY;
  if (!k) throw new Error("Falta ENCRYPTION_KEY en .env");
  const buf = Buffer.from(k, "base64");
  if (buf.length !== 32)
    throw new Error("ENCRYPTION_KEY debe ser de 32 bytes en base64");
  return buf;
}

export function encrypt(text: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, enc].map((b) => b.toString("base64")).join(".");
}

export function decrypt(payload: string) {
  const [iv, tag, enc] = payload
    .split(".")
    .map((p) => Buffer.from(p, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString(
    "utf8",
  );
}
