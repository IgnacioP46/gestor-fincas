type Defaults = {
  code?: string;
  name?: string;
  cif?: string;
  street?: string;
  number?: string;
  postalCode?: string;
};

const input = "w-full border rounded-lg px-3 py-2";

export default function CommunityForm({
  action,
  defaults = {},
  submitLabel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  defaults?: Defaults;
  submitLabel: string;
}) {
  return (
    <form
      action={action}
      className="bg-white p-6 rounded-xl shadow grid grid-cols-2 gap-4"
    >
      <label className="space-y-1">
        <span className="text-sm">Código ID</span>
        <input
          name="code"
          defaultValue={defaults.code}
          required
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">CIF/NIF del edificio</span>
        <input
          name="cif"
          defaultValue={defaults.cif}
          required
          className={input}
        />
      </label>
      <label className="space-y-1 col-span-2">
        <span className="text-sm">Nombre de la comunidad</span>
        <input
          name="name"
          defaultValue={defaults.name}
          required
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Calle</span>
        <input
          name="street"
          defaultValue={defaults.street}
          required
          className={input}
        />
      </label>
      <div className="grid grid-cols-2 gap-4">
        <label className="space-y-1">
          <span className="text-sm">Número</span>
          <input
            name="number"
            defaultValue={defaults.number}
            required
            className={input}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">C.P.</span>
          <input
            name="postalCode"
            defaultValue={defaults.postalCode}
            required
            inputMode="numeric"
            maxLength={5}
            className={input}
          />
        </label>
      </div>
      <div className="col-span-2">
        <button className="bg-black text-white rounded-lg px-4 py-2 text-sm">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
