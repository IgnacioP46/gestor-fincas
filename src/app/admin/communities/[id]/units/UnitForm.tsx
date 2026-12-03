export type UnitDefaults = Partial<
  Record<
    | "floor"
    | "door"
    | "coefficient"
    | "ownerId"
    | "firstName"
    | "lastName"
    | "dni"
    | "email"
    | "phone"
    | "iban"
    | "tenantFirstName"
    | "tenantLastName"
    | "tenantDni"
    | "tenantEmail"
    | "tenantPhone",
    string
  >
>;

const input = "w-full border rounded-lg px-3 py-2";

function Field({
  label,
  name,
  d,
  required,
  className = "",
}: {
  label: string;
  name: keyof UnitDefaults;
  d: UnitDefaults;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`space-y-1 ${className}`}>
      <span className="text-sm">{label}</span>
      <input
        name={name}
        defaultValue={d[name] ?? ""}
        required={required}
        className={input}
      />
    </label>
  );
}

export default function UnitForm({
  action,
  defaults = {},
  submitLabel,
  owners = [],
}: {
  action: (formData: FormData) => void | Promise<void>;
  defaults?: UnitDefaults;
  submitLabel: string;
  owners?: { id: string; label: string }[];
}) {
  return (
    <form action={action} className="bg-white p-6 rounded-xl shadow space-y-6">
      <fieldset className="grid grid-cols-3 gap-4">
        <legend className="font-medium mb-2">Piso</legend>
        <Field label="Planta" name="floor" d={defaults} required />
        <Field label="Puerta" name="door" d={defaults} required />
        <Field
          label="Coeficiente (%)"
          name="coefficient"
          d={defaults}
          required
        />
      </fieldset>

      <fieldset className="grid grid-cols-2 gap-4">
        <legend className="font-medium mb-2">Propietario</legend>
        <label className="space-y-1 col-span-2">
          <span className="text-sm">
            Elige un propietario existente (si ya tiene otro piso) o crea uno
            nuevo. Si eliges uno distinto del actual, los datos de abajo se
            ignoran.
          </span>
          <select
            name="ownerId"
            defaultValue={defaults.ownerId ?? ""}
            className={input}
          >
            <option value="">+ Propietario nuevo (rellenar datos)</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <Field label="Nombre" name="firstName" d={defaults} />
        <Field label="Apellidos" name="lastName" d={defaults} />
        <Field label="DNI" name="dni" d={defaults} />
        <Field label="Teléfono" name="phone" d={defaults} />
        <Field label="Email" name="email" d={defaults} />
        <Field label="IBAN" name="iban" d={defaults} />
      </fieldset>

      <fieldset className="grid grid-cols-2 gap-4">
        <legend className="font-medium mb-2">
          Inquilino (dejar vacío si no hay)
        </legend>
        <Field label="Nombre" name="tenantFirstName" d={defaults} />
        <Field label="Apellidos" name="tenantLastName" d={defaults} />
        <Field label="DNI" name="tenantDni" d={defaults} />
        <Field label="Teléfono" name="tenantPhone" d={defaults} />
        <Field
          label="Email"
          name="tenantEmail"
          d={defaults}
          className="col-span-2"
        />
      </fieldset>

      <button className="bg-black text-white rounded-lg px-4 py-2 text-sm">
        {submitLabel}
      </button>
    </form>
  );
}
