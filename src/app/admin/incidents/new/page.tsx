import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { card, input, btnPrimary } from "@/components/ui";
import {
  VISIBILITIES,
  VISIBILITY_LABELS,
  CONFIRMED_STATUSES,
  INCIDENT_STATUS_LABELS,
} from "@/lib/labels";
import { createIncident } from "../actions";

export default async function NewIncidentPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  const communities = await prisma.community.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      units: {
        orderBy: [{ floor: "asc" }, { door: "asc" }],
        select: { id: true, floor: true, door: true },
      },
    },
  });

  return (
    <div className="space-y-4">
      <Link
        href="/admin/incidents"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Averías
      </Link>
      <h1 className="text-2xl font-semibold">Nueva avería</h1>
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      <form
        action={createIncident}
        className={`${card} grid gap-4 p-6 md:grid-cols-2`}
      >
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">Título</span>
          <input
            name="title"
            required
            minLength={3}
            maxLength={120}
            className={input}
          />
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">Ubicación</span>
          <select name="location" required defaultValue="" className={input}>
            <option value="" disabled>
              Elige comunidad y piso o zona común
            </option>
            {communities.map((c) => (
              <optgroup key={c.id} label={c.name}>
                <option value={`common:${c.id}`}>Zona común</option>
                {c.units.map((u) => (
                  <option key={u.id} value={`unit:${u.id}`}>
                    Piso {u.floor}
                    {u.door}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">Descripción</span>
          <textarea
            name="description"
            required
            rows={4}
            maxLength={3000}
            className={input}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Estado</span>
          <select name="status" defaultValue="OPEN" className={input}>
            {CONFIRMED_STATUSES.map((s) => (
              <option key={s} value={s}>
                {INCIDENT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">Quién puede verla</span>
          <select name="visibility" defaultValue="COMMUNITY" className={input}>
            {VISIBILITIES.map((v) => (
              <option key={v} value={v}>
                {VISIBILITY_LABELS[v]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">Fotos o documentos (opcional)</span>
          <input
            name="files"
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            className={input}
          />
        </label>
        <div className="md:col-span-2">
          <button className={btnPrimary}>Crear avería</button>
        </div>
      </form>
    </div>
  );
}
