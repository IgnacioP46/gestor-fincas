import type { Metadata } from "next";
import ContactForm from "@/components/site/ContactForm";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contacto y presupuesto | ADGES Administración de Fincas Madrid",
  description:
    "Contacta con ADGES en Chamberí (Madrid): 914 463 700 · adges.admf@gmail.com. Pide presupuesto sin compromiso.",
  alternates: { canonical: "/contacto" },
};

export default function Contacto() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-5 lg:px-8">
      <div className="lg:col-span-3">
        <h1 className="text-3xl font-bold text-[#263F47]">Contacto</h1>
        <p className="mb-6 mt-2 text-slate-600">
          Cuéntanos qué necesitas y te respondemos lo antes posible.
        </p>
        <ContactForm />
      </div>
      <aside className="lg:col-span-2">
        <div className="rounded-xl border border-[#CBD0D3] p-6 text-sm leading-relaxed">
          <h2 className="mb-2 text-lg font-semibold text-[#263F47]">Oficina</h2>
          <address className="not-italic">
            {SITE.street}
            <br />
            {SITE.postal} {SITE.district}, {SITE.city}
            <br />
            Tel.{" "}
            <a href={`tel:${SITE.phoneIntl}`} className="font-medium underline">
              {SITE.phone}
            </a>
            <br />
            <a href={`mailto:${SITE.email}`} className="break-all underline">
              {SITE.email}
            </a>
          </address>
          <p className="mt-2 text-slate-600">{SITE.hours}</p>
          <a
            href={SITE.maps}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block rounded-lg bg-[#EECC74] px-4 py-2 font-semibold text-[#263F47]"
          >
            Abrir en Google Maps
          </a>
        </div>
      </aside>
    </div>
  );
}
