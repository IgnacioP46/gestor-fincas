/* eslint-disable @next/next/no-img-element */

// Logos oficiales que se muestran en pequeño al pie de todas las pantallas.
// Para añadir, quitar o cambiar uno, edita esta lista.
const LOGOS = [
  { src: "/brand/logoColegioA.jpg", alt: "Administrador de Fincas Colegiado" },
  {
    src: "/brand/logo_antigo.png",
    alt: "Colegio Profesional de Administradores de Fincas",
  },
  { src: "/brand/logoAdmin.png", alt: "Administradores de Fincas" },
];

export default function BrandFooter() {
  return (
    <footer className="mt-auto flex flex-col items-center gap-3 border-t border-slate-200 bg-white px-4 py-4 text-xs text-slate-500">
      {/* Fila de logos, todos con la misma altura pequeña */}
      <div className="flex flex-wrap items-center justify-center gap-6">
        {LOGOS.map((l) => (
          <img key={l.src} src={l.src} alt={l.alt} className="h-8 w-auto" />
        ))}
      </div>
      <span>© {new Date().getFullYear()} ADGES Administración de Fincas</span>
    </footer>
  );
}
