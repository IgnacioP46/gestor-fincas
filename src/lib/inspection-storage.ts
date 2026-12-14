// src/lib/inspection-storage.ts
// Carpeta donde se guardan (cifrados) los documentos de inspecciones.
import path from "path";

export const INSPECTION_DIR = path.join(
  process.cwd(),
  "storage",
  "inspections",
);

// path.basename evita que un nombre manipulado salga de la carpeta
export function inspectionFilePath(storagePath: string) {
  return path.join(INSPECTION_DIR, path.basename(storagePath));
}
