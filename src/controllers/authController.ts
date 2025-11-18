import { Request, Response } from 'express';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { mfaService } from '../services/mfaService';
import { webauthnService } from '../services/webauthnService';
import { tokenService } from '../services/tokenService';
import { sessionService } from '../services/sessionService';
import {
  clearAccessTokenCookie,
  clearRefreshTokenCookie,
  setAccessTokenCookie,
  setRefreshTokenCookie,
} from '../utils/cookies';
import { auditService } from '../services/auditService';

export class AuthController {
  async register(req: Request, res: Response) {
    const { email, password, roles } = req.body;
    const user = await userService.registerUser(email, password, roles);
    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        roles: user.roles,
      },
    });
  }

  async authorize(req: Request, res: Response) {
    const {
      email,
      password,
      client_id,
      redirect_uri,
      code_challenge,
      scope = 'openid profile email',
      nonce,
      mfa_token,
    } = req.body;

    const user = await authService.authenticateUser(email, password);
    const mfaValid = await authService.enforceMfa(
      user.id,
      mfa_token,
    );
    if (!mfaValid) {
      return res.status(401).json({
        error: { message: 'MFA required or invalid' },
      });
    }

    const code = await authService.createAuthorizationCode({
      userId: user.id,
      clientId: client_id,
      redirectUri: redirect_uri,
      codeChallenge: code_challenge,
      scope,
      nonce,
    });

    res.status(200).json({
      code,
      redirect_uri,
      state: req.body.state,
    });
  }

  async token(req: Request, res: Response) {
    const { grant_type } = req.body;
    if (grant_type === 'authorization_code') {
      return this.exchangeAuthorizationCode(req, res);
    }
    if (grant_type === 'refresh_token') {
      return this.refreshToken(req, res);
    }
    return res.status(400).json({
      error: 'unsupported_grant_type',
    });
  }

  private async exchangeAuthorizationCode(req: Request, res: Response) {
    const {
      code,
      redirect_uri,
      client_id,
      code_verifier,
      scope = 'openid profile email',
    } = req.body;

    const record = await authService.exchangeAuthorizationCode({
      code,
      clientId: client_id,
      redirectUri: redirect_uri,
      codeVerifier: code_verifier,
    });

    const tokens = await authService.issueTokens({
      userId: record.userId,
      clientId: client_id,
      scope,
      nonce: record.nonce,
      metadata: {
        ip: req.ip,
        userAgent: req.get('user-agent') ?? 'unknown',
      },
    });

    setRefreshTokenCookie(res, tokens.refreshToken);
    setAccessTokenCookie(res, tokens.accessToken);

    res.status(200).json({
      token_type: 'Bearer',
      access_token: tokens.accessToken,
      expires_in: Math.floor(
        (tokens.expiresAt.getTime() - Date.now()) / 1000,
      ),
      refresh_token: tokens.refreshToken,
      scope,
    });
  }

  private async refreshToken(req: Request, res: Response) {
    const clientId = req.body.client_id;
    const scope = req.body.scope ?? 'openid profile email';
    const refreshToken =
      req.cookies?.refresh_token ?? req.body.refresh_token;
    if (!refreshToken) {
      return res
        .status(400)
        .json({ error: 'invalid_request', error_description: 'Missing refresh token' });
    }
    const refreshTokenHash =
      tokenService.hashRefreshToken(refreshToken);
    const tokens = await authService.refreshTokens({
      refreshTokenHash,
      clientId,
      scope,
    });

    setRefreshTokenCookie(res, tokens.refreshToken);
    setAccessTokenCookie(res, tokens.accessToken);

    res.status(200).json({
      token_type: 'Bearer',
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      expires_in: Math.floor(
        (tokens.expiresAt.getTime() - Date.now()) / 1000,
      ),
      scope,
    });
  }

  async introspect(req: Request, res: Response) {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ active: false });
    }
    try {
      const claims = await tokenService.verifyAccessToken(token);
      res.status(200).json({
        active: true,
        sub: claims.sub,
        scope: claims.scope,
        roles: claims.roles,
        exp: claims.exp,
        iat: claims.iat,
        iss: claims.iss,
        aud: claims.aud,
      });
    } catch {
      res.status(200).json({ active: false });
    }
  }

  async revoke(req: Request, res: Response) {
    const refreshToken =
      req.cookies?.refresh_token ?? req.body.token;
    if (!refreshToken) {
      return res.status(200).json({});
    }
    const hash = tokenService.hashRefreshToken(refreshToken);
    const session = await sessionService.findByRefreshTokenHash(hash);
    if (session) {
      await authService.revokeSession(session.sessionId);
    }
    clearRefreshTokenCookie(res);
    clearAccessTokenCookie(res);
    res.status(200).json({});
  }

  async logout(req: Request, res: Response) {
    const sessionId = req.body.session_id;
    if (sessionId) {
      await authService.revokeSession(sessionId);
    }
    clearRefreshTokenCookie(res);
    clearAccessTokenCookie(res);
    res.status(204).send();
  }

  async mfaSetup(req: Request, res: Response) {
    const user = (req as any).user;
    const { secret, otpauthUrl } = await mfaService.generateSecret(
      user.email,
    );
    user.mfaSecret = secret;
    user.mfaEnabled = true;
    await userService.updateUser(user);
    res.status(200).json({ otpauthUrl, recoveryCodes: mfaService.generateRecoveryCodes() });
  }

  async webauthnRegisterStart(req: Request, res: Response) {
    const user = (req as any).user;
    const options = await webauthnService.generateRegistrationOptions(
      user.id,
      user.email,
    );
    res.status(200).json(options);
  }

  async webauthnRegisterFinish(req: Request, res: Response) {
    const user = (req as any).user;
    const verification = await webauthnService.verifyRegistrationResponse(
      user.id,
      req.body,
    );
    res.status(200).json({ verified: verification.verified });
  }

  async webauthnAuthenticateStart(req: Request, res: Response) {
    const user = await userService.findByEmail(req.body.email);
    if (!user) {
      return res.status(404).json({ error: 'user_not_found' });
    }
    const options = await webauthnService.generateAuthenticationOptions(
      user.id,
    );
    res.status(200).json({ userId: user.id, options });
  }

  async webauthnAuthenticateFinish(req: Request, res: Response) {
    const { userId, credential } = req.body;
    const verification =
      await webauthnService.verifyAuthenticationResponse(
        userId,
        credential,
      );
    if (!verification.verified || !verification.authenticationInfo) {
      return res.status(401).json({ error: 'invalid_challenge' });
    }
    const tokens = await authService.issueTokens({
      userId,
      clientId: req.body.client_id,
      scope: req.body.scope ?? 'openid profile email',
      metadata: {
        ip: req.ip,
        userAgent: req.get('user-agent') ?? 'unknown',
      },
    });
    setRefreshTokenCookie(res, tokens.refreshToken);
    setAccessTokenCookie(res, tokens.accessToken);
    res.status(200).json({
      token_type: 'Bearer',
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
    });
  }
}

export const authController = new AuthController();




