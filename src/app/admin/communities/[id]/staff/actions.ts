"use server";
// Acciones del personal. Todas exigen ser administrador.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { encrypt } from "@/lib/crypto";
import { parseDateInput } from "@/lib/inspections";
import { parseEuros } from "@/lib/work-labels";
import {
  isValidIban,
  normalizeIban,
  prepareFiles,
  removeStored,
  writeFiles,
  type StoredFile,
} from "@/lib/staff";

export type EmployeeFormState = { error?: string };

const schema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "Indica el nombre")
    .max(80, "El nombre es demasiado largo"),
  lastName: z
    .string()
    .trim()
    .min(1, "Indica los apellidos")
    .max(120, "Los apellidos son demasiado largos"),
  position: z.string().trim().max(100, "El puesto es demasiado largo"),
  phones: z.string(),
  emails: z.string(),
  ibans: z.string(),
  schedule: z.string().trim().max(2000, "El horario es demasiado largo"),
  cleaningPlan: z
    .string()
    .trim()
    .max(3000, "El planning de limpieza es demasiado largo"),
  notes: z.string().trim().max(5000, "Las notas son demasiado largas"),
});

// Un valor por línea (también se aceptan comas o punto y coma)
const splitList = (s: string) => [
  ...new Set(
    s
      .split(/[\n;,]+/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];

function refresh(communityId: string, employeeId?: string) {
  revalidatePath(`/admin/communities/${communityId}`);
  revalidatePath(`/admin/communities/${communityId}/staff`);
  if (employeeId)
    revalidatePath(`/admin/communities/${communityId}/staff/${employeeId}`);
}

/** Valida los datos del empleado (crear y editar). Los IBAN salen ya cifrados. */
function parseEmployee(formData: FormData) {
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0].message };

  const phones = splitList(p.data.phones);
  const emails = splitList(p.data.emails).map((e) => e.toLowerCase());
  const ibans = splitList(p.data.ibans).map(normalizeIban);
  if (phones.length > 10 || emails.length > 10 || ibans.length > 10)
    return { error: "Máximo 10 teléfonos, correos o IBAN" };
  if (phones.some((t) => !/^[+()\d\s.-]{6,20}$/.test(t)))
    return { error: "Hay un teléfono con formato no válido" };
  if (emails.some((e) => !z.string().email().max(200).safeParse(e).success))
    return { error: "Hay un correo con formato no válido" };
  if (ibans.some((i) => !isValidIban(i)))
    return {
      error: "Hay un IBAN no válido (revisa que está completo y sin errores)",
    };

  return {
    data: {
      firstName: p.data.firstName,
      lastName: p.data.lastName,
      position: p.data.position || null,
      phones,
      emails,
      ibans: ibans.map((i) => encrypt(i)), // cifrados antes de llegar a la base de datos
      schedule: p.data.schedule || null,
      cleaningPlan: p.data.cleaningPlan || null,
      notes: p.data.notes || null,
    },
  };
}

// ---------- Crear (con documentos opcionales) ----------
export async function createEmployee(
  communityId: string,
  _prev: EmployeeFormState,
  formData: FormData,
): Promise<EmployeeFormState> {
  await requireAdmin();
  const community = await prisma.community.findUnique({
    where: { id: communityId },
    select: { id: true },
  });
  if (!community) return { error: "La comunidad ya no existe" };

  const r = parseEmployee(formData);
  if ("error" in r) return { error: r.error };
  const prep = await prepareFiles(formData); // se validan antes de crear nada
  if ("error" in prep) return { error: prep.error };

  let stored: StoredFile[] = [];
  try {
    stored = await writeFiles(prep.files);
  } catch {
    return { error: "No se pudieron guardar los archivos" };
  }
  let id: string;
  try {
    const e = await prisma.employee.create({
      data: { ...r.data, communityId },
      select: { id: true },
    });
    id = e.id;
    if (stored.length) {
      await prisma.employeeDocument.createMany({
        data: stored.map((s) => ({ ...s, employeeId: id, kind: "GENERAL" })),
      });
    }
  } catch {
    await removeStored(stored);
    return { error: "No se pudo crear el empleado" };
  }
  refresh(communityId);
  redirect(`/admin/communities/${communityId}/staff/${id}?saved=1`);
}

// ---------- Editar ----------
export async function updateEmployee(
  communityId: string,
  employeeId: string,
  _prev: EmployeeFormState,
  formData: FormData,
): Promise<EmployeeFormState> {
  await requireAdmin();
  const exists = await prisma.employee.findFirst({
    where: { id: employeeId, communityId },
    select: { id: true },
  });
  if (!exists) return { error: "El empleado ya no existe" };
  const r = parseEmployee(formData);
  if ("error" in r) return { error: r.error };
  await prisma.employee.update({ where: { id: employeeId }, data: r.data });
  refresh(communityId, employeeId);
  redirect(`/admin/communities/${communityId}/staff/${employeeId}?saved=1`);
}

// ---------- Borrar empleado (y sus archivos del disco) ----------
export async function deleteEmployee(communityId: string, employeeId: string) {
  await requireAdmin();
  const docs = await prisma.employeeDocument.findMany({
    where: { employeeId, employee: { communityId } },
  });
  await prisma.employee.deleteMany({ where: { id: employeeId, communityId } });
  await removeStored(docs);
  refresh(communityId);
  redirect(`/admin/communities/${communityId}/staff`);
}

// ---------- Ausencias ----------
const back = (c: string, e: string) => `/admin/communities/${c}/staff/${e}`;
const failTo = (c: string, e: string, m: string): never =>
  redirect(`${back(c, e)}?error=${encodeURIComponent(m)}`);

async function ownEmployee(communityId: string, employeeId: string) {
  await requireAdmin();
  const e = await prisma.employee.findFirst({
    where: { id: employeeId, communityId },
    select: { id: true },
  });
  if (!e) redirect(`/admin/communities/${communityId}/staff`);
}

export async function addAbsence(
  communityId: string,
  employeeId: string,
  formData: FormData,
) {
  await ownEmployee(communityId, employeeId);
  const fail = (m: string) => failTo(communityId, employeeId, m);

  const type = z
    .enum(["VACATION", "PERSONAL", "SICK"])
    .safeParse(formData.get("type"));
  if (!type.success) return fail("Elige el tipo de ausencia");
  const start = parseDateInput(String(formData.get("startDate") ?? ""));
  if (!start)
    return fail(
      type.data === "SICK"
        ? "Indica la fecha de baja"
        : "Indica la fecha de inicio",
    );
  const end = parseDateInput(String(formData.get("endDate") ?? ""));
  if (type.data !== "SICK" && !end) return fail("Indica la fecha de fin");
  if (end && end < start)
    return fail("La fecha de fin no puede ser anterior a la de inicio");
  const notes = z
    .string()
    .trim()
    .max(500, "La nota es demasiado larga")
    .safeParse(formData.get("notes") ?? "");
  if (!notes.success) return fail(notes.error.issues[0].message);

  // Los partes médicos solo se guardan en bajas
  let prep: {
    files: Awaited<ReturnType<typeof prepareFiles>> extends infer R
      ? R extends { files: infer F }
        ? F
        : never
      : never;
  } = { files: [] };
  if (type.data === "SICK") {
    const p = await prepareFiles(formData);
    if ("error" in p) return fail(p.error);
    prep = { files: p.files };
  }

  let stored: StoredFile[] = [];
  try {
    stored = await writeFiles(prep.files);
    await prisma.employeeAbsence.create({
      data: {
        employeeId,
        type: type.data,
        startDate: start,
        endDate: end,
        notes: notes.data || null,
        documents: {
          create: stored.map((s) => ({ ...s, employeeId, kind: "MEDICAL" })),
        },
      },
    });
  } catch {
    await removeStored(stored);
    return fail("No se pudo guardar la ausencia");
  }
  refresh(communityId, employeeId);
  redirect(`${back(communityId, employeeId)}?saved=1`);
}

/** Dar de alta: pone la fecha de alta a una baja médica abierta. */
export async function setSickEnd(
  communityId: string,
  employeeId: string,
  absenceId: string,
  formData: FormData,
) {
  await ownEmployee(communityId, employeeId);
  const fail = (m: string) => failTo(communityId, employeeId, m);
  const a = await prisma.employeeAbsence.findFirst({
    where: { id: absenceId, employeeId, type: "SICK" },
    select: { startDate: true },
  });
  if (!a) return fail("La baja ya no existe");
  const end = parseDateInput(String(formData.get("endDate") ?? ""));
  if (!end) return fail("Indica la fecha de alta");
  if (end < a.startDate)
    return fail("La fecha de alta no puede ser anterior a la de baja");
  await prisma.employeeAbsence.update({
    where: { id: absenceId },
    data: { endDate: end },
  });
  refresh(communityId, employeeId);
  redirect(`${back(communityId, employeeId)}?saved=1`);
}

export async function deleteAbsence(
  communityId: string,
  employeeId: string,
  absenceId: string,
) {
  await ownEmployee(communityId, employeeId);
  const docs = await prisma.employeeDocument.findMany({
    where: { absenceId, employeeId },
  });
  await prisma.employeeAbsence.deleteMany({
    where: { id: absenceId, employeeId },
  });
  await removeStored(docs);
  refresh(communityId, employeeId);
  redirect(back(communityId, employeeId));
}

// ---------- Documentos ----------
async function addDocs(
  communityId: string,
  employeeId: string,
  formData: FormData,
  kind: "GENERAL" | "MEDICAL",
  absenceId?: string,
) {
  const fail = (m: string) => failTo(communityId, employeeId, m);
  const prep = await prepareFiles(formData);
  if ("error" in prep) return fail(prep.error);
  if (prep.files.length === 0) return fail("Selecciona al menos un archivo");
  let stored: StoredFile[] = [];
  try {
    stored = await writeFiles(prep.files);
    await prisma.employeeDocument.createMany({
      data: stored.map((s) => ({
        ...s,
        employeeId,
        kind,
        absenceId: absenceId ?? null,
      })),
    });
  } catch {
    await removeStored(stored);
    return fail("No se pudieron guardar los archivos");
  }
  refresh(communityId, employeeId);
  redirect(`${back(communityId, employeeId)}?saved=1`);
}

/** Documentación general del empleado (contrato, nóminas, DNI...). */
export async function uploadEmployeeDocs(
  communityId: string,
  employeeId: string,
  formData: FormData,
) {
  await ownEmployee(communityId, employeeId);
  return addDocs(communityId, employeeId, formData, "GENERAL");
}

/** Partes médicos de una baja ya creada. */
export async function uploadAbsenceDocs(
  communityId: string,
  employeeId: string,
  absenceId: string,
  formData: FormData,
) {
  await ownEmployee(communityId, employeeId);
  const a = await prisma.employeeAbsence.findFirst({
    where: { id: absenceId, employeeId, type: "SICK" },
    select: { id: true },
  });
  if (!a) return failTo(communityId, employeeId, "La baja ya no existe");
  return addDocs(communityId, employeeId, formData, "MEDICAL", absenceId);
}

export async function deleteEmployeeDoc(
  communityId: string,
  employeeId: string,
  docId: string,
) {
  await ownEmployee(communityId, employeeId);
  const doc = await prisma.employeeDocument.findFirst({
    where: { id: docId, employeeId },
  });
  if (doc) {
    await prisma.employeeDocument.delete({ where: { id: doc.id } });
    await removeStored([doc]);
  }
  refresh(communityId, employeeId);
  redirect(back(communityId, employeeId));
}

// ---------- Contratos laborales ----------
const contractSchema = z.object({
  kind: z.string().trim().max(100, "El tipo de contrato es demasiado largo"),
  startDate: z.string().trim(),
  endDate: z.string().trim(),
  salary: z.string().trim(),
  period: z.enum(["MONTHLY", "ANNUAL"]),
  payments: z.coerce
    .number()
    .int("Las pagas deben ser un número entero")
    .min(1, "Las pagas deben estar entre 1 y 16")
    .max(16, "Las pagas deben estar entre 1 y 16"),
  gross: z.enum(["GROSS", "NET"]),
  notes: z.string().trim().max(1000, "La nota es demasiado larga"),
});

function parseContractFields(formData: FormData) {
  const p = contractSchema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0].message };

  const start = parseDateInput(p.data.startDate);
  if (!start) return { error: "Indica la fecha de inicio del contrato" };
  const end = parseDateInput(p.data.endDate);
  if (p.data.endDate && !end) return { error: "Fecha de fin no válida" };
  if (end && end < start)
    return { error: "La fecha de fin no puede ser anterior a la de inicio" };
  const money = parseEuros(p.data.salary);
  if ("error" in money) return { error: money.error };

  return {
    data: {
      kind: p.data.kind || null,
      startDate: start,
      endDate: end,
      salaryCents: money.cents,
      salaryPeriod: p.data.period,
      payments: p.data.payments,
      gross: p.data.gross === "GROSS",
      notes: p.data.notes || null,
    },
  };
}

export async function addEmployeeContract(
  communityId: string,
  employeeId: string,
  formData: FormData,
) {
  await ownEmployee(communityId, employeeId);
  const fail = (m: string) => failTo(communityId, employeeId, m);

  const r = parseContractFields(formData);
  if ("error" in r) return fail(r.error ?? "Datos no válidos");
  const prep = await prepareFiles(formData); // se validan antes de crear nada
  if ("error" in prep)
    return fail(prep.error ?? "Error al preparar los archivos");

  let stored: StoredFile[] = [];
  try {
    stored = await writeFiles(prep.files);
    await prisma.employeeContract.create({
      data: {
        ...r.data,
        employeeId,
        documents: {
          create: stored.map((s) => ({ ...s, employeeId, kind: "CONTRACT" })),
        },
      },
    });
  } catch {
    await removeStored(stored);
    return fail("No se pudo guardar el contrato");
  }
  refresh(communityId, employeeId);
  redirect(`${back(communityId, employeeId)}?saved=1`);
}

export async function updateEmployeeContract(
  communityId: string,
  employeeId: string,
  contractId: string,
  formData: FormData,
) {
  await ownEmployee(communityId, employeeId);
  const fail = (m: string) => failTo(communityId, employeeId, m);

  const r = parseContractFields(formData);
  if ("error" in r) return fail(r.error ?? "Datos no válidos");
  const done = await prisma.employeeContract.updateMany({
    where: { id: contractId, employeeId },
    data: r.data,
  });
  if (done.count === 0) return fail("El contrato ya no existe");
  refresh(communityId, employeeId);
  redirect(`${back(communityId, employeeId)}?saved=1`);
}

export async function deleteEmployeeContract(
  communityId: string,
  employeeId: string,
  contractId: string,
) {
  await ownEmployee(communityId, employeeId);
  const docs = await prisma.employeeDocument.findMany({
    where: { contractId, employeeId },
  });
  await prisma.employeeContract.deleteMany({
    where: { id: contractId, employeeId },
  });
  await removeStored(docs); // también del disco
  refresh(communityId, employeeId);
  redirect(back(communityId, employeeId));
}

/** Documentos de un contrato que ya existe. */
export async function uploadEmployeeContractDocs(
  communityId: string,
  employeeId: string,
  contractId: string,
  formData: FormData,
) {
  await ownEmployee(communityId, employeeId);
  const fail = (m: string) => failTo(communityId, employeeId, m);

  const c = await prisma.employeeContract.findFirst({
    where: { id: contractId, employeeId },
    select: { id: true },
  });
  if (!c) return fail("El contrato ya no existe");
  const prep = await prepareFiles(formData);
  if ("error" in prep) return fail(prep.error);
  if (prep.files.length === 0) return fail("Selecciona al menos un archivo");

  let stored: StoredFile[] = [];
  try {
    stored = await writeFiles(prep.files);
    await prisma.employeeDocument.createMany({
      data: stored.map((s) => ({
        ...s,
        employeeId,
        kind: "CONTRACT",
        contractId,
      })),
    });
  } catch {
    await removeStored(stored);
    return fail("No se pudieron guardar los archivos");
  }
  refresh(communityId, employeeId);
  redirect(`${back(communityId, employeeId)}?saved=1`);
}
