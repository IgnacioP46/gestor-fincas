// scripts/backup.mjs
// Copias de seguridad cifradas de la base de datos y de storage/ (archivos ya cifrados).
//
// Uso (desde la raíz del proyecto):
//   node scripts/backup.mjs backup                  -> hace la copia y borra las antiguas
//   node scripts/backup.mjs verify  <archivo.enc>   -> comprueba que se puede descifrar sin errores
//   node scripts/backup.mjs decrypt <archivo.enc> <salida>  -> descifra una copia (para restaurar)
//   node scripts/backup.mjs prune                   -> solo borra copias antiguas
//
// Variables en .env: BACKUP_DIR, BACKUP_KEY (64 caracteres hex), BACKUP_DB_CONTAINER, DATABASE_URL
import { spawn } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import {
  createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync,
  statSync, unlinkSync, appendFileSync, openSync, readSync, closeSync,
} from "node:fs";
import { once } from "node:events";
import { Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const MAGIC = Buffer.from("GFBK1"); // marca del formato
const HEADER = MAGIC.length + 12; // marca + IV
const TAG = 16;

// ---------- .env (sin depender de ninguna librería) ----------
export function loadEnv(file = ".env") {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

// ---------- Cifrado AES-256-GCM en streaming ----------
/** Cifra todo lo que salga de `source` en `outFile`: marca + IV + datos + etiqueta de autenticación. */
export async function encryptTo(source, outFile, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const out = createWriteStream(outFile);
  out.write(Buffer.concat([MAGIC, iv]));
  source.on("error", (e) => cipher.destroy(e));
  for await (const chunk of source.pipe(cipher)) {
    if (!out.write(chunk)) await once(out, "drain");
  }
  out.write(cipher.getAuthTag());
  await new Promise((resolve, reject) => { out.on("error", reject); out.end(resolve); });
}

/** Descifra `inFile` hacia `sink`. Falla si el archivo está dañado o la clave no es la correcta. */
export async function decryptTo(inFile, sink, key) {
  const size = statSync(inFile).size;
  if (size < HEADER + TAG + 1) throw new Error("Archivo demasiado pequeño o vacío");
  const fd = openSync(inFile, "r");
  const head = Buffer.alloc(HEADER);
  const tag = Buffer.alloc(TAG);
  try {
    readSync(fd, head, 0, HEADER, 0);
    readSync(fd, tag, 0, TAG, size - TAG);
  } finally {
    closeSync(fd);
  }
  if (!head.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("No es una copia de este sistema");
  const decipher = createDecipheriv("aes-256-gcm", key, head.subarray(MAGIC.length));
  decipher.setAuthTag(tag);
  await pipeline(createReadStream(inFile, { start: HEADER, end: size - TAG - 1 }), decipher, sink);
}

const nullSink = () => new Writable({ write(_c, _e, cb) { cb(); } });

// ---------- Rotación: 7 diarias + 5 semanales + 12 mensuales ----------
const dayKey = (d) => d.toISOString().slice(0, 10);
const monthKey = (d) => d.toISOString().slice(0, 7);
const weekKey = (d) => {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (t.getUTCDay() + 6) % 7; // lunes = 0
  t.setUTCDate(t.getUTCDate() - dow);
  return dayKey(t); // el lunes de esa semana
};

/** Nombres de archivo que se pueden BORRAR. `names`: archivos de un mismo tipo (db o storage). */
export function pruneList(names) {
  const items = names
    .map((n) => {
      const m = n.match(/^(?:db|storage)-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})\./);
      return m ? { n, d: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.d - a.d); // más nuevas primero

  const keep = new Set();
  const take = (keyFn, limit) => {
    const seen = new Set();
    for (const it of items) {
      const k = keyFn(it.d);
      if (seen.has(k)) continue; // ya hay una más nueva de ese día/semana/mes
      if (seen.size >= limit) break;
      seen.add(k);
      keep.add(it.n);
    }
  };
  take(dayKey, 7);
  take(weekKey, 5);
  take(monthKey, 12);
  return items.filter((it) => !keep.has(it.n)).map((it) => it.n);
}

// ---------- Ejecución ----------
function run(cmd, args, opts = {}) {
  const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts });
  let err = "";
  child.stderr.on("data", (d) => (err += d.toString()));
  const done = new Promise((resolve, reject) => {
    child.on("error", (e) => reject(new Error(`No se pudo ejecutar "${cmd}": ${e.message}`)));
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`"${cmd}" terminó con error ${code}: ${err.trim().slice(0, 400)}`))));
  });
  return { stdout: child.stdout, done };
}

function config() {
  loadEnv();
  const dir = process.env.BACKUP_DIR;
  const keyHex = process.env.BACKUP_KEY ?? "";
  if (!dir) throw new Error("Falta BACKUP_DIR en .env (carpeta donde guardar las copias)");
  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) throw new Error("BACKUP_KEY debe tener 64 caracteres hexadecimales");
  mkdirSync(dir, { recursive: true });
  return { dir, key: Buffer.from(keyHex, "hex") };
}

const stamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

async function writeOne(label, source, finished, outFile, key) {
  try {
    await encryptTo(source, outFile, key);
    await finished;
    await decryptTo(outFile, nullSink(), key); // comprobación inmediata: se puede descifrar
    return statSync(outFile).size;
  } catch (e) {
    try { unlinkSync(outFile); } catch {}
    throw new Error(`${label}: ${e.message}`);
  }
}

async function doBackup() {
  const { dir, key } = config();
  const container = process.env.BACKUP_DB_CONTAINER;
  if (!container) throw new Error("Falta BACKUP_DB_CONTAINER en .env (nombre del contenedor de PostgreSQL)");
  const url = new URL(process.env.DATABASE_URL ?? "");
  const user = decodeURIComponent(url.username);
  const db = url.pathname.replace(/^\//, "");
  const s = stamp();

  // 1) Base de datos (formato custom de pg_dump, comprimido)
  const dump = run("docker", ["exec", container, "pg_dump", "-U", user, "-d", db, "-Fc"]);
  const dbFile = path.join(dir, `db-${s}.dump.enc`);
  const dbSize = await writeOne("Base de datos", dump.stdout, dump.done, dbFile, key);

  // 2) Archivos cifrados de storage/
  let stSize = 0;
  if (existsSync("storage")) {
    const tar = run("tar", ["-czf", "-", "storage"]);
    stSize = await writeOne("Archivos", tar.stdout, tar.done, path.join(dir, `storage-${s}.tar.gz.enc`), key);
  }
  doPrune(dir);
  return `OK  db=${(dbSize / 1048576).toFixed(1)} MB  storage=${(stSize / 1048576).toFixed(1)} MB  -> ${dir}`;
}

function doPrune(dir) {
  const files = readdirSync(dir);
  for (const kind of ["db-", "storage-"]) {
    for (const n of pruneList(files.filter((f) => f.startsWith(kind)))) unlinkSync(path.join(dir, n));
  }
}

async function alertByMail(message) {
  try {
    const { default: nodemailer } = await import("nodemailer");
    const port = Number(process.env.SMTP_PORT ?? 587);
    const t = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    const to = process.env.ADMIN_COPY_EMAIL || process.env.SMTP_USER;
    await t.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject: "⚠ Falló la copia de seguridad", text: message });
  } catch {}
}

async function main() {
  const [cmd, a, b] = process.argv.slice(2);
  try {
    if (cmd === "backup") {
      const msg = await doBackup();
      console.log(msg);
      appendFileSync(path.join(config().dir, "backup.log"), `${new Date().toISOString()} ${msg}\n`);
    } else if (cmd === "prune") {
      doPrune(config().dir);
      console.log("Copias antiguas eliminadas");
    } else if (cmd === "verify" && a) {
      await decryptTo(a, nullSink(), config().key);
      console.log("Copia correcta: se puede descifrar sin errores");
    } else if (cmd === "decrypt" && a && b) {
      await decryptTo(a, createWriteStream(b), config().key);
      console.log(`Descifrado en ${b}`);
    } else {
      console.log("Uso: node scripts/backup.mjs backup | prune | verify <archivo> | decrypt <archivo> <salida>");
    }
  } catch (e) {
    const msg = `${new Date().toISOString()} ERROR ${e.message}`;
    console.error(msg);
    try { appendFileSync(path.join(config().dir, "backup.log"), msg + "\n"); } catch {}
    if (cmd === "backup") await alertByMail(msg);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();