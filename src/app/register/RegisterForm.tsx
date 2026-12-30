"use client";

import { useState } from "react";

type Community = {
  id: string;
  label: string;
  units: { id: string; label: string }[];
};

const input = "w-full border rounded-lg px-3 py-2";

export default function RegisterForm({
  communities,
  action,
}: {
  communities: Community[];
  action: (formData: FormData) => void | Promise<void>;
}) {
  const [communityId, setCommunityId] = useState("");
  const units = communities.find((c) => c.id === communityId)?.units ?? [];

  return (
    <form action={action} className="space-y-4">
      <input
        name="email"
        type="email"
        placeholder="Correo"
        required
        className={input}
      />
      <input
        name="password"
        type="password"
        placeholder="Contraseña (mínimo 10 caracteres)"
        required
        minLength={10}
        className={input}
      />

      <select
        name="communityId"
        required
        value={communityId}
        onChange={(e) => setCommunityId(e.target.value)}
        className={input}
      >
        <option value="">Elige tu comunidad</option>
        {communities.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </select>

      <select
        name="unitId"
        required
        disabled={!communityId}
        className={input}
        defaultValue=""
      >
        <option value="">
          {communityId ? "Elige tu piso" : "Primero elige la comunidad"}
        </option>
        {units.map((u) => (
          <option key={u.id} value={u.id}>
            {u.label}
          </option>
        ))}
      </select>

      <button className="w-full bg-black text-white rounded-lg py-2">
        Solicitar acceso
      </button>
    </form>
  );
}
