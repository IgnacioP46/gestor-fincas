import { FileText } from "lucide-react";

type File = { id: string; originalName: string; mimeType: string };

export default function AttachmentList({
  incidentId,
  files,
}: {
  incidentId: string;
  files: File[];
}) {
  if (files.length === 0)
    return <p className="text-sm text-slate-500">Sin archivos adjuntos.</p>;

  return (
    <div className="flex flex-wrap gap-3">
      {files.map((f) => {
        const href = `/api/incidents/${incidentId}/files/${f.id}`;
        return f.mimeType.startsWith("image/") ? (
          <a key={f.id} href={href} target="_blank" title={f.originalName}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={href}
              alt={f.originalName}
              className="h-24 w-24 rounded-lg border border-slate-200 object-cover"
            />
          </a>
        ) : (
          <a
            key={f.id}
            href={href}
            target="_blank"
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 p-2 text-center text-xs text-slate-700 hover:bg-slate-50"
          >
            <FileText size={22} />
            <span className="line-clamp-2 break-all">{f.originalName}</span>
          </a>
        );
      })}
    </div>
  );
}
