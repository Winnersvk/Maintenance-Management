import { redirect } from "next/navigation";
import { getCurrentSession, type SessionTokenPayload } from "@/lib/auth";

/** Server Component guard: redirects to /login when there's no valid session cookie. */
export async function requirePageSession(): Promise<SessionTokenPayload> {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  return session;
}
