"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { SITE } from "@/lib/site";

const LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/servicios", label: "Servicios" },
  { href: "/#tarifas", label: "Tarifas" },
  { href: "/administrador-fincas-chamberi", label: "Chamberí" },
  { href: "/contacto", label: "Contacto" },
];

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="ADGES Administración de Fincas - inicio"
          onClick={() => setOpen(false)}
        >
          <Image
            src={SITE.logo}
            alt="ADGES Administración de Fincas"
            width={160}
            height={80}
            priority
            className="h-12 w-auto sm:h-14"
          />
        </Link>

        <nav
          className="hidden items-center gap-6 md:flex"
          aria-label="Principal"
        >
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-sm font-medium text-slate-200 hover:text-[#EECC74]"
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/login"
            className="rounded-lg bg-[#EECC74] px-4 py-2 text-sm font-semibold text-[#263F47] hover:bg-[#e6c060]"
          >
            Acceso clientes
          </Link>
        </nav>

        <button
          className="rounded-lg p-2 md:hidden"
          onClick={() => setOpen(!open)}
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
        >
          {open ? <X size={26} /> : <Menu size={26} />}
        </button>
      </div>

      {open && (
        <nav
          className="border-t border-white/10 bg-black px-4 py-3 md:hidden"
          aria-label="Móvil"
        >
          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-base font-medium hover:bg-white/10"
              >
                {l.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="mt-1 rounded-lg bg-[#EECC74] px-3 py-3 text-center text-base font-semibold text-[#263F47]"
            >
              Acceso clientes
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
