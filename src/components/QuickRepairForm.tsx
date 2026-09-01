"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost, apiUpload, ApiClientError } from "@/lib/api-client";

interface AssetOption {
  id: string;
  assetCode: string;
  assetName: string;
}

/** Spec 4.3: keep this to the bare minimum -- Asset, Problem, Photo, Priority, Submit. */
export function QuickRepairForm({ assets, initialAssetId }: { assets: AssetOption[]; initialAssetId?: string }) {
  const router = useRouter();
  const [assetId, setAssetId] = useState(initialAssetId ?? assets[0]?.id ?? "");
  const [problemTitle, setProblemTitle] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data: repair } = await apiPost<{ data: { id: string } }>("/api/v1/repairs", {
        assetId,
        problemTitle,
        priority,
      });

      if (photo) {
        const form = new FormData();
        form.set("file", photo);
        form.set("attachmentType", "PROBLEM");
        await apiUpload(`/api/v1/repairs/${repair.id}/attachments`, form);
      }

      router.push(`/repairs/${repair.id}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to submit repair");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700">Asset *</label>
        <select
          required
          value={assetId}
          onChange={(e) => setAssetId(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          {assets.map((a) => (
            <option key={a.id} value={a.id}>
              {a.assetCode} - {a.assetName}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">What&apos;s wrong? *</label>
        <textarea
          required
          rows={3}
          value={problemTitle}
          onChange={(e) => setProblemTitle(e.target.value)}
          placeholder="e.g. Cyan ink not printing"
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">Priority</label>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="CRITICAL">Critical</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">Photo</label>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          className="mt-1 w-full text-sm"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={loading || !assetId}
        className="w-full rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
      >
        {loading ? "Submitting..." : "Submit"}
      </button>
    </form>
  );
}
