import { S3Client } from "@aws-sdk/client-s3";

// ---------------------------------------------------------------------------
// Cloudflare R2 storage — PLACEHOLDER (not wired to any upload flow yet)
// Ready for future "upload PDF -> process -> results" pipeline.
// ---------------------------------------------------------------------------

export interface StorageConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

function getStorageConfig(): StorageConfig {
  return {
    accountId: process.env.R2_ACCOUNT_ID ?? "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
    bucketName: process.env.R2_BUCKET_NAME ?? "keenomatic-uploads",
    publicUrl: process.env.R2_PUBLIC_URL ?? "",
  };
}

/** Create an S3-compatible client for Cloudflare R2. */
export function createR2Client(): S3Client {
  const config = getStorageConfig();
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

// ---------------------------------------------------------------------------
// Interfaces for the future upload pipeline
// ---------------------------------------------------------------------------

export interface UploadMetadata {
  userId: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface UploadResult {
  key: string;
  url: string;
  metadata: UploadMetadata;
}
