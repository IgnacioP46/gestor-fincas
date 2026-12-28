import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Política de privacidad | ADGES",
  robots: { index: false },
};

export default function Privacidad() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold text-[#263F47]">
        Política de privacidad
      </h1>
      <p>
        <strong>Responsable:</strong> {SITE.name} ({SITE.email}).
      </p>
      <p>
        <strong>Finalidad:</strong> atender las consultas y solicitudes de
        presupuesto enviadas desde el formulario, y prestar el servicio de
        administración a clientes.
      </p>
      <p>
        <strong>Base legal:</strong> tu consentimiento y, para clientes, la
        ejecución del contrato.
      </p>
      <p>
        <strong>Conservación:</strong> el tiempo necesario para atender la
        solicitud y las obligaciones legales.
      </p>
      <p>
        <strong>Derechos:</strong> acceso, rectificación, supresión, oposición,
        limitación y portabilidad escribiendo a {SITE.email}. También puedes
        reclamar ante la Agencia Española de Protección de Datos (aepd.es).
      </p>
      <p className="text-sm text-slate-500">
        Texto orientativo: debe revisarlo un asesor RGPD antes de publicar.
      </p>
    </div>
  );
}
