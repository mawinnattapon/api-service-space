import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { IStorageProvider } from '../interfaces/storage-provider.interface';

@Injectable()
export class LocalStorageProvider implements IStorageProvider {
  private readonly logger = new Logger(LocalStorageProvider.name);
  private readonly uploadsRoot: string;
  private readonly publicUrlPrefix: string;

  constructor(config: ConfigService) {
    this.uploadsRoot = path.resolve(
      config.get<string>('STORAGE_LOCAL_PATH', 'uploads'),
    );
    this.publicUrlPrefix = config.get<string>('STORAGE_PUBLIC_URL', '/uploads');
  }

  async save(
    buffer: Buffer,
    folder: string,
    filename: string,
    _mimetype: string,
  ): Promise<string> {
    const destDir = path.join(this.uploadsRoot, folder);
    const destPath = path.join(destDir, filename);

    try {
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }
      fs.writeFileSync(destPath, buffer);
    } catch (err) {
      this.logger.error(`Failed to write file: ${destPath}`, err);
      throw new InternalServerErrorException('Could not save uploaded file');
    }

    return `${this.publicUrlPrefix}/${folder}/${filename}`;
  }

  async remove(publicPath: string): Promise<void> {
    const relative = publicPath.startsWith(this.publicUrlPrefix)
      ? publicPath.slice(this.publicUrlPrefix.length)
      : publicPath;

    const absPath = path.join(this.uploadsRoot, relative);

    try {
      if (fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
        this.logger.log(`Deleted file: ${absPath}`);
      }
    } catch (err) {
      this.logger.warn(`Could not delete file: ${absPath}`, err);
    }
  }
}
