"use client";
// Al abrir una sección, la marca como vista (apaga el círculo y la franja de novedades).
import { useEffect } from "react";
import { markSectionSeen } from "./actions";

export default function SeenTracker({
  section,
}: {
  section: "surveys" | "works";
}) {
  useEffect(() => {
    void markSectionSeen(section);
  }, [section]);
  return null;
}
