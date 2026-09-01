import { requirePageSession } from "@/lib/require-page-session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function SettingsPage() {
  const session = await requirePageSession();
  if (!session.permissions.includes("settings.manage")) redirect("/dashboard");

  const [categories, locations, departments, lineGroups] = await Promise.all([
    prisma.assetCategory.findMany({ orderBy: { name: "asc" } }),
    prisma.location.findMany({ orderBy: { name: "asc" } }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.lineGroup.findMany({ include: { category: true } }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>

      <Card title="Asset Categories & Completion Evidence Rules">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Evidence Required</th>
              <th className="py-2 pr-3">Required Fields</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.id} className="border-b border-slate-100">
                <td className="py-2 pr-3">{c.code}</td>
                <td className="py-2 pr-3">{c.name}</td>
                <td className="py-2 pr-3">{c.completionEvidenceRequired ? "Yes" : "No"}</td>
                <td className="py-2 pr-3">{c.requiredCompletionFields.join(", ") || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card title="Locations">
          <ul className="text-sm">
            {locations.map((l) => <li key={l.id} className="py-1">{l.name}</li>)}
            {locations.length === 0 && <li className="text-slate-400">No locations configured.</li>}
          </ul>
        </Card>
        <Card title="Departments">
          <ul className="text-sm">
            {departments.map((d) => <li key={d.id} className="py-1">{d.name}</li>)}
            {departments.length === 0 && <li className="text-slate-400">No departments configured.</li>}
          </ul>
        </Card>
      </div>

      <Card title="LINE Group Routing">
        <ul className="text-sm">
          {lineGroups.map((g) => (
            <li key={g.id} className="py-1">{g.category?.name ?? "All categories"}: {g.name} ({g.lineGroupId})</li>
          ))}
          {lineGroups.length === 0 && <li className="text-slate-400">No LINE groups routed yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
