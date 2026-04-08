import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { Session } from './entities/session.entity';

export interface CreateSessionInput {
  userId: string;
  deviceName?: string;
  ipAddress?: string;
  expiresAt: Date;
}

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
  ) {}

  /**
   * Generate a cryptographically random refresh token string.
   */
  generateRefreshToken(): string {
    return crypto.randomBytes(64).toString('hex');
  }

  /**
   * Create a session with a hashed refresh token.
   * Returns the raw (unhashed) token to send back to the client.
   */
  async create(
    rawToken: string,
    input: CreateSessionInput,
  ): Promise<Session> {
    const tokenHash = await bcrypt.hash(rawToken, 10);

    const session = this.sessionRepo.create({
      userId: input.userId,
      tokenHash,
      deviceName: input.deviceName ?? null,
      ipAddress: input.ipAddress ?? null,
      expiresAt: input.expiresAt,
      lastActive: new Date(),
    });

    return this.sessionRepo.save(session);
  }

  /**
   * Find a valid (non-revoked, non-expired) session and verify the raw token.
   */
  async validateAndGet(
    userId: string,
    rawToken: string,
  ): Promise<Session | null> {
    const sessions = await this.sessionRepo.find({
      where: { userId, isRevoked: false },
    });

    for (const session of sessions) {
      if (session.expiresAt < new Date()) continue;

      const isMatch = await bcrypt.compare(rawToken, session.tokenHash);
      if (isMatch) return session;
    }

    return null;
  }

  /**
   * Revoke a single session (Token Rotation — old token is revoked).
   */
  async revoke(sessionId: string): Promise<void> {
    await this.sessionRepo.update(sessionId, { isRevoked: true });
  }

  /**
   * Revoke ALL sessions for a user (full logout from all devices).
   */
  async revokeAllForUser(userId: string): Promise<void> {
    await this.sessionRepo.update(
      { userId, isRevoked: false },
      { isRevoked: true },
    );
  }

  /**
   * Update lastActive timestamp.
   */
  async touch(sessionId: string): Promise<void> {
    await this.sessionRepo.update(sessionId, { lastActive: new Date() });
  }

  /**
   * Delete all expired sessions (called by cron).
   */
  async cleanupExpired(): Promise<number> {
    const result = await this.sessionRepo.delete({
      expiresAt: LessThan(new Date()),
    });
    return result.affected ?? 0;
  }

  /**
   * Get all active sessions for a user.
   */
  async findActiveByUser(userId: string): Promise<Session[]> {
    return this.sessionRepo.find({
      where: { userId, isRevoked: false },
      order: { lastActive: 'DESC' },
    });
  }
}
