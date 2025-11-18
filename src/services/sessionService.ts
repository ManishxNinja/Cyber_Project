import { randomUUID } from 'node:crypto';
import { parseDuration } from '../utils/duration';
import { env } from '../config/env';
import { SessionRecord } from '../types';
import { auditService } from './auditService';

const refreshTokenTTL = parseDuration(env.REFRESH_TOKEN_TTL);

class SessionService {
  private sessions = new Map<string, SessionRecord>();
  private refreshIndex = new Map<string, string>();

  async createSession(params: {
    userId: string;
    clientId: string;
    refreshTokenHash: string;
    accessTokenId?: string;
    metadata?: SessionRecord['metadata'];
    sessionId?: string;
  }): Promise<SessionRecord> {
    const sessionId = params.sessionId ?? randomUUID();
    const expiresAt = new Date(Date.now() + refreshTokenTTL);
    const record: SessionRecord = {
      sessionId,
      userId: params.userId,
      clientId: params.clientId,
      refreshTokenHash: params.refreshTokenHash,
      accessTokenId: params.accessTokenId ?? '',
      expiresAt,
      rotatedAt: new Date(),
      revoked: false,
      metadata: params.metadata,
    };
    this.sessions.set(sessionId, record);
    this.refreshIndex.set(params.refreshTokenHash, sessionId);
    await auditService.logEvent('auth.token_issued', {
      userId: params.userId,
      sessionId,
      event: 'session_created',
    });
    return record;
  }

  async rotateRefreshToken(params: {
    sessionId: string;
    newRefreshTokenHash: string;
    newAccessTokenId: string;
  }) {
    const record = this.sessions.get(params.sessionId);
    if (!record || record.revoked) {
      throw Object.assign(new Error('Session not found or revoked'), {
        status: 401,
        code: 'invalid_session',
      });
    }
    this.refreshIndex.delete(record.refreshTokenHash);
    record.refreshTokenHash = params.newRefreshTokenHash;
    record.accessTokenId = params.newAccessTokenId;
    record.rotatedAt = new Date();
    record.expiresAt = new Date(Date.now() + refreshTokenTTL);
    this.refreshIndex.set(params.newRefreshTokenHash, params.sessionId);
    await auditService.logEvent('auth.token_refreshed', {
      sessionId: record.sessionId,
      userId: record.userId,
    });
    return record;
  }

  async revokeSession(sessionId: string) {
    const record = this.sessions.get(sessionId);
    if (!record) {
      return;
    }
    record.revoked = true;
    this.refreshIndex.delete(record.refreshTokenHash);
    await auditService.logEvent('auth.token_revoked', {
      sessionId,
      userId: record.userId,
    });
  }

  async findByRefreshTokenHash(hash: string) {
    const sessionId = this.refreshIndex.get(hash);
    if (!sessionId) {
      return null;
    }
    const record = this.sessions.get(sessionId);
    if (!record || record.revoked) {
      return null;
    }
    if (record.expiresAt.getTime() < Date.now()) {
      await this.revokeSession(sessionId);
      return null;
    }
    return record;
  }

  async attachAccessToken(params: {
    sessionId: string;
    accessTokenId: string;
  }) {
    const record = this.sessions.get(params.sessionId);
    if (!record) {
      throw new Error('Session not found');
    }
    record.accessTokenId = params.accessTokenId;
    this.sessions.set(params.sessionId, record);
  }
}

export const sessionService = new SessionService();

