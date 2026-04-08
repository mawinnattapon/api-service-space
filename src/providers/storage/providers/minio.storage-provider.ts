import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';
import { Readable } from 'stream';
import { IStorageProvider } from '../interfaces/storage-provider.interface';

@Injectable()
export class MinioStorageProvider implements IStorageProvider {
  private readonly logger = new Logger(MinioStorageProvider.name);
  private readonly client: Minio.Client;
  private readonly bucket: string;
  /** Public base URL for constructing download URLs (e.g. http://localhost:9000) */
  private readonly publicUrl: string;

  constructor(config: ConfigService) {
    this.client = new Minio.Client({
      endPoint: config.getOrThrow<string>('MINIO_ENDPOINT'),
      port: config.get<number>('MINIO_PORT', 9000),
      useSSL: config.get<string>('MINIO_USE_SSL', 'false') === 'true',
      accessKey: config.getOrThrow<string>('MINIO_ACCESS_KEY'),
      secretKey: config.getOrThrow<string>('MINIO_SECRET_KEY'),
    });
    this.bucket = config.getOrThrow<string>('MINIO_BUCKET');
    // e.g. "http://localhost:9000" — leave empty to use pre-signed URLs instead
    this.publicUrl = config.get<string>('MINIO_PUBLIC_URL', '');
  }

  async save(
    buffer: Buffer,
    folder: string,
    filename: string,
    mimetype: string,
  ): Promise<string> {
    const objectName = `${folder}/${filename}`;

    try {
      await this.ensureBucket();
      const stream = Readable.from(buffer);
      await this.client.putObject(this.bucket, objectName, stream, buffer.length, {
        'Content-Type': mimetype,
      });
    } catch (err) {
      this.logger.error(`MinIO upload failed: ${objectName}`, err);
      throw new InternalServerErrorException('Could not upload file to MinIO');
    }

    const publicPath = this.publicUrl
      ? `${this.publicUrl}/${this.bucket}/${objectName}`
      : `/${this.bucket}/${objectName}`;

    this.logger.log(`MinIO uploaded: ${publicPath}`);
    return publicPath;
  }

  async remove(publicPath: string): Promise<void> {
    const objectName = this.extractObjectName(publicPath);
    try {
      await this.client.removeObject(this.bucket, objectName);
      this.logger.log(`MinIO deleted: ${objectName}`);
    } catch (err: unknown) {
      // Silently ignore "not found" — consistent with LocalStorageProvider
      if (this.isNotFoundError(err)) return;
      this.logger.warn(`MinIO delete failed: ${objectName}`, err);
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  /** Ensure the target bucket exists; create it if it does not. */
  private async ensureBucket(): Promise<void> {
    const exists = await this.client.bucketExists(this.bucket);
    if (!exists) {
      await this.client.makeBucket(this.bucket);
      this.logger.log(`MinIO bucket created: ${this.bucket}`);
    }
  }

  /**
   * Strips the public URL + bucket prefix from a public URL to get the object name.
   * e.g. "http://localhost:9000/my-bucket/products/uuid.jpg" → "products/uuid.jpg"
   */
  private extractObjectName(publicPath: string): string {
    const prefix = this.publicUrl
      ? `${this.publicUrl}/${this.bucket}/`
      : `/${this.bucket}/`;
    return publicPath.startsWith(prefix)
      ? publicPath.slice(prefix.length)
      : publicPath;
  }

  private isNotFoundError(err: unknown): boolean {
    return (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: string }).code === 'NoSuchKey'
    );
  }
}
