// Tarjeta de una tarea del tablero compartido.
import { Flame, Lock, Trash2 } from "lucide-react";
import ConfirmButton from "@/components/ConfirmButton";
import { formatDate } from "@/lib/inspections";
import { dayKey, todayKey } from "@/lib/surveys";
import {
  adminLabel,
  TASK_STATUS,
  TASK_STATUS_SHORT,
  type TaskStatus,
} from "@/lib/admin-tasks";
import {
  setTaskStatus,
  toggleUrgent,
  togglePrivate,
  deleteTask,
  claimTask,
  assignTask,
} from "./actions";

export type TaskView = {
  id: string;
  title: string;
  status: string;
  urgent: boolean;
  isPrivate: boolean;
  dueDate: Date | null;
  createdBy: string | null;
  ownerUserId: string;
};

export default function TaskCard({
  task,
  meId,
  admins,
}: {
  task: TaskView;
  meId: string;
  admins: { id: string; label: string }[]; // administradores activos
}) {
  const status = task.status as TaskStatus;
  const mine = task.ownerUserId === meId;
  const overdue =
    !!task.dueDate && status !== "DONE" && dayKey(task.dueDate) < todayKey();
  const others = TASK_STATUS.filter((s) => s !== status);
  const author = task.createdBy ? adminLabel(task.createdBy) : null;

  return (
    <div
      className={`min-w-0 space-y-2 rounded-lg border bg-white p-3 text-sm ${task.urgent ? "border-red-300 ring-1 ring-red-200" : "border-slate-200"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className={`min-w-0 flex-1 break-words font-medium ${status === "DONE" ? "text-slate-400 line-through" : ""}`}
        >
          {task.urgent && (
            <span className="mr-1 text-xs font-semibold text-red-600">
              URGENTE
            </span>
          )}
          {task.title}
        </p>
        <span className="flex shrink-0 gap-0.5">
          <form action={toggleUrgent.bind(null, task.id)}>
            <button
              aria-label="Marcar o quitar urgente"
              title="Urgente"
              className={`rounded p-1 hover:bg-slate-100 ${task.urgent ? "text-red-600" : "text-slate-400"}`}
            >
              <Flame size={16} />
            </button>
          </form>
          {mine && (
            <form action={togglePrivate.bind(null, task.id)}>
              <button
                aria-label="Privada"
                title={
                  task.isPrivate
                    ? "Privada: solo tú y los principales. Pulsa para compartir"
                    : "Compartida. Pulsa para hacerla privada"
                }
                className={`rounded p-1 hover:bg-slate-100 ${task.isPrivate ? "text-indigo-600" : "text-slate-400"}`}
              >
                <Lock size={16} />
              </button>
            </form>
          )}
          <form action={deleteTask.bind(null, task.id)}>
            <ConfirmButton
              message={
                mine
                  ? "¿Borrar esta tarea?"
                  : "Esta tarea es de otro administrador. ¿Borrarla? Se le avisará."
              }
              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 size={16} />
            </ConfirmButton>
          </form>
        </span>
      </div>

      <p className="break-words text-xs text-slate-500">
        {task.isPrivate && "🔒 Privada · "}
        {task.dueDate && (
          <span className={overdue ? "font-semibold text-red-600" : ""}>
            {overdue ? "Vencida el " : "Para el "}
            {formatDate(task.dueDate)} ·{" "}
          </span>
        )}
        {author && `Creada por ${author}`}
      </p>

      <div className="flex flex-wrap gap-1">
        {others.map((s) => (
          <form key={s} action={setTaskStatus.bind(null, task.id, s)}>
            <button className="rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-50">
              {TASK_STATUS_SHORT[s]}
            </button>
          </form>
        ))}
      </div>

      {/* Coger o pasar la tarea */}
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {!mine && (
          <form action={claimTask.bind(null, task.id)}>
            <button className="rounded border border-indigo-200 px-2 py-0.5 text-xs text-indigo-700 hover:bg-indigo-50">
              Asignarme
            </button>
          </form>
        )}
        <form
          action={assignTask.bind(null, task.id)}
          className="flex min-w-0 max-w-full flex-1 items-center gap-1"
        >
          <select
            name="to"
            required
            defaultValue=""
            className="min-w-0 flex-1 rounded border border-slate-200 px-1 py-0.5 text-xs"
          >
            <option value="" disabled>
              Pasar a…
            </option>
            {admins
              .filter((a) => a.id !== task.ownerUserId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
          </select>
          <button className="shrink-0 rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-50">
            Pasar
          </button>
        </form>
      </div>
    </div>
  );
}
