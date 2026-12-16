"use client";
// Etiqueta "Nueva". Recuerda su valor inicial para que no desaparezca
// justo al marcar la sección como vista mientras el propietario sigue en la pantalla.
import { useState } from "react";

export default function NewBadge({ isNew }: { isNew: boolean }) {
  const [wasNew] = useState(isNew);
  if (!wasNew) return null;
  return (
    <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
      Nueva
    </span>
  );
}
