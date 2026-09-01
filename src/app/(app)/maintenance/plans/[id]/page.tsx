import { requirePageSession } from "@/lib/require-page-session";
import { getMaintenancePlanOr404 } from "@/server/services/maintenanceService";
import { Card, Badge } from "@/components/ui";
import { CompletePMForm } from "@/components/CompletePMForm";

export default async function MaintenancePlanPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePageSession();
  const { id } = await params;
  const plan = await getMaintenancePlanOr404(id);
  const isMeterBased = ["MILEAGE", "OPERATING_HOURS", "USAGE_COUNTER"].includes(plan.triggerType);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{plan.name}</h1>
        <p className="text-sm text-slate-500">{plan.asset.assetCode} - {plan.asset.assetName}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Plan Details">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate-500">Trigger</dt>
            <dd>{plan.triggerType}</dd>
            <dt className="text-slate-500">Interval</dt>
            <dd>{plan.intervalValue ? `${plan.intervalValue} ${plan.intervalUnit ?? ""}` : "-"}</dd>
            <dt className="text-slate-500">Next Due</dt>
            <dd>{plan.nextDueAt ? new Date(plan.nextDueAt).toLocaleDateString() : "-"}</dd>
            <dt className="text-slate-500">Last Completed</dt>
            <dd>{plan.lastCompletedAt ? new Date(plan.lastCompletedAt).toLocaleDateString() : "-"}</dd>
            <dt className="text-slate-500">Checklist Required</dt>
            <dd>{plan.checklistRequired ? "Yes" : "No"}</dd>
          </dl>
        </Card>

        {session.permissions.includes("maintenance.perform") && (
          <Card title="Complete This PM">
            <CompletePMForm planId={plan.id} checklistRequired={plan.checklistRequired} isMeterBased={isMeterBased} />
          </Card>
        )}
      </div>

      <Card title="Completion History">
        <ul className="divide-y divide-slate-100 text-sm">
          {plan.records.map((r) => (
            <li key={r.id} className="py-2">
              <div className="flex items-center justify-between">
                <span><Badge value={r.status} /> {new Date(r.performedAt).toLocaleString()}</span>
                <span className="text-slate-500">{r.performedBy?.name ?? "-"}</span>
              </div>
              {r.notes && <p className="mt-1 text-slate-600">{r.notes}</p>}
              {r.items.length > 0 && (
                <ul className="mt-1 list-inside list-disc text-xs text-slate-500">
                  {r.items.map((it) => (
                    <li key={it.id}>{it.itemName}: {it.result}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
          {plan.records.length === 0 && <li className="py-4 text-slate-400">No completions yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
