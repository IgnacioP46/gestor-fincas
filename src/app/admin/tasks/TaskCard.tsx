// Tarjeta de una tarea del tablero.
import { Flame, Trash2 } from "lucide-react";
import ConfirmButton from "@/components/ConfirmButton";
import { formatDate } from "@/lib/inspections";
import { dayKey, todayKey } from "@/lib/surveys";
import {
  TASK_STATUS,
  TASK_STATUS_SHORT,
  type TaskStatus,
} from "@/lib/admin-tasks";
import { setTaskStatus, toggleUrgent, deleteTask, claimTask } from "./actions";

export type TaskView = {
  id: string;
  title: string;
  status: string;
  urgent: boolean;
  dueDate: Date | null;
};

export default function TaskCard({
  task,
  readOnly,
  canClaim,
}: {
  task: TaskView;
  readOnly: boolean; // tablero de otro administrador: solo lectura
  canClaim: boolean; // administrador principal viendo el tablero de otro
}) {
  const status = task.status as TaskStatus;
  const overdue =
    !!task.dueDate && status !== "DONE" && dayKey(task.dueDate) < todayKey();
  const others = TASK_STATUS.filter((s) => s !== status);

  return (
    <div
      className={`space-y-2 rounded-lg border bg-white p-3 text-sm ${task.urgent ? "border-red-300 ring-1 ring-red-200" : "border-slate-200"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className={`font-medium ${status === "DONE" ? "text-slate-400 line-through" : ""}`}
        >
          {task.urgent && (
            <span className="mr-1 text-xs font-semibold text-red-600">
              URGENTE
            </span>
          )}
          {task.title}
        </p>
        {!readOnly && (
          <span className="flex shrink-0 gap-1">
            <form action={toggleUrgent.bind(null, task.id)}>
              <button
                aria-label="Marcar o quitar urgente"
                title="Urgente"
                className={`rounded p-1 hover:bg-slate-100 ${task.urgent ? "text-red-600" : "text-slate-400"}`}
              >
                <Flame size={16} />
              </button>
            </form>
            <form action={deleteTask.bind(null, task.id)}>
              <ConfirmButton
                message="¿Borrar esta tarea?"
                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={16} />
              </ConfirmButton>
            </form>
          </span>
        )}
      </div>

      {task.dueDate && (
        <p
          className={`text-xs ${overdue ? "font-semibold text-red-600" : "text-slate-500"}`}
        >
          {overdue ? "Vencida el " : "Para el "}
          {formatDate(task.dueDate)}
        </p>
      )}

      {!readOnly && (
        <div className="flex flex-wrap gap-1">
          {others.map((s) => (
            <form key={s} action={setTaskStatus.bind(null, task.id, s)}>
              <button className="rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-50">
                {TASK_STATUS_SHORT[s]}
              </button>
            </form>
          ))}
        </div>
      )}

      {canClaim && (
        <form action={claimTask.bind(null, task.id)}>
          <button className="rounded border border-indigo-200 px-2 py-0.5 text-xs text-indigo-700 hover:bg-indigo-50">
            Asignarme
          </button>
        </form>
      )}
    </div>
  );
}
