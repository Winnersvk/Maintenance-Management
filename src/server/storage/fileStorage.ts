import { mkdir, writeFile, readFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";

/**
 * File storage abstraction. Suggested Tech Stack (Appendix B) recommends an
 * S3-compatible object store for production; V1 ships two adapters behind
 * the same interface: local disk (for a traditional server/VPS deployment
 * where the filesystem persists) and Vercel Blob (for serverless
 * deployments, where the filesystem is ephemeral and disappears on every
 * cold start / new deployment). The adapter is picked automatically based
 * on whether BLOB_READ_WRITE_TOKEN is set, so callers never need to know
 * which one is active.
 */
export interface StorageAdapter {
  save(buffer: Buffer, filename: string, mimeType: string): Promise<string>; // returns storagePath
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

class VercelBlobStorage implements StorageAdapter {
  async save(buffer: Buffer, filename: string, mimeType: string): Promise<string> {
    const safeName = `${randomUUID()}-${filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const blob = await put(safeName, buffer, {
      access: "public",
      contentType: mimeType,
      addRandomSuffix: false,
    });
    // The blob's URL is itself unguessable (random-suffixed path) and is
    // never linked from anywhere public -- every read still goes through
    // the authenticated /api/v1/files/[id] route, which is the real guard.
    return blob.url;
  }

  async read(storagePath: string): Promise<Buffer> {
    const res = await fetch(storagePath);
    if (!res.ok) throw new Error(`Failed to read blob ${storagePath}: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
}

export const storageAdapter: StorageAdapter = process.env.BLOB_READ_WRITE_TOKEN
  ? new VercelBlobStorage()
  : new LocalDiskStorage();

// Kept under Vercel's ~4.5MB request body limit for Node.js serverless
// functions so uploads don't 413 there; raise this if self-hosting instead.
const MAX_FILE_SIZE = 4 * 1024 * 1024; // 4MB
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
  const storagePath = await storageAdapter.save(buffer, file.name, file.type);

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
