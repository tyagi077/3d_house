// S3-compatible storage (Cloudflare R2, AWS S3, MinIO, Backblaze B2 …).
// Uploads go straight from the browser to the bucket via presigned PUT URLs
// whose signature covers Content-Type and Content-Length.

import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Readable } from "node:stream";
import { env } from "../../config/env";
import { assertSafeKey, type Bucket, type CreateUploadOptions, type StorageDriver } from "./types";

export class S3Storage implements StorageDriver {
  readonly name = "s3" as const;
  private client = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT || undefined,
    forcePathStyle: Boolean(env.S3_ENDPOINT),
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    },
  });

  private bucketName(b: Bucket) {
    return b === "public" ? env.S3_PUBLIC_BUCKET! : env.S3_PRIVATE_BUCKET!;
  }

  async createUploadUrl(o: CreateUploadOptions) {
    assertSafeKey(o.key);
    const cmd = new PutObjectCommand({
      Bucket: this.bucketName(o.bucket),
      Key: o.key,
      ContentType: o.contentType,
      ContentLength: o.size,
    });
    const url = await getSignedUrl(this.client, cmd, {
      expiresIn: o.expiresInSec,
      signableHeaders: new Set(["content-type", "content-length"]),
    });
    return {
      key: o.key,
      url,
      method: "PUT" as const,
      headers: { "Content-Type": o.contentType },
      expiresAt: new Date(Date.now() + o.expiresInSec * 1000).toISOString(),
    };
  }

  async head(bucket: Bucket, key: string) {
    try {
      const r = await this.client.send(new HeadObjectCommand({ Bucket: this.bucketName(bucket), Key: key }));
      return { size: r.ContentLength ?? 0 };
    } catch (e: unknown) {
      const status = (e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404 || status === 403) return null;
      throw e;
    }
  }

  async readRange(bucket: Bucket, key: string, start: number, end: number) {
    const r = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucketName(bucket), Key: key, Range: `bytes=${start}-${end}` }),
    );
    return Buffer.from(await r.Body!.transformToByteArray());
  }

  async readAll(bucket: Bucket, key: string) {
    const r = await this.client.send(new GetObjectCommand({ Bucket: this.bucketName(bucket), Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }

  async download(bucket: Bucket, key: string, contentType: string) {
    if (bucket === "public") return { kind: "redirect" as const, url: this.publicUrl(key) };
    const url = await getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucketName(bucket),
        Key: key,
        ResponseContentType: contentType,
        ResponseCacheControl: "private, no-store",
      }),
      { expiresIn: 120 },
    );
    return { kind: "redirect" as const, url };
  }

  async copy(from: { bucket: Bucket; key: string }, to: { bucket: Bucket; key: string }, contentType: string) {
    try {
      await this.client.send(
        new CopyObjectCommand({
          Bucket: this.bucketName(to.bucket),
          Key: to.key,
          CopySource: `${this.bucketName(from.bucket)}/${encodeURIComponent(from.key).replace(/%2F/g, "/")}`,
          ContentType: contentType,
          MetadataDirective: "REPLACE",
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
    } catch {
      // Some providers do not support cross-bucket copy: fall back to read + write.
      const body = await this.readAll(from.bucket, from.key);
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucketName(to.bucket),
          Key: to.key,
          Body: body,
          ContentType: contentType,
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
    }
  }

  async delete(bucket: Bucket, key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucketName(bucket), Key: key }));
  }

  publicUrl(key: string) {
    return `${env.PUBLIC_ASSET_BASE_URL!.replace(/\/$/, "")}/${key}`;
  }
}

export type { Readable };
