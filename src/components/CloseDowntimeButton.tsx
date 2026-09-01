"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiPost } from "@/lib/api-client";

export function CloseDowntimeButton({ id }: { id: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function close() {
    setLoading(true);
    try {
      await apiPost(`/api/v1/downtime/${id}/close`, { endTime: new Date().toISOString() });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button onClick={close} disabled={loading} className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium hover:bg-slate-50 disabled:opacity-50">
      {loading ? "Closing..." : "Close"}
    </button>
  );
}
