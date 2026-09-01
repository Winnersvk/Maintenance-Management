"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiPost } from "@/lib/api-client";

interface NavItem {
  href: string;
  label: string;
  permission?: string;
}

// Mirrors Appendix A "Suggested Main Navigation".
const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/assets", label: "Assets", permission: "asset.view" },
  { href: "/repairs", label: "Repair Jobs", permission: "repair.view" },
  { href: "/maintenance", label: "Preventive Maintenance", permission: "maintenance.view" },
  { href: "/downtime", label: "Downtime", permission: "downtime.view" },
  { href: "/vehicles", label: "Vehicles", permission: "vehicle.view" },
  { href: "/parts", label: "Parts & Suppliers", permission: "parts.view" },
  { href: "/notifications", label: "Notifications" },
  { href: "/reports", label: "Reports", permission: "cost.view" },
  { href: "/users", label: "Users & Permissions", permission: "user.manage" },
  { href: "/settings", label: "Settings", permission: "settings.manage" },
];

export function NavShell({
  children,
  permissions,
  email,
}: {
  children: React.ReactNode;
  permissions: string[];
  email: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const items = NAV_ITEMS.filter((item) => !item.permission || permissions.includes(item.permission));

  async function logout() {
    await apiPost("/api/v1/auth/logout");
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:flex md:flex-col">
        <div className="border-b border-slate-200 px-4 py-4">
          <p className="text-sm font-semibold text-slate-900">Maintenance Mgmt</p>
          <p className="truncate text-xs text-slate-500">{email}</p>
        </div>
        <nav className="flex-1 space-y-0.5 px-2 py-3">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block rounded-md px-3 py-2 text-sm ${
                  active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-200 p-2">
          <button
            onClick={logout}
            className="w-full rounded-md px-3 py-2 text-left text-sm text-slate-600 hover:bg-slate-100"
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
