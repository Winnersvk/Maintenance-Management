export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {title && <h3 className="mb-3 text-sm font-semibold text-slate-700">{title}</h3>}
      {children}
    </div>
  );
}

const BADGE_COLORS: Record<string, string> = {
  // asset/operational status
  ACTIVE: "bg-emerald-100 text-emerald-700",
  RUNNING: "bg-emerald-100 text-emerald-700",
  UNDER_REPAIR: "bg-amber-100 text-amber-700",
  FAULT: "bg-red-100 text-red-700",
  IDLE: "bg-slate-100 text-slate-600",
  OFFLINE: "bg-slate-200 text-slate-600",
  DECOMMISSIONED: "bg-slate-200 text-slate-500",
  // repair status
  REPORTED: "bg-blue-100 text-blue-700",
  ASSIGNED: "bg-indigo-100 text-indigo-700",
  INSPECTION: "bg-indigo-100 text-indigo-700",
  WAITING_APPROVAL: "bg-amber-100 text-amber-700",
  WAITING_PARTS: "bg-amber-100 text-amber-700",
  WAITING_VENDOR: "bg-amber-100 text-amber-700",
  ON_HOLD: "bg-slate-200 text-slate-600",
  REPAIRING: "bg-amber-100 text-amber-700",
  TESTING: "bg-indigo-100 text-indigo-700",
  COMPLETED: "bg-emerald-100 text-emerald-700",
  REOPENED: "bg-red-100 text-red-700",
  CANCELLED: "bg-slate-200 text-slate-500",
  // priority
  LOW: "bg-slate-100 text-slate-600",
  MEDIUM: "bg-blue-100 text-blue-700",
  HIGH: "bg-amber-100 text-amber-700",
  CRITICAL: "bg-red-100 text-red-700",
};

export function Badge({ value }: { value: string }) {
  const color = BADGE_COLORS[value] ?? "bg-slate-100 text-slate-600";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{value.replace(/_/g, " ")}</span>;
}

export function StatTile({ label, value, tone = "default" }: { label: string; value: React.ReactNode; tone?: "default" | "danger" | "warning" | "success" }) {
  const toneClass = {
    default: "text-slate-900",
    danger: "text-red-600",
    warning: "text-amber-600",
    success: "text-emerald-600",
  }[tone];
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}
