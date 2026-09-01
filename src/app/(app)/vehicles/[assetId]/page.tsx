import { requirePageSession } from "@/lib/require-page-session";
import { getAssetOr404 } from "@/server/services/assetService";
import { listVehicleDocuments } from "@/server/services/vehicleService";
import { Card, Badge } from "@/components/ui";
import { VehicleDocumentForm } from "@/components/VehicleDocumentForm";

export default async function VehicleDetailPage({ params }: { params: Promise<{ assetId: string }> }) {
  const session = await requirePageSession();
  const { assetId } = await params;
  const asset = await getAssetOr404(assetId);
  const documents = await listVehicleDocuments(assetId);

  const today = new Date();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">{asset.assetCode} - {asset.assetName}</h1>

      <Card title="Vehicle Info">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-4">
          <dt className="text-slate-500">License Plate</dt>
          <dd>{asset.vehicleDetail?.licensePlate ?? "-"}</dd>
          <dt className="text-slate-500">Province</dt>
          <dd>{asset.vehicleDetail?.province ?? "-"}</dd>
          <dt className="text-slate-500">Current Mileage</dt>
          <dd>{asset.vehicleDetail?.currentMileage?.toLocaleString() ?? 0} km</dd>
          <dt className="text-slate-500">VIN</dt>
          <dd>{asset.vehicleDetail?.vin ?? "-"}</dd>
        </dl>
      </Card>

      <Card title="Documents">
        <table className="mb-4 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Document #</th>
              <th className="py-2 pr-3">Expiry</th>
              <th className="py-2 pr-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((d) => {
              const expired = new Date(d.expiryDate) < today;
              return (
                <tr key={d.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3">{d.documentType.replace(/_/g, " ")}</td>
                  <td className="py-2 pr-3">{d.documentNumber ?? "-"}</td>
                  <td className="py-2 pr-3">{new Date(d.expiryDate).toLocaleDateString()}</td>
                  <td className="py-2 pr-3">
                    <Badge value={expired ? "CANCELLED" : "ACTIVE"} />
                  </td>
                </tr>
              );
            })}
            {documents.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-slate-400">No documents on file.</td></tr>}
          </tbody>
        </table>
        {session.permissions.includes("vehicle.manage") && <VehicleDocumentForm assetId={assetId} />}
      </Card>
    </div>
  );
}
