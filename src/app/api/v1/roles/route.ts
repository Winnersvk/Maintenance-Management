import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requirePermission("user.manage");
    const roles = await prisma.role.findMany({
      include: { rolePermissions: { include: { permission: true } } },
      orderBy: { code: "asc" },
    });
    return NextResponse.json({
      data: roles.map((r) => ({ code: r.code, name: r.name, permissions: r.rolePermissions.map((rp) => rp.permission.code) })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
