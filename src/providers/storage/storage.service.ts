import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  IStorageProvider,
  STORAGE_PROVIDER,
} from './interfaces/storage-provider.interface';

export interface StorageFile {
  originalname: string;
  buffer: Buffer;
  mimetype: string;
  size: number;
}

export interface UploadOptions {
  /** Allowed MIME types, e.g. ['image/jpeg', 'image/png', 'image/webp'] */
  allowedMimeTypes?: string[];
  /** Max file size in bytes (default: 5 MB) */
  maxSizeBytes?: number;
}

const DEFAULT_MAX_SIZE = 5 * 1024 * 1024; // 5 MB

/**
 * StorageService - the public API used throughout the app.
 *
 * Responsibilities:
 *  - Validate MIME type and file size
 *  - Generate a UUID-based filename
 *  - Delegate the actual I/O to the injected IStorageProvider
 *
 * To add a new storage backend (e.g. AWS S3, GCS):
 *  1. Create src/providers/storage/providers/s3.storage-provider.ts
 *  2. Add a case in StorageModule's provider factory
 *  3. Set STORAGE_TYPE=s3 in your .env
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    @Inject(STORAGE_PROVIDER)
    private readonly provider: IStorageProvider,
  ) {}

  /**
   * Validate then persist a single file.
   * Returns the public URL/path returned by the active provider.
   */
  async upload(
    file: StorageFile,
    folder: string,
    options: UploadOptions = {},
  ): Promise<string> {
    const { allowedMimeTypes, maxSizeBytes = DEFAULT_MAX_SIZE } = options;

    if (allowedMimeTypes && !allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        `File type "${file.mimetype}" is not allowed. Allowed: ${allowedMimeTypes.join(', ')}`,
      );
    }
    if (file.size > maxSizeBytes) {
      throw new BadRequestException(
        `File size ${file.size} bytes exceeds the ${maxSizeBytes}-byte limit`,
      );
    }

    const filename = `${uuidv4()}${this.mimeToExt(file.mimetype)}`;
    const publicPath = await this.provider.save(
      file.buffer,
      folder,
      filename,
      file.mimetype,
    );

    this.logger.log(`Uploaded "${file.originalname}" -> ${publicPath}`);
    return publicPath;
  }

  /** Upload multiple files; returns public paths in the same order. */
  async uploadMany(
    files: StorageFile[],
    folder: string,
    options: UploadOptions = {},
  ): Promise<string[]> {
    return Promise.all(files.map((f) => this.upload(f, folder, options)));
  }

  /** Delete a file given its public URL/path. */
  async delete(publicPath: string): Promise<void> {
    await this.provider.remove(publicPath);
  }

  // -- Private helpers --------------------------------------------------------

  private mimeToExt(mime: string): string {
    const map: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/jpg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'image/svg+xml': '.svg',
      'application/pdf': '.pdf',
    };
    return map[mime] ?? '';
  }
}
