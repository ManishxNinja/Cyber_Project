import { randomBytes, createHash } from 'node:crypto';
import { auditService } from './auditService';

interface AuthorizationCode {
  codeHash: string;
  clientId: string;
  redirectUri: string;
  userId: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
  scope: string;
  createdAt: Date;
  expiresAt: Date;
  nonce?: string;
  consumed: boolean;
}

const CODE_TTL_MS = 5 * 60 * 1000;

class AuthorizationService {
  private codes = new Map<string, AuthorizationCode>();

  async createAuthorizationCode(params: {
    clientId: string;
    redirectUri: string;
    userId: string;
    codeChallenge: string;
    codeChallengeMethod: 'S256';
    scope: string;
    nonce?: string;
  }) {
    const rawCode = randomBytes(32).toString('base64url');
    const codeHash = this.hash(rawCode);
    const record: AuthorizationCode = {
      codeHash,
      clientId: params.clientId,
      redirectUri: params.redirectUri,
      userId: params.userId,
      codeChallenge: params.codeChallenge,
      codeChallengeMethod: params.codeChallengeMethod,
      scope: params.scope,
      nonce: params.nonce,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
      consumed: false,
    };
    this.codes.set(codeHash, record);
    await auditService.logEvent('auth.token_issued', {
      userId: params.userId,
      clientId: params.clientId,
      event: 'authorization_code_created',
    });
    return rawCode;
  }

  async consumeAuthorizationCode(params: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeVerifier: string;
  }) {
    const codeHash = this.hash(params.code);
    const record = this.codes.get(codeHash);
    if (!record) {
      throw Object.assign(new Error('Invalid authorization code'), {
        status: 400,
        code: 'invalid_grant',
      });
    }
    if (record.consumed) {
      throw Object.assign(new Error('Authorization code already used'), {
        status: 400,
        code: 'invalid_grant',
      });
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw Object.assign(new Error('Authorization code expired'), {
        status: 400,
        code: 'invalid_grant',
      });
    }
    if (record.clientId !== params.clientId) {
      throw Object.assign(new Error('Client mismatch'), {
        status: 400,
        code: 'invalid_grant',
      });
    }
    if (record.redirectUri !== params.redirectUri) {
      throw Object.assign(new Error('Redirect URI mismatch'), {
        status: 400,
        code: 'invalid_grant',
      });
    }
    const expectedChallenge = this.calculateCodeChallenge(params.codeVerifier);
    if (expectedChallenge !== record.codeChallenge) {
      throw Object.assign(new Error('PKCE verification failed'), {
        status: 400,
        code: 'invalid_grant',
      });
    }
    record.consumed = true;
    await auditService.logEvent('auth.token_issued', {
      userId: record.userId,
      clientId: record.clientId,
      event: 'authorization_code_consumed',
    });
    return record;
  }

  private hash(value: string) {
    return createHash('sha256').update(value).digest('base64url');
  }

  private calculateCodeChallenge(verifier: string) {
    return createHash('sha256').update(verifier).digest('base64url');
  }
}

export const authorizationService = new AuthorizationService();




