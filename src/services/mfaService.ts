import { authenticator } from 'otplib';
import { randomBytes } from 'node:crypto';
import { auditService } from './auditService';

authenticator.options = {
  window: 1,
  digits: 6,
  step: 30,
};

class MfaService {
  async generateSecret(email: string) {
    const secret = authenticator.generateSecret();
    return {
      secret,
      otpauthUrl: authenticator.keyuri(
        email,
        'SecureAuthSystem',
        secret,
      ),
    };
  }

  async verifyToken(secret: string, token: string) {
    const valid = authenticator.verify({ secret, token });
    if (!valid) {
      await auditService.logEvent('auth.mfa_failure', {});
    } else {
      await auditService.logEvent('auth.mfa_challenge', {});
    }
    return valid;
  }

  generateRecoveryCodes(count = 5) {
    return Array.from({ length: count }, () =>
      randomBytes(5).toString('hex'),
    );
  }
}

export const mfaService = new MfaService();

