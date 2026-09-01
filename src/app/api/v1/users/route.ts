import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { recordAudit } from "@/server/services/auditService";

const createSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(8),
  roleCodes: z.array(z.string()).min(1),
});

export async function GET() {
  try {
    await requirePermission("user.manage");
    const users = await prisma.user.findMany({
      include: { userRoles: { include: { role: true } } },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({
      data: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        active: u.active,
        roles: u.userRoles.map((ur) => ur.role.code),
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("user.manage");
    const input = createSchema.parse(await req.json());

    const passwordHash = await hashPassword(input.password);
    const roles = await prisma.role.findMany({ where: { code: { in: input.roleCodes } } });
    if (roles.length !== input.roleCodes.length) {
      throw new Error("One or more role codes are invalid");
    }

    const user = await prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        name: input.name,
        passwordHash,
        userRoles: { create: roles.map((r) => ({ roleId: r.id })) },
      },
    });

    await recordAudit({ entityType: "User", entityId: user.id, action: "CREATE", userId: session.sub, newValue: { email: user.email, roles: input.roleCodes } });

    return NextResponse.json({ data: { id: user.id, email: user.email, name: user.name } }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
