// src/lib/inspection-storage.ts
// Carpeta donde se guardan (cifrados) los documentos de inspecciones.
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";

export const INSPECTION_DIR = path.join(STORAGE_ROOT, "inspections");

// path.basename evita que un nombre manipulado salga de la carpeta
export function inspectionFilePath(storagePath: string) {
  return path.join(INSPECTION_DIR, path.basename(storagePath));
}
