import "server-only";
import { access, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { localUploadDir, storageDriverName } from "@/lib/env";

/**
 * Storage abstraction. Listing images are always referenced by an opaque
 * storage key in the database; the URL can be local, public S3, CloudFront or
 * a short-lived presigned URL without changing any schema.
 */
export interface StorageProvider {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  urlFor(key: string): Promise<string>;
  /** Whether an object exists. Used to verify upload references. */
  exists(key: string): Promise<boolean>;
  /** Only the local driver supports direct reads (used by /media). */
  read?(key: string): Promise<Buffer>;
}

const KEY_PATTERN =
  /^(listings|avatars)\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9-]+\.(jpg|png|webp)$/;

export function isValidStorageKey(key: string): boolean {
  return (
    KEY_PATTERN.test(key) &&
    !key.includes("..") &&
    !key.includes("\\") &&
    !key.startsWith("/")
  );
}

class LocalStorage implements StorageProvider {
  // Uploads are created at runtime; keep Turbopack from tracing the whole repo.
  private root = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    localUploadDir(),
  );

  private resolve(key: string): string {
    if (!isValidStorageKey(key)) throw new Error("Invalid storage key");
    const filePath = path.resolve(this.root, ...key.split("/"));
    if (!filePath.startsWith(`${this.root}${path.sep}`)) {
      throw new Error("Invalid storage key");
    }
    return filePath;
  }

  async put(key: string, data: Buffer): Promise<void> {
    const filePath = this.resolve(key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, data, { flag: "wx" });
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(this.resolve(key));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  async urlFor(key: string): Promise<string> {
    return `/media/${key}`;
  }

  async exists(key: string): Promise<boolean> {
    try {
      await access(this.resolve(key));
      return true;
    } catch {
      return false;
    }
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.resolve(key));
  }
}

class S3Storage implements StorageProvider {
  private client: S3Client;
  private bucket: string;
  private publicBase: string | undefined;

  constructor() {
    const region = process.env.AWS_REGION;
    const bucket = process.env.S3_BUCKET_NAME;
    if (!region || !bucket) {
      throw new Error("AWS_REGION and S3_BUCKET_NAME are required for S3 storage");
    }
    this.bucket = bucket;
    this.publicBase = process.env.S3_PUBLIC_BASE_URL?.replace(/\/+$/, "");
    this.client = new S3Client({
      region,
      endpoint: process.env.S3_ENDPOINT || undefined,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials:
        process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
          ? {
              accessKeyId: process.env.AWS_ACCESS_KEY_ID,
              secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
            }
          : undefined,
    });
  }

  async put(key: string, data: Buffer, contentType: string): Promise<void> {
    if (!isValidStorageKey(key)) throw new Error("Invalid storage key");
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: data,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
  }

  async delete(key: string): Promise<void> {
    if (!isValidStorageKey(key)) throw new Error("Invalid storage key");
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  async urlFor(key: string): Promise<string> {
    if (!isValidStorageKey(key)) throw new Error("Invalid storage key");
    if (this.publicBase) return `${this.publicBase}/${key}`;
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: 60 * 60 },
    );
  }

  async exists(key: string): Promise<boolean> {
    if (!isValidStorageKey(key)) return false;
    try {
      await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return true;
    } catch {
      return false;
    }
  }
}

let provider: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (!provider) {
    provider =
      storageDriverName() === "s3" ? new S3Storage() : new LocalStorage();
  }
  return provider;
}

/** Returns the display URL for an image, preferring an explicit external URL. */
export async function imageUrl(
  storageKey: string | null | undefined,
  externalUrl?: string | null,
): Promise<string | null> {
  if (externalUrl && (externalUrl.startsWith("http://") || externalUrl.startsWith("https://") || externalUrl.startsWith("/"))) {
    return externalUrl;
  }
  if (!storageKey) return null;
  try {
    return await getStorage().urlFor(storageKey);
  } catch (error) {
    console.error("[storage] Could not create image URL", error);
    return null;
  }
}

export async function deleteStoredObject(key: string): Promise<void> {
  try {
    await getStorage().delete(key);
  } catch (error) {
    console.error("[storage] Could not delete object", key, error);
  }
}
