import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { card } from "@/components/ui";
import BrandLogo from "@/components/BrandLogo";
import BrandFooter from "@/components/BrandFooter";
import RegisterForm from "./RegisterForm";
import { registerOwner } from "./actions";

export default async function RegisterPage({
  searchParams,
}: {
  // error: mensaje de validación · done: la solicitud se envió bien
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const { error, done } = await searchParams;

  // Página PÚBLICA: solo cargamos datos no personales
  // (nombre y dirección de la comunidad, planta y puerta de cada piso).
  const rows = await prisma.community.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      street: true,
      number: true,
      units: {
        orderBy: [{ floor: "asc" }, { door: "asc" }],
        select: { id: true, floor: true, door: true },
      },
    },
  });

  // Se adapta al formato que espera el formulario (etiquetas ya legibles)
  const communities = rows.map((c) => ({
    id: c.id,
    label: `${c.name} · ${c.street} ${c.number}`,
    units: c.units.map((u) => ({
      id: u.id,
      label: `Planta ${u.floor} · Puerta ${u.door}`,
    })),
  }));

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex flex-1 items-center justify-center p-4">
        <div className={`${card} w-full max-w-sm space-y-4 p-8`}>
          {/* Logo y título */}
          <div className="text-center">
            {/* Logo sobre fondo negro para que se lean las letras */}
            <span className="mb-3 inline-block rounded-lg bg-black px-4 py-2">
              <BrandLogo className="h-20 w-auto" />
            </span>
            <p className="text-sm text-slate-500">Solicita tu acceso</p>
          </div>

          {done ? (
            // Mensaje tras enviar la solicitud (queda pendiente de aprobación)
            <div className="space-y-3">
              <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
                Solicitud enviada. Tu administrador la revisará y podrás entrar
                cuando la apruebe.
              </p>
              <Link
                href="/login"
                className="text-sm text-indigo-600 hover:underline"
              >
                Ir a acceso
              </Link>
            </div>
          ) : (
            <>
              {/* Error de validación (correo repetido, contraseña débil...) */}
              {error && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}

              {/* Formulario: correo, contraseña y desplegables comunidad/piso */}
              <RegisterForm communities={communities} action={registerOwner} />
              <p className="text-xs text-slate-500">
                La contraseña debe tener al menos 10 caracteres, con letras y
                números.
              </p>

              <Link
                href="/login"
                className="block text-center text-sm text-indigo-600 hover:underline"
              >
                Ya tengo cuenta
              </Link>
            </>
          )}
        </div>
      </main>
      <BrandFooter />
    </div>
  );
}
