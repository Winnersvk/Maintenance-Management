import { requirePageSession } from "@/lib/require-page-session";
import { prisma } from "@/lib/prisma";
import { Card, Badge } from "@/components/ui";
import { UserForm } from "@/components/UserForm";
import { redirect } from "next/navigation";
import { ROLE_CODES } from "@/lib/permissions";

export default async function UsersPage() {
  const session = await requirePageSession();
  if (!session.permissions.includes("user.manage")) redirect("/dashboard");

  const users = await prisma.user.findMany({
    include: { userRoles: { include: { role: true } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Users &amp; Permissions</h1>

      <Card title="Add User">
        <UserForm roleCodes={[...ROLE_CODES]} />
      </Card>

      <Card title="All Users">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Roles</th>
              <th className="py-2 pr-3">Active</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-slate-100">
                <td className="py-2 pr-3">{u.name}</td>
                <td className="py-2 pr-3">{u.email}</td>
                <td className="py-2 pr-3">
                  <div className="flex flex-wrap gap-1">
                    {u.userRoles.map((ur) => (
                      <Badge key={ur.role.code} value={ur.role.code} />
                    ))}
                  </div>
                </td>
                <td className="py-2 pr-3">{u.active ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
