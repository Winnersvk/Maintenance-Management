import { describe, it, expect } from "vitest";
import { PERMISSIONS, ROLE_CODES, ROLE_PERMISSIONS } from "@/lib/permissions";

describe("RBAC permission matrix (spec section 3)", () => {
  it("only grants permission codes that exist in the canonical PERMISSIONS list", () => {
    const validCodes = new Set<string>(PERMISSIONS);
    for (const role of ROLE_CODES) {
      for (const permission of ROLE_PERMISSIONS[role]) {
        expect(validCodes.has(permission), `${role} grants unknown permission ${permission}`).toBe(true);
      }
    }
  });

  it("grants SUPER_ADMIN every permission (spec: จัดการทุก Module, User, Role, Settings, Integration)", () => {
    expect(new Set(ROLE_PERMISSIONS.SUPER_ADMIN)).toEqual(new Set(PERMISSIONS));
  });

  it("keeps VIEWER read-only (no *.create/*.manage/*.edit/*.perform/*.assign/*.complete/*.cancel/*.archive grants)", () => {
    const mutating = ROLE_PERMISSIONS.VIEWER.filter((p) =>
      /\.(create|manage|edit|perform|assign|complete|cancel|archive)$/.test(p),
    );
    expect(mutating).toEqual([]);
  });

  it("does not grant TECHNICIAN the ability to assign repairs to others (spec: รับงาน อัปเดต ซ่อม แนบรูป ปิดงาน ทำ PM)", () => {
    expect(ROLE_PERMISSIONS.TECHNICIAN).not.toContain("repair.assign");
  });

  it("does not grant PRODUCTION or DRIVER user/settings management", () => {
    for (const role of ["PRODUCTION", "DRIVER"] as const) {
      expect(ROLE_PERMISSIONS[role]).not.toContain("user.manage");
      expect(ROLE_PERMISSIONS[role]).not.toContain("settings.manage");
    }
  });
});
