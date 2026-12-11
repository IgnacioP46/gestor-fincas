import path from "path";

export const STORAGE_DIR = path.join(process.cwd(), "storage", "documents");

// storagePath es siempre un nombre generado por nosotros (uuid.ext)
export function filePathFor(storagePath: string) {
  return path.join(STORAGE_DIR, path.basename(storagePath));
}

export const INCIDENT_DIR = path.join(process.cwd(), "storage", "incidents");

export function incidentFilePath(storagePath: string) {
  return path.join(INCIDENT_DIR, path.basename(storagePath));
}

export const RECEIPT_DIR = path.join(process.cwd(), "storage", "receipts");

export function receiptFilePath(storagePath: string) {
  return path.join(RECEIPT_DIR, path.basename(storagePath));
}
