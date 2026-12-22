// Ficha del empleado: datos, contratos laborales, ausencias y documentación cifrada.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import ConfirmButton from "@/components/ConfirmButton";
import {
  card,
  input,
  btnPrimary,
  btnSecondary,
  btnDanger,
} from "@/components/ui";
import { centsToInput } from "@/lib/work-labels";
import { formatDate, toDateInput } from "@/lib/inspections";
import { todayKey } from "@/lib/surveys";
import { contractStatus } from "@/lib/contracts";
import {
  ABSENCE_LABELS,
  daysInYear,
  formatIban,
  salarySummary,
  statusToday,
  type AbsenceType,
} from "@/lib/staff";
import EmployeeForm from "../EmployeeForm";
import {
  updateEmployee,
  deleteEmployee,
  addAbsence,
  setSickEnd,
  deleteAbsence,
  uploadEmployeeDocs,
  uploadAbsenceDocs,
  deleteEmployeeDoc,
  addEmployeeContract,
  updateEmployeeContract,
  deleteEmployeeContract,
  uploadEmployeeContractDocs,
} from "../actions";

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx";

// Campos del contrato laboral: los usan el alta y la edición
type ContractDefaults = {
  kind: string;
  startDate: string;
  endDate: string;
  salary: string;
  period: string;
  payments: number;
  gross: boolean;
  notes: string;
};
const EMPTY_CONTRACT: ContractDefaults = {
  kind: "",
  startDate: "",
  endDate: "",
  salary: "",
  period: "MONTHLY",
  payments: 12,
  gross: true,
  notes: "",
};

function ContractFields({ d = EMPTY_CONTRACT }: { d?: ContractDefaults }) {
  return (
    <>
      <label className="space-y-1">
        <span className="text-xs text-slate-500">Tipo de contrato</span>
        <input
          name="kind"
          list="contract-kinds"
          defaultValue={d.kind}
          maxLength={100}
          placeholder="Indefinido, temporal..."
          className={input}
        />
        <datalist id="contract-kinds">
          <option value="Indefinido" />
          <option value="Temporal" />
          <option value="Obra o servicio" />
          <option value="Fijo discontinuo" />
        </datalist>
      </label>
      <label className="space-y-1">
        <span className="text-xs text-slate-500">Fecha de inicio</span>
        <input
          type="date"
          name="startDate"
          defaultValue={d.startDate}
          required
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-xs text-slate-500">
          Fecha de fin (vacío = indefinido)
        </span>
        <input
          type="date"
          name="endDate"
          defaultValue={d.endDate}
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-xs text-slate-500">Sueldo (€)</span>
        <input
          name="salary"
          defaultValue={d.salary}
          inputMode="decimal"
          placeholder="1400,00"
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-xs text-slate-500">Periodo</span>
        <select name="period" defaultValue={d.period} className={input}>
          <option value="MONTHLY">Al mes</option>
          <option value="ANNUAL">Al año</option>
        </select>
      </label>
      <label className="space-y-1">
        <span className="text-xs text-slate-500">Bruto / neto</span>
        <select
          name="gross"
          defaultValue={d.gross ? "GROSS" : "NET"}
          className={input}
        >
          <option value="GROSS">Bruto</option>
          <option value="NET">Neto</option>
        </select>
      </label>
      <label className="space-y-1">
        <span className="text-xs text-slate-500">Número de pagas</span>
        <input
          type="number"
          name="payments"
          defaultValue={d.payments}
          min={1}
          max={16}
          className={input}
        />
      </label>
      <label className="space-y-1 sm:col-span-2">
        <span className="text-xs text-slate-500">Notas del contrato</span>
        <input
          name="notes"
          defaultValue={d.notes}
          maxLength={1000}
          className={input}
        />
      </label>
    </>
  );
}

export default async function EmployeePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; employeeId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id, employeeId } = await params;
  const sp = await searchParams;

  const emp = await prisma.employee.findFirst({
    where: { id: employeeId, communityId: id },
    include: {
      community: { select: { name: true } },
      contracts: {
        orderBy: { startDate: "desc" },
        include: { documents: { orderBy: { createdAt: "desc" } } },
      },
      absences: {
        orderBy: { startDate: "desc" },
        include: { documents: { orderBy: { createdAt: "desc" } } },
      },
      // documentación general: sin partes médicos ni documentos de contrato
      documents: {
        where: { absenceId: null, contractId: null },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!emp) notFound();

  // IBAN descifrados solo para esta ficha (administradores)
  const ibanText = emp.ibans
    .map((x) => {
      try {
        return formatIban(decrypt(x));
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .join("\n");

  const st = statusToday(emp.absences);
  const badge = st
    ? ABSENCE_LABELS[st]
    : { label: "En activo", cls: "bg-green-100 text-green-800" };

  // Resumen del año en curso (días naturales)
  const year = Number(todayKey().slice(0, 4));
  const totals: Record<AbsenceType, number> = {
    VACATION: 0,
    PERSONAL: 0,
    SICK: 0,
  };
  for (const a of emp.absences)
    totals[a.type as AbsenceType] += daysInYear(a.startDate, a.endDate, year);

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}/staff`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Personal
      </Link>
      {sp.error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {sp.error}
        </p>
      )}
      {sp.saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Guardado.
        </p>
      )}

      {/* Resumen */}
      <div className={`${card} space-y-2 p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">
              {emp.firstName} {emp.lastName}
            </h1>
            <p className="text-sm text-slate-500">
              {emp.position ?? "Sin puesto indicado"} · {emp.community.name}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${badge.cls}`}
          >
            {badge.label}
          </span>
        </div>
        <p className="text-sm text-slate-700">
          {year}: <b>{totals.VACATION}</b> días de vacaciones ·{" "}
          <b>{totals.PERSONAL}</b> de asuntos propios · <b>{totals.SICK}</b> de
          baja
          <span className="text-xs text-slate-400"> (días naturales)</span>
        </p>
      </div>

      {/* Datos */}
      <EmployeeForm
        action={updateEmployee.bind(null, id, emp.id)}
        heading="Datos del empleado"
        submitLabel="Guardar cambios"
        defaults={{
          firstName: emp.firstName,
          lastName: emp.lastName,
          position: emp.position ?? "",
          phones: emp.phones.join("\n"),
          emails: emp.emails.join("\n"),
          ibans: ibanText,
          schedule: emp.schedule ?? "",
          cleaningPlan: emp.cleaningPlan ?? "",
          notes: emp.notes ?? "",
        }}
      />

      {/* Contratos laborales */}
      <section className={`${card} space-y-4 p-6`}>
        <h2 className="font-medium">Contratos laborales</h2>

        <form
          action={addEmployeeContract.bind(null, id, emp.id)}
          className="grid items-end gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-4"
        >
          <ContractFields />
          <label className="space-y-1 sm:col-span-3">
            <span className="text-xs text-slate-500">
              Documentación del contrato (opcional, se guarda cifrada)
            </span>
            <input
              type="file"
              name="files"
              multiple
              accept={ACCEPT}
              className="block text-sm"
            />
          </label>
          <button className={btnPrimary}>Añadir contrato</button>
        </form>

        {emp.contracts.length === 0 ? (
          <p className="text-sm text-slate-500">Sin contratos registrados.</p>
        ) : (
          <ul className="space-y-3">
            {emp.contracts.map((c, i) => {
              const cs = contractStatus(c.endDate);
              const current = i === 0; // el más reciente
              return (
                <li
                  key={c.id}
                  className={`space-y-2 rounded-lg border p-4 text-sm ${current && cs.alert ? "border-red-300 ring-1 ring-red-200" : "border-slate-200"}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {c.kind ?? "Contrato"}{" "}
                        {current && (
                          <span className="ml-1 text-xs font-normal text-slate-400">
                            (el más reciente)
                          </span>
                        )}
                      </p>
                      <p className="text-slate-600">
                        {formatDate(c.startDate)} →{" "}
                        {c.endDate ? formatDate(c.endDate) : "indefinido"}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${cs.cls}`}
                    >
                      {cs.label}
                    </span>
                  </div>
                  <p>
                    <b>{salarySummary(c)}</b>
                  </p>
                  {c.notes && <p className="text-slate-600">{c.notes}</p>}

                  {/* Documentos del contrato */}
                  <div className="space-y-1 rounded-lg bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-600">
                      Documentos (cifrados)
                    </p>
                    {c.documents.length === 0 && (
                      <p className="text-xs text-slate-500">Sin documentos.</p>
                    )}
                    {c.documents.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-3"
                      >
                        <a
                          href={`/api/staff/${emp.id}/files/${d.id}`}
                          target="_blank"
                          className="truncate underline"
                        >
                          {d.originalName}
                        </a>
                        <form
                          action={deleteEmployeeDoc.bind(
                            null,
                            id,
                            emp.id,
                            d.id,
                          )}
                        >
                          <ConfirmButton
                            message={`¿Borrar "${d.originalName}"?`}
                            className="text-red-700 underline"
                          >
                            Borrar
                          </ConfirmButton>
                        </form>
                      </div>
                    ))}
                    <form
                      action={uploadEmployeeContractDocs.bind(
                        null,
                        id,
                        emp.id,
                        c.id,
                      )}
                      className="flex flex-wrap items-center gap-2 pt-1"
                    >
                      <input
                        type="file"
                        name="files"
                        multiple
                        required
                        accept={ACCEPT}
                        className="text-xs"
                      />
                      <button className={btnSecondary}>Subir</button>
                    </form>
                  </div>

                  {/* Editar y borrar */}
                  <div className="flex flex-wrap items-start gap-3">
                    <details className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2">
                      <summary className="cursor-pointer">
                        Editar contrato
                      </summary>
                      <form
                        action={updateEmployeeContract.bind(
                          null,
                          id,
                          emp.id,
                          c.id,
                        )}
                        className="mt-3 grid items-end gap-3 sm:grid-cols-4"
                      >
                        <ContractFields
                          d={{
                            kind: c.kind ?? "",
                            startDate: toDateInput(c.startDate),
                            endDate: toDateInput(c.endDate),
                            salary: centsToInput(c.salaryCents),
                            period: c.salaryPeriod,
                            payments: c.payments,
                            gross: c.gross,
                            notes: c.notes ?? "",
                          }}
                        />
                        <button className={btnPrimary}>Guardar</button>
                      </form>
                    </details>
                    <form
                      action={deleteEmployeeContract.bind(
                        null,
                        id,
                        emp.id,
                        c.id,
                      )}
                    >
                      <ConfirmButton
                        message="¿Borrar este contrato y sus documentos?"
                        className="text-red-700 underline"
                      >
                        Borrar contrato
                      </ConfirmButton>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Ausencias */}
      <section className={`${card} space-y-4 p-6`}>
        <h2 className="font-medium">Vacaciones, asuntos propios y bajas</h2>

        <form
          action={addAbsence.bind(null, id, emp.id)}
          className="grid items-end gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-4"
        >
          <label className="space-y-1">
            <span className="text-xs text-slate-500">Tipo</span>
            <select name="type" defaultValue="VACATION" className={input}>
              <option value="VACATION">Vacaciones</option>
              <option value="PERSONAL">Asuntos propios</option>
              <option value="SICK">Baja médica</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-500">
              Desde (fecha de baja)
            </span>
            <input type="date" name="startDate" required className={input} />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-slate-500">
              Hasta (fecha de alta)
            </span>
            <input type="date" name="endDate" className={input} />
          </label>
          <label className="space-y-1 sm:col-span-4">
            <span className="text-xs text-slate-500">Nota (opcional)</span>
            <input name="notes" maxLength={500} className={input} />
          </label>
          <label className="space-y-1 sm:col-span-3">
            <span className="text-xs text-slate-500">
              Parte médico (solo bajas, se guarda cifrado)
            </span>
            <input
              type="file"
              name="files"
              multiple
              accept={ACCEPT}
              className="block text-sm"
            />
          </label>
          <button className={btnPrimary}>Añadir</button>
          <p className="text-xs text-slate-500 sm:col-span-4">
            En vacaciones y asuntos propios la fecha final es obligatoria. En
            una baja puedes dejarla vacía mientras siga de baja y dar el alta
            después.
          </p>
        </form>

        {emp.absences.length === 0 ? (
          <p className="text-sm text-slate-500">Sin ausencias registradas.</p>
        ) : (
          <ul className="divide-y text-sm">
            {emp.absences.map((a) => {
              const t = ABSENCE_LABELS[a.type as AbsenceType];
              const open = a.type === "SICK" && !a.endDate;
              const days = daysInYear(
                a.startDate,
                a.endDate,
                a.startDate.getUTCFullYear(),
              );
              return (
                <li key={a.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p>
                      <span
                        className={`mr-2 rounded-full px-2 py-0.5 text-xs font-medium ${t.cls}`}
                      >
                        {t.label}
                      </span>
                      {formatDate(a.startDate)} →{" "}
                      {a.endDate ? (
                        formatDate(a.endDate)
                      ) : (
                        <b className="text-red-700">sigue de baja</b>
                      )}
                      {a.endDate &&
                        a.startDate.getUTCFullYear() ===
                          a.endDate.getUTCFullYear() && (
                          <span className="text-slate-400"> · {days} días</span>
                        )}
                    </p>
                    <form action={deleteAbsence.bind(null, id, emp.id, a.id)}>
                      <ConfirmButton
                        message="¿Borrar esta ausencia y sus documentos?"
                        className="text-red-700 underline"
                      >
                        Borrar
                      </ConfirmButton>
                    </form>
                  </div>
                  {a.notes && <p className="text-slate-600">{a.notes}</p>}

                  {open && (
                    <form
                      action={setSickEnd.bind(null, id, emp.id, a.id)}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="text-xs text-slate-500">
                        Dar de alta el día:
                      </span>
                      <input
                        type="date"
                        name="endDate"
                        required
                        className="rounded-lg border border-slate-300 px-2 py-1 text-sm"
                      />
                      <button className={btnSecondary}>Dar de alta</button>
                    </form>
                  )}

                  {/* Partes médicos de la baja */}
                  {a.type === "SICK" && (
                    <div className="space-y-1 rounded-lg bg-red-50/50 p-3">
                      <p className="text-xs font-medium text-slate-600">
                        Partes médicos (cifrados)
                      </p>
                      {a.documents.length === 0 && (
                        <p className="text-xs text-slate-500">
                          Sin documentos.
                        </p>
                      )}
                      {a.documents.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-3"
                        >
                          <a
                            href={`/api/staff/${emp.id}/files/${d.id}`}
                            target="_blank"
                            className="truncate underline"
                          >
                            {d.originalName}
                          </a>
                          <form
                            action={deleteEmployeeDoc.bind(
                              null,
                              id,
                              emp.id,
                              d.id,
                            )}
                          >
                            <ConfirmButton
                              message={`¿Borrar "${d.originalName}"?`}
                              className="text-red-700 underline"
                            >
                              Borrar
                            </ConfirmButton>
                          </form>
                        </div>
                      ))}
                      <form
                        action={uploadAbsenceDocs.bind(null, id, emp.id, a.id)}
                        className="flex flex-wrap items-center gap-2 pt-1"
                      >
                        <input
                          type="file"
                          name="files"
                          multiple
                          required
                          accept={ACCEPT}
                          className="text-xs"
                        />
                        <button className={btnSecondary}>Subir</button>
                      </form>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Documentación general */}
      <section className={`${card} space-y-3 p-6`}>
        <h2 className="font-medium">Documentación del empleado (cifrada)</h2>
        {emp.documents.length === 0 && (
          <p className="text-sm text-slate-500">Sin documentos.</p>
        )}
        <ul className="divide-y text-sm">
          {emp.documents.map((d) => (
            <li
              key={d.id}
              className="flex items-center justify-between gap-3 py-2"
            >
              <a
                href={`/api/staff/${emp.id}/files/${d.id}`}
                target="_blank"
                className="truncate underline"
              >
                {d.originalName}
              </a>
              <span className="flex shrink-0 items-center gap-3 text-slate-500">
                {d.createdAt.toLocaleDateString("es-ES")}
                <form action={deleteEmployeeDoc.bind(null, id, emp.id, d.id)}>
                  <ConfirmButton
                    message={`¿Borrar "${d.originalName}"?`}
                    className="text-red-700 underline"
                  >
                    Borrar
                  </ConfirmButton>
                </form>
              </span>
            </li>
          ))}
        </ul>
        <form
          action={uploadEmployeeDocs.bind(null, id, emp.id)}
          className="flex flex-wrap items-center gap-3"
        >
          <input
            type="file"
            name="files"
            multiple
            required
            accept={ACCEPT}
            className="text-sm"
          />
          <button className={btnPrimary}>Subir</button>
        </form>
      </section>

      <form action={deleteEmployee.bind(null, id, emp.id)}>
        <ConfirmButton
          message="¿Eliminar este empleado con sus contratos, ausencias y documentos? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar empleado
        </ConfirmButton>
      </form>
    </div>
  );
}
