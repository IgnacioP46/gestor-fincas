import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// Qué puede cargar el navegador. 'unsafe-inline' hace falta para el código que inserta Next.js.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "frame-ancestors 'none'", // nadie puede incrustar la web en otra
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const baseHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  // HSTS: actívalo cuando la web esté en un servidor con HTTPS (FORCE_HTTPS="true" en su .env)
  ...(process.env.FORCE_HTTPS === "true"
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains",
        },
      ]
    : []),
];

// Zonas privadas: nunca deben salir en buscadores
const PRIVATE_AREAS = [
  "admin",
  "portal",
  "account",
  "dashboard",
  "login",
  "register",
  "forgot-password",
  "reset-password",
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // no anunciar que usamos Next.js
  experimental: {
    serverActions: { bodySizeLimit: "25mb" },
  },
  async headers() {
    return [
      { source: "/:path*", headers: baseHeaders },
      // La política de contenido no se aplica a /api (los PDF se muestran en el visor del navegador)
      {
        source: "/((?!api/).*)",
        headers: [{ key: "Content-Security-Policy", value: csp }],
      },
      // Páginas privadas: sin indexar
      ...PRIVATE_AREAS.map((p) => ({
        source: `/${p}/:path*`,
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      })),
    ];
  },
};

export default nextConfig;
