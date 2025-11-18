export type Role =
  | 'user'
  | 'admin'
  | 'security_analyst'
  | 'service_account';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  roles: Role[];
  mfaEnabled: boolean;
  mfaSecret?: string;
  webauthnCredentials: WebAuthnCredential[];
  status: 'active' | 'locked' | 'disabled';
  createdAt: Date;
  updatedAt: Date;
}

export interface WebAuthnCredential {
  credentialID: Buffer;
  credentialPublicKey: Buffer;
  counter: number;
  transports?: string[];
}

export interface SessionRecord {
  sessionId: string;
  userId: string;
  clientId: string;
  refreshTokenHash: string;
  accessTokenId: string;
  expiresAt: Date;
  rotatedAt: Date;
  revoked: boolean;
  metadata?: {
    ip?: string;
    userAgent?: string;
    device?: string;
  };
}

export interface AccessTokenClaims {
  sub: string;
  sid: string;
  aud: string;
  iss: string;
  scope: string;
  roles: Role[];
  nonce?: string;
}

export interface RefreshTokenPayload {
  sessionId: string;
  userId: string;
  jti: string;
}

