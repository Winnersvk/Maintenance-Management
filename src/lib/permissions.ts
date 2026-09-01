/**
 * Canonical permission codes (Master Specification section 3.1) and the
 * default role -> permission matrix (section 3). This is the single source
 * of truth consumed by the seed script and by server-side permission checks.
 * Permissions must always be verified in the backend (spec 3, 19) -- the
 * frontend only uses this to decide what to render, never as the guard.
 */

export const PERMISSIONS = [
  "asset.view",
  "asset.create",
  "asset.edit",
  "asset.archive",

  "repair.view",
  "repair.create",
  "repair.assign",
  "repair.update",
  "repair.complete",
  "repair.cancel",

  "maintenance.view",
  "maintenance.create",
  "maintenance.perform",

  "vehicle.view",
  "vehicle.manage",

  "parts.view",
  "parts.manage",

  "cost.view",

  "downtime.view",
  "downtime.manage",

  "dashboard.management",
  "dashboard.maintenance",
  "dashboard.vehicle",

  "user.manage",
  "settings.manage",
  "notification.manage",
] as const;

export type PermissionCode = (typeof PERMISSIONS)[number];

export const ROLE_CODES = [
  "SUPER_ADMIN",
  "MANAGEMENT",
  "MAINTENANCE_MANAGER",
  "TECHNICIAN",
  "PRODUCTION",
  "VEHICLE_ADMIN",
  "DRIVER",
  "VIEWER",
] as const;

export type RoleCode = (typeof ROLE_CODES)[number];

const ALL: PermissionCode[] = [...PERMISSIONS];

export const ROLE_PERMISSIONS: Record<RoleCode, PermissionCode[]> = {
  SUPER_ADMIN: ALL,

  MANAGEMENT: [
    "asset.view",
    "repair.view",
    "maintenance.view",
    "vehicle.view",
    "parts.view",
    "cost.view",
    "downtime.view",
    "dashboard.management",
    "dashboard.maintenance",
    "dashboard.vehicle",
  ],

  MAINTENANCE_MANAGER: [
    "asset.view",
    "asset.edit",
    "repair.view",
    "repair.create",
    "repair.assign",
    "repair.update",
    "repair.complete",
    "repair.cancel",
    "maintenance.view",
    "maintenance.create",
    "maintenance.perform",
    "parts.view",
    "parts.manage",
    "cost.view",
    "downtime.view",
    "downtime.manage",
    "dashboard.maintenance",
    "notification.manage",
  ],

  TECHNICIAN: [
    "asset.view",
    "repair.view",
    "repair.update",
    "repair.complete",
    "maintenance.view",
    "maintenance.perform",
    "parts.view",
    "downtime.view",
    "downtime.manage",
  ],

  PRODUCTION: ["asset.view", "repair.view", "repair.create", "maintenance.view", "downtime.view"],

  VEHICLE_ADMIN: [
    "vehicle.view",
    "vehicle.manage",
    "maintenance.view",
    "maintenance.create",
    "cost.view",
    "dashboard.vehicle",
  ],

  // maintenance.perform doubles as "may record a meter reading" (spec 3:
  // DRIVER records mileage) -- there is no separate mileage-only permission.
  DRIVER: ["vehicle.view", "repair.view", "repair.create", "maintenance.perform"],

  VIEWER: [
    "asset.view",
    "repair.view",
    "maintenance.view",
    "vehicle.view",
    "parts.view",
    "cost.view",
    "downtime.view",
  ],
};
