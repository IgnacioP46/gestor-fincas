import Link from "next/link";
import { prisma } from "@/lib/prisma";
import RegisterForm from "./RegisterForm";
import { registerOwner } from "./actions";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const { error, done } = await searchParams;

  // Solo datos no personales: nombre y dirección de la comunidad, planta y puerta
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

  const communities = rows.map((c) => ({
    id: c.id,
    label: `${c.name} · ${c.street} ${c.number}`,
    units: c.units.map((u) => ({
      id: u.id,
      label: `Planta ${u.floor} · Puerta ${u.door}`,
    })),
  }));

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm bg-white p-8 rounded-xl shadow space-y-4">
        <h1 className="text-2xl font-semibold">Registro de propietarios</h1>

        {done ? (
          <div className="space-y-3">
            <p className="text-sm text-green-700">
              Solicitud enviada. Tu administrador la revisará y podrás entrar
              cuando la apruebe.
            </p>
            <Link href="/login" className="text-sm underline">
              Ir a acceso
            </Link>
          </div>
        ) : (
          <>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <RegisterForm communities={communities} action={registerOwner} />
            <Link href="/login" className="block text-sm underline">
              Ya tengo cuenta
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
