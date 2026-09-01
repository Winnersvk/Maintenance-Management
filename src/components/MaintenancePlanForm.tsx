"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost, ApiClientError } from "@/lib/api-client";

interface AssetOption {
  id: string;
  assetCode: string;
  assetName: string;
}

export function MaintenancePlanForm({ assets, initialAssetId }: { assets: AssetOption[]; initialAssetId?: string }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    assetId: initialAssetId ?? assets[0]?.id ?? "",
    triggerType: "CALENDAR_INTERVAL",
    intervalValue: 30,
    intervalUnit: "DAY",
    checklistRequired: true,
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isMeterBased = ["MILEAGE", "OPERATING_HOURS", "USAGE_COUNTER"].includes(form.triggerType);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiPost("/api/v1/maintenance/plans", {
        name: form.name,
        assetId: form.assetId,
        triggerType: form.triggerType,
        intervalValue: form.intervalValue,
        intervalUnit: isMeterBased ? undefined : form.intervalUnit,
        checklistRequired: form.checklistRequired,
      });
      router.push("/maintenance");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create plan");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-lg space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700">Plan Name *</label>
        <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="e.g. Weekly Cleaning" />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">Asset *</label>
        <select value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
          {assets.map((a) => (
            <option key={a.id} value={a.id}>{a.assetCode} - {a.assetName}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">Trigger Type</label>
        <select value={form.triggerType} onChange={(e) => setForm({ ...form, triggerType: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
          <option value="CALENDAR_INTERVAL">Calendar Interval (e.g. every 3 months)</option>
          <option value="DATE">Specific Date (one-off)</option>
          <option value="MILEAGE">Mileage</option>
          <option value="OPERATING_HOURS">Operating Hours</option>
          <option value="USAGE_COUNTER">Usage Counter</option>
        </select>
      </div>

      {form.triggerType === "CALENDAR_INTERVAL" && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Every</label>
            <input type="number" min={1} value={form.intervalValue} onChange={(e) => setForm({ ...form, intervalValue: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Unit</label>
            <select value={form.intervalUnit} onChange={(e) => setForm({ ...form, intervalUnit: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              <option value="DAY">Day(s)</option>
              <option value="WEEK">Week(s)</option>
              <option value="MONTH">Month(s)</option>
              <option value="YEAR">Year(s)</option>
            </select>
          </div>
        </div>
      )}

      {isMeterBased && (
        <div>
          <label className="block text-sm font-medium text-slate-700">Every (interval)</label>
          <input type="number" min={1} value={form.intervalValue} onChange={(e) => setForm({ ...form, intervalValue: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={form.checklistRequired} onChange={(e) => setForm({ ...form, checklistRequired: e.target.checked })} />
        Checklist required before completion
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button type="submit" disabled={loading} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
        {loading ? "Creating..." : "Create Plan"}
      </button>
    </form>
  );
}
