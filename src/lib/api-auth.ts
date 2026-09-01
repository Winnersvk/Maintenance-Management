import { getCurrentSession, type SessionTokenPayload } from "@/lib/auth";
import { ApiError } from "@/lib/api-error";
import type { PermissionCode } from "@/lib/permissions";

/**
 * Every API route MUST call this before doing anything else. Permission is
 * never inferred from what the frontend shows -- it is re-checked here
 * (Master Spec section 3: "Permission ต้องตรวจใน Backend ทุกครั้ง").
 */
export async function requireSession(): Promise<SessionTokenPayload> {
  const session = await getCurrentSession();
  if (!session) throw ApiError.unauthorized();
  return session;
}

export async function requirePermission(permission: PermissionCode): Promise<SessionTokenPayload> {
  const session = await requireSession();
  if (!session.permissions.includes(permission)) {
    throw ApiError.forbidden(`Missing permission: ${permission}`);
  }
  return session;
}

export async function requireAnyPermission(permissions: PermissionCode[]): Promise<SessionTokenPayload> {
  const session = await requireSession();
  if (!permissions.some((p) => session.permissions.includes(p))) {
    throw ApiError.forbidden(`Missing one of permissions: ${permissions.join(", ")}`);
  }
  return session;
}
