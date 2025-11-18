import { tokenService } from './tokenService';
import { userService } from './userService';
import { sessionService } from './sessionService';
import { authorizationService } from './authorizationService';
import { auditService } from './auditService';
import { mfaService } from './mfaService';
import { env } from '../config/env';

class AuthService {
  async authenticateUser(email: string, password: string) {
    const user = await userService.findByEmail(email);
    if (!user) {
      await auditService.logEvent('auth.login_failure', {
        email,
        reason: 'user_not_found',
      });
      throw Object.assign(new Error('Invalid credentials'), {
        status: 401,
        code: 'invalid_credentials',
      });
    }
    if (user.status !== 'active') {
      throw Object.assign(new Error('Account disabled'), {
        status: 403,
        code: 'account_disabled',
      });
    }
    const valid = await userService.verifyPassword(user, password);
    if (!valid) {
      await auditService.logEvent('auth.login_failure', {
        userId: user.id,
        reason: 'password_mismatch',
      });
      throw Object.assign(new Error('Invalid credentials'), {
        status: 401,
        code: 'invalid_credentials',
      });
    }
    await auditService.logEvent('auth.login_success', {
      userId: user.id,
      mfa: user.mfaEnabled,
    });
    return user;
  }

  async enforceMfa(userId: string, token?: string) {
    const user = await userService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }
    if (!user.mfaEnabled) {
      return true;
    }
    if (!user.mfaSecret || !token) {
      return false;
    }
    return mfaService.verifyToken(user.mfaSecret, token);
  }

  async createAuthorizationCode(params: {
    userId: string;
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    scope: string;
    nonce?: string;
  }) {
    return authorizationService.createAuthorizationCode({
      ...params,
      codeChallengeMethod: 'S256',
    });
  }

  async exchangeAuthorizationCode(params: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeVerifier: string;
  }) {
    return authorizationService.consumeAuthorizationCode(params);
  }

  async issueTokens(params: {
    userId: string;
    clientId: string;
    scope: string;
    nonce?: string;
    metadata?: { ip?: string; userAgent?: string };
  }) {
    const user = await userService.findById(params.userId);
    if (!user) {
      throw new Error('User not found');
    }
    const refresh = tokenService.generateRefreshToken();
    const session = await sessionService.createSession({
      userId: params.userId,
      clientId: params.clientId,
      refreshTokenHash: refresh.refreshTokenHash,
      metadata: params.metadata,
    });

    const access = await tokenService.generateAccessToken({
      userId: params.userId,
      sessionId: session.sessionId,
      roles: user.roles,
      scope: params.scope,
      nonce: params.nonce,
    });

    await sessionService.attachAccessToken({
      sessionId: session.sessionId,
      accessTokenId: access.tokenId,
    });

    return {
      accessToken: access.token,
      refreshToken: refresh.refreshToken,
      sessionId: session.sessionId,
      expiresAt: access.expiresAt,
    };
  }

  async refreshTokens(params: {
    refreshTokenHash: string;
    clientId: string;
    scope: string;
  }) {
    const session = await sessionService.findByRefreshTokenHash(
      params.refreshTokenHash,
    );
    if (!session) {
      throw Object.assign(new Error('Invalid refresh token'), {
        status: 401,
        code: 'invalid_grant',
      });
    }
    const newAccess = await tokenService.generateAccessToken({
      userId: session.userId,
      sessionId: session.sessionId,
      roles:
        (await userService.findById(session.userId))?.roles ?? [],
      scope: params.scope,
    });
    const newRefresh = tokenService.generateRefreshToken();
    await sessionService.rotateRefreshToken({
      sessionId: session.sessionId,
      newRefreshTokenHash: newRefresh.refreshTokenHash,
      newAccessTokenId: newAccess.tokenId,
    });
    return {
      accessToken: newAccess.token,
      refreshToken: newRefresh.refreshToken,
      expiresAt: newAccess.expiresAt,
    };
  }

  async revokeSession(sessionId: string) {
    await sessionService.revokeSession(sessionId);
    await auditService.logEvent('auth.logout', {
      sessionId,
    });
  }
}

export const authService = new AuthService();

