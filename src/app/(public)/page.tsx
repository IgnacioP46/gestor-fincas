import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Users,
  Calculator,
  Scale,
  Check,
  Phone,
  Mail,
  MapPin,
  Clock,
} from "lucide-react";
import { SITE, AREAS, KEYWORDS } from "@/lib/site";
import { ABOUT, HOME_SERVICES, PLANS } from "@/lib/home-content";
import FaqSection from "@/components/site/FaqSection";

export const metadata: Metadata = {
  title: "Administración de fincas en Madrid (Chamberí) | ADGES",
  description:
    "ADGES, administrador de fincas en Chamberí (Madrid): administración de comunidades de propietarios, reparaciones, mantenimiento, gestión y representación legal. Presupuesto sin compromiso: 914 463 700.",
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

const ICONS = { users: Users, calculator: Calculator, scale: Scale };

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
    // Horario real: mañana y tarde, de lunes a viernes
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "11:00",
        closes: "15:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "18:00",
        closes: "20:00",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-black text-white">
        <Image
          src={SITE.heroImage}
          alt="Vista de Madrid"
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-black/55" />
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-32">
          <div className="max-w-2xl rounded-2xl bg-black/40 p-6 ring-1 ring-white/20 backdrop-blur-sm sm:p-10">
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-[#EECC74]">
              ADGES Administración · Chamberí, Madrid
            </p>
            <h1 className="text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
              Administración de fincas en Madrid
            </h1>
            <p className="mt-4 text-xl italic text-[#EECC74]">
              «Hacemos de tu comunidad un hogar»
            </p>
            <p className="mt-3 text-slate-200">
              Administración de comunidades, reparaciones, mantenimiento,
              gestión y representación legal.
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
        </div>
      </section>

      {/* SOBRE NOSOTROS */}
      <section
        id="nosotros"
        className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8"
      >
        <h2 className="text-2xl font-bold text-[#263F47] sm:text-3xl">
          Sobre nosotros
          <span className="mt-2 block h-1 w-16 rounded bg-[#EECC74]" />
        </h2>
        <h3 className="mt-5 text-lg font-semibold text-[#263F47]">
          {ABOUT.title}
        </h3>
        <p className="mt-3 max-w-3xl text-slate-600">{ABOUT.text}</p>
        {SITE.colegiado && (
          <p className="mt-3 inline-block rounded-full bg-[#EECC74]/30 px-4 py-1.5 text-sm font-medium text-[#263F47]">
            Administradores de fincas colegiados
          </p>
        )}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.t} className="rounded-xl border border-[#CBD0D3] p-5">
              <h3 className="font-semibold text-[#263F47]">{f.t}</h3>
              <p className="mt-2 text-sm text-slate-600">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SERVICIOS */}
      <section id="servicios" className="scroll-mt-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-[#263F47] sm:text-3xl">
            Nuestros servicios
            <span className="mt-2 block h-1 w-16 rounded bg-[#EECC74]" />
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {HOME_SERVICES.map((s) => {
              const Icon = ICONS[s.icon];
              return (
                <article
                  key={s.title}
                  className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-[#CBD0D3]"
                >
                  <div className="mb-4 inline-flex rounded-full bg-[#263F47] p-3 text-[#EECC74]">
                    <Icon size={28} strokeWidth={1.5} aria-hidden />
                  </div>
                  <h3 className="font-semibold text-[#263F47]">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{s.desc}</p>
                </article>
              );
            })}
          </div>
          <Link
            href="/servicios"
            className="mt-6 inline-block font-semibold text-[#263F47] underline decoration-[#EECC74] underline-offset-4"
          >
            Ver todos los servicios
          </Link>
        </div>
      </section>

      {/* TARIFAS (sin precios publicados) */}
      <section
        id="tarifas"
        className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8"
      >
        <div className="text-center">
          <h2 className="text-2xl font-bold text-[#263F47] sm:text-3xl">
            Tarifas a la medida de tu comunidad
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">
            Planes adaptados a las necesidades reales de cada comunidad, sin
            sorpresas ni letra pequeña. El importe depende del número de
            viviendas, locales y servicios del edificio.
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PLANS.map((p) => (
            <article
              key={p.name}
              className={`relative flex flex-col rounded-2xl bg-white p-6 ${
                p.featured
                  ? "shadow-lg ring-2 ring-[#EECC74]"
                  : "ring-1 ring-[#CBD0D3]"
              }`}
            >
              {p.featured && (
                <span className="absolute -top-3 left-6 rounded-full bg-[#EECC74] px-3 py-1 text-xs font-bold text-[#263F47]">
                  Recomendado
                </span>
              )}
              <h3 className="text-xl font-bold text-[#263F47]">{p.name}</h3>
              <p className="mt-1 text-sm text-slate-500">
                Presupuesto personalizado
              </p>
              <ul className="mt-5 flex-1 space-y-3">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-slate-700">
                    <Check
                      size={18}
                      className="mt-0.5 shrink-0 text-[#263F47]"
                      aria-hidden
                    />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/contacto"
                className={`mt-6 rounded-lg px-4 py-3 text-center font-semibold ${
                  p.featured
                    ? "bg-[#EECC74] text-[#263F47] hover:bg-[#e6c060]"
                    : "bg-[#263F47] text-white hover:bg-[#1c2f35]"
                }`}
              >
                Pide presupuesto
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* ZONAS */}
      <section className="bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-[#263F47] sm:text-3xl">
            Administrador de fincas en Chamberí y toda Madrid
          </h2>
          <p className="mt-3 max-w-3xl text-slate-600">
            Nuestra oficina está en Chamberí y damos servicio en toda la ciudad
            de Madrid, sobre todo en estos barrios y distritos.{" "}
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
        </div>
      </section>

      <FaqSection />

      {/* CONTACTO */}
      <section id="contacto" className="scroll-mt-20 bg-[#263F47] text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-2 lg:px-8">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">
              Contacta con nosotros
            </h2>
            <p className="mt-3 text-slate-200">
              ¿Quieres que administremos tu comunidad? Pídenos presupuesto sin
              compromiso.
            </p>
            <Link
              href="/contacto"
              className="mt-6 inline-block rounded-lg bg-[#EECC74] px-6 py-3 font-semibold text-[#263F47] hover:bg-[#e6c060]"
            >
              Escríbenos
            </Link>
          </div>
          <ul className="space-y-4 text-slate-100">
            <li className="flex items-start gap-3">
              <MapPin
                className="mt-0.5 shrink-0 text-[#EECC74]"
                size={20}
                aria-hidden
              />
              <span>
                {SITE.street}, {SITE.postal} {SITE.city} ({SITE.district}).{" "}
                <a
                  href={SITE.maps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#EECC74] hover:underline"
                >
                  Cómo llegar
                </a>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Phone
                className="mt-0.5 shrink-0 text-[#EECC74]"
                size={20}
                aria-hidden
              />
              <a
                href={`tel:${SITE.phoneIntl}`}
                className="hover:text-[#EECC74]"
              >
                {SITE.phone}
              </a>
            </li>
            <li className="flex items-start gap-3">
              <Mail
                className="mt-0.5 shrink-0 text-[#EECC74]"
                size={20}
                aria-hidden
              />
              <a
                href={`mailto:${SITE.email}`}
                className="break-all hover:text-[#EECC74]"
              >
                {SITE.email}
              </a>
            </li>
            <li className="flex items-start gap-3">
              <Clock
                className="mt-0.5 shrink-0 text-[#EECC74]"
                size={20}
                aria-hidden
              />
              <span>{SITE.hours}</span>
            </li>
          </ul>
        </div>
      </section>
    </>
  );
}
