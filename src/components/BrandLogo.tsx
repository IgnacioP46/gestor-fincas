/* eslint-disable @next/next/no-img-element */

// Logo de ADGES sobre un fondo del mismo color que los botones del menú
// (bg-black), para que quede integrado con el resto de la interfaz.
export default function BrandLogo({
  className = "h-14 w-auto",
}: {
  className?: string; // tamaño de la imagen (alto/ancho)
}) {
  return (
    <span className="inline-flex items-center justify-center rounded-xl bg-bg-black px-3 py-1">
      <img
        src="/brand/adges-logo.png"
        alt="ADGES Administración"
        className={className}
      />
    </span>
  );
}
