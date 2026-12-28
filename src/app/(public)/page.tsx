import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SITE, SERVICES, AREAS, KEYWORDS } from "@/lib/site";
import FaqSection from "@/components/site/FaqSection";

export const metadata: Metadata = {
  title: "Administración de fincas en Madrid (Chamberí) | ADGES",
  description:
    "ADGES, administrador de fincas colegiado en Chamberí (Madrid): administración de comunidades de propietarios, reparaciones, mantenimiento, gestión y representación legal. Presupuesto sin compromiso: 914 463 700.",
  keywords: KEYWORDS,
  alternates: { canonical: "/" },
  openGraph: {
    title: "ADGES Administración de Fincas · Chamberí, Madrid",
    description:
      "Administración de comunidades de propietarios en Madrid con trato familiar y transparencia total.",
    url: "/",
    siteName: SITE.name,
    locale: "es_ES",
    type: "website",
    images: [{ url: SITE.heroImage }],
  },
};

const FEATURES = [
  {
    t: "Trato familiar",
    d: "Empresa familiar: hablas siempre con personas que conocen tu comunidad.",
  },
  {
    t: "Transparencia total",
    d: "Cuentas, actas y documentos accesibles para cada propietario desde su área privada.",
  },
  {
    t: "Gestión rápida",
    d: "Incidencias y consultas atendidas con seguimiento claro hasta su resolución.",
  },
  {
    t: "Asesoría legal",
    d: "Representación y asesoramiento en Propiedad Horizontal, morosidad y conflictos.",
  },
];

export default function Home() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: SITE.name,
    alternateName: ["ADGES", "ADGES Administración"],
    description:
      "Administración de fincas y comunidades de propietarios en Madrid: reparaciones, mantenimiento, gestión y representación legal.",
    url: SITE.url,
    telephone: SITE.phoneIntl,
    email: SITE.email,
    image: `${SITE.url}${SITE.heroImage}`,
    logo: `${SITE.url}${SITE.logo}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: SITE.street,
      postalCode: SITE.postal,
      addressLocality: SITE.city,
      addressRegion: "Madrid",
      addressCountry: "ES",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: SITE.geo.lat,
      longitude: SITE.geo.lng,
    },
    areaServed: AREAS.map((a) => ({ "@type": "Place", name: `${a}, Madrid` })),
    hasMap: SITE.maps,
    knowsAbout: KEYWORDS,
    // Dos tramos al día, de lunes a viernes
    openingHoursSpecification: SITE.openingRanges.map((r) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: r.opens,
      closes: r.closes,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* HERO con imagenFondo */}
      <section className="relative isolate overflow-hidden bg-black text-white">
        <Image
          src={SITE.heroImage}
          alt="Vista de Madrid"
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/70 to-black/40" />
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-32">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-[#EECC74]">
            Chamberí · Madrid
          </p>
          <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
            Administración de fincas en Madrid
          </h1>
          <p className="mt-4 max-w-xl text-lg text-slate-200">
            Hacemos de tu comunidad un hogar. Administrador de fincas colegiado
            en Chamberí: administración de comunidades, reparaciones,
            mantenimiento, gestión y representación legal.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/contacto"
              className="rounded-lg bg-[#EECC74] px-6 py-3 text-center font-semibold text-[#263F47] hover:bg-[#e6c060]"
            >
              Solicitar presupuesto
            </Link>
            <a
              href={`tel:${SITE.phoneIntl}`}
              className="rounded-lg border border-white/50 px-6 py-3 text-center font-semibold hover:bg-white/10"
            >
              Llamar al {SITE.phone}
            </a>
          </div>
        </div>
      </section>

      {/* SOBRE NOSOTROS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-[#263F47] sm:text-3xl">
          Más que administradores, parte de tu vecindad
        </h2>
        <p className="mt-3 max-w-3xl text-slate-600">
          ADGES es una empresa familiar de administración de fincas con{" "}
          {SITE.yearsText} gestionando comunidades de propietarios en Madrid,
          especialmente en Chamberí y barrios colindantes.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.t} className="rounded-xl border border-[#CBD0D3] p-5">
              <h3 className="font-semibold text-[#263F47]">{f.t}</h3>
              <p className="mt-2 text-sm text-slate-600">{f.d}</p>
            </div>
          ))}
        </div>

        {SITE.colegiado && (
          <div className="mt-8 flex flex-col items-start gap-4 rounded-xl border border-[#CBD0D3] p-5 sm:flex-row sm:items-center">
            <Image
              src="/brand/logoAdmin.png"
              alt="Administrador de Fincas Colegiado"
              width={220}
              height={70}
              className="h-14 w-auto"
            />
            <p className="text-sm text-slate-600">
              <strong className="text-[#263F47]">
                Administradores de fincas colegiados.
              </strong>{" "}
              Ejercemos con la garantía de pertenecer al colegio profesional del
              sector.
            </p>
          </div>
        )}
      </section>

      {/* SERVICIOS */}
      <section className="bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-[#263F47] sm:text-3xl">
            Servicios de administración de fincas
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((s) => (
              <article
                key={s.slug}
                className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-[#CBD0D3]"
              >
                <h3 className="font-semibold text-[#263F47]">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.text}</p>
              </article>
            ))}
          </div>
          <Link
            href="/servicios"
            className="mt-6 inline-block font-semibold text-[#263F47] underline decoration-[#EECC74] underline-offset-4"
          >
            Ver todos los servicios
          </Link>
        </div>
      </section>

      {/* ZONAS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-[#263F47] sm:text-3xl">
          Administrador de fincas en Chamberí y toda Madrid
        </h2>
        <p className="mt-3 max-w-3xl text-slate-600">
          Nuestra oficina está en Chamberí y damos servicio en toda la ciudad de
          Madrid, sobre todo en estos barrios y distritos.{" "}
          <Link
            href="/administrador-fincas-chamberi"
            className="font-medium underline decoration-[#EECC74] underline-offset-4"
          >
            Más sobre Chamberí
          </Link>
          .
        </p>
        <ul className="mt-6 flex flex-wrap gap-2">
          {AREAS.map((a) => (
            <li
              key={a}
              className="rounded-full bg-[#263F47]/5 px-4 py-1.5 text-sm text-[#263F47]"
            >
              {a}
            </li>
          ))}
        </ul>
      </section>

      <FaqSection />

      <section className="bg-[#EECC74]">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-10 text-center sm:px-6 md:flex-row md:justify-between md:text-left lg:px-8">
          <p className="text-xl font-semibold text-[#263F47]">
            ¿Quieres que administremos tu comunidad?
          </p>
          <Link
            href="/contacto"
            className="rounded-lg bg-[#263F47] px-6 py-3 font-semibold text-white hover:bg-[#1c2f35]"
          >
            Pídenos presupuesto sin compromiso
          </Link>
        </div>
      </section>
    </>
  );
}
