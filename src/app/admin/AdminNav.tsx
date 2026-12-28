"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Receipt,
  Truck,
  Wrench,
  Hammer,
  UserCheck,
  ClipboardCheck,
  MessageSquareText,
  Users,
  Sparkles,
  Contact,
  ShieldCheck,
  Hourglass,
} from "lucide-react";

// Entradas del menú. "badge" indica qué contador mostrar (si lo hay).
// "superOnly": solo la ven los administradores principales.
const links = [
  {
    href: "/admin",
    label: "Panel",
    icon: LayoutDashboard,
    exact: true,
    badge: "panel" as const,
  },
  { href: "/admin/communities", label: "Comunidades", icon: Building2 },
  { href: "/admin/receipts", label: "Cuentas", icon: Receipt },
  {
    href: "/admin/incidents",
    label: "Averías",
    icon: Wrench,
    badge: "incidents" as const,
  },
  {
    href: "/admin/works",
    label: "Obras",
    icon: Hammer,
    badge: "works" as const,
  },
  {
    href: "/admin/inspections",
    label: "Inspecciones",
    icon: ClipboardCheck,
    badge: "inspections" as const,
  },
  {
    href: "/admin/surveys",
    label: "Consultas",
    icon: MessageSquareText,
    badge: "surveys" as const,
  },
  {
    href: "/admin/requests",
    label: "Solicitudes",
    icon: UserCheck,
    badge: "requests" as const,
  },
  { href: "/admin/suppliers", label: "Proveedores", icon: Truck },
  { href: "/admin/agenda", label: "Agenda", icon: Contact },
  { href: "/admin/ai", label: "Asistente IA", icon: Sparkles },
  { href: "/admin/team", label: "Equipo", icon: Users, superOnly: true },
  {
    href: "/admin/retention",
    label: "Caducidades",
    icon: Hourglass,
    superOnly: true,
  },
  {
    href: "/admin/audit",
    label: "Seguridad",
    icon: ShieldCheck,
    superOnly: true,
  },
];

// Círculo con número
const circle =
  "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold";

export default function AdminNav({
  pendingRequests,
  pendingIncidents,
  urgentInspections = 0, // inspecciones en franja de aviso sin correo enviado
  works = { urgent: 0, pending: 0, review: 0 }, // obras sin finalizar por color
  surveyResponses = 0, // respuestas de consultas que aún no has visto
  isSuper = false, // administrador principal
  teamNotifications = 0, // avisos del equipo sin leer
}: {
  pendingRequests: number;
  pendingIncidents: number;
  urgentInspections?: number;
  works?: { urgent: number; pending: number; review: number };
  surveyResponses?: number;
  isSuper?: boolean;
  teamNotifications?: number;
}) {
  const pathname = usePathname();

  // Círculos de cada entrada: [{ n, clase de color }]
  const badges: Record<string, { n: number; cls: string }[]> = {
    panel: [{ n: teamNotifications, cls: "bg-indigo-400 text-white" }], // avisos del equipo
    requests: [{ n: pendingRequests, cls: "bg-amber-400 text-slate-900" }],
    incidents: [{ n: pendingIncidents, cls: "bg-amber-400 text-slate-900" }],
    inspections: [{ n: urgentInspections, cls: "bg-amber-400 text-slate-900" }],
    works: [
      { n: works.urgent, cls: "bg-red-500 text-white" }, // urgentes (rojo)
      { n: works.pending, cls: "bg-amber-400 text-slate-900" }, // pendientes (color de siempre)
      { n: works.review, cls: "bg-purple-500 text-white" }, // con problemas (morado)
    ],
    surveys: [{ n: surveyResponses, cls: "bg-red-500 text-white" }], // respuestas nuevas
  };

  // "Cuentas" también debe verse activa dentro de /admin/communities/<id>/receipts
  const isActive = (href: string, exact?: boolean) =>
    exact
      ? pathname === href
      : pathname.startsWith(href) ||
        (href === "/admin/receipts" &&
          /\/communities\/[^/]+\/receipts/.test(pathname));

  return (
    <nav className="flex gap-1 overflow-x-auto p-3 md:min-h-0 md:flex-1 md:flex-col md:overflow-y-auto md:overflow-x-hidden">
      {links
        .filter((l) => !l.superOnly || isSuper)
        .map(({ href, label, icon: Icon, exact, badge }) => {
          const shown = badge ? badges[badge].filter((b) => b.n > 0) : [];
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive(href, exact)
                  ? "bg-indigo-600 text-white"
                  : "text-slate-100 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              <span className="flex items-center gap-1">
                {shown.map((b) => (
                  <span key={b.cls} className={`${circle} ${b.cls}`}>
                    {b.n}
                  </span>
                ))}
              </span>
            </Link>
          );
        })}
    </nav>
  );
}
