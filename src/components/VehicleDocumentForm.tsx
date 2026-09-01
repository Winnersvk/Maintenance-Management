"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost, ApiClientError } from "@/lib/api-client";

const DOC_TYPES = ["INSURANCE", "COMPULSORY_INSURANCE", "VEHICLE_TAX", "REGISTRATION", "INSPECTION", "OTHER"];

export function VehicleDocumentForm({ assetId }: { assetId: string }) {
  const router = useRouter();
  const [documentType, setDocumentType] = useState("INSURANCE");
  const [expiryDate, setExpiryDate] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await apiPost(`/api/v1/vehicles/${assetId}/documents`, {
        documentType,
        expiryDate: new Date(expiryDate).toISOString(),
        documentNumber: documentNumber || undefined,
      });
      router.refresh();
      setDocumentNumber("");
      setExpiryDate("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to add document");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <div>
        <label className="block text-xs text-slate-500">Type</label>
        <select value={documentType} onChange={(e) => setDocumentType(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
          {DOC_TYPES.map((t) => (
            <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs text-slate-500">Document #</label>
        <input value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-xs text-slate-500">Expiry Date</label>
        <input required type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={loading} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
        Add document
      </button>
    </form>
  );
}
