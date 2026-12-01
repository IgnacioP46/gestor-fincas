import { auth, signOut } from "@/auth";
import { redirect } from "next/navigation";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between px-6 py-3 border-b bg-white">
        <span className="font-semibold">Portal del vecino</span>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button className="text-sm underline">
            Salir ({session.user.email})
          </button>
        </form>
      </header>
      <div className="p-6">{children}</div>
    </div>
  );
}
