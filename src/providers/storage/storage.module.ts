import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';
import { STORAGE_PROVIDER } from './interfaces/storage-provider.interface';
import { LocalStorageProvider } from './providers/local.storage-provider';
import { MinioStorageProvider } from './providers/minio.storage-provider';
import { S3StorageProvider } from './providers/s3.storage-provider';

/**
 * StorageModule — selects the active storage backend via STORAGE_TYPE env var.
 *
 * Supported values:
 *   STORAGE_TYPE=local   → LocalStorageProvider (saves to disk, serves via /uploads)
 *   STORAGE_TYPE=minio   → MinioStorageProvider (requires MINIO_* env vars)
 *   STORAGE_TYPE=s3      → S3StorageProvider (requires AWS_* env vars)
 */
@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      useFactory: (config: ConfigService) => {
        const type = config.get<string>('STORAGE_TYPE', 'local');
        switch (type) {
          case 'minio':
            return new MinioStorageProvider(config);
          case 's3':
            return new S3StorageProvider(config);
          case 'local':
          default:
            return new LocalStorageProvider(config);
        }
      },
      inject: [ConfigService],
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
