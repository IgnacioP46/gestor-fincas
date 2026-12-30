import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";

export const STORAGE_DIR = path.join(STORAGE_ROOT, "documents");

// storagePath es siempre un nombre generado por nosotros (uuid.ext)
export function filePathFor(storagePath: string) {
  return path.join(STORAGE_DIR, path.basename(storagePath));
}

export const INCIDENT_DIR = path.join(STORAGE_ROOT, "incidents");

export function incidentFilePath(storagePath: string) {
  return path.join(INCIDENT_DIR, path.basename(storagePath));
}

export const RECEIPT_DIR = path.join(STORAGE_ROOT, "receipts");

export function receiptFilePath(storagePath: string) {
  return path.join(RECEIPT_DIR, path.basename(storagePath));
}
