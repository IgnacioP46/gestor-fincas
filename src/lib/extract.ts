import { extractText, getDocumentProxy } from "unpdf";

// Devuelve "" si no se puede extraer (p. ej. un PDF escaneado, que es solo imagen)
export async function extractFileText(
  buf: Buffer,
  ext: string,
): Promise<string> {
  try {
    if (ext === ".csv") return buf.toString("utf8").replace(/^\uFEFF/, "");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  } catch {
    return "";
  }
}
