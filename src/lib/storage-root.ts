// Carpeta base de todos los archivos cifrados.
// Por defecto: <proyecto>/storage. Se puede cambiar con STORAGE_ROOT
// (producción: fuera de OneDrive y del código; pruebas: una carpeta aparte).
import path from "path";

export const STORAGE_ROOT = process.env.STORAGE_ROOT
  ? path.resolve(process.env.STORAGE_ROOT)
  : path.join(process.cwd(), "storage");
