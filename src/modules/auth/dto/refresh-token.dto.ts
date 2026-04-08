import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ example: 'uuid-v4 of the user' })
  @IsUUID()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({ description: 'Refresh token received at login' })
  @IsNotEmpty()
  @IsString()
  refreshToken: string;
}
