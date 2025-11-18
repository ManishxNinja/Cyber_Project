import { SignJWT, jwtVerify } from 'jose';
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { env } from '../config/env';
import { parseDuration } from '../utils/duration';
import { AccessTokenClaims } from '../types';
import { auditService } from './auditService';

const accessTokenTTL = parseDuration(env.ACCESS_TOKEN_TTL);

const privateKey = env.JWT_PRIVATE_KEY;
const publicKey = env.JWT_PUBLIC_KEY;

class TokenService {
  async generateAccessToken(params: {
    userId: string;
    sessionId: string;
    roles: string[];
    scope: string;
    nonce?: string;
  }) {
    const tokenId = randomUUID();
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = new Date(Date.now() + accessTokenTTL);

    const jwt = await new SignJWT({
      sub: params.userId,
      sid: params.sessionId,
      scope: params.scope,
      roles: params.roles,
      nonce: params.nonce,
    })
      .setProtectedHeader({ alg: 'EdDSA', kid: 'primary' })
      .setIssuedAt(now)
      .setIssuer(env.JWT_ISSUER)
      .setAudience(env.JWT_AUDIENCE)
      .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
      .setJti(tokenId)
      .sign(Buffer.from(privateKey, 'base64'));

    await auditService.logEvent('auth.token_issued', {
      userId: params.userId,
      sessionId: params.sessionId,
      tokenId,
    });

    return {
      token: jwt,
      tokenId,
      expiresAt,
    };
  }

  async verifyAccessToken(token: string) {
    const { payload } = await jwtVerify<AccessTokenClaims>(
      token,
      Buffer.from(publicKey, 'base64'),
      {
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
      },
    );
    return payload;
  }

  generateRefreshToken() {
    const refreshToken = randomBytes(32).toString('base64url');
    const refreshTokenHash = this.hashRefreshToken(refreshToken);
    const jti = randomUUID();

    return { refreshToken, refreshTokenHash, jti };
  }

  hashRefreshToken(token: string) {
    return createHash('sha512').update(token).digest('base64url');
  }
}

export const tokenService = new TokenService();

