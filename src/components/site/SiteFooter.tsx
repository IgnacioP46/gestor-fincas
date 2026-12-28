import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="bg-black text-slate-200">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <Image
            src={SITE.logo}
            alt="ADGES Administración de Fincas"
            width={160}
            height={80}
            className="h-16 w-auto"
          />
          <p className="mt-3 text-sm text-slate-300">
            Hacemos de tu comunidad un hogar.
          </p>
        </div>
        <div className="text-sm">
          <h2 className="mb-2 font-semibold text-white">Contacto</h2>
          <address className="not-italic leading-relaxed">
            {SITE.street}
            <br />
            {SITE.postal} {SITE.district}, {SITE.city}
            <br />
            <a href={`tel:${SITE.phoneIntl}`} className="hover:text-[#EECC74]">
              {SITE.phone}
            </a>
            <br />
            <a
              href={`mailto:${SITE.email}`}
              className="break-all hover:text-[#EECC74]"
            >
              {SITE.email}
            </a>
          </address>
          <a
            href={SITE.maps}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-[#EECC74] hover:underline"
          >
            Cómo llegar (Google Maps)
          </a>
        </div>
        <div className="text-sm">
          <h2 className="mb-2 font-semibold text-white">Información</h2>
          <ul className="space-y-1">
            <li>
              <Link href="/servicios" className="hover:text-[#EECC74]">
                Servicios
              </Link>
            </li>
            <li>
              <Link
                href="/administrador-fincas-chamberi"
                className="hover:text-[#EECC74]"
              >
                Administrador de fincas en Chamberí
              </Link>
            </li>
            <li>
              <Link href="/contacto" className="hover:text-[#EECC74]">
                Contacto
              </Link>
            </li>
            <li>
              <Link href="/aviso-legal" className="hover:text-[#EECC74]">
                Aviso legal
              </Link>
            </li>
            <li>
              <Link href="/privacidad" className="hover:text-[#EECC74]">
                Política de privacidad
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-[#EECC74]">
                Acceso clientes
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} {SITE.name}. Todos los derechos reservados.
      </div>
    </footer>
  );
}
