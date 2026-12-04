"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  UserCheck,
  Wrench,
  Sparkles,
} from "lucide-react";

const links = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard, exact: true },
  { href: "/admin/communities", label: "Comunidades", icon: Building2 },
  {
    href: "/admin/incidents",
    label: "Averías",
    icon: Wrench,
    badge: "incidents" as const,
  },
  {
    href: "/admin/requests",
    label: "Solicitudes",
    icon: UserCheck,
    badge: "requests" as const,
  },
  { href: "/admin/ai", label: "Asistente IA", icon: Sparkles },
];

export default function AdminNav({
  pendingRequests,
  pendingIncidents,
}: {
  pendingRequests: number;
  pendingIncidents: number;
}) {
  const pathname = usePathname();
  const counts = { requests: pendingRequests, incidents: pendingIncidents };

  return (
    <nav className="flex gap-1 overflow-x-auto p-3 md:flex-col md:overflow-visible">
      {links.map(({ href, label, icon: Icon, exact, badge }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        const n = badge ? counts[badge] : 0;
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
              active
                ? "bg-indigo-600 text-white"
                : "text-slate-100 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <Icon size={18} />
            <span className="flex-1">{label}</span>
            {n > 0 && (
              <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-semibold text-slate-900">
                {n}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
