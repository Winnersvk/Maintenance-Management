import { requirePageSession } from "@/lib/require-page-session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui";
import { PartForm } from "@/components/PartForm";

export default async function PartsPage() {
  const session = await requirePageSession();
  const [parts, suppliers] = await Promise.all([
    prisma.part.findMany({ orderBy: { partName: "asc" } }),
    prisma.supplier.findMany({ orderBy: { supplierName: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Parts &amp; Suppliers</h1>

      <Card title="Parts Inventory">
        <table className="mb-4 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Code</th>
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Unit Cost</th>
              <th className="py-2 pr-3">Stock</th>
              <th className="py-2 pr-3">Min Stock</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((p) => (
              <tr key={p.id} className={`border-b border-slate-100 ${Number(p.currentStock) <= Number(p.minimumStock) ? "bg-red-50" : ""}`}>
                <td className="py-2 pr-3">{p.partCode}</td>
                <td className="py-2 pr-3">{p.partName}</td>
                <td className="py-2 pr-3">${Number(p.unitCost).toFixed(2)}</td>
                <td className="py-2 pr-3">{Number(p.currentStock)}</td>
                <td className="py-2 pr-3">{Number(p.minimumStock)}</td>
              </tr>
            ))}
            {parts.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-slate-400">No parts yet.</td></tr>}
          </tbody>
        </table>
        {session.permissions.includes("parts.manage") && <PartForm />}
      </Card>

      <Card title="Suppliers">
        <ul className="divide-y divide-slate-100 text-sm">
          {suppliers.map((s) => (
            <li key={s.id} className="flex justify-between py-2">
              <span>{s.supplierName} ({s.supplierCode})</span>
              <span className="text-slate-500">{s.phone ?? s.email ?? "-"}</span>
            </li>
          ))}
          {suppliers.length === 0 && <li className="py-4 text-slate-400">No suppliers yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
