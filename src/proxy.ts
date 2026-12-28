// src/proxy.ts
// Barrera previa + renovación de la sesión: cada petición la renueva (caduca tras la inactividad).
import { NextResponse } from "next/server";
import { auth } from "@/auth";

const PRIVATE = ["/admin", "/portal", "/account", "/dashboard", "/api"];
// Rutas de /api con su propia protección o que deben ser accesibles
const OPEN_API = ["/api/auth", "/api/cron"]; // /api/cron usa CRON_SECRET

const startsWithAny = (path: string, list: string[]) =>
  list.some((p) => path === p || path.startsWith(p + "/"));

export default auth((req) => {
  const { pathname } = req.nextUrl;

  if (!startsWithAny(pathname, PRIVATE)) return NextResponse.next();
  if (startsWithAny(pathname, OPEN_API)) return NextResponse.next();

  // req.auth es la sesión ya comprobada (usuario activo y sesión vigente)
  if (req.auth) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return new NextResponse("No autorizado", { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
});

export const config = {
  // No se ejecuta en archivos estáticos de Next ni en imágenes
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js)$).*)",
  ],
};
