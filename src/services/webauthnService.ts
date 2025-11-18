import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  VerifiedAttestation,
  VerifiedAuthenticationResponse,
} from '@simplewebauthn/server';
import { env } from '../config/env';
import { userService } from './userService';
import { auditService } from './auditService';

const rpID = new URL(env.WEB_ORIGIN).hostname;

class WebAuthnService {
  private challenges = new Map<string, string>();

  private toBase64Url(buffer: Buffer) {
    return buffer.toString('base64url');
  }

  async generateRegistrationOptions(userId: string, email: string) {
    const options = await generateRegistrationOptions({
      rpName: 'SecureAuthSystem',
      rpID,
      userID: userId,
      userName: email,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });
    this.challenges.set(userId, options.challenge);
    return options;
  }

  async verifyRegistrationResponse(
    userId: string,
    response: Parameters<typeof verifyRegistrationResponse>[0]['credential'],
  ): Promise<VerifiedAttestation> {
    const expectedChallenge = this.challenges.get(userId);
    if (!expectedChallenge) {
      throw new Error('Registration challenge expired');
    }

    const verification = await verifyRegistrationResponse({
      credential: response,
      expectedChallenge,
      expectedOrigin: env.WEB_ORIGIN,
      expectedRPID: rpID,
    });

    if (verification.verified) {
      const { registrationInfo } = verification;
      if (!registrationInfo) {
        throw new Error('Missing registration info');
      }
      const user = await userService.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }
      user.webauthnCredentials.push({
        credentialID: registrationInfo.credentialID,
        credentialPublicKey: registrationInfo.credentialPublicKey,
        counter: registrationInfo.counter,
        transports: registrationInfo.credentialDeviceType
          ? [registrationInfo.credentialDeviceType]
          : [],
      });
      await userService.updateUser(user);
      this.challenges.delete(userId);
      await auditService.logEvent('auth.mfa_challenge', {
        userId,
        method: 'webauthn_register',
      });
    }
    return verification;
  }

  async generateAuthenticationOptions(userId: string) {
    const user = await userService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }
    const options = await generateAuthenticationOptions({
      timeout: 60000,
      allowCredentials: user.webauthnCredentials.map((cred) => ({
        id: cred.credentialID,
        transports: cred.transports,
        type: 'public-key',
      })),
      userVerification: 'preferred',
      rpID,
    });
    this.challenges.set(userId, options.challenge);
    return options;
  }

  async verifyAuthenticationResponse(
    userId: string,
    response: Parameters<typeof verifyAuthenticationResponse>[0]['credential'],
  ): Promise<VerifiedAuthenticationResponse> {
    const expectedChallenge = this.challenges.get(userId);
    if (!expectedChallenge) {
      throw new Error('Authentication challenge expired');
    }
    const user = await userService.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }
    const verification = await verifyAuthenticationResponse({
      credential: response,
      expectedChallenge,
      expectedOrigin: env.WEB_ORIGIN,
      expectedRPID: rpID,
      authenticator: user.webauthnCredentials.find(
        (cred) =>
          this.toBase64Url(Buffer.from(cred.credentialID)) ===
          (response.id ?? ''),
      ),
    });
    if (verification.verified && verification.authenticationInfo) {
      const { newCounter } = verification.authenticationInfo;
      const credentialId = verification.authenticationInfo.credID;
      const credential = user.webauthnCredentials.find(
        (cred) =>
          this.toBase64Url(Buffer.from(cred.credentialID)) ===
          this.toBase64Url(Buffer.from(credentialId)),
      );
      if (credential) {
        credential.counter = newCounter;
        await userService.updateUser(user);
      }
      await auditService.logEvent('auth.mfa_challenge', {
        userId,
        method: 'webauthn_authenticate',
      });
    }
    this.challenges.delete(userId);
    return verification;
  }
}

export const webauthnService = new WebAuthnService();

