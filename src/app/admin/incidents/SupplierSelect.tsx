// Desplegable de proveedor para las averías (solo se usa en pantallas de administración).
import { input } from "@/components/ui";

export type SupplierOption = { id: string; name: string; activity: string; linked: boolean };

export default function SupplierSelect({
  suppliers,
  defaultValue,
}: {
  suppliers: SupplierOption[];
  defaultValue?: string | null;
}) {
  const linked = suppliers.filter((s) => s.linked); // vinculados a la comunidad de la avería
  const others = suppliers.filter((s) => !s.linked);
  return (
    <label className="space-y-1 md:col-span-2">
      <span className="text-sm">Proveedor que la lleva (solo lo ve la administración)</span>
      <select name="supplierId" defaultValue={defaultValue ?? ""} className={input}>
        <option value="">— Sin asignar —</option>
        {linked.length > 0 && (
          <optgroup label="Vinculados a esta comunidad">
            {linked.map((s) => (
              <option key={s.id} value={s.id}>{s.name} · {s.activity}</option>
            ))}
          </optgroup>
        )}
        <optgroup label="Otros proveedores">
          {others.map((s) => (
            <option key={s.id} value={s.id}>{s.name} · {s.activity}</option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}