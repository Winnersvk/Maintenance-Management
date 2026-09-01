"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost, ApiClientError } from "@/lib/api-client";

interface ChecklistItem {
  itemName: string;
  result: "PASS" | "FAIL" | "NA";
  note: string;
}

export function CompletePMForm({ planId, checklistRequired, isMeterBased }: { planId: string; checklistRequired: boolean; isMeterBased: boolean }) {
  const router = useRouter();
  const [items, setItems] = useState<ChecklistItem[]>(checklistRequired ? [{ itemName: "", result: "PASS", note: "" }] : []);
  const [meterValue, setMeterValue] = useState<number | "">("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function updateItem(i: number, patch: Partial<ChecklistItem>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiPost(`/api/v1/maintenance/plans/${planId}/complete`, {
        checklist: items.filter((it) => it.itemName.trim().length > 0),
        meterValueAtCompletion: meterValue === "" ? undefined : Number(meterValue),
        notes: notes || undefined,
      });
      router.push("/maintenance");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to complete PM");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {isMeterBased && (
        <div>
          <label className="block text-sm font-medium text-slate-700">Meter reading at completion</label>
          <input type="number" value={meterValue} onChange={(e) => setMeterValue(e.target.value === "" ? "" : Number(e.target.value))} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-slate-700">Checklist</label>
        <div className="mt-2 space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                value={item.itemName}
                onChange={(e) => updateItem(i, { itemName: e.target.value })}
                placeholder="Checklist item, e.g. Check Nozzle"
                className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <select value={item.result} onChange={(e) => updateItem(i, { result: e.target.value as ChecklistItem["result"] })} className="rounded-md border border-slate-300 px-2 py-2 text-sm">
                <option value="PASS">Pass</option>
                <option value="FAIL">Fail</option>
                <option value="NA">N/A</option>
              </select>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, { itemName: "", result: "PASS", note: "" }])}
          className="mt-2 text-xs font-medium text-slate-700 underline"
        >
          + Add checklist item
        </button>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">Notes</label>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={loading} className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50">
        {loading ? "Saving..." : "Mark PM Complete"}
      </button>
    </form>
  );
}
