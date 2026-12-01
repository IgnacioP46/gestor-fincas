import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function Dashboard() {
  const session = await auth();
  if (!session) redirect("/login");
  redirect(session.user.role === "ADMIN" ? "/admin" : "/portal");
}
