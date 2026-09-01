"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost, apiPatch, apiUpload, ApiClientError } from "@/lib/api-client";
import { Badge, Card } from "@/components/ui";

const STATUS_OPTIONS = [
  "REPORTED",
  "ASSIGNED",
  "INSPECTION",
  "WAITING_APPROVAL",
  "WAITING_PARTS",
  "WAITING_VENDOR",
  "ON_HOLD",
  "REPAIRING",
  "TESTING",
  "COMPLETED",
  "REOPENED",
  "CANCELLED",
];

const ATTACHMENT_TYPES = ["PROBLEM", "INSPECTION", "DAMAGED_PART", "REPAIR_PROCESS", "REPLACED_PART", "TEST_RESULT", "COMPLETION", "OTHER"];

interface RepairData {
  id: string;
  repairNumber: string;
  problemTitle: string;
  problemDescription: string | null;
  priority: string;
  repairStatus: string;
  reportedAt: string;
  diagnosis: string | null;
  rootCause: string | null;
  solution: string | null;
  completionNote: string | null;
  laborCost: string;
  vendorCost: string;
  otherCost: string;
  totalCost: string;
  asset: { assetCode: string; assetName: string; category: { name: string } };
  reportedBy: { name: string } | null;
  assignedTo: { id: string; name: string } | null;
  assignedTeam: string | null;
  history: { id: string; oldStatus: string | null; newStatus: string; comment: string | null; createdAt: string; user: { name: string } | null }[];
  attachments: { id: string; attachmentType: string; file: { id: string; filename: string; mimeType: string } }[];
  parts: { id: string; quantity: string; totalCost: string; part: { partName: string } }[];
}

export function RepairWorkspace({
  repair,
  technicians,
  parts,
  permissions,
}: {
  repair: RepairData;
  technicians: { id: string; name: string }[];
  parts: { id: string; partName: string; unitCost: string }[];
  permissions: string[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [status, setStatus] = useState(repair.repairStatus);
  const [comment, setComment] = useState("");
  const [assignedToId, setAssignedToId] = useState(repair.assignedTo?.id ?? "");
  const [assignedTeam, setAssignedTeam] = useState(repair.assignedTeam ?? "");
  const [tech, setTech] = useState({
    diagnosis: repair.diagnosis ?? "",
    rootCause: repair.rootCause ?? "",
    solution: repair.solution ?? "",
    completionNote: repair.completionNote ?? "",
    laborCost: repair.laborCost,
    vendorCost: repair.vendorCost,
    otherCost: repair.otherCost,
  });
  const [attachmentType, setAttachmentType] = useState("REPAIR_PROCESS");
  const [file, setFile] = useState<File | null>(null);
  const [partId, setPartId] = useState(parts[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);

  function refresh() {
    router.refresh();
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  const canUpdate = permissions.includes("repair.update");
  const canAssign = permissions.includes("repair.assign");
  const canComplete = permissions.includes("repair.complete");
  const canCancel = permissions.includes("repair.cancel");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{repair.repairNumber}</h1>
        <p className="text-sm text-slate-500">
          {repair.asset.assetCode} - {repair.asset.assetName} ({repair.asset.category.name})
        </p>
        <div className="mt-2 flex gap-2">
          <Badge value={repair.priority} />
          <Badge value={repair.repairStatus} />
        </div>
      </div>

      {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Problem">
          <p className="text-sm text-slate-700">{repair.problemTitle}</p>
          {repair.problemDescription && <p className="mt-1 text-sm text-slate-500">{repair.problemDescription}</p>}
          <p className="mt-2 text-xs text-slate-400">Reported by {repair.reportedBy?.name ?? "unknown"} at {new Date(repair.reportedAt).toLocaleString()}</p>
        </Card>

        <Card title="Status">
          <div className="flex gap-2">
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm">
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
              ))}
            </select>
          </div>
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Comment (optional)"
            className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            disabled={busy || (status === "COMPLETED" && !canComplete) || (status === "CANCELLED" && !canCancel) || (!canUpdate && status !== "COMPLETED" && status !== "CANCELLED")}
            onClick={() => run(() => apiPost(`/api/v1/repairs/${repair.id}/status`, { status, comment: comment || undefined }))}
            className="mt-2 w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            Update status
          </button>
        </Card>

        {canAssign && (
          <Card title="Assignment">
            <select value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="">Unassigned</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <input
              value={assignedTeam}
              onChange={(e) => setAssignedTeam(e.target.value)}
              placeholder="Team (optional)"
              className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              disabled={busy}
              onClick={() => run(() => apiPost(`/api/v1/repairs/${repair.id}/assign`, { assignedToId: assignedToId || undefined, assignedTeam: assignedTeam || undefined }))}
              className="mt-2 w-full rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Save assignment
            </button>
          </Card>
        )}

        {canUpdate && (
          <Card title="Technical & Cost" className="lg:col-span-2">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <textarea value={tech.diagnosis} onChange={(e) => setTech({ ...tech, diagnosis: e.target.value })} placeholder="Diagnosis" rows={2} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <textarea value={tech.rootCause} onChange={(e) => setTech({ ...tech, rootCause: e.target.value })} placeholder="Root cause" rows={2} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <textarea value={tech.solution} onChange={(e) => setTech({ ...tech, solution: e.target.value })} placeholder="Solution" rows={2} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <textarea value={tech.completionNote} onChange={(e) => setTech({ ...tech, completionNote: e.target.value })} placeholder="Completion note" rows={2} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-500">Labor cost</label>
                <input type="number" value={tech.laborCost} onChange={(e) => setTech({ ...tech, laborCost: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Vendor cost</label>
                <input type="number" value={tech.vendorCost} onChange={(e) => setTech({ ...tech, vendorCost: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs text-slate-500">Other cost</label>
                <input type="number" value={tech.otherCost} onChange={(e) => setTech({ ...tech, otherCost: e.target.value })} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-500">Total cost so far: ${Number(repair.totalCost).toFixed(2)}</p>
            <button
              disabled={busy}
              onClick={() =>
                run(() =>
                  apiPatch(`/api/v1/repairs/${repair.id}`, {
                    diagnosis: tech.diagnosis || undefined,
                    rootCause: tech.rootCause || undefined,
                    solution: tech.solution || undefined,
                    completionNote: tech.completionNote || undefined,
                    laborCost: Number(tech.laborCost),
                    vendorCost: Number(tech.vendorCost),
                    otherCost: Number(tech.otherCost),
                  }),
                )
              }
              className="mt-3 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
            >
              Save technical details
            </button>
          </Card>
        )}

        <Card title="Photos & Evidence" className="lg:col-span-2">
          <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {repair.attachments.map((a) => (
              <li key={a.id} className="text-center">
                {a.file.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/v1/files/${a.file.id}`} alt={a.file.filename} className="h-24 w-full rounded-md object-cover" />
                ) : (
                  <a href={`/api/v1/files/${a.file.id}`} className="text-xs underline">{a.file.filename}</a>
                )}
                <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-500">{a.attachmentType.replace(/_/g, " ")}</p>
              </li>
            ))}
            {repair.attachments.length === 0 && <li className="col-span-4 text-sm text-slate-400">No photos yet.</li>}
          </ul>
          {canUpdate && (
            <div className="flex flex-wrap items-center gap-2">
              <select value={attachmentType} onChange={(e) => setAttachmentType(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
                {ATTACHMENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
                ))}
              </select>
              <input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
              <button
                disabled={busy || !file}
                onClick={() =>
                  run(async () => {
                    if (!file) return;
                    const form = new FormData();
                    form.set("file", file);
                    form.set("attachmentType", attachmentType);
                    await apiUpload(`/api/v1/repairs/${repair.id}/attachments`, form);
                    setFile(null);
                  })
                }
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                Upload
              </button>
            </div>
          )}
        </Card>

        {canUpdate && parts.length > 0 && (
          <Card title="Parts Used">
            <ul className="mb-2 space-y-1 text-sm">
              {repair.parts.map((p) => (
                <li key={p.id} className="flex justify-between">
                  <span>{p.part.partName} x{p.quantity}</span>
                  <span>${Number(p.totalCost).toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <select value={partId} onChange={(e) => setPartId(e.target.value)} className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm">
                {parts.map((p) => (
                  <option key={p.id} value={p.id}>{p.partName} (${Number(p.unitCost).toFixed(2)})</option>
                ))}
              </select>
              <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="w-20 rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <button
                disabled={busy}
                onClick={() => run(() => apiPost(`/api/v1/repairs/${repair.id}/parts`, { partId, quantity }))}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50"
              >
                Add
              </button>
            </div>
          </Card>
        )}

        <Card title="Timeline" className="lg:col-span-2">
          <ol className="space-y-3 border-l border-slate-200 pl-4">
            {repair.history.map((h) => (
              <li key={h.id} className="relative text-sm">
                <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-slate-400" />
                <p>
                  <Badge value={h.newStatus} /> {h.oldStatus && <span className="text-xs text-slate-400"> (from {h.oldStatus})</span>}
                </p>
                {h.comment && <p className="text-slate-600">{h.comment}</p>}
                <p className="text-xs text-slate-400">{h.user?.name ?? "system"} - {new Date(h.createdAt).toLocaleString()}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
