import { mkdir, writeFile, readFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";

/**
 * File storage abstraction. Suggested Tech Stack (Appendix B) recommends an
 * S3-compatible object store for production; V1 ships a local-disk adapter
 * behind the same interface so swapping in an S3 client later does not
 * touch any caller.
 */
export interface StorageAdapter {
  save(buffer: Buffer, filename: string): Promise<string>; // returns storagePath
  read(storagePath: string): Promise<Buffer>;
}

const STORAGE_ROOT = path.join(process.cwd(), "storage");

class LocalDiskStorage implements StorageAdapter {
  async save(buffer: Buffer, filename: string): Promise<string> {
    await mkdir(STORAGE_ROOT, { recursive: true });
    const safeName = `${randomUUID()}-${filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    await writeFile(path.join(STORAGE_ROOT, safeName), buffer);
    return safeName;
  }

  async read(storagePath: string): Promise<Buffer> {
    return readFile(path.join(STORAGE_ROOT, storagePath));
  }
}

export const storageAdapter: StorageAdapter = new LocalDiskStorage();

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15MB
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

export async function storeUploadedFile(
  file: File,
  uploadedById: string | null,
): Promise<{ id: string; filename: string; mimeType: string; sizeBytes: number }> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`File too large: ${file.size} bytes (max ${MAX_FILE_SIZE})`);
  }
  if (!ALLOWED_MIME.has(file.type)) {
    throw new Error(`Unsupported file type: ${file.type}`);
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const storagePath = await storageAdapter.save(buffer, file.name);

  const record = await prisma.fileAsset.create({
    data: {
      filename: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      storagePath,
      uploadedById,
    },
  });

  return { id: record.id, filename: record.filename, mimeType: record.mimeType, sizeBytes: record.sizeBytes };
}
