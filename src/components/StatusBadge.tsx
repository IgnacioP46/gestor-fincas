import { INCIDENT_STATUS_LABELS, INCIDENT_STATUS_STYLES } from "@/lib/labels";

export default function StatusBadge({
  status,
}: {
  status: keyof typeof INCIDENT_STATUS_LABELS;
}) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${INCIDENT_STATUS_STYLES[status]}`}
    >
      {INCIDENT_STATUS_LABELS[status]}
    </span>
  );
}
