import { requirePageSession } from "@/lib/require-page-session";
import { NavShell } from "@/components/NavShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePageSession();
  return <NavShell permissions={session.permissions} email={session.email}>{children}</NavShell>;
}
