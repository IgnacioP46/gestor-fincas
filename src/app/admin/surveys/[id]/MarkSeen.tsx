"use client";
// Al abrir la consulta, marca sus respuestas como vistas y apaga el círculo del menú.
import { useEffect } from "react";
import { markSeen } from "../actions";

export default function MarkSeen({ surveyId }: { surveyId: string }) {
  useEffect(() => {
    void markSeen(surveyId);
  }, [surveyId]);
  return null;
}
