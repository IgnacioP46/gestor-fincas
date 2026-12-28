import Link from "next/link";
import { notFound } from "next/navigation";
import {
  FileText,
  Receipt,
  Table2,
  ClipboardCheck,
  Hammer,
  FileSignature,
  Users,
  Undo2,
  Phone,
  Sparkles,
  Mail,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, btnPrimary, btnSecondary } from "@/components/ui";
import { unitLabel } from "@/lib/units";
import { countExpiringContracts } from "@/lib/contracts";
import CommunityForm from "../CommunityForm";
import { updateCommunity, deleteCommunity } from "../actions";
import { setBoard, generateUnits } from "./units/actions";
import { countAbsentToday } from "@/lib/staff";

// Orden de plantas: bajo, local, 1, 2, 3... (lo raro al final)
const floorRank = (f: string) =>
  f === "bajo"
    ? -2
    : f === "local"
      ? -1
      : /^\d+$/.test(f)
        ? parseInt(f, 10)
        : 5000;

export default async function CommunityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const { id } = await params;
  const { error, saved } = await searchParams;

  // Comunidad con sus pisos, propietarios, inquilinos y contadores
  const community = await prisma.community.findUnique({
    where: { id },
    include: {
      units: { include: { owner: true, tenant: true } },
      _count: {
        select: {
          documents: true,
          receipts: true,
          accountSheets: true,
          inspections: true,
          works: true,
          contracts: true,
          employees: true,
          bankReturns: true,
          contacts: true,
        },
      },
    },
  });
  if (!community) notFound();

  // Contratos que vencen en 30 días o menos (o ya vencidos): aviso de la tarjeta
  const expiringContracts = await countExpiringContracts(id);
  const absentToday = await countAbsentToday(id);

  // Pisos ordenados: bajo, local, 1, 2, 3... y por puerta dentro de cada planta
  const units = [...community.units].sort(
    (a, b) =>
      floorRank(a.floor) - floorRank(b.floor) ||
      a.floor.localeCompare(b.floor) ||
      a.door.localeCompare(b.door),
  );

  // Propietarios de esta comunidad (sin repetir) para elegir presidente/vice
  const owners = [
    ...new Map(
      units.filter((u) => u.owner).map((u) => [u.owner!.id, u.owner!]),
    ).values(),
  ];

  // Datos pendientes: propietarios a los que les falta algo (solo se mira si el campo está vacío)
  const missing = {
    email: owners.filter((o) => !o.email).length,
    phone: owners.filter((o) => !o.phone).length,
    dni: owners.filter((o) => !o.dni).length,
    iban: owners.filter((o) => !o.iban).length,
  };
  const hasMissing =
    missing.email + missing.phone + missing.dni + missing.iban > 0;

  const select =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm";

  return (
    <div className="space-y-6">
      <Link
        href="/admin/communities"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Comunidades
      </Link>

      <div>
        <h1 className="break-words text-2xl font-semibold">{community.name}</h1>
        <p className="text-sm text-slate-500">{units.length} pisos</p>
      </div>

      {/* Accesos a los módulos de la comunidad */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href={`/admin/communities/${id}/documents`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <FileText className="text-indigo-500" />
          <div>
            <p className="font-medium">Documentos</p>
            <p className="text-xs text-slate-500">
              {community._count.documents} archivos
            </p>
          </div>
        </Link>
        <Link
          href={`/admin/communities/${id}/receipts`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <Receipt className="text-indigo-500" />
          <div>
            <p className="font-medium">Cuentas (recibos)</p>
            <p className="text-xs text-slate-500">
              {community._count.receipts} recibos
            </p>
          </div>
        </Link>
        <Link
          href={`/admin/communities/${id}/returns`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <Undo2 className="text-indigo-500" />
          <div>
            <p className="font-medium">Devoluciones</p>
            <p className="text-xs text-slate-500">
              {community._count.bankReturns} devoluciones
            </p>
          </div>
        </Link>
        <Link
          href={`/admin/communities/${id}/accounts`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <Table2 className="text-indigo-500" />
          <div>
            <p className="font-medium">Hojas editables</p>
            <p className="text-xs text-slate-500">
              {community._count.accountSheets} tablas
            </p>
          </div>
        </Link>
        <Link
          href={`/admin/inspections/${id}`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <ClipboardCheck className="text-indigo-500" />
          <div>
            <p className="font-medium">Inspecciones</p>
            <p className="text-xs text-slate-500">
              {community._count.inspections} activas
            </p>
          </div>
        </Link>
        <Link
          href={`/admin/works?communityId=${id}`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <Hammer className="text-indigo-500" />
          <div>
            <p className="font-medium">Obras</p>
            <p className="text-xs text-slate-500">
              {community._count.works} obras
            </p>
          </div>
        </Link>
        {/* Contratos: con aviso si alguno vence en un mes o menos */}
        <Link
          href={`/admin/communities/${id}/contracts`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50 ${
            expiringContracts > 0 ? "border-red-300 ring-1 ring-red-200" : ""
          }`}
        >
          <FileSignature
            className={
              expiringContracts > 0 ? "text-red-500" : "text-indigo-500"
            }
          />
          <div>
            <p className="font-medium">Contratos</p>
            <p className="text-xs text-slate-500">
              {community._count.contracts} contratos
            </p>
            {expiringContracts > 0 && (
              <p className="text-xs font-semibold text-red-600">
                ⚠ {expiringContracts} por vencer
              </p>
            )}
          </div>
        </Link>
        <Link
          href={`/admin/communities/${id}/agenda`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <Phone className="text-indigo-500" />
          <div>
            <p className="font-medium">Agenda</p>
            <p className="text-xs text-slate-500">
              {community._count.contacts} contactos
            </p>
          </div>
        </Link>
        <Link
          href={`/admin/ai?communityId=${id}#redactar`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <Sparkles className="text-indigo-500" />
          <div>
            <p className="font-medium">Redactar con IA</p>
            <p className="text-xs text-slate-500">
              Convocatorias, cartas, comunicados
            </p>
          </div>
        </Link>
        <Link
          href={`/admin/communities/${id}/mail`}
          className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
        >
          <Mail className="text-indigo-500" />
          <div>
            <p className="font-medium">Enviar correo</p>
            <p className="text-xs text-slate-500">
              A todos o a algunos vecinos
            </p>
          </div>
        </Link>
      </div>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Cambios guardados.
        </p>
      )}

      {/* Datos pendientes de los propietarios (no son obligatorios, pero conviene completarlos) */}
      {hasMissing && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Datos pendientes de propietarios</p>
          <p className="mt-1">
            {[
              missing.email > 0 && `${missing.email} sin email`,
              missing.phone > 0 && `${missing.phone} sin teléfono`,
              missing.dni > 0 && `${missing.dni} sin DNI`,
              missing.iban > 0 && `${missing.iban} sin IBAN`,
            ]
              .filter(Boolean)
              .join(" · ")}
            . Entra en cada piso para completarlos cuando los tengas.
          </p>
        </section>
      )}

      {/* Personal: con aviso si hay alguien ausente hoy */}
      <Link
        href={`/admin/communities/${id}/staff`}
        className={`${card} flex items-center gap-3 p-4 hover:bg-slate-50`}
      >
        <Users className="text-indigo-500" />
        <div>
          <p className="font-medium">Personal</p>
          <p className="text-xs text-slate-500">
            {community._count.employees} empleados
          </p>
          {absentToday > 0 && (
            <p className="text-xs font-semibold text-amber-600">
              {absentToday} ausente{absentToday > 1 ? "s" : ""} hoy
            </p>
          )}
        </div>
      </Link>

      {/* Datos de la comunidad */}
      <CommunityForm
        action={updateCommunity.bind(null, community.id)}
        defaults={community}
        submitLabel="Guardar cambios"
      />

      {/* Junta: presidente y vicepresidente (solo propietarios de esta comunidad) */}
      <section className={`${card} space-y-4 p-4 sm:p-6`}>
        <h2 className="font-medium">Junta</h2>
        {owners.length === 0 ? (
          <p className="text-sm text-slate-500">
            Añade propietarios a los pisos para poder asignar cargos.
          </p>
        ) : (
          <form
            action={setBoard.bind(null, community.id)}
            className="grid gap-4 sm:grid-cols-2"
          >
            <label className="space-y-1">
              <span className="text-sm">Presidente</span>
              <select
                name="presidentId"
                defaultValue={community.presidentId ?? ""}
                className={select}
              >
                <option value="">Sin asignar</option>
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.firstName} {o.lastName}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-sm">Vicepresidente</span>
              <select
                name="vicePresidentId"
                defaultValue={community.vicePresidentId ?? ""}
                className={select}
              >
                <option value="">Sin asignar</option>
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.firstName} {o.lastName}
                  </option>
                ))}
              </select>
            </label>
            <div className="sm:col-span-2">
              <button className={btnPrimary}>Guardar junta</button>
            </div>
          </form>
        )}
      </section>

      {/* Pisos: alta individual, generador masivo y listado */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-medium">Pisos</h2>
          <Link
            href={`/admin/communities/${community.id}/units/new`}
            className={btnPrimary}
          >
            Nuevo piso
          </Link>
        </div>

        {/* Generador: crea todos los pisos de golpe (plantas x puertas) */}
        <form
          action={generateUnits.bind(null, community.id)}
          className={`${card} grid items-end gap-3 p-4 sm:grid-cols-3`}
        >
          <label className="space-y-1">
            <span className="text-sm">Plantas (separadas por comas)</span>
            <input
              name="floors"
              placeholder="bajo,1,2,3,4"
              className={select}
            />
          </label>
          <label className="space-y-1">
            <span className="text-sm">
              Puertas (opcional, separadas por comas)
            </span>
            <input name="doors" placeholder="A,B,C" className={select} />
          </label>
          <button className={btnSecondary}>Generar pisos</button>
        </form>

        {units.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no hay pisos.</p>
        ) : (
          <div className={`${card} divide-y`}>
            {units.map((u) => (
              <Link
                key={u.id}
                href={`/admin/communities/${community.id}/units/${u.id}`}
                className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-slate-50"
              >
                <div className="min-w-0 space-y-0.5 break-words">
                  <p className="font-medium">{unitLabel(u.floor, u.door)}</p>

                  {/* Propietario con su contacto */}
                  {u.owner ? (
                    <>
                      <p className="text-sm">
                        {u.owner.firstName} {u.owner.lastName}{" "}
                        <span className="text-slate-500">({u.owner.code})</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        <span className={u.owner.email ? "" : "text-amber-600"}>
                          {u.owner.email ?? "Sin correo"}
                        </span>
                        {" · "}
                        <span className={u.owner.phone ? "" : "text-amber-600"}>
                          {u.owner.phone ?? "Sin teléfono"}
                        </span>
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500">Sin propietario</p>
                  )}

                  {/* Inquilino, si lo hay */}
                  {u.tenant && (
                    <div className="pt-1">
                      <p className="text-sm text-slate-700">
                        Inquilino: {u.tenant.firstName} {u.tenant.lastName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {u.tenant.email ?? "Sin correo"} ·{" "}
                        {u.tenant.phone ?? "Sin teléfono"}
                      </p>
                    </div>
                  )}
                </div>
                <span className="shrink-0 text-sm text-slate-500">
                  {u.coefficient.toString()} %
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Zona peligrosa: eliminar la comunidad */}
      <section className={`${card} space-y-2 border-red-200 p-4 sm:p-6`}>
        <h2 className="font-medium text-red-700">Zona peligrosa</h2>
        <p className="text-sm text-slate-600">
          Eliminar la comunidad borra también sus pisos, documentos y cuentas.
          No se puede deshacer.
        </p>
        <form action={deleteCommunity.bind(null, community.id)}>
          <ConfirmButton
            message="¿Eliminar esta comunidad con todos sus pisos y documentos? No se puede deshacer."
            className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            Eliminar comunidad
          </ConfirmButton>
        </form>
      </section>
    </div>
  );
}
