import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/api-auth";
import { toErrorResponse } from "@/lib/api-error";

/**
 * Export everything for the move into WinFlow (winflow.winnersign.com → ซ่อมบำรุง → นำเข้าจาก mc).
 * Admin only (settings.manage). Open this URL in the browser while signed in: it downloads a JSON file.
 * Password hashes, sessions, notification/audit logs are never included.
 * Files keep their storage URL (Vercel Blob public URL) so WinFlow can copy them.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    await requirePermission("settings.manage");
    const [
      users, departments, locations, categories, customFields, customValues, suppliers, assets, vehicleDetails,
      vehicleDocuments, meterReadings, repairs, repairHistory, repairAttachments, repairParts, templates, plans,
      records, recordItems, maintenanceParts, downtime, parts, files,
    ] = await Promise.all([
      prisma.user.findMany({ select: { id: true, email: true, name: true, active: true } }),
      prisma.department.findMany(),
      prisma.location.findMany(),
      prisma.assetCategory.findMany(),
      prisma.assetCustomField.findMany(),
      prisma.assetCustomValue.findMany(),
      prisma.supplier.findMany(),
      prisma.asset.findMany(),
      prisma.vehicleDetail.findMany(),
      prisma.vehicleDocument.findMany(),
      prisma.meterReading.findMany(),
      prisma.repairJob.findMany(),
      prisma.repairHistory.findMany(),
      prisma.repairAttachment.findMany(),
      prisma.repairPart.findMany(),
      prisma.maintenanceTemplate.findMany(),
      prisma.maintenancePlan.findMany(),
      prisma.maintenanceRecord.findMany(),
      prisma.maintenanceRecordItem.findMany(),
      prisma.maintenancePart.findMany(),
      prisma.downtimeRecord.findMany(),
      prisma.part.findMany(),
      prisma.fileAsset.findMany(),
    ]);
    const body = {
      format: "mc-export",
      version: 1,
      exported_at: new Date().toISOString(),
      users, departments, locations, categories, customFields, customValues, suppliers, assets, vehicleDetails,
      vehicleDocuments, meterReadings, repairs, repairHistory, repairAttachments, repairParts, templates, plans,
      records, recordItems, maintenanceParts, downtime, parts, files,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(body), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="mc-export-${stamp}.json"`,
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
