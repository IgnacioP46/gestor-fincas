import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import EmployeeForm from "../EmployeeForm";
import { createEmployee } from "../actions";

export default async function NewEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const community = await prisma.community.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!community) notFound();

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}/staff`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Personal
      </Link>
      <h1 className="text-2xl font-semibold">
        Nuevo empleado · {community.name}
      </h1>
      <EmployeeForm
        action={createEmployee.bind(null, id)}
        heading="Datos del empleado"
        submitLabel="Crear empleado"
        withFiles
        defaults={{
          firstName: "",
          lastName: "",
          position: "",
          phones: "",
          emails: "",
          ibans: "",
          schedule: "",
          cleaningPlan: "",
          notes: "",
        }}
      />
    </div>
  );
}
