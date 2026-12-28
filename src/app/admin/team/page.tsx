// Equipo de administración: solo para administradores principales.
import { redirect } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, btnSecondary, btnDanger } from "@/components/ui";
import {
  currentAdmin,
  isSuperEmail,
  superAdminEmails,
} from "@/lib/admin-tasks";
import AddAdminForm from "./AddAdminForm";
import {
  createAdmin,
  setAdminStatus,
  resetAdminPassword,
  resetAdminTotp,
  deleteAdmin,
} from "./actions";

const STATUS: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Activo", cls: "bg-green-100 text-green-800" },
  DISABLED: { label: "Desactivado", cls: "bg-slate-200 text-slate-700" },
  PENDING: { label: "Pendiente", cls: "bg-amber-100 text-amber-800" },
};

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdminOrRedirect();
  const me = await currentAdmin();
  if (!me.isSuper) redirect("/admin");
  const sp = await searchParams;

  const [admins, openTasks] = await Promise.all([
    prisma.user.findMany({
      where: { role: "ADMIN" },
      orderBy: { createdAt: "asc" },
      select: { id: true, email: true, status: true, createdAt: true },
    }),
    prisma.adminTask.groupBy({
      by: ["ownerUserId"],
      where: { status: { not: "DONE" } },
      _count: { _all: true },
    }),
  ]);

  // Correos de administradores principales que todavía no tienen cuenta de administrador
  const missing = superAdminEmails().filter(
    (e) => !admins.some((a) => a.email.toLowerCase() === e),
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Equipo de administración</h1>

      {sp.ok && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {sp.ok}
        </p>
      )}
      {sp.error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {sp.error}
        </p>
      )}
      {missing.length > 0 && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Estos administradores principales aún no tienen cuenta:{" "}
          {missing.join(", ")}. Créala abajo con ese mismo correo.
        </p>
      )}

      <section className={`${card} divide-y`}>
        {admins.map((a) => {
          const st = STATUS[a.status] ?? STATUS.PENDING;
          const isSuper = isSuperEmail(a.email);
          const isMe = a.id === me.userId;
          const open =
            openTasks.find((t) => t.ownerUserId === a.id)?._count._all ?? 0;
          const locked = isSuper || isMe; // no se tocan desde aquí

          return (
            <div key={a.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{a.email}</p>
                  <p className="text-xs text-slate-500">
                    Alta: {a.createdAt.toLocaleDateString("es-ES")} · {open}{" "}
                    tarea(s) abiertas
                  </p>
                </div>
                <span className="flex gap-2">
                  {isSuper && (
                    <span className="rounded-full bg-indigo-100 px-2 py-1 text-xs font-medium text-indigo-800">
                      Principal
                    </span>
                  )}
                  {isMe && (
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                      Tú
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-medium ${st.cls}`}
                  >
                    {st.label}
                  </span>
                </span>
              </div>

              {!locked && (
                <div className="flex flex-wrap items-start gap-3">
                  <form action={resetAdminTotp.bind(null, a.id)}>
                    <ConfirmButton
                      message={`¿Quitar la doble verificación de ${a.email}? Tendrá que activarla de nuevo.`}
                      className={btnSecondary}
                    >
                      Quitar doble verificación
                    </ConfirmButton>
                  </form>
                  {a.status === "ACTIVE" ? (
                    <form action={setAdminStatus.bind(null, a.id, "DISABLED")}>
                      <ConfirmButton
                        message={`¿Desactivar la cuenta de ${a.email}? No podrá iniciar sesión.`}
                        className={btnSecondary}
                      >
                        Desactivar
                      </ConfirmButton>
                    </form>
                  ) : (
                    <form action={setAdminStatus.bind(null, a.id, "ACTIVE")}>
                      <button className={btnSecondary}>Reactivar</button>
                    </form>
                  )}

                  <details className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <summary className="cursor-pointer">
                      Cambiar contraseña
                    </summary>
                    <form
                      action={resetAdminPassword.bind(null, a.id)}
                      className="mt-2 flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="password"
                        name="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        placeholder="Nueva (mín. 10)"
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <button className={btnSecondary}>Guardar</button>
                    </form>
                  </details>

                  <form action={deleteAdmin.bind(null, a.id)}>
                    <ConfirmButton
                      message={`¿Eliminar definitivamente a ${a.email}? Se borran también sus tareas.`}
                      className={btnDanger}
                    >
                      Eliminar
                    </ConfirmButton>
                  </form>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <AddAdminForm action={createAdmin} />
    </div>
  );
}
