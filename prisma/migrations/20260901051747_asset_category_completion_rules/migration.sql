-- AlterTable
ALTER TABLE "asset_categories" ADD COLUMN     "completion_evidence_required" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "required_completion_fields" TEXT[] DEFAULT ARRAY[]::TEXT[];
