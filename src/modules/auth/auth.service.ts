import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { SessionsService } from './sessions.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface LoginContext {
  deviceName?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly sessionsService: SessionsService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.usersService.findByEmailWithPassword(email);
    if (!user?.isActive) return null;
    const isMatch = await bcrypt.compare(password, user.password);
    return isMatch ? user : null;
  }

  async login(dto: LoginDto, ctx?: LoginContext): Promise<TokenPair> {
    const user = await this.validateUser(dto.email, dto.password);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    return this.issueTokens(user, ctx);
  }

  async register(dto: RegisterDto, ctx?: LoginContext): Promise<TokenPair> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) throw new ConflictException('Email already registered');
    const user = await this.usersService.create({
      fullName: dto.fullName,
      email: dto.email,
      password: dto.password,
    });
    return this.issueTokens(user, ctx);
  }

  /**
   * Refresh Token Rotation:
   * 1. Validate the old refresh token
   * 2. Revoke the old session
   * 3. Issue a brand new token pair + session
   */
  async refresh(rawRefreshToken: string, userId: string, ctx?: LoginContext): Promise<TokenPair> {
    const session = await this.sessionsService.validateAndGet(userId, rawRefreshToken);
    if (!session) throw new UnauthorizedException('Invalid or expired refresh token');

    // Revoke old session (rotation)
    await this.sessionsService.revoke(session.id);

    const user = await this.usersService.findOne(userId);
    return this.issueTokens(user, ctx);
  }

  /**
   * Revoke a single session.
   */
  async logout(userId: string, rawRefreshToken: string): Promise<void> {
    const session = await this.sessionsService.validateAndGet(userId, rawRefreshToken);
    if (session) {
      await this.sessionsService.revoke(session.id);
    }
  }

  /**
   * Revoke all sessions for a user (logout from all devices).
   */
  async logoutAll(userId: string): Promise<void> {
    await this.sessionsService.revokeAllForUser(userId);
  }

  private async issueTokens(user: User, ctx?: LoginContext): Promise<TokenPair> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessExpiresIn = this.config.get<string>('JWT_EXPIRES_IN', '15m');

    const accessToken = await this.jwtService.signAsync(payload as object, {
      secret: this.config.getOrThrow<string>('JWT_SECRET'),
      expiresIn: accessExpiresIn as any,
    });

    // Generate a random refresh token (not JWT — just a random hex string)
    const rawRefreshToken = this.sessionsService.generateRefreshToken();

    // Parse refresh token TTL into Date
    const refreshTtl = this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');
    const expiresAt = this.parseExpiresAt(refreshTtl);

    await this.sessionsService.create(rawRefreshToken, {
      userId: user.id,
      deviceName: ctx?.deviceName,
      ipAddress: ctx?.ipAddress,
      expiresAt,
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }

  private parseExpiresAt(ttl: string): Date {
    const match = ttl.match(/^(\d+)([smhd])$/);
    if (!match) return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // default 7d

    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };

    return new Date(Date.now() + value * (multipliers[unit] ?? multipliers['d']));
  }
}
