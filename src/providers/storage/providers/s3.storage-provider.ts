import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { IStorageProvider } from '../interfaces/storage-provider.interface';

@Injectable()
export class S3StorageProvider implements IStorageProvider {
  private readonly logger = new Logger(S3StorageProvider.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicUrl: string;

  constructor(config: ConfigService) {
    this.client = new S3Client({
      region: config.getOrThrow<string>('AWS_REGION'),
      credentials: {
        accessKeyId: config.getOrThrow<string>('AWS_ACCESS_KEY_ID'),
        secretAccessKey: config.getOrThrow<string>('AWS_SECRET_ACCESS_KEY'),
      },
    });
    this.bucket = config.getOrThrow<string>('AWS_S3_BUCKET');
    // e.g. "https://my-bucket.s3.ap-southeast-2.amazonaws.com"
    this.publicUrl = config.get<string>('AWS_S3_PUBLIC_URL', '');
  }

  async save(
    buffer: Buffer,
    folder: string,
    filename: string,
    mimetype: string,
  ): Promise<string> {
    const key = `${folder}/${filename}`;

    try {
      const upload = new Upload({
        client: this.client,
        params: {
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: mimetype,
        },
      });
      await upload.done();
    } catch (err) {
      this.logger.error(`S3 upload failed: ${key}`, err);
      throw new InternalServerErrorException('Could not upload file to S3');
    }

    const publicPath = this.publicUrl
      ? `${this.publicUrl}/${key}`
      : `https://${this.bucket}.s3.amazonaws.com/${key}`;

    this.logger.log(`S3 uploaded: ${publicPath}`);
    return publicPath;
  }

  async remove(publicPath: string): Promise<void> {
    const key = this.extractKey(publicPath);
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      this.logger.log(`S3 deleted: ${key}`);
    } catch (err: unknown) {
      // Silently ignore missing files
      if (this.isNotFoundError(err)) return;
      this.logger.warn(`S3 delete failed: ${key}`, err);
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private extractKey(publicPath: string): string {
    const prefix = this.publicUrl ? `${this.publicUrl}/` : `https://${this.bucket}.s3.amazonaws.com/`;
    return publicPath.startsWith(prefix)
      ? publicPath.slice(prefix.length)
      : publicPath;
  }

  private isNotFoundError(err: unknown): boolean {
    return (
      typeof err === 'object' &&
      err !== null &&
      'name' in err &&
      (err as { name: string }).name === 'NoSuchKey'
    );
  }
}
