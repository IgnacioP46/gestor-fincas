import type { Metadata } from "next";
import Link from "next/link";
import { SERVICES } from "@/lib/site";

export const metadata: Metadata = {
  title: "Servicios de administración de fincas en Madrid | ADGES",
  description:
    "Administración de comunidades, reparaciones, mantenimiento, gestión contable y representación legal en Chamberí y toda Madrid.",
  alternates: { canonical: "/servicios" },
};

export default function Servicios() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-[#263F47]">
        Servicios de administración de fincas
      </h1>
      <p className="mt-3 text-slate-600">
        Todo lo que tu comunidad necesita, en un solo equipo.
      </p>
      <div className="mt-8 space-y-4">
        {SERVICES.map((s) => (
          <section
            key={s.slug}
            id={s.slug}
            className="rounded-xl border border-[#CBD0D3] p-6"
          >
            <h2 className="text-xl font-semibold text-[#263F47]">{s.title}</h2>
            <p className="mt-2 text-slate-600">{s.text}</p>
          </section>
        ))}
      </div>
      <Link
        href="/contacto"
        className="mt-8 inline-block rounded-lg bg-[#263F47] px-6 py-3 font-semibold text-white hover:bg-[#1c2f35]"
      >
        Solicitar presupuesto
      </Link>
    </div>
  );
}
