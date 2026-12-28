import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Administrador de fincas en Chamberí (Madrid) | ADGES",
  description:
    "Administrador de fincas en Chamberí con oficina en Calle de Nicasio Gallego. Administración de comunidades en Almagro, Trafalgar, Arapiles, Gaztambide, Ríos Rosas y Vallehermoso.",
  alternates: { canonical: "/administrador-fincas-chamberi" },
};

const BARRIOS = [
  "Almagro",
  "Trafalgar",
  "Arapiles",
  "Gaztambide",
  "Ríos Rosas",
  "Vallehermoso",
];

export default function Chamberi() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-[#263F47]">
        Administrador de fincas en Chamberí
      </h1>
      <p className="mt-4 text-slate-600">
        ADGES Administración de Fincas tiene su oficina en el corazón de
        Chamberí, en {SITE.street}, {SITE.postal} Madrid. Esa cercanía nos
        permite atender de forma rápida a las comunidades del distrito: visitas
        a los edificios, juntas de propietarios, coordinación de reparaciones y
        seguimiento de inspecciones como la ITE.
      </p>
      <h2 className="mt-8 text-xl font-semibold text-[#263F47]">
        Barrios de Chamberí donde trabajamos
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {BARRIOS.map((b) => (
          <li
            key={b}
            className="rounded-full bg-[#263F47]/5 px-4 py-1.5 text-sm text-[#263F47]"
          >
            {b}
          </li>
        ))}
      </ul>
      <h2 className="mt-8 text-xl font-semibold text-[#263F47]">
        Y también en los distritos colindantes
      </h2>
      <p className="mt-3 text-slate-600">
        Administramos comunidades en Centro, Salamanca, Chamartín, Tetuán,
        Moncloa-Aravaca, Retiro y Arganzuela, y en el resto de Madrid capital.
      </p>
      <h2 className="mt-8 text-xl font-semibold text-[#263F47]">
        Qué incluye nuestro servicio
      </h2>
      <p className="mt-3 text-slate-600">
        Administración y contabilidad de la comunidad, juntas y actas, gestión
        de recibos, mantenimiento, reparaciones, representación legal y un área
        privada donde cada propietario consulta sus cuentas y documentos.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/contacto"
          className="rounded-lg bg-[#263F47] px-6 py-3 text-center font-semibold text-white hover:bg-[#1c2f35]"
        >
          Solicitar presupuesto
        </Link>
        <a
          href={SITE.maps}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg border border-[#263F47] px-6 py-3 text-center font-semibold text-[#263F47]"
        >
          Ver en Google Maps
        </a>
      </div>
    </div>
  );
}
