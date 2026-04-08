import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ description: 'User ID that owns the refresh token' })
  @IsUUID()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({ description: 'Refresh token received at login' })
  @IsNotEmpty()
  @IsString()
  refreshToken: string;
}
