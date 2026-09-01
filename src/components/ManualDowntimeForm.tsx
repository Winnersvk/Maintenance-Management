"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost, ApiClientError } from "@/lib/api-client";

const DOWNTIME_TYPES = ["BREAKDOWN", "MAINTENANCE", "SETUP", "MATERIAL", "OPERATOR", "QUALITY", "POWER", "NETWORK", "OTHER"];

export function ManualDowntimeForm({ assets }: { assets: { id: string; assetCode: string; assetName: string }[] }) {
  const router = useRouter();
  const [assetId, setAssetId] = useState(assets[0]?.id ?? "");
  const [downtimeType, setDowntimeType] = useState("BREAKDOWN");
  const [startTime, setStartTime] = useState(() => new Date().toISOString().slice(0, 16));
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiPost("/api/v1/downtime", {
        assetId,
        downtimeType,
        startTime: new Date(startTime).toISOString(),
        reason: reason || undefined,
      });
      router.refresh();
      setReason("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to record downtime");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <div>
        <label className="block text-xs text-slate-500">Asset</label>
        <select value={assetId} onChange={(e) => setAssetId(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
          {assets.map((a) => (
            <option key={a.id} value={a.id}>{a.assetCode}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs text-slate-500">Type</label>
        <select value={downtimeType} onChange={(e) => setDowntimeType(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
          {DOWNTIME_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs text-slate-500">Start</label>
        <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <div className="flex-1">
        <label className="block text-xs text-slate-500">Reason</label>
        <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={loading} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
        Log downtime
      </button>
    </form>
  );
}
