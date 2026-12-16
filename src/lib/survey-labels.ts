// src/lib/survey-labels.ts
// Constantes y tipos de consultas que se pueden usar también en componentes de cliente.

export type QuestionType = "SINGLE" | "MULTIPLE" | "TEXT" | "RATING";

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE: "Elegir una opción",
  MULTIPLE: "Elegir varias opciones",
  TEXT: "Texto libre",
  RATING: "Valoración de 1 a 5",
};

export type QuestionDraft = {
  text: string;
  type: QuestionType;
  required: boolean;
  options: string[];
};

export const MAX_QUESTIONS = 30;
export const MAX_OPTIONS = 20;

export type SurveyState = "SCHEDULED" | "OPEN" | "CLOSED";

export const SURVEY_STATE_LABELS: Record<
  SurveyState,
  { label: string; cls: string }
> = {
  SCHEDULED: { label: "Programada", cls: "bg-blue-100 text-blue-800" },
  OPEN: { label: "Abierta", cls: "bg-green-100 text-green-800" },
  CLOSED: { label: "Cerrada", cls: "bg-slate-200 text-slate-700" },
};
