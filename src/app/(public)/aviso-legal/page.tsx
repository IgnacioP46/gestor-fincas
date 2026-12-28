import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Aviso legal | ADGES",
  robots: { index: false },
};

export default function AvisoLegal() {
  return (
    <div className="prose mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold text-[#263F47]">Aviso legal</h1>
      <p className="mt-4">
        Titular: {SITE.name}. Domicilio: {SITE.street}, {SITE.postal}{" "}
        {SITE.city}. Email: {SITE.email}. Teléfono: {SITE.phone}.
      </p>
      <p className="mt-4">
        {/* PENDIENTE: razón social, NIF/CIF y datos registrales reales, a completar con tu gestor. */}
        Datos fiscales: pendientes de completar.
      </p>
      <p className="mt-4">
        Los contenidos de esta web tienen carácter informativo. El acceso al
        área de clientes es privado y está reservado a usuarios autorizados.
      </p>
    </div>
  );
}
