"use client";

import { useState } from "react";
import { apiPost } from "@/lib/api-client";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export function NotificationList({ initial }: { initial: NotificationItem[] }) {
  const [items, setItems] = useState(initial);

  async function markRead(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)));
    await apiPost(`/api/v1/notifications/${id}/read`);
  }

  return (
    <ul className="divide-y divide-slate-100">
      {items.map((n) => (
        <li key={n.id} className={`flex items-start justify-between gap-4 py-3 ${n.readAt ? "opacity-60" : ""}`}>
          <div>
            <p className="text-sm font-medium text-slate-900">{n.title}</p>
            <p className="text-sm text-slate-600">{n.body}</p>
            <p className="mt-1 text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
          </div>
          {!n.readAt && (
            <button onClick={() => markRead(n.id)} className="shrink-0 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium hover:bg-slate-50">
              Mark read
            </button>
          )}
        </li>
      ))}
      {items.length === 0 && <li className="py-6 text-center text-slate-400">No notifications yet.</li>}
    </ul>
  );
}
