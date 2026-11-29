/**
 * Seeds the reference data the app can't run without: permissions, roles,
 * role->permission grants, asset categories, and one SUPER_ADMIN account so
 * there's a way to log in on a fresh database. Also creates a small set of
 * demo assets/vehicles/users so the UI has something to show immediately.
 *
 * Run with: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { PERMISSIONS, ROLE_CODES, ROLE_PERMISSIONS } from "../src/lib/permissions";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const ROLE_NAMES: Record<(typeof ROLE_CODES)[number], string> = {
  SUPER_ADMIN: "Super Admin",
  MANAGEMENT: "Management",
  MAINTENANCE_MANAGER: "Maintenance Manager",
  TECHNICIAN: "Technician",
  PRODUCTION: "Production",
  VEHICLE_ADMIN: "Vehicle Admin",
  DRIVER: "Driver",
  VIEWER: "Viewer",
};

const ASSET_CATEGORIES = [
  { code: "PRN", name: "Printer", prefix: "PRN", completionEvidenceRequired: true, requiredCompletionFields: ["test_result"] },
  { code: "MAC", name: "Machine", prefix: "MAC", completionEvidenceRequired: true, requiredCompletionFields: ["root_cause", "solution"] },
  { code: "CAR", name: "Vehicle", prefix: "CAR", completionEvidenceRequired: false, requiredCompletionFields: [] },
  { code: "MCY", name: "Motorcycle", prefix: "MCY", completionEvidenceRequired: false, requiredCompletionFields: [] },
  { code: "EQP", name: "Other Equipment", prefix: "EQP", completionEvidenceRequired: false, requiredCompletionFields: [] },
  // เครื่องมือช่าง — WinFlow ดึงไปใช้ในระบบเบิก-ยืม (ดู /api/v1/integrations/tools)
  { code: "TOL", name: "เครื่องมือช่าง", prefix: "TOL", completionEvidenceRequired: false, requiredCompletionFields: [] },
];

async function seedRbac() {
  for (const code of PERMISSIONS) {
    await prisma.permission.upsert({ where: { code }, update: {}, create: { code } });
  }

  for (const code of ROLE_CODES) {
    await prisma.role.upsert({ where: { code }, update: { name: ROLE_NAMES[code] }, create: { code, name: ROLE_NAMES[code] } });
  }

  for (const roleCode of ROLE_CODES) {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
    const permissionCodes = ROLE_PERMISSIONS[roleCode];
    for (const permissionCode of permissionCodes) {
      const permission = await prisma.permission.findUniqueOrThrow({ where: { code: permissionCode } });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }
  }
}

async function seedCategories() {
  for (const category of ASSET_CATEGORIES) {
    await prisma.assetCategory.upsert({ where: { code: category.code }, update: category, create: category });
  }
}

async function seedUsers() {
  const passwordHash = await bcrypt.hash("Passw0rd!", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: { email: "admin@example.com", name: "System Administrator", passwordHash },
  });
  const manager = await prisma.user.upsert({
    where: { email: "manager@example.com" },
    update: {},
    create: { email: "manager@example.com", name: "Maintenance Manager", passwordHash },
  });
  const tech = await prisma.user.upsert({
    where: { email: "technician@example.com" },
    update: {},
    create: { email: "technician@example.com", name: "Technician One", passwordHash },
  });
  const production = await prisma.user.upsert({
    where: { email: "production@example.com" },
    update: {},
    create: { email: "production@example.com", name: "Production User", passwordHash },
  });
  const vehicleAdmin = await prisma.user.upsert({
    where: { email: "vehicleadmin@example.com" },
    update: {},
    create: { email: "vehicleadmin@example.com", name: "Vehicle Admin", passwordHash },
  });

  const assign = async (userId: string, roleCode: (typeof ROLE_CODES)[number]) => {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId: role.id } },
      update: {},
      create: { userId, roleId: role.id },
    });
  };

  await assign(admin.id, "SUPER_ADMIN");
  await assign(manager.id, "MAINTENANCE_MANAGER");
  await assign(tech.id, "TECHNICIAN");
  await assign(production.id, "PRODUCTION");
  await assign(vehicleAdmin.id, "VEHICLE_ADMIN");

  return { admin, manager, tech, production, vehicleAdmin };
}

async function seedDemoAssets(actorUserId: string) {
  const printerCategory = await prisma.assetCategory.findUniqueOrThrow({ where: { code: "PRN" } });
  const machineCategory = await prisma.assetCategory.findUniqueOrThrow({ where: { code: "MAC" } });
  const vehicleCategory = await prisma.assetCategory.findUniqueOrThrow({ where: { code: "CAR" } });

  const location = await prisma.location.upsert({ where: { name: "Head Office" }, update: {}, create: { name: "Head Office" } });
  const department = await prisma.department.upsert({ where: { name: "Production" }, update: {}, create: { name: "Production" } });

  await prisma.lineGroup.upsert({
    where: { id: "seed-printer-group" },
    update: {},
    create: { id: "seed-printer-group", categoryId: printerCategory.id, lineGroupId: "C_PRINTER_DEMO", name: "Printer Maintenance Group" },
  }).catch(() => undefined);

  const printer = await prisma.asset.upsert({
    where: { assetCode: "PRN-001" },
    update: {},
    create: {
      assetCode: "PRN-001",
      assetName: "Epson SureColor S80670",
      categoryId: printerCategory.id,
      brand: "Epson",
      model: "S80670",
      locationId: location.id,
      departmentId: department.id,
      qrCode: "http://localhost:3000/assets/PRN-001",
      createdBy: actorUserId,
      updatedBy: actorUserId,
    },
  });

  const machine = await prisma.asset.upsert({
    where: { assetCode: "MAC-001" },
    update: {},
    create: {
      assetCode: "MAC-001",
      assetName: "CNC Router MAC-001",
      categoryId: machineCategory.id,
      locationId: location.id,
      departmentId: department.id,
      qrCode: "http://localhost:3000/assets/MAC-001",
      createdBy: actorUserId,
      updatedBy: actorUserId,
    },
  });

  const car = await prisma.asset.upsert({
    where: { assetCode: "CAR-001" },
    update: {},
    create: {
      assetCode: "CAR-001",
      assetName: "Toyota Hilux Revo",
      categoryId: vehicleCategory.id,
      qrCode: "http://localhost:3000/assets/CAR-001",
      createdBy: actorUserId,
      updatedBy: actorUserId,
    },
  });

  await prisma.vehicleDetail.upsert({
    where: { assetId: car.id },
    update: {},
    create: { assetId: car.id, licensePlate: "1กก-1234", province: "Bangkok", currentMileage: 42000 },
  });

  await prisma.vehicleDocument.upsert({
    where: { id: "seed-vehicle-doc-tax" },
    update: {},
    create: {
      id: "seed-vehicle-doc-tax",
      assetId: car.id,
      documentType: "VEHICLE_TAX",
      expiryDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 15),
      reminderDays: [60, 30, 14, 7, 1],
    },
  }).catch(() => undefined);

  return { printer, machine, car };
}

async function main() {
  await seedRbac();
  await seedCategories();
  const users = await seedUsers();
  await seedDemoAssets(users.admin.id);
  console.log("Seed complete. Default users (password: Passw0rd!):");
  console.log("  admin@example.com (SUPER_ADMIN)");
  console.log("  manager@example.com (MAINTENANCE_MANAGER)");
  console.log("  technician@example.com (TECHNICIAN)");
  console.log("  production@example.com (PRODUCTION)");
  console.log("  vehicleadmin@example.com (VEHICLE_ADMIN)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
